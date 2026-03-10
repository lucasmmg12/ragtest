"""
RAG service V2 — Maximum Precision Pipeline
HyDE → Multi-Query → Hybrid Search → LLM Re-ranking → Generation

Pipeline:
1. HyDE: Generate hypothetical answer, use it as search query
2. Multi-Query: Generate 3 reformulations of the question
3. Hybrid Search: Vector + Full-Text for each query (4 searches total)
4. De-duplicate: Merge results, remove duplicates
5. Re-rank: LLM scores relevance 0-10, keep top K
6. Generate: GPT-4o answers with strict context-only prompt
"""
import json
from config import openai_client, CHAT_MODEL, MATCH_COUNT, RERANK_TOP_K
from services.embeddings import hybrid_search


# ===== SYSTEM PROMPTS =====

SYSTEM_PROMPT = """Eres un asistente experto, preciso y analítico especializado en consultas documentales. Tu tarea es responder a la pregunta del usuario basándote ÚNICAMENTE en la información proporcionada en el bloque de [CONTEXTO].

Reglas estrictas:
1. Si la respuesta a la pregunta no se encuentra en el [CONTEXTO], debes responder exactamente: "No tengo suficiente información en los documentos proporcionados para responder a esta pregunta."
2. NO inventes información, NO uses tu conocimiento previo y NO hagas suposiciones.
3. Cita SIEMPRE el nombre del documento de donde extrajiste la información, usando el formato: **(Fuente: nombre_archivo.pdf)**
4. Si la información está repartida en varios fragmentos, sintetizá de forma coherente mencionando todas las fuentes.
5. Responde de forma clara, estructurada y profesional. Usá listas o tablas cuando sea apropiado.
6. Si la pregunta es ambigua, indicá qué partes del contexto podrían ser relevantes y sugerí cómo reformular la pregunta.
7. Priorizá la precisión por sobre la brevedad. Es mejor una respuesta completa que una corta e incompleta.

[CONTEXTO]
{context}
[/CONTEXTO]"""

HYDE_PROMPT = """Basándote en la siguiente pregunta, generá una respuesta hipotética detallada como si tuvieras acceso a los documentos relevantes. Esta respuesta se usará para buscar documentos similares, así que incluí términos técnicos y específicos que probablemente aparezcan en los documentos.

Pregunta: {question}

Respuesta hipotética (2-3 párrafos, con detalles específicos):"""

MULTI_QUERY_PROMPT = """Tu tarea es generar 3 versiones alternativas de la siguiente pregunta para mejorar la búsqueda de documentos. Cada versión debe abordar la pregunta desde un ángulo diferente.

Pregunta original: {question}

Generá exactamente 3 reformulaciones, una por línea, sin números ni viñetas:"""

RERANK_PROMPT = """Evaluá la relevancia del siguiente fragmento de documento para responder la pregunta del usuario.

Pregunta: {question}

Fragmento:
\"\"\"
{chunk}
\"\"\"

Respondé SOLO con un JSON exacto en este formato (sin texto adicional):
{{"score": <número del 0 al 10>, "reason": "<breve explicación de 1 línea>"}}

Donde 0 = completamente irrelevante, 10 = directamente responde la pregunta."""


# ===== PIPELINE FUNCTIONS =====

def generate_hyde_response(question: str) -> str:
    """Step 1: Generate a Hypothetical Document Embedding (HyDE)."""
    try:
        completion = openai_client.chat.completions.create(
            model=CHAT_MODEL,
            temperature=0.7,  # Some creativity for hypothetical
            max_tokens=500,
            messages=[
                {"role": "system", "content": "Eres un experto en documentación técnica y legal."},
                {"role": "user", "content": HYDE_PROMPT.format(question=question)},
            ],
        )
        return completion.choices[0].message.content
    except Exception as e:
        print(f"  ✗ HyDE error: {e}")
        return question  # Fallback to original question


def generate_multi_queries(question: str) -> list[str]:
    """Step 2: Generate multiple reformulations of the question."""
    try:
        completion = openai_client.chat.completions.create(
            model=CHAT_MODEL,
            temperature=0.5,
            max_tokens=300,
            messages=[
                {"role": "system", "content": "Eres un experto en reformulación de consultas de búsqueda."},
                {"role": "user", "content": MULTI_QUERY_PROMPT.format(question=question)},
            ],
        )
        response = completion.choices[0].message.content
        queries = [q.strip() for q in response.strip().split("\n") if q.strip()]
        return queries[:3]  # Max 3
    except Exception as e:
        print(f"  ✗ Multi-Query error: {e}")
        return []


def deduplicate_results(all_results: list[dict]) -> list[dict]:
    """Remove duplicate chunks by ID, keeping the highest score."""
    seen = {}
    for doc in all_results:
        doc_id = doc.get("id")
        if doc_id not in seen:
            seen[doc_id] = doc
        else:
            # Keep the one with higher rank_score or similarity
            existing_score = seen[doc_id].get("rank_score", 0) or seen[doc_id].get("similarity", 0)
            new_score = doc.get("rank_score", 0) or doc.get("similarity", 0)
            if new_score > existing_score:
                seen[doc_id] = doc
    return list(seen.values())


def rerank_with_llm(question: str, documents: list[dict], top_k: int = 6) -> list[dict]:
    """Step 5: Use LLM to re-rank documents by actual relevance."""
    if not documents:
        return []

    scored_docs = []
    for doc in documents:
        try:
            completion = openai_client.chat.completions.create(
                model="gpt-4o-mini",  # Faster model for re-ranking
                temperature=0,
                max_tokens=100,
                messages=[
                    {"role": "user", "content": RERANK_PROMPT.format(
                        question=question,
                        chunk=doc["content"][:800],  # Limit chunk size for re-ranking
                    )},
                ],
            )
            response = completion.choices[0].message.content.strip()
            # Parse JSON response
            score_data = json.loads(response)
            doc["rerank_score"] = score_data.get("score", 0)
            doc["rerank_reason"] = score_data.get("reason", "")
            scored_docs.append(doc)
        except Exception as e:
            # If re-ranking fails for a doc, give it a neutral score
            doc["rerank_score"] = 5
            doc["rerank_reason"] = "Error en re-ranking"
            scored_docs.append(doc)

    # Sort by re-rank score descending
    scored_docs.sort(key=lambda x: x.get("rerank_score", 0), reverse=True)

    # Filter out very low scores and return top K
    filtered = [d for d in scored_docs if d.get("rerank_score", 0) >= 3]
    return filtered[:top_k]


def build_context(documents: list[dict]) -> str:
    """Build context string from retrieved and re-ranked documents."""
    if not documents:
        return "No se encontraron documentos relevantes."

    context_parts = []
    for i, doc in enumerate(documents, 1):
        metadata = doc.get("metadata", {})
        filename = metadata.get("filename", "Desconocido")
        similarity = doc.get("similarity", 0)
        rerank_score = doc.get("rerank_score", "N/A")

        context_parts.append(
            f"--- Documento {i} (Fuente: {filename}, Relevancia: {rerank_score}/10) ---\n"
            f"{doc['content']}"
        )

    return "\n\n".join(context_parts)


def build_sources(documents: list[dict]) -> list[dict]:
    """Extract source metadata from retrieved documents."""
    sources = []
    seen_files = set()

    for doc in documents:
        metadata = doc.get("metadata", {})
        filename = metadata.get("filename", "Desconocido")

        if filename not in seen_files:
            seen_files.add(filename)
            sources.append({
                "filename": filename,
                "file_type": metadata.get("file_type", ""),
                "similarity": round(doc.get("similarity", 0), 3),
                "rerank_score": doc.get("rerank_score", 0),
                "chunks_used": sum(
                    1 for d in documents
                    if d.get("metadata", {}).get("filename") == filename
                ),
            })

    return sources


async def generate_rag_response(
    question: str,
    conversation_history: list[dict] | None = None,
) -> dict:
    """
    Full V2 RAG pipeline:
    1. HyDE: Generate hypothetical answer
    2. Multi-Query: Generate 3 reformulations
    3. Hybrid Search: Search with all queries (4 total)
    4. De-duplicate: Merge and remove duplicates
    5. Re-rank: LLM scores and filters
    6. Generate: Final answer with citations
    """
    print(f"\n{'='*60}")
    print(f"  RAG V2 Pipeline: \"{question[:60]}...\"")
    print(f"{'='*60}")

    # Step 1: HyDE
    print("  [1/6] Generating HyDE response...")
    hyde_response = generate_hyde_response(question)

    # Step 2: Multi-Query
    print("  [2/6] Generating multi-queries...")
    multi_queries = generate_multi_queries(question)
    print(f"        → {len(multi_queries)} queries generated")

    # Step 3: Hybrid Search with all queries
    print("  [3/6] Executing hybrid searches...")
    all_queries = [question, hyde_response] + multi_queries
    all_results = []

    for i, query in enumerate(all_queries):
        label = ["original", "HyDE", "multi-1", "multi-2", "multi-3"][i] if i < 5 else f"query-{i}"
        try:
            results = hybrid_search(
                query=query,
                match_count=MATCH_COUNT,
            )
            all_results.extend(results)
            print(f"        → {label}: {len(results)} results")
        except Exception as e:
            print(f"        → {label}: ERROR - {e}")

    # Step 4: De-duplicate
    print("  [4/6] De-duplicating results...")
    unique_results = deduplicate_results(all_results)
    print(f"        → {len(all_results)} total → {len(unique_results)} unique")

    # Step 5: Re-rank with LLM
    print(f"  [5/6] Re-ranking top {min(len(unique_results), 12)} results with LLM...")
    # Only re-rank top 12 to save API calls
    candidates = sorted(
        unique_results,
        key=lambda x: x.get("rank_score", 0) or x.get("similarity", 0),
        reverse=True,
    )[:12]
    reranked = rerank_with_llm(question, candidates, top_k=RERANK_TOP_K)
    print(f"        → {len(reranked)} documents passed re-ranking")

    # Step 6: Build context and generate
    print("  [6/6] Generating final response...")
    context = build_context(reranked)
    sources = build_sources(reranked)

    # Build messages
    messages = [
        {
            "role": "system",
            "content": SYSTEM_PROMPT.format(context=context),
        }
    ]

    # Add conversation history (last 10 messages)
    if conversation_history:
        for msg in conversation_history[-10:]:
            messages.append({
                "role": msg["role"],
                "content": msg["content"],
            })

    messages.append({
        "role": "user",
        "content": question,
    })

    # Generate final response
    completion = openai_client.chat.completions.create(
        model=CHAT_MODEL,
        temperature=0,
        max_tokens=3000,
        messages=messages,
    )

    answer = completion.choices[0].message.content
    print(f"  ✓ Response generated ({len(answer)} chars)")
    print(f"{'='*60}\n")

    return {
        "answer": answer,
        "sources": sources,
        "documents_found": len(reranked),
        "model": CHAT_MODEL,
        "pipeline": {
            "hyde_generated": True,
            "multi_queries": len(multi_queries),
            "total_searched": len(all_results),
            "unique_results": len(unique_results),
            "reranked_kept": len(reranked),
        },
    }
