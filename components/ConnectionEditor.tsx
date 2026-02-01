import React, { useState, useEffect } from 'react';
import { X, Trash2, Check, Network, Zap, Video } from 'lucide-react';
import { Connection } from '../types';

interface ConnectionEditorProps {
    connection: Connection | null;
    position: { x: number; y: number } | null;
    onClose: () => void;
    onUpdate: (id: string, updates: Partial<Connection>) => void;
    onDelete: (id: string) => void;
}

export const ConnectionEditor: React.FC<ConnectionEditorProps> = ({
    connection,
    position,
    onClose,
    onUpdate,
    onDelete
}) => {
    // Early return if no connection or position
    if (!connection || !position) return null;

    // State for notes
    const [notes, setNotes] = useState(connection.metadata?.notes || '');

    // Sync state if connection changes
    useEffect(() => {
        setNotes(connection.metadata?.notes || '');
    }, [connection.id, connection.metadata?.notes]);

    const handleSaveNotes = () => {
        if (notes !== connection.metadata?.notes) {
            onUpdate(connection.id, {
                metadata: { ...connection.metadata, notes }
            });
        }
    };

    const types = [
        { id: 'ethernet', label: 'Rede (CAT6)', icon: Network, color: 'text-blue-400', cableType: 'utp' },
        { id: 'fiber', label: 'Fibra Óptica', icon: Zap, color: 'text-cyan-400', cableType: 'fiber' },
        { id: 'coax', label: 'Coaxial (CCTV)', icon: Video, color: 'text-emerald-400', cableType: 'coax' },
    ];

    return (
        <div
            className="fixed z-50 bg-slate-800 rounded-xl shadow-2xl border border-slate-700 w-72 overflow-hidden animate-in fade-in zoom-in-95 duration-200"
            style={{
                left: position.x,
                top: position.y,
                transform: 'translate(-50%, 10px)'
            }}
        >
            {/* Header */}
            <div className="flex items-center justify-between p-3 bg-slate-900/50 border-b border-slate-700">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Editar Conexão</span>
                <button
                    onClick={onClose}
                    className="p-1 text-slate-400 hover:text-white hover:bg-slate-700 rounded-md transition-colors"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>

            <div className="p-3 space-y-4">
                {/* Type Selection */}
                <div className="space-y-2">
                    <label className="text-[10px] uppercase font-bold text-slate-500 block">Tipo de Cabo</label>
                    <div className="grid grid-cols-1 gap-1">
                        {types.map(t => {
                            const isActive = connection.type === t.id;
                            return (
                                <button
                                    key={t.id}
                                    onClick={() => {
                                        onUpdate(connection.id, { type: t.id as any, cableType: t.cableType as any });
                                        // onClose(); // Optional: Keep open to edit notes
                                    }}
                                    className={`w-full flex items-center gap-3 p-2 rounded-lg text-sm font-medium transition-all ${isActive
                                        ? 'bg-blue-600/20 text-blue-200 border border-blue-500/30'
                                        : 'text-slate-400 hover:bg-slate-700/50 hover:text-white'
                                        }`}
                                >
                                    <t.icon className={`w-4 h-4 ${t.color}`} />
                                    {t.label}
                                    {isActive && <Check className="w-4 h-4 ml-auto text-blue-400" />}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Notes Field */}
                <div className="space-y-2">
                    <label className="text-[10px] uppercase font-bold text-slate-500 block">Observações (Metadados)</label>
                    <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        onBlur={handleSaveNotes}
                        className="w-full bg-slate-950/50 border border-slate-700 rounded-lg p-3 text-xs text-slate-200 focus:outline-none focus:border-blue-500/50 min-h-[80px] resize-none placeholder:text-slate-600 focus:ring-1 focus:ring-blue-500/20"
                        placeholder="Adicione detalhes, local de passagem ou tags..."
                    />
                </div>
            </div>

            {/* Footer */}
            <div className="p-2 border-t border-slate-700 bg-slate-900/30">
                <button
                    onClick={() => {
                        onDelete(connection.id);
                        onClose();
                    }}
                    className="w-full flex items-center justify-center gap-2 p-2 text-xs font-bold text-red-400 hover:bg-red-900/20 hover:text-red-300 rounded-lg transition-colors border border-transparent hover:border-red-900/50"
                >
                    <Trash2 className="w-3.5 h-3.5" />
                    Excluir Conexão
                </button>
            </div>
        </div>
    );
};
