/**
 * SNAP PREVIEW COMPONENT
 * Componente visual para preview de snap magnético
 */

import React from 'react';
import { SnapResult } from '../hooks/useWallSnap';

interface SnapPreviewProps {
    snap: SnapResult | null;
    scale: number;
}

/**
 * Componente que renderiza o preview visual do snap magnético
 */
export const SnapPreview: React.FC<SnapPreviewProps> = ({ snap, scale }) => {
    if (!snap || !snap.snapped || !snap.previewLine) {
        return null;
    }

    const { previewLine, position, mountingSide } = snap;

    return (
        <g className="snap-preview" style={{ pointerEvents: 'none' }}>
            {/* Linha de conexão tracejada */}
            <line
                x1={previewLine.from.x}
                y1={previewLine.from.y}
                x2={previewLine.to.x}
                y2={previewLine.to.y}
                stroke="#3B82F6"
                strokeWidth={2 / scale}
                strokeDasharray={`${5 / scale},${5 / scale}`}
                opacity="0.6"
            />

            {/* Círculo de snap (ponto de encaixe) */}
            <circle
                cx={previewLine.to.x}
                cy={previewLine.to.y}
                r={8 / scale}
                fill="#3B82F6"
                opacity="0.3"
            />

            {/* Ponto central de snap */}
            <circle
                cx={previewLine.to.x}
                cy={previewLine.to.y}
                r={4 / scale}
                fill="#3B82F6"
                opacity="0.8"
            />

            {/* Indicador de lado de montagem */}
            <g transform={`translate(${position.x}, ${position.y})`}>
                <text
                    x={0}
                    y={-15 / scale}
                    fontSize={10 / scale}
                    fill="#3B82F6"
                    textAnchor="middle"
                    fontWeight="bold"
                    style={{ userSelect: 'none' }}
                >
                    {mountingSide === 'internal' ? '↓ Interno' : '↑ Externo'}
                </text>
            </g>

            {/* Animação de pulso */}
            <circle
                cx={previewLine.to.x}
                cy={previewLine.to.y}
                r={12 / scale}
                fill="none"
                stroke="#3B82F6"
                strokeWidth={2 / scale}
                opacity="0.4"
            >
                <animate
                    attributeName="r"
                    from={8 / scale}
                    to={16 / scale}
                    dur="1s"
                    repeatCount="indefinite"
                />
                <animate
                    attributeName="opacity"
                    from="0.6"
                    to="0"
                    dur="1s"
                    repeatCount="indefinite"
                />
            </circle>
        </g>
    );
};

export default SnapPreview;
