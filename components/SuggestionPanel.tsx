import React from 'react';
import { Lightbulb, X, Check, DollarSign, Cable } from 'lucide-react';
import { InfrastructureSuggestion } from '../hooks/useInfrastructureSuggestions';
import { INFRASTRUCTURE_SPECS } from '../constants';

interface SuggestionPanelProps {
    suggestions: InfrastructureSuggestion[];
    onApply: (suggestion: InfrastructureSuggestion) => void;
    onDismiss: (suggestionId: string) => void;
}

const SuggestionPanel: React.FC<SuggestionPanelProps> = ({ suggestions, onApply, onDismiss }) => {
    if (suggestions.length === 0) return null;

    return (
        <div className="absolute top-4 right-4 w-80 glass-panel border border-yellow-500/30 shadow-2xl z-50">
            {/* Header */}
            <div className="p-3 border-b border-yellow-500/20 bg-yellow-500/10">
                <div className="flex items-center gap-2">
                    <Lightbulb className="w-5 h-5 text-yellow-400" />
                    <h3 className="font-bold text-yellow-100">Sugestões de Infraestrutura</h3>
                </div>
                <p className="text-xs text-yellow-200/70 mt-1">
                    {suggestions.length} sugestão{suggestions.length > 1 ? 'ões' : ''} detectada{suggestions.length > 1 ? 's' : ''}
                </p>
            </div>

            {/* Suggestions List */}
            <div className="max-h-96 overflow-y-auto custom-scrollbar">
                {suggestions.map((suggestion) => {
                    const spec = INFRASTRUCTURE_SPECS[suggestion.type];

                    return (
                        <div
                            key={suggestion.id}
                            className="p-3 border-b border-white/5 hover:bg-white/5 transition-colors"
                        >
                            {/* Type & Reason */}
                            <div className="flex items-start justify-between mb-2">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <div
                                            className="w-3 h-3 rounded"
                                            style={{ backgroundColor: spec?.color || '#666' }}
                                        />
                                        <span className="font-semibold text-sm text-white">
                                            {spec?.label || suggestion.type}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-300 flex items-center gap-1">
                                        <Cable className="w-3 h-3" />
                                        {suggestion.reason}
                                    </p>
                                </div>
                            </div>

                            {/* Stats */}
                            <div className="grid grid-cols-2 gap-2 mb-3">
                                <div className="bg-slate-800/50 rounded px-2 py-1">
                                    <div className="text-[10px] text-slate-400">Cabos</div>
                                    <div className="text-sm font-bold text-white">{suggestion.cableCount}</div>
                                </div>
                                <div className="bg-slate-800/50 rounded px-2 py-1">
                                    <div className="text-[10px] text-slate-400">Custo Est.</div>
                                    <div className="text-sm font-bold text-emerald-400 flex items-center gap-1">
                                        <DollarSign className="w-3 h-3" />
                                        {suggestion.estimatedCost.toFixed(0)}
                                    </div>
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="flex gap-2">
                                <button
                                    onClick={() => onApply(suggestion)}
                                    className="flex-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold transition-colors flex items-center justify-center gap-1"
                                >
                                    <Check className="w-3 h-3" />
                                    Aplicar
                                </button>
                                <button
                                    onClick={() => onDismiss(suggestion.id)}
                                    className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded text-xs transition-colors"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default SuggestionPanel;
