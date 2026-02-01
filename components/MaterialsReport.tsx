import React, { useState } from 'react';
import { X, Download, FileText, ChevronRight, ChevronDown, Package, Network, Sliders } from 'lucide-react';
import { Node, Connection, InfrastructureSegment } from '../types';
import { useMaterialStats, ProjectMaterials } from '../hooks/useMaterialStats';
import { PIXELS_PER_METER } from '../constants';

interface MaterialsReportProps {
    isOpen: boolean;
    onClose: () => void;
    projectNodes: Node[];
    projectConnections: Connection[];
    projectInfrastructure: InfrastructureSegment[];
}

export const MaterialsReport: React.FC<MaterialsReportProps> = ({
    isOpen,
    onClose,
    projectNodes,
    projectConnections,
    projectInfrastructure
}) => {
    const [activeTab, setActiveTab] = useState<'overview' | 'cables' | 'devices' | 'infra' | 'accessories' | 'detailed'>('overview');
    const [expandedDevices, setExpandedDevices] = useState<string[]>([]);
    const [wasteMargin, setWasteMargin] = useState<number>(10); // Default 10% margin
    const [verticalDrop, setVerticalDrop] = useState<number>(0); // Default 0m extra per cable

    const stats = useMaterialStats(projectNodes, projectConnections, projectInfrastructure, PIXELS_PER_METER, verticalDrop);

    if (!isOpen) return null;

    // Helper to apply margin
    const withMargin = (val: number) => val * (1 + wasteMargin / 100);
    const withMarginInt = (val: number) => Math.ceil(val * (1 + wasteMargin / 100));

    const toggleDeviceExpand = (type: string) => {
        if (expandedDevices.includes(type)) {
            setExpandedDevices(expandedDevices.filter(d => d !== type));
        } else {
            setExpandedDevices([...expandedDevices, type]);
        }
    };

    const downloadCSV = () => {
        let csvContent = "data:text/csv;charset=utf-8,";

        // Header
        csvContent += "Relatório de Materiais - NetPlan AI\n";
        csvContent += ` margem de segurança considerada: ${wasteMargin}%\n\n`;

        // Summary
        csvContent += "RESUMO\n";
        csvContent += `Total Dispositivos,${stats.summary.totalDevices}\n`;
        csvContent += `Total Cabos,${stats.summary.totalCables}\n`;
        csvContent += `Metragem Total Cabos (com margem),${withMargin(stats.summary.totalCableLength).toFixed(2)}m\n\n`;

        // Detailed Breakdown (Execution BOM) - TOP PRIORITY
        csvContent += "DETALHAMENTO DE PERCURSO (BOM PARA EXECUÇÃO)\n";
        csvContent += "Categoria,Ambiente (Zona),Infraestrutura,Metragem Base,Metragem (+Margem)\n";
        stats.detailedCables.forEach(row => {
            csvContent += `${row.category},${row.zone},${row.infraType},${row.length.toFixed(2)}m,${withMargin(row.length).toFixed(2)}m\n`;
        });
        csvContent += "\n";

        // Cables
        csvContent += "CABEAMENTO (CONSOLIDADO)\n";
        csvContent += "Tipo,Quantidade,Metragem Real,Metragem (+Margem)\n";
        stats.cables.forEach((stat) => {
            csvContent += `${stat.type},${stat.count},${stat.totalLengthMeters.toFixed(2)}m,${withMargin(stat.totalLengthMeters).toFixed(2)}m\n`;
        });
        csvContent += "\n";

        // Devices
        csvContent += "DISPOSITIVOS\n";
        csvContent += "Tipo,Total,Modelo,Qtd Modelo\n";
        stats.devices.forEach((stat) => {
            // Main row
            csvContent += `${stat.label},${stat.count},,\n`;
            // Model sub-rows
            stat.models.forEach((count, model) => {
                csvContent += `,,${model},${count}\n`;
            });
        });
        csvContent += "\n";

        // Infrastructure
        csvContent += "INFRAESTRUTURA\n";
        csvContent += "Tipo,Especificação,Qtd Segmentos,Extensão Total,Unidades (3m)\n";
        stats.infrastructure.forEach((stat) => {
            const infraLabel = stat.type === 'CONDUIT' ? 'Eletroduto' :
                stat.type === 'TRAY' ? 'Eletrocalha' :
                    stat.type === 'SHAFT' ? 'Shaft Vertical' :
                        stat.type === 'UNDERFLOOR' ? 'Piso Elevado' : stat.type;

            // Main row
            csvContent += `${infraLabel},,${stat.count},${stat.totalLengthMeters.toFixed(2)}m,${Math.ceil(stat.totalLengthMeters / 3)} barras\n`;

            // Detailed specs (for conduits)
            if (stat.bySpecs && stat.bySpecs.size > 0) {
                stat.bySpecs.forEach((spec) => {
                    csvContent += `,${spec.diameter}" ${spec.material},${spec.count} seg.,${spec.length.toFixed(2)}m,${Math.ceil(spec.length / 3)} barras\n`;
                });
            }
        });
        csvContent += "\n";

        // Accessories
        csvContent += "ACESSÓRIOS E CONSUMÍVEIS\n";
        csvContent += "Item,Qtd Estimada,,Qtd (+Margem)\n";
        stats.accessories.forEach((stat) => {
            csvContent += `${stat.type},${stat.count} ${stat.unit},,${withMarginInt(stat.count)} ${stat.unit}\n`;
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `materiais_netplan_detalhado_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">

                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-800/50 rounded-t-xl">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-600/20 rounded-lg">
                            <FileText className="w-6 h-6 text-blue-400" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-white">Relatório de Materiais</h2>
                            <p className="text-slate-400 text-sm">Resumo quantitativo e detalhamento de execução</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-1 p-2 border-b border-slate-700 bg-slate-900 overflow-x-auto">
                    <button
                        onClick={() => setActiveTab('overview')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'overview' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' : 'text-slate-400 hover:bg-slate-800'}`}
                    >
                        Visão Geral
                    </button>
                    <button
                        onClick={() => setActiveTab('detailed')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === 'detailed' ? 'bg-amber-600 text-white shadow-lg shadow-amber-900/20' : 'text-slate-400 hover:bg-slate-800'}`}
                    >
                        <FileText className="w-4 h-4" />
                        Detalhamento (BOM)
                    </button>
                    <button
                        onClick={() => setActiveTab('devices')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'devices' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' : 'text-slate-400 hover:bg-slate-800'}`}
                    >
                        Dispositivos
                    </button>
                    <button
                        onClick={() => setActiveTab('cables')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'cables' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' : 'text-slate-400 hover:bg-slate-800'}`}
                    >
                        Cabeamento
                    </button>
                    <button
                        onClick={() => setActiveTab('infra')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'infra' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' : 'text-slate-400 hover:bg-slate-800'}`}
                    >
                        Infraestrutura
                    </button>
                    <button
                        onClick={() => setActiveTab('accessories')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === 'accessories' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' : 'text-slate-400 hover:bg-slate-800'}`}
                    >
                        <Package className="w-4 h-4" />
                        Acessórios
                    </button>
                    <div className="flex-1" />

                    {/* Vertical Drop Control */}
                    <div className="flex items-center gap-3 mr-4 bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 shrink-0">
                        <span className="text-xs text-slate-400 font-medium">Desvio Vertical:</span>
                        <input
                            type="range"
                            min="0" max="10" step="0.5"
                            value={verticalDrop}
                            onChange={(e) => setVerticalDrop(Number(e.target.value))}
                            className="w-20 h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-amber-500"
                        />
                        <span className="text-xs font-bold text-amber-400 w-8 text-right">{verticalDrop}m</span>
                    </div>

                    {/* Waste Margin Control */}
                    <div className="flex items-center gap-3 mr-4 bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 shrink-0">
                        <span className="text-xs text-slate-400 font-medium">Margem:</span>
                        <input
                            type="range"
                            min="0" max="30" step="5"
                            value={wasteMargin}
                            onChange={(e) => setWasteMargin(Number(e.target.value))}
                            className="w-20 h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                        <span className="text-xs font-bold text-blue-400 w-8 text-right">{wasteMargin}%</span>
                    </div>

                    <button
                        onClick={downloadCSV}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 shadow-lg shadow-emerald-900/20 shrink-0"
                    >
                        <Download className="w-4 h-4" />
                        CSV
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 bg-slate-900">

                    {/* OVERVIEW TAB */}
                    {activeTab === 'overview' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                                <div className="flex items-center gap-3 mb-2">
                                    <Package className="w-5 h-5 text-blue-400" />
                                    <span className="text-slate-400 font-medium">Dispositivos</span>
                                </div>
                                <div className="text-3xl font-bold text-white">{stats.summary.totalDevices}</div>
                                <div className="text-xs text-slate-500 mt-1">Ativos no projeto</div>
                            </div>

                            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                                <div className="flex items-center gap-3 mb-2">
                                    <Network className="w-5 h-5 text-indigo-400" />
                                    <span className="text-slate-400 font-medium">Cabos</span>
                                </div>
                                <div className="text-3xl font-bold text-white">{stats.summary.totalCables}</div>
                                <div className="text-xs text-slate-500 mt-1">Conexões realizadas</div>
                            </div>

                            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                                <div className="flex items-center gap-3 mb-2">
                                    <Sliders className="w-5 h-5 text-emerald-400" />
                                    <span className="text-slate-400 font-medium">Metragem (Est.)</span>
                                </div>
                                <div className="text-3xl font-bold text-white">{withMargin(stats.summary.totalCableLength).toFixed(0)}m</div>
                                <div className="text-xs text-slate-500 mt-1">Inclui {wasteMargin}% de margem</div>
                            </div>

                            <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                                <div className="flex items-center gap-3 mb-2">
                                    <Package className="w-5 h-5 text-amber-400" />
                                    <span className="text-slate-400 font-medium">Conectores</span>
                                </div>
                                <div className="text-3xl font-bold text-white">
                                    {Array.from(stats.accessories.values()).reduce((acc, curr) => acc + curr.count, 0)}
                                </div>
                                <div className="text-xs text-slate-500 mt-1">Acessórios totais</div>
                            </div>
                        </div>
                    )}


                    {/* DETAILED TAB (NEW) */}
                    {(activeTab === 'detailed' || activeTab === 'overview') && (
                        <div className="mb-8">
                            {activeTab === 'overview' && <h3 className="text-lg font-bold text-white mb-4">Detalhamento de Execução</h3>}
                            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-900/50 text-slate-400 text-xs uppercase">
                                        <tr>
                                            <th className="p-4 font-medium">Categoria</th>
                                            <th className="p-4 font-medium">Ambiente (Zona)</th>
                                            <th className="p-4 font-medium">Infraestrutura</th>
                                            <th className="p-4 font-medium text-right">Metragem (+{wasteMargin}%)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-700 text-sm">
                                        {stats.detailedCables.sort((a, b) => a.zone.localeCompare(b.zone)).map((row, idx) => (
                                            <tr key={idx} className="hover:bg-slate-700/30 transition-colors">
                                                <td className="p-4 text-white font-medium">{row.category}</td>
                                                <td className="p-4 text-slate-300">
                                                    <span className="px-2 py-1 rounded-md bg-slate-700/50 text-xs border border-slate-600">
                                                        {row.zone}
                                                    </span>
                                                </td>
                                                <td className="p-4 text-slate-300 font-mono text-xs">{row.infraType}</td>
                                                <td className="p-4 text-right text-amber-400 font-mono font-bold">
                                                    {withMargin(row.length).toFixed(2)}m
                                                </td>
                                            </tr>
                                        ))}
                                        {stats.detailedCables.length === 0 && (
                                            <tr>
                                                <td colSpan={4} className="p-8 text-center text-slate-500">
                                                    Nenhum dado detalhado disponível. Recalcule as rotas para gerar o contexto.
                                                    <br />
                                                    <span className="text-xs opacity-70">(Crie paredes e zonas para classificação automática)</span>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* DEVICES TAB */}
                    {(activeTab === 'devices' || activeTab === 'overview') && (
                        <div className="mb-8">
                            {activeTab === 'overview' && <h3 className="text-lg font-bold text-white mb-4">Dispositivos por Categoria</h3>}
                            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-900/50 text-slate-400 text-xs uppercase">
                                        <tr>
                                            <th className="p-4 font-medium">Categoria / Modelo</th>
                                            <th className="p-4 font-medium text-right">Quantidade</th>
                                            <th className="p-4 font-medium text-right w-24">Potência</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-700 text-sm">
                                        {Array.from(stats.devices.values()).map(device => (
                                            <React.Fragment key={device.type}>
                                                <tr
                                                    className="hover:bg-slate-700/30 cursor-pointer transition-colors"
                                                    onClick={() => toggleDeviceExpand(device.type)}
                                                >
                                                    <td className="p-4 text-white font-medium flex items-center gap-2">
                                                        {device.models.size > 0 ? (
                                                            expandedDevices.includes(device.type) ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />
                                                        ) : <span className="w-4" />}
                                                        {device.label}
                                                    </td>
                                                    <td className="p-4 text-right text-white font-mono">{device.count}</td>
                                                    <td className="p-4 text-right text-slate-400 font-mono">{device.totalPower}W</td>
                                                </tr>
                                                {expandedDevices.includes(device.type) && Array.from(device.models.entries()).map(([model, count]) => (
                                                    <tr key={`${device.type}-${model}`} className="bg-slate-900/30">
                                                        <td className="p-3 pl-10 text-slate-400 flex items-center gap-2 text-xs">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-600 block" />
                                                            {model}
                                                        </td>
                                                        <td className="p-3 text-right text-slate-300 font-mono text-xs">{count}</td>
                                                        <td className="p-3"></td>
                                                    </tr>
                                                ))}
                                            </React.Fragment>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* CABLES TAB */}
                    {(activeTab === 'cables' || activeTab === 'overview') && (
                        <div className="mb-8">
                            {activeTab === 'overview' && <h3 className="text-lg font-bold text-white mb-4">Resumo de Cabeamento</h3>}
                            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-900/50 text-slate-400 text-xs uppercase">
                                        <tr>
                                            <th className="p-4 font-medium">Tipo de Cabo</th>
                                            <th className="p-4 font-medium text-right">Qtd. Lances</th>
                                            <th className="p-4 font-medium text-right">Extensão (+{wasteMargin}%)</th>
                                            <th className="p-4 font-medium text-right">Volumes (Est.)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-700 text-sm">
                                        {Array.from(stats.cables.values()).map(cable => {
                                            const totalLen = withMargin(cable.totalLengthMeters);
                                            // Packaging Logic
                                            let packageSize = 0;
                                            let packageUnit = '';
                                            const typeLower = cable.type.toLowerCase();

                                            // Improved matching logic
                                            if (typeLower.includes('utp') || typeLower.includes('ethernet') || typeLower.includes('cat6') || typeLower.includes('rede') || typeLower.includes('network')) {
                                                packageSize = 305;
                                                packageUnit = 'Caixa(s)';
                                            } else if (typeLower.includes('coax') || typeLower.includes('cftv') || typeLower.includes('rg6') || typeLower.includes('serial')) {
                                                packageSize = 300;
                                                packageUnit = 'Bobina(s)';
                                            } else if (typeLower.includes('fiber') || typeLower.includes('fibra') || typeLower.includes('optica')) {
                                                packageSize = 1000;
                                                packageUnit = 'Bobina(s)';
                                            }

                                            const packages = packageSize > 0 ? Math.ceil(totalLen / packageSize) : 0;

                                            return (
                                                <tr key={cable.type} className="hover:bg-slate-700/30 transition-colors">
                                                    <td className="p-4 text-white font-medium">
                                                        {cable.type === 'ethernet' ? 'Cabo de Rede (UTP)' :
                                                            cable.type === 'coax' ? 'Cabo Coaxial' :
                                                                cable.type === 'fiber' ? 'Fibra Óptica' : cable.type}
                                                    </td>
                                                    <td className="p-4 text-right text-slate-300 font-mono">{cable.count}</td>
                                                    <td className="p-4 text-right text-blue-400 font-mono font-bold">
                                                        {totalLen.toFixed(1)}m <span className="text-xs text-slate-500 font-normal">({cable.totalLengthMeters.toFixed(1)}m base)</span>
                                                    </td>
                                                    <td className="p-4 text-right text-emerald-400 font-mono font-bold">
                                                        {packages > 0 ? (
                                                            <div className="flex flex-col items-end leading-tight">
                                                                <span>{packages} {packageUnit}</span>
                                                                <span className="text-[10px] text-slate-500 font-normal">de {packageSize}m</span>
                                                            </div>
                                                        ) : '-'}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {stats.cables.size === 0 && (
                                            <tr>
                                                <td colSpan={4} className="p-8 text-center text-slate-500">Nenhum cabo encontrado no projeto.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* INFRASTRUCTURE TAB */}
                    {(activeTab === 'infra' || activeTab === 'overview') && (
                        <div className="mb-8">
                            {activeTab === 'overview' && <h3 className="text-lg font-bold text-white mb-4">Infraestrutura</h3>}
                            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-900/50 text-slate-400 text-xs uppercase">
                                        <tr>
                                            <th className="p-4 font-medium">Elemento / Especificação</th>
                                            <th className="p-4 font-medium text-right">Qtd. Segmentos</th>
                                            <th className="p-4 font-medium text-right">Extensão Total</th>
                                            <th className="p-4 font-medium text-right">Unidades (3m)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-700 text-sm">
                                        {Array.from(stats.infrastructure.values()).map(infra => (
                                            <React.Fragment key={infra.type}>
                                                {/* Main row */}
                                                <tr className="hover:bg-slate-700/30 transition-colors bg-slate-800/50">
                                                    <td className="p-4 text-white font-bold">
                                                        {infra.type === 'CONDUIT' ? 'Eletroduto (Tubo)' :
                                                            infra.type === 'TRAY' ? 'Eletrocalha (Leito)' :
                                                                infra.type === 'SHAFT' ? 'Shaft Vertical' :
                                                                    infra.type === 'UNDERFLOOR' ? 'Piso Elevado' : infra.type}
                                                    </td>
                                                    <td className="p-4 text-right text-slate-300 font-mono">{infra.count}</td>
                                                    <td className="p-4 text-right text-emerald-400 font-mono font-bold">{infra.totalLengthMeters.toFixed(1)}m</td>
                                                    <td className="p-4 text-right text-amber-400 font-mono font-bold">
                                                        {Math.ceil(infra.totalLengthMeters / 3)} barras
                                                    </td>
                                                </tr>
                                                {/* Detailed specs rows (for conduits) */}
                                                {infra.bySpecs && infra.bySpecs.size > 0 && Array.from(infra.bySpecs.values()).map((spec, idx) => (
                                                    <tr key={`${infra.type}-spec-${idx}`} className="bg-slate-900/30">
                                                        <td className="p-3 pl-10 text-slate-300 flex items-center gap-2 text-xs">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 block" />
                                                            <span className="font-mono font-bold text-amber-400">{spec.diameter}"</span>
                                                            <span className="text-slate-500">•</span>
                                                            <span className="text-slate-400">{spec.material}</span>
                                                        </td>
                                                        <td className="p-3 text-right text-slate-400 font-mono text-xs">{spec.count} seg.</td>
                                                        <td className="p-3 text-right text-emerald-300 font-mono text-xs">{spec.length.toFixed(1)}m</td>
                                                        <td className="p-3 text-right text-amber-300 font-mono text-xs">
                                                            {Math.ceil(spec.length / 3)} barras
                                                        </td>
                                                    </tr>
                                                ))}
                                            </React.Fragment>
                                        ))}
                                        {stats.infrastructure.size === 0 && (
                                            <tr>
                                                <td colSpan={4} className="p-8 text-center text-slate-500">Nenhuma infraestrutura desenhada.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ACCESSORIES TAB */}
                    {(activeTab === 'accessories' || activeTab === 'overview') && (
                        <div className="mb-8">
                            {activeTab === 'overview' && <h3 className="text-lg font-bold text-white mb-4">Acessórios Estimados</h3>}
                            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-900/50 text-slate-400 text-xs uppercase">
                                        <tr>
                                            <th className="p-4 font-medium">Item</th>
                                            <th className="p-4 font-medium text-right">Qtd. Estimada</th>
                                            <th className="p-4 font-medium text-right">Com Margem {wasteMargin}%</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-700 text-sm">
                                        {Array.from(stats.accessories.values()).map(acc => (
                                            <tr key={acc.type} className="hover:bg-slate-700/30 transition-colors">
                                                <td className="p-4 text-white font-medium">{acc.type}</td>
                                                <td className="p-4 text-right text-slate-300 font-mono">{acc.count} {acc.unit}</td>
                                                <td className="p-4 text-right text-amber-400 font-mono font-bold">
                                                    {withMarginInt(acc.count)} {acc.unit}
                                                </td>
                                            </tr>
                                        ))}
                                        {stats.accessories.size === 0 && (
                                            <tr>
                                                <td colSpan={3} className="p-8 text-center text-slate-500">Nenhum acessório calculado.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                </div>

                {/* Footer */}
                <div className="p-4 border-t border-slate-700 bg-slate-800/50 rounded-b-xl flex justify-between items-center text-slate-500 text-xs">
                    <span>Valores aproximados para estimativa. Sempre verifique as condições reais.</span>
                    <span>NetPlan AI v1.2</span>
                </div>

            </div>
        </div>
    );
};
