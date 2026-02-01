/**
 * SWITCH BULK EDIT FIELDS
 * Formulário de edição em massa para switches
 */

import React from 'react';
import { SwitchConfig } from '../../types';
import { Network, Zap, Gauge, Shield, Settings } from 'lucide-react';

interface SwitchBulkEditFieldsProps {
    values: Partial<SwitchConfig>;
    onChange: (updates: Partial<SwitchConfig>) => void;
    errors?: string[];
}

export const SwitchBulkEditFields: React.FC<SwitchBulkEditFieldsProps> = ({
    values,
    onChange,
    errors = []
}) => {
    // Calcular budget recomendado
    const recommendedBudget = values.totalPorts && values.poePerPort
        ? Math.ceil((values.totalPorts * values.poePerPort * 0.7) / 10) * 10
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
                    placeholder="Ex: TL-SG1024DE"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 transition-all font-mono placeholder:text-slate-700"
                />
            </div>

            {/* Total de Portas */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Network className="w-3 h-3" />
                    Total de Portas
                </label>
                <div className="grid grid-cols-4 gap-2">
                    {[8, 16, 24, 48].map((ports) => (
                        <button
                            key={ports}
                            onClick={() => onChange({ totalPorts: ports as any })}
                            className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${values.totalPorts === ports
                                    ? 'bg-blue-600 text-white border-2 border-blue-400'
                                    : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'
                                }`}
                        >
                            {ports}
                        </button>
                    ))}
                </div>
            </div>

            {/* Velocidade de Porta */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Gauge className="w-3 h-3" />
                    Velocidade de Porta
                </label>
                <div className="grid grid-cols-3 gap-2">
                    <button
                        onClick={() => onChange({ portSpeed: '100' })}
                        className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${values.portSpeed === '100'
                                ? 'bg-green-600 text-white border-2 border-green-400'
                                : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'
                            }`}
                    >
                        100 Mbps
                    </button>
                    <button
                        onClick={() => onChange({ portSpeed: '1000' })}
                        className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${values.portSpeed === '1000'
                                ? 'bg-green-600 text-white border-2 border-green-400'
                                : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'
                            }`}
                    >
                        1 Gbps
                    </button>
                    <button
                        onClick={() => onChange({ portSpeed: '10000' })}
                        className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${values.portSpeed === '10000'
                                ? 'bg-green-600 text-white border-2 border-green-400'
                                : 'bg-slate-900 text-slate-400 border border-slate-700 hover:bg-slate-800'
                            }`}
                    >
                        10 Gbps
                    </button>
                </div>
            </div>

            {/* PoE por Porta */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Zap className="w-3 h-3" />
                    PoE por Porta (Watts)
                </label>
                <div className="flex items-center gap-2">
                    <input
                        type="number"
                        value={values.poePerPort || 0}
                        onChange={(e) => onChange({ poePerPort: parseFloat(e.target.value) })}
                        min={0}
                        max={60}
                        step={0.5}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono text-center"
                    />
                    <span className="text-xs text-slate-500">W</span>
                </div>
                <div className="text-[9px] text-slate-600 pl-1">
                    {values.poePerPort === 0 && 'Sem PoE'}
                    {values.poePerPort && values.poePerPort <= 15.4 && '✓ IEEE 802.3af (PoE)'}
                    {values.poePerPort && values.poePerPort > 15.4 && values.poePerPort <= 30 && '✓ IEEE 802.3at (PoE+)'}
                    {values.poePerPort && values.poePerPort > 30 && values.poePerPort <= 60 && '✓ IEEE 802.3bt (PoE++)'}
                </div>
            </div>

            {/* Budget PoE Total */}
            {values.poePerPort && values.poePerPort > 0 && (
                <div className="space-y-2">
                    <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">
                        Budget PoE Total (Watts)
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            type="number"
                            value={values.totalPoeBudget || 0}
                            onChange={(e) => onChange({ totalPoeBudget: parseFloat(e.target.value) })}
                            min={0}
                            max={1000}
                            step={10}
                            className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono text-center"
                        />
                        <span className="text-xs text-slate-500">W</span>
                    </div>
                    {recommendedBudget > 0 && (
                        <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-2">
                            <div className="text-[9px] text-blue-300">
                                💡 Recomendado: {recommendedBudget}W (70% das portas)
                            </div>
                            {values.totalPoeBudget && values.totalPoeBudget < recommendedBudget && (
                                <div className="text-[9px] text-orange-400 mt-1">
                                    ⚠️ Budget pode ser insuficiente
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* VLAN Support */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Shield className="w-3 h-3" />
                    Suporte a VLAN
                </label>
                <div className="flex items-center gap-2 bg-slate-900 p-3 rounded-lg border border-slate-800">
                    <input
                        type="checkbox"
                        checked={values.vlanSupport ?? false}
                        onChange={(e) => onChange({ vlanSupport: e.target.checked })}
                        className="w-4 h-4 rounded border-slate-700 text-blue-600 focus:ring-blue-500 focus:ring-offset-slate-900"
                    />
                    <span className="text-xs text-slate-300">Habilitado</span>
                </div>
            </div>

            {/* VLAN Padrão */}
            {values.vlanSupport && (
                <div className="space-y-2">
                    <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">
                        VLAN Padrão
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            type="number"
                            value={values.defaultVlan || 1}
                            onChange={(e) => onChange({ defaultVlan: parseInt(e.target.value) })}
                            min={1}
                            max={4094}
                            className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono text-center"
                        />
                    </div>
                    <div className="text-[9px] text-slate-600 pl-1">
                        VLAN ID válido: 1-4094
                    </div>
                </div>
            )}

            {/* Gerenciável */}
            <div className="space-y-2">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter flex items-center gap-1">
                    <Settings className="w-3 h-3" />
                    Switch Gerenciável
                </label>
                <div className="flex items-center gap-2 bg-slate-900 p-3 rounded-lg border border-slate-800">
                    <input
                        type="checkbox"
                        checked={values.manageable ?? false}
                        onChange={(e) => onChange({ manageable: e.target.checked })}
                        className="w-4 h-4 rounded border-slate-700 text-blue-600 focus:ring-blue-500 focus:ring-offset-slate-900"
                    />
                    <span className="text-xs text-slate-300">Sim (Web/CLI)</span>
                </div>
            </div>

            {/* Resumo */}
            {values.totalPorts && values.portSpeed && (
                <div className="bg-black/20 p-3 rounded-lg border border-white/5">
                    <div className="text-[10px] text-slate-500 font-semibold mb-2">Resumo</div>
                    <div className="space-y-1 text-[9px] text-slate-400">
                        <div>• {values.totalPorts} portas @ {values.portSpeed === '100' ? '100 Mbps' : values.portSpeed === '1000' ? '1 Gbps' : '10 Gbps'}</div>
                        {values.poePerPort && values.poePerPort > 0 && (
                            <div>• PoE: {values.poePerPort}W/porta (Budget: {values.totalPoeBudget || 0}W)</div>
                        )}
                        {values.vlanSupport && (
                            <div>• VLAN habilitada (Padrão: {values.defaultVlan || 1})</div>
                        )}
                        {values.manageable && (
                            <div>• Gerenciável via Web/CLI</div>
                        )}
                    </div>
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

export default SwitchBulkEditFields;
