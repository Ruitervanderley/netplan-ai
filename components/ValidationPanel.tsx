import React, { useMemo } from 'react';
import { AlertCircle, AlertTriangle, Lightbulb, CheckCircle, X, Trash2, ArrowRight } from 'lucide-react';
import { ValidationIssue, getValidationSummary } from '../utils/projectValidation';

interface ValidationPanelProps {
    issues: ValidationIssue[];
    onClose: () => void;
    onSelectIssue: (affectedIds: string[]) => void;
    onFixIssue?: (issue: ValidationIssue) => void;
}

const ValidationPanel: React.FC<ValidationPanelProps> = ({ issues, onClose, onSelectIssue, onFixIssue }) => {
    const summary = useMemo(() => getValidationSummary(issues), [issues]);

    const getIcon = (type: ValidationIssue['type']) => {
        switch (type) {
            case 'error':
                return <AlertCircle className="w-5 h-5 text-red-500" />;
            case 'warning':
                return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
            case 'suggestion':
                return <Lightbulb className="w-5 h-5 text-blue-500" />;
        }
    };

    const getTypeLabel = (type: ValidationIssue['type']) => {
        switch (type) {
            case 'error':
                return 'Erro';
            case 'warning':
                return 'Aviso';
            case 'suggestion':
                return 'Sugestão';
        }
    };

    const getBgColor = (type: ValidationIssue['type']) => {
        switch (type) {
            case 'error':
                return 'bg-red-900/20 border-red-500/30 hover:bg-red-900/30';
            case 'warning':
                return 'bg-yellow-900/20 border-yellow-500/30 hover:bg-yellow-900/30';
            case 'suggestion':
                return 'bg-blue-900/20 border-blue-500/30 hover:bg-blue-900/30';
        }
    };

    if (issues.length === 0) {
        return (
            <div className="fixed right-4 top-20 w-96 bg-slate-900 border-2 border-green-500/50 rounded-xl shadow-2xl z-50 animate-in slide-in-from-right">
                <div className="p-6 text-center">
                    <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                    <h3 className="text-xl font-bold text-white mb-2">✅ Projeto Validado!</h3>
                    <p className="text-slate-400 text-sm">Nenhum problema encontrado</p>
                    <button
                        onClick={onClose}
                        className="mt-4 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
                    >
                        Fechar
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed right-4 top-20 w-96 max-h-[calc(100vh-120px)] bg-slate-900 border-2 border-slate-700 rounded-xl shadow-2xl z-50 flex flex-col animate-in slide-in-from-right">
            {/* Header */}
            <div className="p-4 border-b border-slate-700 flex items-center justify-between bg-gradient-to-r from-slate-800 to-slate-900">
                <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        🔍 Validação do Projeto
                    </h3>
                    <div className="flex gap-3 mt-2 text-xs">
                        {summary.errors > 0 && (
                            <span className="flex items-center gap-1 text-red-400">
                                <AlertCircle className="w-3 h-3" />
                                {summary.errors} {summary.errors === 1 ? 'Erro' : 'Erros'}
                            </span>
                        )}
                        {summary.warnings > 0 && (
                            <span className="flex items-center gap-1 text-yellow-400">
                                <AlertTriangle className="w-3 h-3" />
                                {summary.warnings} {summary.warnings === 1 ? 'Aviso' : 'Avisos'}
                            </span>
                        )}
                        {summary.suggestions > 0 && (
                            <span className="flex items-center gap-1 text-blue-400">
                                <Lightbulb className="w-3 h-3" />
                                {summary.suggestions} {summary.suggestions === 1 ? 'Sugestão' : 'Sugestões'}
                            </span>
                        )}
                    </div>
                </div>
                <button
                    onClick={onClose}
                    className="p-1 hover:bg-slate-700 rounded transition-colors"
                >
                    <X className="w-5 h-5 text-slate-400" />
                </button>
            </div>

            {/* Content List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                {issues.map((issue) => (
                    <div
                        key={issue.id}
                        className={`p-3 rounded-lg border flex gap-3 group relative ${getBgColor(issue.type)} transition-all`}
                    >
                        {/* Status Icon */}
                        <div className="flex-shrink-0 mt-0.5">
                            {getIcon(issue.type)}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-xs font-bold text-slate-400 uppercase">
                                    {getTypeLabel(issue.type)}
                                </span>
                                {issue.severity === 'high' && (
                                    <span className="text-xs px-2 py-0.5 bg-red-500/20 text-red-400 rounded">
                                        Crítico
                                    </span>
                                )}
                            </div>

                            <h4 className="text-sm font-medium text-white break-words">{issue.message}</h4>
                            {issue.description && (
                                <p className="text-xs text-slate-400 mt-1">{issue.description}</p>
                            )}

                            {/* Actions Row */}
                            <div className="flex items-center gap-2 mt-3">
                                {/* LOCATE Button */}
                                <button
                                    onClick={() => onSelectIssue(issue.affectedIds)}
                                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded border border-slate-600 flex items-center gap-1 transition-colors"
                                    title="Localizar no mapa"
                                >
                                    <ArrowRight className="w-3 h-3" />
                                    Localizar
                                </button>

                                {/* Generic Fix Action from Issue */}
                                {issue.fix && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            issue.fix!.action();
                                        }}
                                        className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded transition-colors"
                                    >
                                        {issue.fix.label}
                                    </button>
                                )}

                                {/* DELETE Fix Button */}
                                {issue.fixType === 'DELETE_NODE' && onFixIssue && (
                                    <button
                                        onClick={() => onFixIssue(issue)}
                                        className="px-2 py-1 bg-red-900/40 hover:bg-red-900/60 text-red-300 text-xs rounded border border-red-800/50 flex items-center gap-1 transition-colors ml-auto"
                                        title="Deletar dispositivo"
                                    >
                                        <Trash2 className="w-3 h-3" />
                                        Deletar
                                    </button>
                                )}

                                {/* FIX CABLE TYPE Button */}
                                {issue.fixType === 'FIX_CABLE_TYPE' && onFixIssue && (
                                    <button
                                        onClick={() => onFixIssue(issue)}
                                        className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded shadow-lg flex items-center gap-1 transition-colors ml-auto"
                                    >
                                        <CheckCircle className="w-3 h-3" />
                                        Converter
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-700 bg-slate-800/50">
                <p className="text-xs text-slate-400 text-center">
                    Use "Localizar" para ver onde está o problema.
                </p>
            </div>
        </div>
    );
};

export default ValidationPanel;
