import { useState, useEffect } from 'react';
import {
    MessageSquarePlus,
    MessageCircle,
    Trash2,
    Database,
    Clock,
} from 'lucide-react';

export default function Sidebar({
    conversations,
    activeConversationId,
    onSelectConversation,
    onNewConversation,
    onDeleteConversation,
    documentCount,
}) {
    const formatDate = (dateStr) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diff = now - date;
        const mins = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (mins < 1) return 'Ahora';
        if (mins < 60) return `${mins}m`;
        if (hours < 24) return `${hours}h`;
        if (days < 7) return `${days}d`;
        return date.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
    };

    return (
        <div
            style={{
                width: 280,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                borderRight: '1px solid rgba(255, 255, 255, 0.06)',
                background: 'rgba(0, 0, 0, 0.4)',
                position: 'relative',
                zIndex: 1,
            }}
        >
            {/* Header */}
            <div
                style={{
                    padding: '20px 16px 12px',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                    <div
                        style={{
                            width: 32,
                            height: 32,
                            borderRadius: 10,
                            background: 'rgba(0, 255, 136, 0.1)',
                            border: '1px solid rgba(0, 255, 136, 0.2)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Database size={16} color="#00FF88" />
                    </div>
                    <div>
                        <h1
                            style={{
                                fontWeight: 800,
                                fontSize: 16,
                                color: '#fff',
                                letterSpacing: '-0.01em',
                                lineHeight: 1.2,
                            }}
                        >
                            RAG System
                        </h1>
                        <span className="text-small">{documentCount} docs cargados</span>
                    </div>
                </div>

                <button
                    className="btn-primary"
                    onClick={onNewConversation}
                    style={{
                        width: '100%',
                        padding: '10px 16px',
                        borderRadius: 10,
                        fontSize: 13,
                    }}
                >
                    <MessageSquarePlus size={16} />
                    Nueva Conversación
                </button>
            </div>

            {/* Conversations List */}
            <div
                style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '8px',
                }}
            >
                {conversations.length === 0 ? (
                    <div
                        style={{
                            padding: '32px 16px',
                            textAlign: 'center',
                        }}
                    >
                        <MessageCircle
                            size={28}
                            color="#6B7280"
                            style={{ margin: '0 auto 12px', display: 'block' }}
                        />
                        <p className="text-small" style={{ lineHeight: 1.5 }}>
                            No hay conversaciones aún. Empezá una nueva para consultar tus documentos.
                        </p>
                    </div>
                ) : (
                    conversations.map((conv) => {
                        const isActive = conv.id === activeConversationId;
                        return (
                            <div
                                key={conv.id}
                                onClick={() => onSelectConversation(conv.id)}
                                className="animate-slide-in"
                                style={{
                                    padding: '10px 12px',
                                    borderRadius: 10,
                                    cursor: 'pointer',
                                    marginBottom: 4,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    transition: 'all 200ms cubic-bezier(0.4, 0, 0.2, 1)',
                                    background: isActive
                                        ? 'rgba(0, 255, 136, 0.08)'
                                        : 'transparent',
                                    border: isActive
                                        ? '1px solid rgba(0, 255, 136, 0.15)'
                                        : '1px solid transparent',
                                }}
                                onMouseEnter={(e) => {
                                    if (!isActive)
                                        e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                                }}
                                onMouseLeave={(e) => {
                                    if (!isActive)
                                        e.currentTarget.style.background = 'transparent';
                                }}
                            >
                                <MessageCircle
                                    size={15}
                                    color={isActive ? '#00FF88' : '#6B7280'}
                                    style={{ flexShrink: 0 }}
                                />
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <p
                                        style={{
                                            fontSize: 13,
                                            fontWeight: isActive ? 600 : 500,
                                            color: isActive ? '#fff' : '#9CA3AF',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            lineHeight: 1.3,
                                        }}
                                    >
                                        {conv.title}
                                    </p>
                                    <span
                                        className="text-small"
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 3,
                                            marginTop: 2,
                                        }}
                                    >
                                        <Clock size={10} />
                                        {formatDate(conv.updated_at)}
                                    </span>
                                </div>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteConversation(conv.id);
                                    }}
                                    title="Eliminar"
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        cursor: 'pointer',
                                        padding: 4,
                                        borderRadius: 6,
                                        display: 'flex',
                                        alignItems: 'center',
                                        opacity: 0.4,
                                        transition: 'opacity 200ms',
                                    }}
                                    onMouseEnter={(e) => (e.currentTarget.style.opacity = 1)}
                                    onMouseLeave={(e) => (e.currentTarget.style.opacity = 0.4)}
                                >
                                    <Trash2 size={14} color="#FF3131" />
                                </button>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}
