/**
 * WALL MOUNT INDICATOR COMPONENT
 * Indicador visual de montagem de dispositivo em parede
 */

import React from 'react';
import { Node, Wall } from '../types';
import { getPositionOnWall } from '../utils/wallMounting';

interface WallMountIndicatorProps {
    node: Node;
    wall: Wall;
    scale: number;
    showDetails?: boolean;
}

/**
 * Componente que renderiza indicador visual de montagem em parede
 */
export const WallMountIndicator: React.FC<WallMountIndicatorProps> = ({
    node,
    wall,
    scale,
    showDetails = false
}) => {
    if (!node.wallMount) {
        return null;
    }

    const { offsetAlongWall, mountingSide, mountingHeight } = node.wallMount;

    // Posição de fixação na parede
    const wallPoint = getPositionOnWall(wall, offsetAlongWall);

    // Cor baseada no lado de montagem
    const color = mountingSide === 'internal' ? '#10B981' : '#F59E0B';

    return (
        <g className="wall-mount-indicator" style={{ pointerEvents: 'none' }}>
            {/* Linha de fixação */}
            <line
                x1={node.x}
                y1={node.y}
                x2={wallPoint.x}
                y2={wallPoint.y}
                stroke={color}
                strokeWidth={1.5 / scale}
                strokeDasharray={`${3 / scale},${2 / scale}`}
                opacity="0.6"
            />

            {/* Ponto de fixação na parede */}
            <circle
                cx={wallPoint.x}
                cy={wallPoint.y}
                r={4 / scale}
                fill={color}
                opacity="0.8"
            />

            {/* Anel externo */}
            <circle
                cx={wallPoint.x}
                cy={wallPoint.y}
                r={6 / scale}
                fill="none"
                stroke={color}
                strokeWidth={1 / scale}
                opacity="0.6"
            />

            {/* Detalhes (quando selecionado) */}
            {showDetails && (
                <g transform={`translate(${wallPoint.x}, ${wallPoint.y})`}>
                    {/* Background do texto */}
                    <rect
                        x={8 / scale}
                        y={-12 / scale}
                        width={80 / scale}
                        height={24 / scale}
                        fill="rgba(0, 0, 0, 0.8)"
                        rx={3 / scale}
                    />

                    {/* Texto de detalhes */}
                    <text
                        x={10 / scale}
                        y={0}
                        fontSize={9 / scale}
                        fill={color}
                        fontWeight="bold"
                        style={{ userSelect: 'none' }}
                    >
                        {mountingSide === 'internal' ? 'Interno' : 'Externo'}
                    </text>
                    <text
                        x={10 / scale}
                        y={8 / scale}
                        fontSize={8 / scale}
                        fill="#9CA3AF"
                        style={{ userSelect: 'none' }}
                    >
                        h: {mountingHeight}m
                    </text>
                </g>
            )}

            {/* Ícone de montagem no dispositivo */}
            <g transform={`translate(${node.x}, ${node.y})`}>
                <circle
                    cx={0}
                    cy={0}
                    r={3 / scale}
                    fill={color}
                    opacity="0.3"
                />
            </g>
        </g>
    );
};

export default WallMountIndicator;
