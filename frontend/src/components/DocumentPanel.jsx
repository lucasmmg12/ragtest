import { useState, useRef } from 'react';
import {
    Upload,
    FileText,
    FileSpreadsheet,
    File,
    Trash2,
    CheckCircle,
    AlertCircle,
    Loader2,
    X,
    ChevronRight,
    FolderOpen,
} from 'lucide-react';

const FILE_ICONS = {
    '.pdf': FileText,
    '.docx': FileText,
    '.xlsx': FileSpreadsheet,
    '.xls': FileSpreadsheet,
    '.csv': FileSpreadsheet,
    '.txt': File,
    '.md': File,
    '.json': File,
    '.xml': File,
    '.html': File,
};

function getFileIcon(filename) {
    const ext = '.' + filename.split('.').pop().toLowerCase();
    const Icon = FILE_ICONS[ext] || File;
    return Icon;
}

function formatFileSize(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
}

export default function DocumentPanel({
    documents,
    onUpload,
    onDelete,
    isOpen,
    onToggle,
}) {
    const [dragOver, setDragOver] = useState(false);
    const [uploading, setUploading] = useState([]);
    const fileInputRef = useRef(null);

    const handleFiles = async (files) => {
        const fileArray = Array.from(files);

        for (const file of fileArray) {
            const uploadState = {
                name: file.name,
                status: 'uploading',
            };

            setUploading((prev) => [...prev, uploadState]);

            try {
                await onUpload(file);
                setUploading((prev) =>
                    prev.map((u) =>
                        u.name === file.name ? { ...u, status: 'success' } : u
                    )
                );
            } catch (err) {
                setUploading((prev) =>
                    prev.map((u) =>
                        u.name === file.name
                            ? { ...u, status: 'error', error: err.message }
                            : u
                    )
                );
            }
        }

        // Clear completed uploads after 3 seconds
        setTimeout(() => {
            setUploading((prev) => prev.filter((u) => u.status === 'uploading'));
        }, 3000);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setDragOver(true);
    };

    const handleDragLeave = () => setDragOver(false);

    if (!isOpen) {
        return (
            <button
                onClick={onToggle}
                title="Documentos"
                style={{
                    position: 'absolute',
                    right: 0,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'rgba(0, 0, 0, 0.6)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRight: 'none',
                    borderRadius: '10px 0 0 10px',
                    padding: '12px 8px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    transition: 'all 200ms',
                    zIndex: 10,
                }}
                onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(0, 255, 136, 0.1)';
                    e.currentTarget.style.borderColor = 'rgba(0, 255, 136, 0.3)';
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.6)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                }}
            >
                <FolderOpen size={18} color="#00FF88" />
                <span
                    style={{
                        writingMode: 'vertical-rl',
                        fontSize: 11,
                        color: '#9CA3AF',
                        fontWeight: 600,
                    }}
                >
                    DOCS
                </span>
            </button>
        );
    }

    return (
        <div
            style={{
                width: 320,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                borderLeft: '1px solid rgba(255, 255, 255, 0.06)',
                background: 'rgba(0, 0, 0, 0.4)',
                position: 'relative',
                zIndex: 1,
            }}
        >
            {/* Header */}
            <div
                style={{
                    padding: '16px',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FolderOpen size={18} color="#00FF88" />
                    <h2 className="heading-md" style={{ fontSize: 15 }}>
                        Documentos
                    </h2>
                    <span className="badge badge-neon">{documents.length}</span>
                </div>
                <button className="btn-icon" onClick={onToggle} style={{ width: 32, height: 32 }}>
                    <X size={16} />
                </button>
            </div>

            {/* Upload Zone */}
            <div style={{ padding: '12px 16px' }}>
                <div
                    className={`drop-zone ${dragOver ? 'drag-over' : ''}`}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onClick={() => fileInputRef.current?.click()}
                    style={{ padding: '20px 16px' }}
                >
                    <Upload
                        size={24}
                        color={dragOver ? '#00FF88' : '#6B7280'}
                        style={{ margin: '0 auto 8px', display: 'block' }}
                    />
                    <p style={{ fontSize: 13, color: '#9CA3AF', marginBottom: 4 }}>
                        Arrastrá archivos o <span style={{ color: '#00FF88', fontWeight: 600 }}>hacé click</span>
                    </p>
                    <p className="text-small">PDF, Word, Excel, CSV, TXT</p>
                </div>
                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md,.json,.xml,.html,.htm"
                    onChange={(e) => {
                        if (e.target.files.length) handleFiles(e.target.files);
                        e.target.value = '';
                    }}
                    style={{ display: 'none' }}
                />
            </div>

            {/* Upload Status */}
            {uploading.length > 0 && (
                <div style={{ padding: '0 16px 8px' }}>
                    {uploading.map((u, i) => (
                        <div
                            key={i}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                padding: '8px 10px',
                                borderRadius: 8,
                                marginBottom: 4,
                                background:
                                    u.status === 'success'
                                        ? 'rgba(0, 255, 136, 0.06)'
                                        : u.status === 'error'
                                            ? 'rgba(255, 49, 49, 0.06)'
                                            : 'rgba(255, 255, 255, 0.03)',
                                border: `1px solid ${u.status === 'success'
                                        ? 'rgba(0, 255, 136, 0.15)'
                                        : u.status === 'error'
                                            ? 'rgba(255, 49, 49, 0.15)'
                                            : 'rgba(255, 255, 255, 0.06)'
                                    }`,
                            }}
                        >
                            {u.status === 'uploading' && (
                                <Loader2 size={14} color="#00D1FF" className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
                            )}
                            {u.status === 'success' && <CheckCircle size={14} color="#00FF88" />}
                            {u.status === 'error' && <AlertCircle size={14} color="#FF3131" />}
                            <span
                                style={{
                                    flex: 1,
                                    fontSize: 12,
                                    color: '#9CA3AF',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                }}
                            >
                                {u.name}
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {/* Documents List */}
            <div
                style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '4px 12px 12px',
                }}
            >
                {documents.length === 0 ? (
                    <div style={{ padding: '24px 16px', textAlign: 'center' }}>
                        <p className="text-small" style={{ lineHeight: 1.5 }}>
                            No hay documentos cargados. Subí archivos para empezar a consultar.
                        </p>
                    </div>
                ) : (
                    documents.map((doc, i) => {
                        const Icon = getFileIcon(doc.filename);
                        return (
                            <div
                                key={i}
                                className="glass"
                                style={{
                                    padding: '10px 12px',
                                    marginBottom: 6,
                                    borderRadius: 10,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    cursor: 'default',
                                }}
                            >
                                <Icon size={18} color="#00D1FF" style={{ flexShrink: 0 }} />
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <p
                                        style={{
                                            fontSize: 13,
                                            fontWeight: 500,
                                            color: '#E5E7EB',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                        }}
                                    >
                                        {doc.filename}
                                    </p>
                                    <div
                                        style={{
                                            display: 'flex',
                                            gap: 8,
                                            marginTop: 2,
                                        }}
                                    >
                                        <span className="text-small">
                                            {doc.total_chunks} chunks
                                        </span>
                                        {doc.file_size > 0 && (
                                            <span className="text-small">
                                                {formatFileSize(doc.file_size)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <button
                                    onClick={() => onDelete(doc.filename)}
                                    title={`Eliminar ${doc.filename}`}
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        cursor: 'pointer',
                                        padding: 4,
                                        borderRadius: 6,
                                        display: 'flex',
                                        opacity: 0.4,
                                        transition: 'opacity 200ms',
                                        flexShrink: 0,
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
