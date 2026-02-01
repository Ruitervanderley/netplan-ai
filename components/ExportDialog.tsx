import React, { useState } from 'react';
import { X, FileDown, Printer, LayoutTemplate, Layers } from 'lucide-react';
import { ProjectState } from '../types';
import ExportPreview from './ExportPreview';

interface ExportConfig {
    format: 'pdf' | 'png' | 'jpg';
    title: string;
    client: string;
    author: string;
    scale: 'fit' | '1:50' | '1:100' | '1:200';
    orientation: 'portrait' | 'landscape';
    paperSize: 'a4' | 'a3';
    fieldMode: boolean;
    showTitleBlock: boolean;
    showLegends: boolean;
    exportStyle: 'technical' | 'realistic';
    onlySelected?: boolean;
    layers: {
        nodes: boolean;
        connections: boolean;
        walls: boolean;
        structures: boolean;
        rooms: boolean;
        notes: boolean;
    };
}

interface ExportDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onExport: (config: ExportConfig) => void;
    project: ProjectState;
}

const ExportDialog: React.FC<ExportDialogProps> = ({ isOpen, onClose, onExport, project }) => {
    const [config, setConfig] = useState<ExportConfig>({
        format: 'pdf',
        title: 'Projeto de Segurança',
        client: '',
        author: 'NetPlan AI',
        scale: 'fit',
        orientation: 'landscape',
        paperSize: 'a4',
        fieldMode: false, // Default to false
        exportStyle: 'realistic', // Default to Realistic (Color)
        showTitleBlock: true,
        showLegends: true,
        layers: {
            nodes: true,
            connections: true,
            walls: true,
            structures: true,
            rooms: true,
            notes: true
        },
        onlySelected: project.selectedIds && project.selectedIds.length > 0
    });

    const [isExporting, setIsExporting] = useState(false);

    if (!isOpen) return null;

    const handleExportClick = async () => {
        setIsExporting(true);
        // Submit config with current format selection
        await onExport(config);
        setIsExporting(false);
        onClose();
    };

    const handleExportAs = async (format: 'pdf' | 'png' | 'jpg') => {
        setIsExporting(true);
        await onExport({ ...config, format });
        setIsExporting(false);
        onClose();
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="p-4 border-b border-slate-700 flex items-center justify-between bg-slate-800/50">
                    <div className="flex items-center gap-2">
                        <Printer className="w-5 h-5 text-blue-400" />
                        <h2 className="text-lg font-semibold text-white">Exportação de Planta Profissional</h2>
                    </div>
                    <button onClick={onClose} disabled={isExporting} className="text-slate-400 hover:text-white transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar relative">
                    {isExporting && (
                        <div className="absolute inset-0 z-10 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center flex-col gap-3 animate-in fade-in">
                            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-blue-400 font-medium animate-pulse">Gerando arquivo de alta resolução...</span>
                        </div>
                    )}

                    {/* 1. Informações do Projeto */}
                    <section>
                        <h3 className="text-sm font-medium text-blue-400 mb-3 uppercase tracking-wider flex items-center gap-2">
                            <LayoutTemplate className="w-4 h-4" /> Informações do Bloco de Título
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs text-slate-400">Título do Projeto</label>
                                <input
                                    type="text"
                                    value={config.title}
                                    onChange={e => setConfig({ ...config, title: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none hover:border-slate-600 transition-colors"
                                    placeholder="Ex: Sistema de CFTV - Matriz"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs text-slate-400">Cliente</label>
                                <input
                                    type="text"
                                    value={config.client}
                                    onChange={e => setConfig({ ...config, client: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none hover:border-slate-600 transition-colors"
                                    placeholder="Nome do Cliente / Empresa"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs text-slate-400">Autor / Responsável</label>
                                <input
                                    type="text"
                                    value={config.author}
                                    onChange={e => setConfig({ ...config, author: e.target.value })}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none hover:border-slate-600 transition-colors"
                                />
                            </div>
                        </div>
                    </section>

                    {/* 2. Configuração de Página */}
                    <section>
                        <h3 className="text-sm font-medium text-purple-400 mb-3 uppercase tracking-wider flex items-center gap-2">
                            <FileDown className="w-4 h-4" /> Configuração de Página
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                            <div className="space-y-1">
                                <label className="text-xs text-slate-400">Orientação</label>
                                <div className="flex bg-slate-950 rounded-md p-1 border border-slate-700">
                                    <button
                                        onClick={() => setConfig({ ...config, orientation: 'portrait' })}
                                        className={`flex-1 text-xs py-1.5 rounded ${config.orientation === 'portrait' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
                                    >
                                        Retrato
                                    </button>
                                    <button
                                        onClick={() => setConfig({ ...config, orientation: 'landscape' })}
                                        className={`flex-1 text-xs py-1.5 rounded ${config.orientation === 'landscape' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
                                    >
                                        Paisagem
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs text-slate-400">Tamanho Papel</label>
                                <select
                                    value={config.paperSize}
                                    onChange={e => setConfig({ ...config, paperSize: e.target.value as any })}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
                                >
                                    <option value="a4">A4 (Padrão)</option>
                                    <option value="a3">A3 (Grande)</option>
                                </select>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs text-slate-400">Escala Técnica</label>
                                <select
                                    value={config.scale || 'fit'}
                                    onChange={e => setConfig({ ...config, scale: e.target.value as any })}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500 outline-none"
                                >
                                    <option value="fit">🎯 Ajustar à Página (Recomendado)</option>
                                    <option value="10:1">10:1 (Micro/Detalhe)</option>
                                    <option value="5:1">5:1</option>
                                    <option value="4:1">4:1</option>
                                    <option value="3:1">3:1</option>
                                    <option value="2:1">2:1</option>
                                    <option value="1:1">1:1 (Tamanho Real)</option>
                                    <option value="1:1.5">1:1.5</option>
                                    <option value="1:2">1:2</option>
                                    <option value="1:2.5">1:2.5</option>
                                    <option value="1:3">1:3</option>
                                    <option value="1:4">1:4</option>
                                    <option value="1:5">1:5</option>
                                    <option value="1:10">1:10</option>
                                    <option value="1:20">1:20</option>
                                    <option value="1:25">1:25</option>
                                    <option value="1:50">1:50</option>
                                    <option value="1:75">1:75</option>
                                    <option value="1:100">1:100</option>
                                    <option value="1:125">1:125</option>
                                    <option value="1:150">1:150</option>
                                    <option value="1:200">1:200</option>
                                    <option value="1:250">1:250</option>
                                    <option value="1:500">1:500</option>
                                    <option value="1:750">1:750</option>
                                    <option value="1:1000">1:1000</option>
                                </select>
                                <p className="text-xs text-slate-500 mt-1">💡 "Ajustar à Página" escolhe automaticamente a melhor escala técnica</p>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs text-slate-400">Estilo Visual</label>
                                <div className="flex bg-slate-950 rounded-md p-1 border border-slate-700">
                                    <button
                                        onClick={() => setConfig({ ...config, exportStyle: 'realistic' })}
                                        className={`flex-1 text-xs py-1.5 rounded flex items-center justify-center gap-2 ${config.exportStyle === 'realistic' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
                                        title="Mantém as cores originais do projeto (Alta fidelidade)"
                                    >
                                        <div className="w-2 h-2 rounded-full bg-gradient-to-br from-blue-400 to-purple-500"></div>
                                        Colorido
                                    </button>
                                    <button
                                        onClick={() => setConfig({ ...config, exportStyle: 'technical', fieldMode: true })}
                                        className={`flex-1 text-xs py-1.5 rounded flex items-center justify-center gap-2 ${config.exportStyle === 'technical' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
                                        title="Converte para Preto e Branco (Padrão CAD)"
                                    >
                                        <div className="w-2 h-2 rounded-full bg-white border border-slate-400"></div>
                                        Técnico P&B
                                    </button>
                                </div>
                            </div>

                            {config.exportStyle === 'technical' && (
                                <div className="space-y-1 animate-in fade-in slide-in-from-top-1">
                                    <label className="text-xs text-slate-400">Modo de Campo</label>
                                    <button
                                        onClick={() => setConfig({ ...config, fieldMode: !config.fieldMode })}
                                        className={`w-full flex items-center justify-between px-3 py-2 rounded-md border transition-all ${config.fieldMode ? 'bg-blue-600/20 border-blue-500 text-blue-100' : 'bg-slate-950 border-slate-700 text-slate-400'}`}
                                    >
                                        <span className="text-xs font-medium">Simplificar Ícones</span>
                                        <div className={`w-8 h-4 rounded-full relative transition-colors ${config.fieldMode ? 'bg-blue-500' : 'bg-slate-700'}`}>
                                            <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all ${config.fieldMode ? 'left-4.5' : 'left-0.5'}`}></div>
                                        </div>
                                    </button>
                                </div>
                            )}
                        </div>

                        <div className="mt-4 flex flex-col gap-2">
                            {/* Only show Selection option if there are selected items */}
                            {project.selectedIds && project.selectedIds.length > 0 && (
                                <label className="flex items-center gap-2 cursor-pointer group bg-blue-900/20 p-2 rounded border border-blue-500/30">
                                    <input
                                        type="checkbox"
                                        checked={config.onlySelected}
                                        onChange={e => setConfig({ ...config, onlySelected: e.target.checked })}
                                        className="rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-blue-500"
                                    />
                                    <span className="text-sm text-blue-200 font-medium group-hover:text-white transition-colors">
                                        Exportar Apenas Itens Selecionados ({project.selectedIds.length})
                                    </span>
                                </label>
                            )}

                            <div className="flex gap-6">
                                <label className="flex items-center gap-2 cursor-pointer group">
                                    <input
                                        type="checkbox"
                                        checked={config.showTitleBlock}
                                        onChange={e => setConfig({ ...config, showTitleBlock: e.target.checked })}
                                        className="rounded border-slate-600 bg-slate-800 text-purple-500 focus:ring-purple-500"
                                    />
                                    <span className="text-sm text-slate-300 group-hover:text-white transition-colors">Incluir Legenda Técnica</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer group">
                                    <input
                                        type="checkbox"
                                        checked={config.showLegends}
                                        onChange={e => setConfig({ ...config, showLegends: e.target.checked })}
                                        className="rounded border-slate-600 bg-slate-800 text-purple-500 focus:ring-purple-500"
                                    />
                                    <span className="text-sm text-slate-300 group-hover:text-white transition-colors">Incluir Lista de Equipamentos</span>
                                </label>
                            </div>
                        </div>
                    </section>

                    {/* 3. Camadas para Exportação */}
                    <section>
                        <h3 className="text-sm font-medium text-emerald-400 mb-3 uppercase tracking-wider flex items-center gap-2">
                            <Layers className="w-4 h-4" /> Camadas na Impressão
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                            {Object.entries(config.layers).map(([key, value]) => (
                                <label key={key} className="flex items-center gap-2 cursor-pointer p-2 rounded hover:bg-slate-800/50 transition-colors border border-transparent hover:border-slate-700">
                                    <input
                                        type="checkbox"
                                        checked={value}
                                        onChange={() => setConfig({
                                            ...config,
                                            layers: { ...config.layers, [key]: !value }
                                        })}
                                        className="rounded border-slate-600 bg-slate-800 text-emerald-500 focus:ring-emerald-500"
                                    />
                                    <span className="text-sm text-slate-300 capitalize">{
                                        key === 'nodes' ? 'Equipamentos' :
                                            key === 'walls' ? 'Paredes' :
                                                key === 'structures' ? 'Portas/Janelas' :
                                                    key === 'connections' ? 'Cabos' :
                                                        key === 'rooms' ? 'Zonas' : 'Notas'
                                    }</span>
                                </label>
                            ))}
                        </div>
                    </section>

                    {/* PREVIEW */}
                    <section className="pt-4 border-t border-slate-700">
                        <ExportPreview project={project} config={config} />
                    </section>

                </div>

                {/* Footer */}
                <div className="p-4 border-t border-slate-700 bg-slate-800/50 flex flex-col md:flex-row justify-end gap-3 items-center">
                    <button
                        onClick={onClose}
                        disabled={isExporting}
                        className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors"
                    >
                        Cancelar
                    </button>

                    <div className="h-px w-full md:w-px md:h-8 bg-slate-600 mx-2 hidden md:block"></div>

                    <div className="flex gap-2 w-full md:w-auto">
                        <button
                            onClick={() => handleExportAs('jpg')}
                            disabled={isExporting}
                            className="flex-1 md:flex-none px-4 py-2 text-sm font-medium bg-slate-700 hover:bg-slate-600 text-white rounded-md transition-colors flex items-center justify-center gap-2"
                        >
                            <FileDown className="w-4 h-4" />
                            Salvar JPG
                        </button>
                        <button
                            onClick={() => handleExportAs('png')}
                            disabled={isExporting}
                            className="flex-1 md:flex-none px-4 py-2 text-sm font-medium bg-slate-700 hover:bg-slate-600 text-white rounded-md transition-colors flex items-center justify-center gap-2"
                        >
                            <FileDown className="w-4 h-4" />
                            Salvar PNG
                        </button>
                    </div>

                    <button
                        onClick={() => handleExportAs('pdf')}
                        disabled={isExporting}
                        className="w-full md:w-auto px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-md font-medium shadow-lg hover:shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
                    >
                        <Printer className="w-4 h-4" />
                        Baixar PDF Impresso
                    </button>
                </div>

            </div>
        </div>
    );
};

export default ExportDialog;
