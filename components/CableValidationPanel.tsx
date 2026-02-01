/**
 * Cable Routing Validation & Statistics Panel
 * Shows route information, conflicts, and cable bundling details
 */

import React from 'react';
import { AlertCircle, Info, AlertTriangle, Zap, Wifi, Camera } from 'lucide-react';
import { CableRoute } from '../hooks/useCableRouting';

interface CableValidationPanelProps {
  routes: Map<string, CableRoute>;
  bundledCables: Array<{
    id: string;
    types: string[];
    count: number;
    mainPath: Array<{ x: number; y: number }>;
    length: number;
  }>;
  conflicts: Array<{
    type: string;
    description: string;
    severity: 'info' | 'warning' | 'error';
  }>;
  isOpen: boolean;
  onClose: () => void;
}

export const CableValidationPanel: React.FC<CableValidationPanelProps> = ({
  routes,
  bundledCables,
  conflicts,
  isOpen,
  onClose
}) => {
  if (!isOpen) return null;

  // Calculate statistics
  const routeArray = Array.from(routes.values()) as CableRoute[];
  const totalRoutes = routeArray.length;
  const successfulRoutes = routeArray.filter((r: CableRoute) => r.success).length;
  
  const lengthByType: Record<string, number> = {};
  routeArray.forEach((route: CableRoute) => {
    if (!lengthByType[route.type]) lengthByType[route.type] = 0;
    lengthByType[route.type] += route.length;
  });

  const totalLength = Object.values(lengthByType).reduce((a, b) => a + b, 0);

  const cableIcons: Record<string, React.ReactNode> = {
    cftv: <Camera className="w-4 h-4 text-red-400" />,
    rede: <Wifi className="w-4 h-4 text-blue-400" />,
    energia: <Zap className="w-4 h-4 text-yellow-400" />
  };

  const cableNames: Record<string, string> = {
    cftv: 'CFTV/Coaxial',
    rede: 'Rede/Ethernet',
    energia: 'Energia/Power'
  };

  return (
    <div className="fixed bottom-0 right-0 bg-slate-900 border-t border-l border-slate-700 rounded-tl-xl shadow-2xl w-96 max-h-[50vh] overflow-y-auto z-40 animate-in slide-in-from-bottom-4 duration-200">
      {/* Header */}
      <div className="sticky top-0 bg-slate-800/80 backdrop-blur border-b border-slate-700 px-4 py-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          Validação de Rotas
        </h3>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white transition-colors"
        >
          ✕
        </button>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
            <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">Rotas</div>
            <div className="text-lg font-bold text-white">{totalRoutes}</div>
            <div className="text-[10px] text-emerald-400">
              {successfulRoutes}/{totalRoutes} otimizadas
            </div>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
            <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">Comprimento Total</div>
            <div className="text-lg font-bold text-white">{totalLength.toFixed(1)}m</div>
            <div className="text-[10px] text-slate-400">
              {Object.keys(lengthByType).length} tipos
            </div>
          </div>
        </div>

        {/* Cable Length by Type */}
        {Object.entries(lengthByType).length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-400 uppercase">Por Tipo</h4>
            {Object.entries(lengthByType).map(([type, length]) => (
              <div key={type} className="flex items-center justify-between bg-slate-800/30 rounded px-3 py-2">
                <div className="flex items-center gap-2">
                  {cableIcons[type] || <div className="w-4 h-4 bg-gray-500 rounded" />}
                  <span className="text-xs text-slate-300">{cableNames[type] || type}</span>
                </div>
                <span className="text-xs font-bold text-white">{length.toFixed(1)}m</span>
              </div>
            ))}
          </div>
        )}

        {/* Bundled Cables */}
        {bundledCables.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-400 uppercase">Agrupamentos</h4>
            {bundledCables.map((bundle: any) => (
              <div key={bundle.id} className="bg-slate-800/30 rounded px-3 py-2 text-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-slate-300">{bundle.count} cabos</span>
                  <span className="text-slate-500">{bundle.length.toFixed(1)}m</span>
                </div>
                <div className="flex gap-1 flex-wrap">
                  {bundle.types.map((type: string, idx: number) => (
                    <span
                      key={idx}
                      className="bg-slate-700 text-slate-200 px-2 py-1 rounded text-[9px]"
                    >
                      {cableNames[type] || type}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Conflicts */}
        {conflicts.length > 0 && (
          <div className="space-y-2 border-t border-slate-700 pt-3">
            <h4 className="text-xs font-bold text-slate-400 uppercase">Alertas</h4>
            {conflicts.map((conflict, idx: number) => {
              const iconMap = {
                info: <Info className="w-3.5 h-3.5 text-blue-400" />,
                warning: <AlertTriangle className="w-3.5 h-3.5 text-yellow-400" />,
                error: <AlertCircle className="w-3.5 h-3.5 text-red-400" />
              };

              const bgMap = {
                info: 'bg-blue-950/30 border-blue-900/50',
                warning: 'bg-yellow-950/30 border-yellow-900/50',
                error: 'bg-red-950/30 border-red-900/50'
              };

              return (
                <div
                  key={idx}
                  className={`${bgMap[conflict.severity]} border rounded px-3 py-2 flex gap-2`}
                >
                  <div className="flex-shrink-0 mt-0.5">{iconMap[conflict.severity]}</div>
                  <p className="text-[11px] text-slate-300 leading-tight">
                    {conflict.description}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* No Data State */}
        {totalRoutes === 0 && (
          <div className="text-center py-8">
            <div className="text-slate-500 text-sm">
              Nenhuma rota para validar
            </div>
            <div className="text-xs text-slate-600 mt-1">
              Crie conexões entre dispositivos
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CableValidationPanel;
