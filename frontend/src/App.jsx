import { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import ChatInterface from './components/ChatInterface';
import DocumentPanel from './components/DocumentPanel';
import {
  sendChatMessage,
  uploadDocument,
  listDocuments,
  deleteDocument,
  listConversations,
  getConversationMessages,
  deleteConversation,
} from './api/client';

export default function App() {
  // State
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [docPanelOpen, setDocPanelOpen] = useState(true);

  // Load conversations and documents on mount
  useEffect(() => {
    loadConversations();
    loadDocuments();
  }, []);

  const loadConversations = async () => {
    try {
      const data = await listConversations();
      setConversations(data.conversations || []);
    } catch (err) {
      console.error('Error loading conversations:', err);
    }
  };

  const loadDocuments = async () => {
    try {
      const data = await listDocuments();
      setDocuments(data.documents || []);
    } catch (err) {
      console.error('Error loading documents:', err);
    }
  };

  const loadMessages = async (conversationId) => {
    try {
      const data = await getConversationMessages(conversationId);
      setMessages(data.messages || []);
    } catch (err) {
      console.error('Error loading messages:', err);
    }
  };

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setMessages([]);
  };

  const handleSelectConversation = async (id) => {
    setActiveConversationId(id);
    await loadMessages(id);
  };

  const handleDeleteConversation = async (id) => {
    try {
      await deleteConversation(id);
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
      await loadConversations();
    } catch (err) {
      console.error('Error deleting conversation:', err);
    }
  };

  const handleSendMessage = async (question) => {
    // Optimistically add user message
    const userMessage = { role: 'user', content: question };
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await sendChatMessage(question, activeConversationId);

      // Update conversation ID if new
      if (!activeConversationId) {
        setActiveConversationId(response.conversation_id);
      }

      // Add assistant message
      const assistantMessage = {
        role: 'assistant',
        content: response.answer,
        sources: response.sources,
        pipeline: response.pipeline || null,
      };
      setMessages((prev) => [...prev, assistantMessage]);

      // Refresh conversations list
      await loadConversations();
    } catch (err) {
      // Add error message
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `❌ Error: ${err.message}. Verificá que el backend esté corriendo y que haya documentos cargados.`,
          sources: [],
        },
      ]);
      console.error('Error sending message:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUploadDocument = async (file) => {
    await uploadDocument(file);
    await loadDocuments();
  };

  const handleDeleteDocument = async (filename) => {
    try {
      await deleteDocument(filename);
      await loadDocuments();
    } catch (err) {
      console.error('Error deleting document:', err);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
      }}
    >
      {/* Sidebar */}
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        documentCount={documents.length}
      />

      {/* Main Chat Area */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <ChatInterface
          messages={messages}
          onSendMessage={handleSendMessage}
          isLoading={isLoading}
          hasDocuments={documents.length > 0}
        />
      </div>

      {/* Document Panel */}
      <DocumentPanel
        documents={documents}
        onUpload={handleUploadDocument}
        onDelete={handleDeleteDocument}
        isOpen={docPanelOpen}
        onToggle={() => setDocPanelOpen(!docPanelOpen)}
      />
    </div>
  );
}
