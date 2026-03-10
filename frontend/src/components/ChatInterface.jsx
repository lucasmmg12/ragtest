import { useState, useRef, useEffect } from 'react';
import { Send, Sparkles } from 'lucide-react';
import MessageBubble from './MessageBubble';

export default function ChatInterface({
    messages,
    onSendMessage,
    isLoading,
    hasDocuments,
}) {
    const [input, setInput] = useState('');
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    // Auto-scroll to bottom
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isLoading]);

    // Focus input on mount
    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;
        onSendMessage(input.trim());
        setInput('');
    };

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                position: 'relative',
                zIndex: 1,
            }}
        >
            {/* Messages Area */}
            <div
                style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '24px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 20,
                }}
            >
                {messages.length === 0 ? (
                    <div
                        style={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 16,
                            opacity: 0.7,
                        }}
                    >
                        <div
                            style={{
                                width: 64,
                                height: 64,
                                borderRadius: 20,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: 'rgba(0, 255, 136, 0.08)',
                                border: '1px solid rgba(0, 255, 136, 0.15)',
                            }}
                        >
                            <Sparkles size={28} color="#00FF88" />
                        </div>
                        <h2 className="heading-lg" style={{ textAlign: 'center' }}>
                            RAG Assistant
                        </h2>
                        <p
                            className="text-body"
                            style={{
                                textAlign: 'center',
                                maxWidth: 400,
                                lineHeight: 1.7,
                            }}
                        >
                            {hasDocuments
                                ? 'Hacé una pregunta sobre tus documentos. Las respuestas se basan únicamente en la información cargada.'
                                : 'Subí documentos primero para empezar a hacer preguntas. Soporta PDF, Word, Excel, CSV y más.'}
                        </p>
                    </div>
                ) : (
                    messages.map((msg, i) => (
                        <MessageBubble key={i} message={msg} />
                    ))
                )}

                {/* Loading indicator */}
                {isLoading && (
                    <div
                        className="animate-fade-in"
                        style={{
                            display: 'flex',
                            gap: 12,
                            maxWidth: 880,
                            margin: '0 auto',
                            width: '100%',
                        }}
                    >
                        <div
                            style={{
                                width: 36,
                                height: 36,
                                borderRadius: 10,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: 'rgba(0, 209, 255, 0.12)',
                                border: '1px solid rgba(0, 209, 255, 0.2)',
                                flexShrink: 0,
                            }}
                        >
                            <Sparkles size={18} color="#00D1FF" />
                        </div>
                        <div
                            className="glass-static"
                            style={{
                                padding: '14px 18px',
                                borderRadius: '4px 16px 16px 16px',
                            }}
                        >
                            <div className="typing-indicator">
                                <span></span>
                                <span></span>
                                <span></span>
                            </div>
                            <p className="text-small" style={{ marginTop: 6, fontSize: 11 }}>
                                Analizando con HyDE + Multi-Query + Hybrid Search...
                            </p>
                        </div>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div
                style={{
                    padding: '16px 20px 20px',
                    borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                }}
            >
                <form
                    onSubmit={handleSubmit}
                    style={{
                        display: 'flex',
                        gap: 10,
                        maxWidth: 880,
                        margin: '0 auto',
                    }}
                >
                    <input
                        ref={inputRef}
                        type="text"
                        className="input-field"
                        placeholder={
                            hasDocuments
                                ? 'Preguntá algo sobre tus documentos...'
                                : 'Subí documentos primero para empezar...'
                        }
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        disabled={isLoading}
                        style={{ flex: 1 }}
                    />
                    <button
                        type="submit"
                        className="btn-primary"
                        disabled={!input.trim() || isLoading}
                        style={{
                            padding: '10px 18px',
                            borderRadius: 12,
                        }}
                    >
                        <Send size={18} />
                    </button>
                </form>
                <p
                    className="text-small"
                    style={{
                        textAlign: 'center',
                        marginTop: 8,
                        maxWidth: 880,
                        margin: '8px auto 0',
                    }}
                >
                    Las respuestas se generan exclusivamente a partir de los documentos cargados.
                </p>
            </div>
        </div>
    );
}
