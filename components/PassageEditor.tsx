import React, { useState } from 'react';
import { Wall, WallPassage } from '../types';
import { BrickWall, Plus, Trash2, Settings, AlertTriangle, ArrowRight } from 'lucide-react';
import { WALL_PASSAGE_TYPES, WallPassageTypeKey } from '../utils/wallPassages';

interface PassageEditorProps {
    wall: Wall;
    onUpdate: (updates: Partial<Wall>) => void;
}

export const PassageEditor: React.FC<PassageEditorProps> = ({ wall, onUpdate }) => {
    const [isAdding, setIsAdding] = useState(false);

    // Default new passage
    const [newPassageType, setNewPassageType] = useState<WallPassageTypeKey>('CONDUIT_3_4');

    // Configurações da parede
    const handleTogglePerforation = (allowed: boolean) => {
        onUpdate({
            allowPerforation: allowed
        });
    };

    const handlePerforationCostChange = (cost: number) => {
        onUpdate({
            perforationCost: cost
        });
    };

    // Gerenciamento de passagens
    const handleAddPassage = () => {
        const typeDef = WALL_PASSAGE_TYPES[newPassageType];
        if (!typeDef) return;

        const newPassage: WallPassage = {
            id: crypto.randomUUID(),
            wallId: wall.id,
            type: typeDef.type as any,
            size: typeDef.width * 1000, // mm
            width: typeDef.width,
            height: typeDef.height,
            capacity: typeDef.capacity,
            usedCapacity: 0,
            position: 0.5, // Default to middle
            routingCost: typeDef.routingCost,
            cables: []
        };

        const currentPassages = wall.passages || [];
        onUpdate({ passages: [...currentPassages, newPassage] });
        setIsAdding(false);
    };

    const handleRemovePassage = (id: string) => {
        const currentPassages = wall.passages || [];
        onUpdate({ passages: currentPassages.filter(p => p.id !== id) });
    };

    const handleUpdatePassage = (id: string, updates: Partial<WallPassage>) => {
        const currentPassages = wall.passages || [];
        onUpdate({
            passages: currentPassages.map(p => p.id === id ? { ...p, ...updates } : p)
        });
    };

    const passages = wall.passages || [];

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center gap-2 text-slate-400 text-xs font-medium uppercase tracking-wider">
                <BrickWall className="w-3.5 h-3.5" />
                Passagens Técnicas
            </div>

            {/* Global Wall Settings */}
            <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                    <label className="text-xs text-slate-300">Permitir Perfuração</label>
                    <input
                        type="checkbox"
                        checked={wall.allowPerforation ?? true}
                        onChange={(e) => handleTogglePerforation(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-700 text-blue-600 focus:ring-blue-500 bg-slate-800"
                    />
                </div>

                {(wall.allowPerforation ?? true) && (
                    <div className="flex items-center justify-between">
                        <label className="text-xs text-slate-400 flex items-center gap-1">
                            Custo de Roteamento
                            <span className="text-[10px] bg-slate-800 px-1 py-0.5 rounded text-slate-500">Mult.</span>
                        </label>
                        <input
                            type="number"
                            min="1"
                            step="0.1"
                            value={wall.perforationCost ?? 2.0}
                            onChange={(e) => handlePerforationCostChange(parseFloat(e.target.value))}
                            className="w-16 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-right text-slate-200"
                        />
                    </div>
                )}
            </div>

            {/* Passages List */}
            <div className="space-y-2">
                {passages.map(passage => (
                    <div key={passage.id} className="bg-slate-900 p-3 rounded-lg border border-slate-800 group hover:border-slate-700 transition-all">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                                <div className={`w-2 h-2 rounded-full ${passage.cables.length >= (passage.capacity || 0) ? 'bg-red-500' : 'bg-emerald-500'}`} />
                                <span className="text-xs font-semibold text-slate-200">
                                    {passage.type === 'conduit' ? 'Eletroduto' : passage.type === 'cable-tray' ? 'Eletrocalha' : 'Abertura'}
                                </span>
                            </div>
                            <button
                                onClick={() => handleRemovePassage(passage.id)}
                                className="text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-500">
                            <div className="flex flex-col gap-1">
                                <span>Capacidade</span>
                                <div className="flex items-center gap-1 text-slate-300">
                                    {passage.cables.length} / {passage.capacity || '∞'} cabos
                                    {passage.capacity && passage.cables.length > passage.capacity && (
                                        <div className="group/warning relative">
                                            <AlertTriangle className="w-3 h-3 text-red-500 animate-pulse" />
                                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 px-2 py-1 bg-red-500/90 text-white text-[10px] rounded whitespace-nowrap opacity-0 group-hover/warning:opacity-100 transition-opacity pointer-events-none">
                                                Capacidade excedida!
                                            </div>
                                        </div>
                                    )}
                                    <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full ${passage.cables.length > (passage.capacity || 0) ? 'bg-red-500' : 'bg-blue-500'}`}
                                            style={{ width: `${Math.min(100, (passage.cables.length / (passage.capacity || 1)) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="flex flex-col gap-1">
                                <span>Posição</span>
                                <div className="flex items-center gap-1">
                                    <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.01"
                                        value={passage.position}
                                        onChange={(e) => handleUpdatePassage(passage.id, { position: parseFloat(e.target.value) })}
                                        className="w-12 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                                    />
                                    <span className="text-slate-300">{Math.round(passage.position * 100)}%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}

                {passages.length === 0 && (
                    <div className="text-center py-4 text-xs text-slate-600 border border-dashed border-slate-800 rounded-lg">
                        Nenhuma passagem configurada
                    </div>
                )}
            </div>

            {/* Add New Button */}
            {isAdding ? (
                <div className="bg-slate-900 p-3 rounded-lg border border-blue-500/30 animate-in fade-in zoom-in-95">
                    <div className="space-y-3">
                        <div className="text-xs font-semibold text-blue-400">Nova Passagem</div>

                        <select
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-blue-500 outline-none"
                            onChange={(e) => {
                                setNewPassageType(e.target.value as WallPassageTypeKey);
                            }}
                            value={newPassageType}
                        >
                            {Object.entries(WALL_PASSAGE_TYPES).map(([key, def]) => (
                                <option key={key} value={key}>{def.label}</option>
                            ))}
                        </select>

                        <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-500">
                            <div>
                                Capacidade: <span className="text-slate-300">{WALL_PASSAGE_TYPES[newPassageType].capacity} cabos</span>
                            </div>
                            <div>
                                Custo: <span className="text-slate-300">{WALL_PASSAGE_TYPES[newPassageType].routingCost}x</span>
                            </div>
                        </div>

                        <div className="flex gap-2 pt-2">
                            <button
                                onClick={handleAddPassage}
                                className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-1.5 rounded-md text-xs font-medium transition-colors"
                            >
                                Adicionar
                            </button>
                            <button
                                onClick={() => setIsAdding(false)}
                                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-1.5 rounded-md text-xs font-medium transition-colors"
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <button
                    onClick={() => setIsAdding(true)}
                    className="w-full py-2 border border-dashed border-slate-700 hover:border-blue-500/50 hover:bg-blue-500/5 text-slate-500 hover:text-blue-400 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-2"
                >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar Passagem
                </button>
            )}
        </div>
    );
};

export default PassageEditor;
