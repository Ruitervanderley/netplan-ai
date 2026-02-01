/**
 * ZONE AMBIGUITY OVERLAY
 * Componente para visualizar ambiguidades detectadas nas zonas
 */

import React from 'react';
import { ZoneAmbiguity } from '../types';
import { AlertTriangle, AlertCircle, Info } from 'lucide-react';

interface ZoneAmbiguityOverlayProps {
    ambiguities: Array<{
        zoneId: string;
        zoneName: string;
        ambiguity: ZoneAmbiguity;
    }>;
    show: boolean;
    onAmbiguityClick?: (zoneId: string, ambiguity: ZoneAmbiguity) => void;
}

export const ZoneAmbiguityOverlay: React.FC<ZoneAmbiguityOverlayProps> = ({
    ambiguities,
    show,
    onAmbiguityClick
}) => {
    if (!show || ambiguities.length === 0) {
        return null;
    }

    // Agrupar por severidade
    const grouped = ambiguities.reduce((acc, item) => {
        const severity = item.ambiguity.severity;
        if (!acc[severity]) acc[severity] = [];
        acc[severity].push(item);
        return acc;
    }, {} as Record<string, typeof ambiguities>);

    return (
        <svg
            style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                zIndex: 10
            }}
        >
            <defs>
                {/* Filtro de brilho para destaque */}
                <filter id="ambiguity-glow">
                    <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                    <feMerge>
                        <feMergeNode in="coloredBlur" />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>
            </defs>

            {/* Renderizar marcadores de ambiguidade */}
            {ambiguities.map((item, idx) => {
                const { ambiguity, zoneId } = item;
                const { location, severity, type } = ambiguity;

                // Cores por severidade
                const colors = {
                    high: '#EF4444',    // Vermelho
                    medium: '#F59E0B',  // Laranja
                    low: '#3B82F6'      // Azul
                };

                const color = colors[severity];

                // Tamanho por severidade
                const sizes = {
                    high: 20,
                    medium: 16,
                    low: 12
                };

                const size = sizes[severity];

                return (
                    <g
                        key={`ambiguity-${idx}`}
                        style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                        onClick={() => onAmbiguityClick?.(zoneId, ambiguity)}
                    >
                        {/* Círculo de fundo pulsante */}
                        <circle
                            cx={location.x}
                            cy={location.y}
                            r={size + 4}
                            fill={color}
                            opacity="0.2"
                            filter="url(#ambiguity-glow)"
                        >
                            <animate
                                attributeName="r"
                                values={`${size + 4};${size + 8};${size + 4}`}
                                dur="2s"
                                repeatCount="indefinite"
                            />
                            <animate
                                attributeName="opacity"
                                values="0.2;0.4;0.2"
                                dur="2s"
                                repeatCount="indefinite"
                            />
                        </circle>

                        {/* Ícone principal */}
                        <circle
                            cx={location.x}
                            cy={location.y}
                            r={size}
                            fill={color}
                            stroke="white"
                            strokeWidth="2"
                            opacity="0.9"
                        />

                        {/* Símbolo de alerta */}
                        <text
                            x={location.x}
                            y={location.y + 5}
                            fontSize={size * 1.2}
                            fill="white"
                            fontWeight="bold"
                            textAnchor="middle"
                            style={{ pointerEvents: 'none' }}
                        >
                            {severity === 'high' ? '!' : severity === 'medium' ? '⚠' : 'i'}
                        </text>

                        {/* Tooltip (aparece no hover) */}
                        <g className="ambiguity-tooltip" opacity="0">
                            <rect
                                x={location.x + size + 10}
                                y={location.y - 30}
                                width="200"
                                height="60"
                                fill="rgba(0, 0, 0, 0.9)"
                                stroke={color}
                                strokeWidth="2"
                                rx="4"
                            />
                            <text
                                x={location.x + size + 20}
                                y={location.y - 15}
                                fontSize="12"
                                fill="white"
                                fontWeight="bold"
                            >
                                {type.toUpperCase().replace('-', ' ')}
                            </text>
                            <text
                                x={location.x + size + 20}
                                y={location.y}
                                fontSize="10"
                                fill="#D1D5DB"
                            >
                                Severidade: {severity}
                            </text>
                            <text
                                x={location.x + size + 20}
                                y={location.y + 15}
                                fontSize="10"
                                fill="#D1D5DB"
                            >
                                {ambiguity.description.substring(0, 30)}...
                            </text>
                        </g>
                    </g>
                );
            })}

            <style>
                {`
          .ambiguity-tooltip {
            transition: opacity 0.2s;
          }
          g:hover .ambiguity-tooltip {
            opacity: 1 !important;
          }
        `}
            </style>
        </svg>
    );
};

/**
 * AMBIGUITY STATS PANEL
 * Painel lateral com estatísticas de ambiguidades
 */

interface AmbiguityStatsPanelProps {
    stats: {
        total: number;
        high: number;
        medium: number;
        low: number;
        byType: {
            gap: number;
            overlap: number;
            'thin-wall': number;
            'diagonal-leak': number;
        };
    };
    show: boolean;
    onClose: () => void;
}

export const AmbiguityStatsPanel: React.FC<AmbiguityStatsPanelProps> = ({
    stats,
    show,
    onClose
}) => {
    if (!show) return null;

    const typeLabels = {
        gap: 'Gaps nas Paredes',
        overlap: 'Sobreposições',
        'thin-wall': 'Paredes Finas',
        'diagonal-leak': 'Vazamentos Diagonais'
    };

    return (
        <div
            className="fixed top-20 right-4 w-80 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 z-50"
            style={{ maxHeight: '80vh', overflowY: 'auto' }}
        >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-orange-500" />
                    <h3 className="font-semibold text-gray-900 dark:text-white">
                        Ambiguidades Detectadas
                    </h3>
                </div>
                <button
                    onClick={onClose}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                >
                    <span className="text-gray-500">×</span>
                </button>
            </div>

            {/* Stats */}
            <div className="p-4 space-y-4">
                {/* Total */}
                <div className="bg-gray-50 dark:bg-gray-900 p-3 rounded-lg">
                    <div className="text-sm text-gray-600 dark:text-gray-400">Total</div>
                    <div className="text-2xl font-bold text-gray-900 dark:text-white">
                        {stats.total}
                    </div>
                </div>

                {/* Por Severidade */}
                <div>
                    <div className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Por Severidade
                    </div>
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-red-500"></div>
                                <span className="text-sm text-gray-700 dark:text-gray-300">Alta</span>
                            </div>
                            <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                {stats.high}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-orange-500"></div>
                                <span className="text-sm text-gray-700 dark:text-gray-300">Média</span>
                            </div>
                            <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                {stats.medium}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                                <span className="text-sm text-gray-700 dark:text-gray-300">Baixa</span>
                            </div>
                            <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                {stats.low}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Por Tipo */}
                <div>
                    <div className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Por Tipo
                    </div>
                    <div className="space-y-2">
                        {Object.entries(stats.byType).map(([type, count]) => (
                            (count as number) > 0 && (
                                <div key={type} className="flex items-center justify-between">
                                    <span className="text-sm text-gray-700 dark:text-gray-300">
                                        {typeLabels[type as keyof typeof typeLabels]}
                                    </span>
                                    <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                        {count}
                                    </span>
                                </div>
                            )
                        ))}
                    </div>
                </div>

                {/* Ações */}
                <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                    <button
                        className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
                        onClick={() => {
                            // TODO: Implementar ação de correção automática
                            console.log('Auto-fix ambiguities');
                        }}
                    >
                        Tentar Correção Automática
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ZoneAmbiguityOverlay;
