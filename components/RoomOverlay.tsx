import React from 'react';
import { Room } from '../types';

interface RoomOverlayProps {
    rooms: Room[];
    visible: boolean;
    mode: 'SELECT' | 'CONNECT' | 'ADD' | 'DRAW_WALL' | 'ADD_NOTE' | 'ADD_STRUCTURE' | 'ASSIGN_INFRA' | 'DETECT_ROOM' | 'DRAW_INFRA' | 'ADD_PASSAGE';
    onSelect?: (ids: string[]) => void;
    selectedIds?: string[];
    onContextMenu?: (roomId: string, x: number, y: number) => void;
}

/** Tamanho do rótulo conforme a área em m². Caixa generosa para evitar corte (ç, ², negrito). */
function getLabelSize(room: Room): { fontSize: number; rectW: number; rectH: number; y: number; displayLabel: string } {
    const areaM2 = room.area && room.area > 0 ? room.area : 10;
    const sqrtArea = Math.sqrt(areaM2);
    const scale = Math.max(0.55, Math.min(2, sqrtArea / 4));
    const fontSize = Math.round(Math.max(9, Math.min(18, 8 + scale * 5)));
    const rectH = Math.round(Math.max(18, Math.min(40, 14 + scale * 10)));
    const paddingH = 22;
    const charWidth = fontSize * 0.7;
    const maxChars = Math.max(16, Math.floor(280 / charWidth));
    const displayLabel = room.label.length > maxChars
        ? room.label.slice(0, maxChars - 1) + '…'
        : room.label;
    const textW = displayLabel.length * charWidth;
    const rectW = Math.round(Math.max(80, Math.min(380, (textW + paddingH * 2) * 1.15)));
    const y = Math.round(rectH * 0.42);
    return { fontSize, rectW, rectH, y, displayLabel };
}

const RoomOverlay: React.FC<RoomOverlayProps> = ({ rooms, visible, mode, onSelect, selectedIds, onContextMenu }) => {
    if (!visible || rooms.length === 0) return null;

    const overlayPointerEvents = mode === 'SELECT' ? 'pointer-events-auto' : 'pointer-events-none';

    return (
        <g className="room-overlay pointer-events-none">
            {rooms.map(room => {
                const isSelected = selectedIds?.includes(room.id);
                const { fontSize, rectW, rectH, y, displayLabel } = getLabelSize(room);
                const halfW = rectW / 2;
                const halfH = rectH / 2;

                const labelBlock = (
                    <g transform={`translate(${room.centerX}, ${room.centerY})`} style={{ overflow: 'visible' }}>
                        <rect
                            x={-halfW}
                            y={-halfH}
                            width={rectW}
                            height={rectH}
                            rx="4"
                            fill={room.color}
                            fillOpacity={room.polygon?.length ? "0.95" : "0.9"}
                            className="print-room-label-bg"
                        />
                        <text
                            textAnchor="middle"
                            y={y}
                            fill="white"
                            fontSize={fontSize}
                            fontWeight="bold"
                            className="pointer-events-none select-none print-room-text"
                            style={{ overflow: 'visible' }}
                        >
                            {displayLabel}
                        </text>
                    </g>
                );

                if (room.polygon && room.polygon.length > 0) {
                    const points = room.polygon.map(p => `${p.x},${p.y}`).join(' ');

                    return (
                        <g key={room.id}>
                            <polygon
                                points={points}
                                fill={room.color}
                                fillOpacity={isSelected ? "0.25" : "0.15"}
                                stroke={isSelected ? "#fff" : room.color}
                                strokeWidth={isSelected ? "3" : "2"}
                                strokeDasharray={isSelected ? "none" : "8,4"}
                                className={`${overlayPointerEvents} cursor-pointer hover:fill-opacity-30 transition-all print-room-polygon`}
                                data-type="room"
                                onClick={(e) => {
                                    if (mode !== 'SELECT') return;
                                    e.stopPropagation();
                                    e.preventDefault();
                                    onSelect?.([room.id]);
                                }}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onContextMenu?.(room.id, e.clientX, e.clientY);
                                }}
                            />
                            {labelBlock}
                        </g>
                    );
                }

                const width = room.bounds.maxX - room.bounds.minX;
                const height = room.bounds.maxY - room.bounds.minY;

                return (
                    <g key={room.id}>
                        <rect
                            x={room.bounds.minX}
                            y={room.bounds.minY}
                            width={width}
                            height={height}
                            fill={room.color}
                            fillOpacity={isSelected ? "0.2" : "0.1"}
                            stroke={isSelected ? "#fff" : room.color}
                            strokeWidth={isSelected ? "3" : "2"}
                            strokeDasharray={isSelected ? "none" : "8,4"}
                            className={`${overlayPointerEvents} cursor-pointer hover:fill-opacity-20 transition-all print-room-polygon`}
                            data-type="room"
                            onClick={(e) => {
                                if (mode !== 'SELECT') return;
                                e.stopPropagation();
                                e.preventDefault();
                                onSelect?.([room.id]);
                            }}
                            onContextMenu={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onContextMenu?.(room.id, e.clientX, e.clientY);
                            }}
                        />
                        {labelBlock}
                    </g>
                );
            })}
        </g>
    );
};

export default RoomOverlay;
