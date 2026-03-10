import ReactMarkdown from 'react-markdown';
import { FileText, Bot, User, Zap } from 'lucide-react';

export default function MessageBubble({ message }) {
    const isUser = message.role === 'user';

    return (
        <div
            className="animate-fade-in"
            style={{
                display: 'flex',
                gap: '12px',
                alignItems: 'flex-start',
                flexDirection: isUser ? 'row-reverse' : 'row',
                maxWidth: '880px',
                margin: '0 auto',
                width: '100%',
            }}
        >
            {/* Avatar */}
            <div
                style={{
                    flexShrink: 0,
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isUser ? 'rgba(0, 255, 136, 0.12)' : 'rgba(0, 209, 255, 0.12)',
                    border: `1px solid ${isUser ? 'rgba(0, 255, 136, 0.2)' : 'rgba(0, 209, 255, 0.2)'}`,
                }}
            >
                {isUser ? (
                    <User size={18} color="#00FF88" />
                ) : (
                    <Bot size={18} color="#00D1FF" />
                )}
            </div>

            {/* Message Content */}
            <div style={{ flex: 1, maxWidth: 'calc(100% - 50px)' }}>
                <div
                    className="glass-static"
                    style={{
                        padding: '14px 18px',
                        borderRadius: isUser ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
                        background: isUser
                            ? 'rgba(0, 255, 136, 0.06)'
                            : 'rgba(255, 255, 255, 0.03)',
                        borderColor: isUser
                            ? 'rgba(0, 255, 136, 0.12)'
                            : 'rgba(255, 255, 255, 0.08)',
                    }}
                >
                    {isUser ? (
                        <p style={{ color: '#E5E7EB', fontSize: 14, lineHeight: 1.65, margin: 0 }}>
                            {message.content}
                        </p>
                    ) : (
                        <div className="markdown-body">
                            <ReactMarkdown>{message.content}</ReactMarkdown>
                        </div>
                    )}
                </div>

                {/* Sources */}
                {!isUser && message.sources && message.sources.length > 0 && (
                    <div style={{ marginTop: 8, paddingLeft: 4 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {message.sources.map((source, i) => (
                                <span key={i} className="badge badge-info" style={{ fontSize: 10, gap: 3 }}>
                                    <FileText size={10} />
                                    {source.filename}
                                    {source.chunks_used > 1 && ` (${source.chunks_used} fragmentos)`}
                                </span>
                            ))}
                        </div>
                    </div>
                )}

                {/* Pipeline info */}
                {!isUser && message.pipeline && (
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            marginTop: 6,
                            paddingLeft: 4,
                        }}
                    >
                        <Zap size={10} color="#6B7280" />
                        <span className="text-small" style={{ fontSize: 10 }}>
                            HyDE + {message.pipeline.multi_queries || 0} queries •{' '}
                            {message.pipeline.unique_results || 0} docs encontrados •{' '}
                            {message.pipeline.reranked_kept || 0} usados
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
}
