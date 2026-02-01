import React, { useMemo, useState } from 'react';
import { Node, Connection, DeviceType, SystemType, Room, CameraFunctionalType } from '../types';
import { getDeviceLabel, getCameraFunctionalTypeLabel } from '../constants';
import { X, FileText, Download, Filter, RefreshCw, HelpCircle, ChevronDown, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

type FilterSystem = '' | 'REDE' | 'CFTV';
type SortKey = 'label' | 'targetRoom' | 'length' | 'system' | 'sourceName';
type SortDir = 'asc' | 'desc';

interface PointsScheduleProps {
    isOpen: boolean;
    onClose: () => void;
    nodes: Node[];
    connections: Connection[];
    rooms: Room[]; // NEW: To identify "Ambiente"
    onAutoLabel?: () => void;
    onRecalculate?: () => void;
}

export const PointsSchedule: React.FC<PointsScheduleProps> = ({ isOpen, onClose, nodes, connections, rooms, onAutoLabel, onRecalculate }) => {
    const [showLegend, setShowLegend] = useState(false);
    const [filterSystem, setFilterSystem] = useState<FilterSystem>('');
    const [filterRoom, setFilterRoom] = useState<string>('');
    const [filterCableType, setFilterCableType] = useState<string>('');
    const [sortBy, setSortBy] = useState<SortKey>('label');
    const [sortDir, setSortDir] = useState<SortDir>('asc');
    if (!isOpen) return null;

    // Helper to find room for a node
    const getRoomName = (node: Node | undefined) => {
        if (!node) return '-';
        // Check if node center is inside any room bounds
        const room = rooms.find(r =>
            node.x >= r.bounds.minX && node.x <= r.bounds.maxX &&
            node.y >= r.bounds.minY && node.y <= r.bounds.maxY
        );
        return room ? room.label : 'Não definido';
    };

    // Formata metragem: valor numérico em metros, uma casa decimal; inválido = '-'
    const formatLength = (val: string | number | undefined): string => {
        if (val === undefined || val === null || val === '') return '-';
        const n = typeof val === 'string' ? parseFloat(val.replace(',', '.')) : Number(val);
        if (Number.isNaN(n) || n < 0) return '-';
        return `${Math.round(n * 10) / 10} m`;
    };

    // Filter only relevant connections and format data
    const rows = useMemo(() => {
        return connections.map(conn => {
            const source = nodes.find(n => n.id === conn.sourceId);
            const target = nodes.find(n => n.id === conn.targetId);

            const targetRoom = getRoomName(target);
            const rawLength = conn.metadata?.length;
            const lengthStr = formatLength(rawLength);

            const tipoCftv = (conn.systemType === 'CCTV' && target?.type?.includes('CAMERA') && target?.cameraConfig?.functionalType)
                ? getCameraFunctionalTypeLabel(target.cameraConfig.functionalType as CameraFunctionalType)
                : '—';

            return {
                id: conn.id,
                label: conn.label || 'S/N',
                system: conn.systemType === 'CCTV' ? 'CFTV' : (conn.systemType || 'REDE'),
                tipoCftv,
                sourceName: source ? (source.label || getDeviceLabel(source.type)) : 'Desconhecido',
                sourceType: source?.type,
                targetName: target ? (target.label || getDeviceLabel(target.type)) : 'Desconhecido',
                targetType: target?.type,
                targetRoom: targetRoom,
                cableType: conn.type === 'ethernet' ? 'UTP Cat6' : conn.type === 'fiber' ? 'Fibra Óptica' : 'Coaxial',
                length: lengthStr,
                rawLength: typeof rawLength === 'number' && !Number.isNaN(rawLength) ? rawLength : -1,
                notes: conn.metadata?.notes || '-'
            };
        });
    }, [nodes, connections, rooms]);

    const roomOptions = useMemo(() => {
        const set = new Set<string>();
        rows.forEach(r => { if (r.targetRoom && r.targetRoom !== 'Não definido') set.add(r.targetRoom); });
        return Array.from(set).sort();
    }, [rows]);
    const cableTypeOptions = useMemo(() => {
        const set = new Set<string>();
        rows.forEach(r => set.add(r.cableType));
        return Array.from(set).sort();
    }, [rows]);

    const filteredAndSortedRows = useMemo(() => {
        let list = rows.filter(r => {
            if (filterSystem && r.system !== filterSystem) return false;
            if (filterRoom && r.targetRoom !== filterRoom) return false;
            if (filterCableType && r.cableType !== filterCableType) return false;
            return true;
        });
        const mult = sortDir === 'asc' ? 1 : -1;
        list = [...list].sort((a, b) => {
            let cmp = 0;
            if (sortBy === 'label') cmp = (a.label || '').localeCompare(b.label || '');
            else if (sortBy === 'targetRoom') cmp = (a.targetRoom || '').localeCompare(b.targetRoom || '');
            else if (sortBy === 'length') cmp = (a.rawLength ?? -1) - (b.rawLength ?? -1);
            else if (sortBy === 'system') cmp = (a.system || '').localeCompare(b.system || '');
            else if (sortBy === 'sourceName') cmp = (a.sourceName || '').localeCompare(b.sourceName || '');
            return mult * cmp;
        });
        return list;
    }, [rows, filterSystem, filterRoom, filterCableType, sortBy, sortDir]);

    const toggleSort = (key: SortKey) => {
        setSortBy(key);
        setSortDir(prev => (sortBy === key && prev === 'asc' ? 'desc' : 'asc'));
    };

    // Escapa campo CSV (RFC 4180): se contém ",", "\n" ou "\"", envolve em aspas e duplica aspas internas
    const escapeCsvField = (val: string): string => {
        const s = String(val ?? '');
        if (/[",\r\n]/.test(s)) {
            return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
    };

    const downloadCSV = () => {
        const bom = '\uFEFF'; // BOM UTF-8 para Excel reconhecer acentos
        const header = 'Ambiente;Tipo (Sistema);Tipo CFTV;Código (ID);Origem;Destino;Distância (m);Tipo de Cabo;Observações';
        const lines = [header];

        filteredAndSortedRows.forEach(row => {
            const dist = row.length === '-' ? '' : row.length.replace(/\s*m$/, '').replace('.', ',');
            const line = [
                escapeCsvField(row.targetRoom),
                escapeCsvField(row.system),
                escapeCsvField(row.tipoCftv),
                escapeCsvField(row.label),
                escapeCsvField(row.sourceName),
                escapeCsvField(row.targetName),
                dist,
                escapeCsvField(row.cableType),
                escapeCsvField(row.notes)
            ].join(';');
            lines.push(line);
        });

        const csv = bom + lines.join('\r\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'quadro_de_pontos.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-8">
            <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">

                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-slate-700 bg-slate-800/50 rounded-t-xl">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-600/20 rounded-lg border border-blue-500/30">
                            <FileText className="w-6 h-6 text-blue-400" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-white tracking-tight">Quadro de Pontos</h2>
                            <p className="text-slate-400 text-sm">Listagem completa com Ambientes e IDs</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        {onRecalculate && (
                            <button
                                onClick={onRecalculate}
                                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2"
                                title="Forçar recálculo de todas as rotas e metragens"
                            >
                                <RefreshCw className="w-4 h-4" />
                                Recalcular
                            </button>
                        )}
                        {onAutoLabel && (
                            <button
                                onClick={onAutoLabel}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 shadow-lg shadow-blue-900/20"
                                title="Gerar etiquetas: [SISTEMA]-[ORIGEM]-[PONTO]"
                            >
                                <Filter className="w-4 h-4" />
                                Gerar Etiquetas
                            </button>
                        )}
                        <button
                            onClick={downloadCSV}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 shadow-lg shadow-emerald-900/20"
                        >
                            <Download className="w-4 h-4" />
                            Exportar CSV
                        </button>
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
                        >
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                </div>

                {/* Filtros */}
                <div className="px-6 py-3 flex flex-wrap items-center gap-3 bg-slate-800/30 border-b border-slate-700/50">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                        <Filter className="w-3.5 h-3.5" /> Filtros
                    </span>
                    <select
                        value={filterSystem}
                        onChange={(e) => setFilterSystem(e.target.value as FilterSystem)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    >
                        <option value="">Sistema: todos</option>
                        <option value="REDE">REDE</option>
                        <option value="CFTV">CFTV</option>
                    </select>
                    <select
                        value={filterRoom}
                        onChange={(e) => setFilterRoom(e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 min-w-[140px]"
                    >
                        <option value="">Ambiente: todos</option>
                        {roomOptions.map(room => (
                            <option key={room} value={room}>{room}</option>
                        ))}
                    </select>
                    <select
                        value={filterCableType}
                        onChange={(e) => setFilterCableType(e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    >
                        <option value="">Tipo de cabo: todos</option>
                        {cableTypeOptions.map(ct => (
                            <option key={ct} value={ct}>{ct}</option>
                        ))}
                    </select>
                    {(filterSystem || filterRoom || filterCableType) && (
                        <button
                            type="button"
                            onClick={() => { setFilterSystem(''); setFilterRoom(''); setFilterCableType(''); }}
                            className="text-xs text-slate-400 hover:text-white underline"
                        >
                            Limpar filtros
                        </button>
                    )}
                </div>

                {/* Legenda das etiquetas */}
                <div className="px-6 pb-2">
                    <button
                        type="button"
                        onClick={() => setShowLegend(!showLegend)}
                        className="flex items-center gap-2 text-slate-400 hover:text-blue-400 text-xs font-medium transition-colors"
                    >
                        {showLegend ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        <HelpCircle className="w-4 h-4" />
                        Legenda das etiquetas
                    </button>
                    {showLegend && (
                        <div className="mt-2 p-4 bg-slate-800/80 rounded-lg border border-slate-700 text-xs text-slate-300 space-y-3">
                            <p className="font-semibold text-slate-200">Formato: <span className="font-mono text-blue-400">[SISTEMA]-[ORIGEM]-[PONTO]</span></p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <span className="text-slate-500 uppercase font-bold">Sistema</span>
                                    <ul className="mt-1 space-y-0.5">
                                        <li><span className="font-mono text-cyan-400">REDE</span> — Rede de dados (UTP)</li>
                                        <li><span className="font-mono text-purple-400">CFTV</span> — Câmeras (IP ou coaxial)</li>
                                    </ul>
                                </div>
                                <div>
                                    <span className="text-slate-500 uppercase font-bold">Origem</span>
                                    <ul className="mt-1 space-y-0.5">
                                        <li><span className="font-mono">R01</span> — Rack 1</li>
                                        <li><span className="font-mono">S01</span> — Switch 1</li>
                                        <li><span className="font-mono">NVR01</span> / <span className="font-mono">DVR01</span> — Gravador</li>
                                    </ul>
                                </div>
                                <div>
                                    <span className="text-slate-500 uppercase font-bold">Ponto</span>
                                    <ul className="mt-1 space-y-0.5">
                                        <li><span className="font-mono">P01</span> — Porta (rede)</li>
                                        <li><span className="font-mono">C01</span> — Canal (CFTV)</li>
                                    </ul>
                                </div>
                                <div className="text-slate-500">
                                    Ex.: <span className="font-mono text-white">REDE-R01-P03</span> = rede, rack 1, porta 3.
                                    <span className="font-mono text-white block mt-0.5">CFTV-NVR01-C02</span> = CFTV, NVR 1, canal 2.
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Content */}
                <div className="flex-1 overflow-auto p-6">
                    <div className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-950 text-slate-400 uppercase text-xs font-semibold tracking-wider">
                                <tr>
                                    <th className="p-4 border-b border-slate-700">
                                        <button type="button" onClick={() => toggleSort('targetRoom')} className="flex items-center gap-1 hover:text-white transition-colors w-full text-left">
                                            Ambiente {sortBy === 'targetRoom' ? (sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-50" />}
                                        </button>
                                    </th>
                                    <th className="p-4 border-b border-slate-700">
                                        <button type="button" onClick={() => toggleSort('label')} className="flex items-center gap-1 hover:text-white transition-colors w-full text-left">
                                            ID / Etiqueta {sortBy === 'label' ? (sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-50" />}
                                        </button>
                                    </th>
                                    <th className="p-4 border-b border-slate-700">
                                        <button type="button" onClick={() => toggleSort('system')} className="flex items-center gap-1 hover:text-white transition-colors w-full text-left">
                                            Sistema {sortBy === 'system' ? (sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-50" />}
                                        </button>
                                    </th>
                                    <th className="p-4 border-b border-slate-700">Tipo CFTV</th>
                                    <th className="p-4 border-b border-slate-700">
                                        <button type="button" onClick={() => toggleSort('sourceName')} className="flex items-center gap-1 hover:text-white transition-colors w-full text-left">
                                            Origem {sortBy === 'sourceName' ? (sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-50" />}
                                        </button>
                                    </th>
                                    <th className="p-4 border-b border-slate-700 text-right">
                                        <button type="button" onClick={() => toggleSort('length')} className="flex items-center justify-end gap-1 hover:text-white transition-colors w-full">
                                            Comprimento {sortBy === 'length' ? (sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />) : <ArrowUpDown className="w-3 h-3 opacity-50" />}
                                        </button>
                                    </th>
                                    <th className="p-4 border-b border-slate-700">Observações</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-700">
                                {filteredAndSortedRows.map((row, idx) => (
                                    <tr key={idx} className="hover:bg-slate-700/50 transition-colors group">
                                        <td className="p-4 font-medium text-white max-w-[150px] truncate">
                                            {row.targetRoom}
                                        </td>
                                        <td className="p-4 font-mono text-blue-400 font-bold group-hover:text-blue-300">
                                            {row.label}
                                        </td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${row.system === 'CFTV'
                                                ? 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                                                : 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
                                                }`}>
                                                {row.system}
                                            </span>
                                        </td>
                                        <td className="p-4 text-slate-300 text-xs">
                                            {row.tipoCftv}
                                        </td>
                                        <td className="p-4 text-slate-300">
                                            <div className="flex flex-col">
                                                <span className="font-medium text-white">{row.sourceName}</span>
                                                {/* <span className="text-[10px] text-slate-500">{getDeviceLabel(row.sourceType || '')}</span> */}
                                            </div>
                                        </td>
                                        <td className="p-4 text-right font-mono text-white">
                                            {row.length}
                                        </td>
                                        <td className="p-4 text-slate-400 italic text-xs max-w-[200px] truncate">
                                            {row.notes}
                                        </td>
                                    </tr>
                                ))}
                                {filteredAndSortedRows.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="p-12 text-center text-slate-500 italic">
                                            {rows.length === 0 ? 'Nenhuma conexão encontrada.' : 'Nenhum ponto corresponde aos filtros.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-4 bg-slate-950 border-t border-slate-800 text-center text-xs text-slate-600">
                    {filteredAndSortedRows.length === rows.length ? (
                        <>Total de Pontos: <span className="text-white font-bold">{rows.length}</span></>
                    ) : (
                        <>Mostrando <span className="text-white font-bold">{filteredAndSortedRows.length}</span> de <span className="text-white font-bold">{rows.length}</span> pontos</>
                    )}
                </div>

            </div>
        </div>
    );
};
