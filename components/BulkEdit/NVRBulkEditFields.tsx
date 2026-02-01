/**
 * NVR BULK EDIT FIELDS
 * Formulário de edição em massa para NVR (Network Video Recorder)
 */

import React from 'react';
import { NVRConfig } from '../../types';
import { HardDrive, Video, Wifi, Database } from 'lucide-react';

interface NVRBulkEditFieldsProps {
    values: Partial<NVRConfig>;
    onChange: (updates: Partial<NVRConfig>) => void;
    errors?: string[];
}

export const NVRBulkEditFields: React.FC<NVRBulkEditFieldsProps> = ({
    values,
    onChange,
    errors = []
}) => {
    // Calcular storage total
    const totalStorageGB = values.hddSlots && values.totalStorage
        ? (values.hddSlots * values.totalStorage * 1024)
        : 0;

    return (
        <div className="space-y-4">
            {/* Modelo */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">
                    Modelo
                </label>
                <input
                    type="text"
                    value={values.model || ''}
                    onChange={(e) => onChange({ model: e.target.value })}
                    placeholder="Ex: DS-7616NI-K2"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 transition-all font-mono placeholder:text-slate-700"
                />
            </div>

            {/* Canais Máximos */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Video className="w-3 h-3" />
                    Canais Máximos
                </label>
                <div className="grid grid-cols-3 gap-2">
                    {[4, 8, 16].map((channels) => (
                        <button
                            key={channels}
                            onClick={() => onChange({ maxChannels: channels as any })}
                            className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${values.maxChannels === channels
                                    ? 'bg-purple-600 text-white border-2 border-purple-400'
                                    : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'
                                }`}
                        >
                            {channels}CH
                        </button>
                    ))}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2">
                    {[32, 64].map((channels) => (
                        <button
                            key={channels}
                            onClick={() => onChange({ maxChannels: channels as any })}
                            className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${values.maxChannels === channels
                                    ? 'bg-purple-600 text-white border-2 border-purple-400'
                                    : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'
                                }`}
                        >
                            {channels}CH
                        </button>
                    ))}
                </div>
            </div>

            {/* Slots de HDD */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <HardDrive className="w-3 h-3" />
                    Slots de HDD
                </label>
                <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 4, 8].map((slots) => (
                        <button
                            key={slots}
                            onClick={() => onChange({ hddSlots: slots as any })}
                            className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${values.hddSlots === slots
                                    ? 'bg-blue-600 text-white border-2 border-blue-400'
                                    : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'
                                }`}
                        >
                            {slots}
                        </button>
                    ))}
                </div>
            </div>

            {/* Storage por HDD */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Database className="w-3 h-3" />
                    Storage por HDD (TB)
                </label>
                <div className="flex items-center gap-2">
                    <input
                        type="number"
                        value={values.totalStorage || 0}
                        onChange={(e) => onChange({ totalStorage: parseFloat(e.target.value) })}
                        min={0}
                        max={20}
                        step={1}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono text-center"
                    />
                    <span className="text-xs text-slate-500">TB</span>
                </div>
                {totalStorageGB > 0 && (
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-2">
                        <div className="text-[9px] text-blue-300">
                            💾 Capacidade Total: {(totalStorageGB / 1024).toFixed(1)} TB ({totalStorageGB.toFixed(0)} GB)
                        </div>
                    </div>
                )}
            </div>

            {/* Bandwidth */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Wifi className="w-3 h-3" />
                    Bandwidth de Entrada (Mbps)
                </label>
                <div className="flex items-center gap-2">
                    <input
                        type="number"
                        value={values.bandwidth || 0}
                        onChange={(e) => onChange({ bandwidth: parseInt(e.target.value) })}
                        min={0}
                        max={512}
                        step={8}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono text-center"
                    />
                    <span className="text-xs text-slate-500">Mbps</span>
                </div>
                <div className="text-[9px] text-slate-600 pl-1">
                    Bandwidth total suportado para gravação
                </div>
            </div>

            {/* Resolução Máxima */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">
                    Resolução Máxima
                </label>
                <select
                    value={values.resolution || ''}
                    onChange={(e) => onChange({ resolution: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono"
                >
                    <option value="">Selecione...</option>
                    <option value="4MP">4MP (2560x1440)</option>
                    <option value="5MP">5MP (2560x1920)</option>
                    <option value="8MP">8MP (3840x2160 - 4K)</option>
                </select>
            </div>

            {/* Resumo */}
            {values.maxChannels && (
                <div className="bg-black/20 p-3 rounded-lg border border-white/5">
                    <div className="text-[10px] text-slate-500 font-semibold mb-2">Resumo do NVR</div>
                    <div className="space-y-1 text-[9px] text-slate-400">
                        <div>• Suporta até {values.maxChannels} câmeras</div>
                        {values.hddSlots && values.totalStorage && (
                            <div>• {values.hddSlots} HDD x {values.totalStorage}TB = {(totalStorageGB / 1024).toFixed(1)}TB total</div>
                        )}
                        {values.bandwidth && (
                            <div>• Bandwidth: {values.bandwidth} Mbps</div>
                        )}
                        {values.resolution && (
                            <div>• Resolução máxima: {values.resolution}</div>
                        )}
                    </div>

                    {/* Estimativa de Dias de Gravação */}
                    {values.maxChannels && values.totalStorage && values.hddSlots && (
                        <div className="mt-3 pt-3 border-t border-white/5">
                            <div className="text-[10px] text-slate-500 font-semibold mb-1">Estimativa de Gravação</div>
                            <div className="text-[9px] text-slate-400">
                                {(() => {
                                    // Assumindo 4MP @ 6Mbps por câmera, gravação contínua
                                    const bitratePerCamera = 6; // Mbps
                                    const totalBitrate = values.maxChannels * bitratePerCamera;
                                    const storageGB = totalStorageGB;
                                    const gbPerDay = (totalBitrate * 60 * 60 * 24) / 8 / 1024; // GB/dia
                                    const days = Math.floor(storageGB / gbPerDay);

                                    return `~${days} dias (${values.maxChannels} câmeras @ 4MP contínua)`;
                                })()}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Erros */}
            {errors.length > 0 && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 space-y-1">
                    {errors.map((error, idx) => (
                        <div key={idx} className="text-[10px] text-red-300">
                            • {error}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default NVRBulkEditFields;
