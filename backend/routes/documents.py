"""
Document routes V2 - Upload, list, delete, and re-index documents.
"""
import os
import traceback
from fastapi import APIRouter, HTTPException, UploadFile, File
from config import supabase, UPLOAD_DIR
from services.document_processor import process_document, SUPPORTED_EXTENSIONS
from services.chunker import chunk_text
from services.embeddings import store_chunks_with_embeddings

router = APIRouter(tags=["documents"])


@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    """
    Upload a document, process it, generate embeddings, and store in Supabase.
    If the document already exists, it will be replaced (re-indexed).
    """
    filename = file.filename or "unknown"
    ext = os.path.splitext(filename)[1].lower()

    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Formato no soportado: {ext}. Formatos soportados: {', '.join(SUPPORTED_EXTENSIONS)}",
        )

    file_path = os.path.join(UPLOAD_DIR, filename)
    try:
        contents = await file.read()
        with open(file_path, "wb") as f:
            f.write(contents)

        # Check if document already exists → delete old version first
        existing = (
            supabase.table("documents")
            .select("id")
            .filter("metadata->>filename", "eq", filename)
            .limit(1)
            .execute()
        )
        if existing.data:
            print(f"  Re-indexing: Deleting old version of '{filename}'...")
            supabase.table("documents").delete().filter(
                "metadata->>filename", "eq", filename
            ).execute()

        # Process document → extract text
        print(f"  Processing: '{filename}'...")
        doc_data = process_document(file_path)

        # Chunk text
        chunks = chunk_text(
            content=doc_data["content"],
            metadata=doc_data["metadata"],
        )
        print(f"  Chunked into {len(chunks)} pieces")

        # Generate embeddings and store in Supabase
        stored_count = store_chunks_with_embeddings(chunks)

        return {
            "message": f"Documento '{filename}' procesado exitosamente",
            "filename": filename,
            "file_type": ext,
            "total_chunks": len(chunks),
            "stored_chunks": stored_count,
            "content_preview": doc_data["content"][:300] + "...",
            "reindexed": bool(existing.data),
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error procesando documento: {str(e)}")
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)


@router.get("/documents")
async def list_documents():
    """List all unique documents stored in the system."""
    try:
        result = (
            supabase.table("documents")
            .select("metadata, created_at")
            .execute()
        )

        documents = {}
        for row in result.data or []:
            metadata = row.get("metadata", {})
            filename = metadata.get("filename", "Desconocido")

            if filename not in documents:
                documents[filename] = {
                    "filename": filename,
                    "file_type": metadata.get("file_type", ""),
                    "file_size": metadata.get("file_size", 0),
                    "total_chunks": 0,
                    "created_at": row.get("created_at", ""),
                }
            documents[filename]["total_chunks"] += 1

        return {
            "documents": list(documents.values()),
            "total_documents": len(documents),
        }

    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/documents")
async def delete_document(filename: str):
    """Delete all chunks of a document by filename (passed as query param)."""
    try:
        result = (
            supabase.table("documents")
            .delete()
            .filter("metadata->>filename", "eq", filename)
            .execute()
        )

        deleted_count = len(result.data) if result.data else 0

        if deleted_count == 0:
            raise HTTPException(status_code=404, detail=f"Documento '{filename}' no encontrado")

        return {
            "message": f"Documento '{filename}' eliminado",
            "deleted_chunks": deleted_count,
        }

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
