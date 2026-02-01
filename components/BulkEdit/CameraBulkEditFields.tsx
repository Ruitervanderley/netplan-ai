/**
 * CAMERA BULK EDIT FIELDS
 * Formulário de edição em massa para câmeras
 */

import React from 'react';
import { CameraConfig } from '../../types';
import { Camera, Zap, Activity, Video, Eye, Aperture } from 'lucide-react';
import { calculateFOV, RESOLUTION_MIN_BITRATE, RESOLUTION_RECOMMENDED_BITRATE } from '../../utils/cameraSpecs';

interface CameraBulkEditFieldsProps {
    values: Partial<CameraConfig>;
    onChange: (updates: Partial<CameraConfig>) => void;
    errors?: string[];
}

export const CameraBulkEditFields: React.FC<CameraBulkEditFieldsProps> = ({
    values,
    onChange,
    errors = []
}) => {
    const handleLensChange = (lens: string) => {
        const fov = calculateFOV(lens);
        onChange({ lens: lens as any, fov });
    };

    const isIP = values.cameraType === 'ip';
    const isAnalog = values.cameraType === 'analog';

    return (
        <div className="space-y-4">
            {/* Tipo de Câmera */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Camera className="w-3 h-3" />
                    Tipo de Câmera
                </label>
                <div className="grid grid-cols-2 gap-2">
                    <button
                        onClick={() => onChange({ cameraType: 'ip', poeEnabled: true })}
                        className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${isIP
                                ? 'bg-blue-600 text-white border-2 border-blue-400'
                                : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'
                            }`}
                    >
                        IP (PoE)
                    </button>
                    <button
                        onClick={() => onChange({ cameraType: 'analog', poeEnabled: false, poePower: 0 })}
                        className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${isAnalog
                                ? 'bg-orange-600 text-white border-2 border-orange-400'
                                : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'
                            }`}
                    >
                        Analógica (CFTV)
                    </button>
                </div>
            </div>

            {/* Modelo */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">
                    Modelo
                </label>
                <input
                    type="text"
                    value={values.model || ''}
                    onChange={(e) => onChange({ model: e.target.value })}
                    placeholder="Ex: DS-2CD2143G2"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 transition-all font-mono placeholder:text-slate-700"
                />
            </div>

            {/* Resolução */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Eye className="w-3 h-3" />
                    Resolução
                </label>
                <select
                    value={values.resolution || ''}
                    onChange={(e) => onChange({ resolution: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono"
                >
                    <option value="">Selecione...</option>
                    <option value="2MP">2MP (1920x1080)</option>
                    <option value="4MP">4MP (2560x1440)</option>
                    <option value="5MP">5MP (2560x1920)</option>
                    <option value="8MP">8MP (3840x2160 - 4K)</option>
                    <option value="12MP">12MP (4000x3000)</option>
                </select>
                {values.resolution && (
                    <div className="text-[9px] text-slate-600 pl-1">
                        Bitrate recomendado: {RESOLUTION_RECOMMENDED_BITRATE[values.resolution] / 1024} Mbps
                    </div>
                )}
            </div>

            {/* Lente */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Aperture className="w-3 h-3" />
                    Lente
                </label>
                <select
                    value={values.lens || ''}
                    onChange={(e) => handleLensChange(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono"
                >
                    <option value="">Selecione...</option>
                    <option value="2.8mm">2.8mm (FOV: 103°)</option>
                    <option value="3.6mm">3.6mm (FOV: 84°)</option>
                    <option value="6mm">6mm (FOV: 54°)</option>
                    <option value="8mm">8mm (FOV: 40°)</option>
                    <option value="12mm">12mm (FOV: 28°)</option>
                </select>
                {values.fov && (
                    <div className="text-[9px] text-blue-400 pl-1 font-semibold">
                        Campo de Visão: {values.fov}° horizontal
                    </div>
                )}
            </div>

            {/* PoE (apenas para IP) */}
            {isIP && (
                <>
                    <div className="space-y-2">
                        <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                            <Zap className="w-3 h-3" />
                            PoE (Power over Ethernet)
                        </label>
                        <div className="flex items-center gap-2 bg-slate-900 p-3 rounded-lg border border-slate-800">
                            <input
                                type="checkbox"
                                checked={values.poeEnabled ?? false}
                                onChange={(e) => onChange({ poeEnabled: e.target.checked })}
                                className="w-4 h-4 rounded border-slate-700 text-blue-600 focus:ring-blue-500 focus:ring-offset-slate-900"
                            />
                            <span className="text-xs text-slate-300">Habilitado</span>
                        </div>
                    </div>

                    {values.poeEnabled && (
                        <div className="space-y-2">
                            <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">
                                Consumo PoE (Watts)
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="number"
                                    value={values.poePower || 0}
                                    onChange={(e) => onChange({ poePower: parseFloat(e.target.value) })}
                                    min={0}
                                    max={60}
                                    step={0.5}
                                    className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono text-center"
                                />
                                <span className="text-xs text-slate-500">W</span>
                            </div>
                            <div className="text-[9px] text-slate-600 pl-1">
                                {values.poePower && values.poePower <= 15.4 && '✓ IEEE 802.3af (PoE)'}
                                {values.poePower && values.poePower > 15.4 && values.poePower <= 30 && '✓ IEEE 802.3at (PoE+)'}
                                {values.poePower && values.poePower > 30 && values.poePower <= 60 && '✓ IEEE 802.3bt (PoE++)'}
                                {values.poePower && values.poePower > 60 && '⚠️ Excede limite de 60W'}
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Bitrate (apenas para IP) */}
            {isIP && (
                <div className="space-y-2">
                    <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                        <Activity className="w-3 h-3" />
                        Bitrate (kbps)
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            type="number"
                            value={values.bitrate || 0}
                            onChange={(e) => onChange({ bitrate: parseInt(e.target.value) })}
                            min={1024}
                            max={16384}
                            step={1024}
                            className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono text-center"
                        />
                        <span className="text-xs text-slate-500">kbps</span>
                    </div>
                    {values.resolution && values.bitrate && (
                        <div className="text-[9px] pl-1">
                            {values.bitrate < RESOLUTION_MIN_BITRATE[values.resolution] && (
                                <span className="text-red-400">⚠️ Muito baixo para {values.resolution}</span>
                            )}
                            {values.bitrate >= RESOLUTION_MIN_BITRATE[values.resolution] &&
                                values.bitrate < RESOLUTION_RECOMMENDED_BITRATE[values.resolution] && (
                                    <span className="text-orange-400">⚠️ Abaixo do recomendado</span>
                                )}
                            {values.bitrate >= RESOLUTION_RECOMMENDED_BITRATE[values.resolution] && (
                                <span className="text-green-400">✓ Adequado</span>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* FPS */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Video className="w-3 h-3" />
                    FPS (Quadros por Segundo)
                </label>
                <select
                    value={values.fps || ''}
                    onChange={(e) => onChange({ fps: parseInt(e.target.value) as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono"
                >
                    <option value="">Selecione...</option>
                    <option value="15">15 FPS</option>
                    <option value="20">20 FPS</option>
                    <option value="25">25 FPS</option>
                    <option value="30">30 FPS</option>
                </select>
            </div>

            {/* Perfil de Gravação */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">
                    Perfil de Gravação
                </label>
                <select
                    value={values.recordingProfile || ''}
                    onChange={(e) => onChange({ recordingProfile: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono"
                >
                    <option value="">Selecione...</option>
                    <option value="continuous">Contínua (24/7)</option>
                    <option value="motion">Por Movimento</option>
                    <option value="scheduled">Agendada</option>
                </select>
            </div>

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

export default CameraBulkEditFields;
