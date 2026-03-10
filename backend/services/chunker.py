"""
Text chunker V2 - Semantic-aware chunking with larger sizes.
Respects sentence boundaries and preserves document structure.
"""
from langchain_text_splitters import RecursiveCharacterTextSplitter
from config import CHUNK_SIZE, CHUNK_OVERLAP
import tiktoken


def count_tokens(text: str, model: str = "cl100k_base") -> int:
    """Count the number of tokens in a text string."""
    encoding = tiktoken.get_encoding(model)
    return len(encoding.encode(text))


def chunk_text(content: str, metadata: dict) -> list[dict]:
    """
    Split text content into semantic chunks with metadata.
    Uses larger chunks (1200 chars) with more overlap (200 chars)
    and sentence-aware separators for better context preservation.
    """
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
        length_function=len,
        separators=[
            "\n\n\n",     # Major section breaks
            "\n\n",       # Paragraph breaks
            "\n",         # Line breaks  
            ". ",         # Sentence boundaries
            "; ",         # Clause boundaries
            ", ",         # Comma boundaries
            " ",          # Word boundaries
            "",           # Character level (last resort)
        ],
        is_separator_regex=False,
    )

    texts = splitter.split_text(content)

    chunks = []
    for i, text in enumerate(texts):
        chunk_metadata = {
            **metadata,
            "chunk_index": i,
            "total_chunks": len(texts),
            "token_count": count_tokens(text),
        }
        chunks.append({
            "content": text,
            "metadata": chunk_metadata,
        })

    return chunks
