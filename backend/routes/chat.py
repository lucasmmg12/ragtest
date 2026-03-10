"""
Chat routes V2 - RAG chat with pipeline metadata.
"""
import traceback
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from config import supabase
from services.rag import generate_rag_response

router = APIRouter(tags=["chat"])


class ChatRequest(BaseModel):
    question: str
    conversation_id: str | None = None


@router.post("/chat")
async def chat(request: ChatRequest):
    """Process a RAG V2 chat request with full pipeline."""
    try:
        conversation_id = request.conversation_id
        conversation_history = []

        # Create or fetch conversation
        if not conversation_id:
            result = supabase.table("conversations").insert({
                "title": request.question[:80],
            }).execute()
            conversation_id = result.data[0]["id"]
        else:
            # Verify conversation still exists (may have been deleted after migration)
            conv_check = (
                supabase.table("conversations")
                .select("id")
                .eq("id", conversation_id)
                .execute()
            )
            if not conv_check.data:
                # Conversation no longer exists, create a new one
                result = supabase.table("conversations").insert({
                    "title": request.question[:80],
                }).execute()
                conversation_id = result.data[0]["id"]
            else:
                messages_result = (
                    supabase.table("messages")
                    .select("role, content")
                    .eq("conversation_id", conversation_id)
                    .order("created_at", desc=False)
                    .execute()
                )
                conversation_history = messages_result.data or []

        # Save user message
        supabase.table("messages").insert({
            "conversation_id": conversation_id,
            "role": "user",
            "content": request.question,
        }).execute()

        # Generate RAG V2 response
        rag_result = await generate_rag_response(
            question=request.question,
            conversation_history=conversation_history,
        )

        # Save assistant message
        supabase.table("messages").insert({
            "conversation_id": conversation_id,
            "role": "assistant",
            "content": rag_result["answer"],
            "sources": rag_result["sources"],
        }).execute()

        return {
            "answer": rag_result["answer"],
            "sources": rag_result["sources"],
            "documents_found": rag_result["documents_found"],
            "model": rag_result["model"],
            "conversation_id": conversation_id,
            "pipeline": rag_result.get("pipeline", {}),
        }

    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/conversations")
async def list_conversations():
    """List all conversations, most recent first."""
    try:
        result = (
            supabase.table("conversations")
            .select("*")
            .order("updated_at", desc=True)
            .limit(50)
            .execute()
        )
        return {"conversations": result.data or []}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/conversations/{conversation_id}/messages")
async def get_conversation_messages(conversation_id: str):
    """Get all messages for a specific conversation."""
    try:
        result = (
            supabase.table("messages")
            .select("*")
            .eq("conversation_id", conversation_id)
            .order("created_at", desc=False)
            .execute()
        )
        return {"messages": result.data or []}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/conversations/{conversation_id}")
async def delete_conversation(conversation_id: str):
    """Delete a conversation and all its messages."""
    try:
        supabase.table("conversations").delete().eq("id", conversation_id).execute()
        return {"message": "Conversación eliminada"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
