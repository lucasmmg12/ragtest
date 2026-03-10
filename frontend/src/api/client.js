const API_BASE = '/api';

export async function sendChatMessage(question, conversationId = null) {
    const response = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, conversation_id: conversationId }),
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.detail || 'Error al enviar el mensaje');
    }

    return response.json();
}

export async function uploadDocument(file, onProgress = null) {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.detail || 'Error al subir el documento');
    }

    return response.json();
}

export async function listDocuments() {
    const response = await fetch(`${API_BASE}/documents`);
    if (!response.ok) throw new Error('Error al obtener documentos');
    return response.json();
}

export async function deleteDocument(filename) {
    const response = await fetch(`${API_BASE}/documents?filename=${encodeURIComponent(filename)}`, {
        method: 'DELETE',
    });
    if (!response.ok) throw new Error('Error al eliminar documento');
    return response.json();
}

export async function listConversations() {
    const response = await fetch(`${API_BASE}/conversations`);
    if (!response.ok) throw new Error('Error al obtener conversaciones');
    return response.json();
}

export async function getConversationMessages(conversationId) {
    const response = await fetch(`${API_BASE}/conversations/${conversationId}/messages`);
    if (!response.ok) throw new Error('Error al obtener mensajes');
    return response.json();
}

export async function deleteConversation(conversationId) {
    const response = await fetch(`${API_BASE}/conversations/${conversationId}`, {
        method: 'DELETE',
    });
    if (!response.ok) throw new Error('Error al eliminar conversación');
    return response.json();
}
