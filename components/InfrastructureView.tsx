import React from 'react';
import { InfrastructureSegment, InfrastructureType } from '../types';
import { INFRASTRUCTURE_SPECS, PIXELS_PER_METER } from '../constants';
import { InfrastructureCapacityInfo } from '../hooks/useInfrastructureCapacity';

interface InfrastructureViewProps {
    segment: InfrastructureSegment;
    isSelected: boolean;
    capacityInfo?: InfrastructureCapacityInfo;
    onPointerDown: (e: React.PointerEvent, id: string, type: 'infrastructure') => void;
}

const InfrastructureView: React.FC<InfrastructureViewProps> = React.memo(({ segment, isSelected, capacityInfo, onPointerDown }) => {
    const spec = INFRASTRUCTURE_SPECS[segment.type];
    const color = spec?.color || '#cbd5e1';
    
    // Convert width from centimeters to pixels
    // segment.width is in cm, PIXELS_PER_METER = 40 pixels/meter = 0.4 pixels/cm
    const width = ((segment.width || spec?.defaultWidth || 10) * PIXELS_PER_METER) / 100;

    // Calculate length for display
    const m = (Math.hypot(segment.x2 - segment.x1, segment.y2 - segment.y1) / PIXELS_PER_METER).toFixed(1);
    
    // Capacity visualization
    const utilization = capacityInfo ? capacityInfo.utilizationPercent : 0;
    const isFull = capacityInfo?.isFull || false;
    const isNearCapacity = capacityInfo?.isNearCapacity || false;
    
    // Color based on capacity
    let capacityColor = color;
    if (isFull) {
        capacityColor = '#ef4444'; // Red when full
    } else if (isNearCapacity) {
        capacityColor = '#f59e0b'; // Amber when near capacity
    }

    return (
        <g
            onPointerDown={(e) => onPointerDown(e, segment.id, 'infrastructure')}
            className="cursor-pointer group"
        >
            {/* Invisible wider hit area for easy selection */}
            <line
                x1={segment.x1} y1={segment.y1}
                x2={segment.x2} y2={segment.y2}
                stroke="transparent"
                strokeWidth={Math.max(width + 20, 20)}
            />

            {/* Capacity indicator background (full width) */}
            {capacityInfo && capacityInfo.totalCapacity > 0 && (
                <line
                    x1={segment.x1} y1={segment.y1}
                    x2={segment.x2} y2={segment.y2}
                    stroke="rgba(0,0,0,0.2)"
                    strokeWidth={width + 4}
                    strokeLinecap="round"
                />
            )}

            {/* Capacity fill (used capacity visualization) */}
            {capacityInfo && capacityInfo.totalCapacity > 0 && utilization > 0 && (
                <line
                    x1={segment.x1} y1={segment.y1}
                    x2={segment.x2} y2={segment.y2}
                    stroke={capacityColor}
                    strokeWidth={width}
                    strokeLinecap="round"
                    opacity={0.7}
                    strokeDasharray={`${(utilization / 100) * Math.hypot(segment.x2 - segment.x1, segment.y2 - segment.y1)}, 10000`}
                />
            )}

            {/* Main Line */}
            <line
                x1={segment.x1} y1={segment.y1}
                x2={segment.x2} y2={segment.y2}
                stroke={capacityColor}
                strokeWidth={width}
                strokeLinecap="butt"
                opacity={segment.type === InfrastructureType.UNDERFLOOR ? 0.5 : 0.9}
                strokeDasharray={segment.type === InfrastructureType.UNDERFLOOR ? "8,4" : "0"}
            />

            {/* Border for Trays (to look like a channel) */}
            {(segment.type === InfrastructureType.TRAY || segment.type === InfrastructureType.SHAFT) && (
                <>
                    {/* Top Border */}
                    <line
                        x1={segment.x1} y1={segment.y1}
                        x2={segment.x2} y2={segment.y2}
                        stroke="rgba(0,0,0,0.3)"
                        strokeWidth={1}
                        transform={`translate(${-(segment.y2 - segment.y1) / 20}, ${(segment.x2 - segment.x1) / 20})`} // Naive offset
                    />
                </>
            )}

            {/* Selection highlight */}
            {isSelected && (
                <>
                    <line
                        x1={segment.x1} y1={segment.y1}
                        x2={segment.x2} y2={segment.y2}
                        stroke="#3b82f6"
                        strokeWidth={width + 6}
                        strokeOpacity="0.4"
                        strokeLinecap="round"
                    />

                    {/* Endpoints */}
                    <circle cx={segment.x1} cy={segment.y1} r="5" fill="white" stroke="#3b82f6" strokeWidth="2" />
                    <circle cx={segment.x2} cy={segment.y2} r="5" fill="white" stroke="#3b82f6" strokeWidth="2" />

                    {/* Info Label */}
                    <g transform={`translate(${(segment.x1 + segment.x2) / 2}, ${(segment.y1 + segment.y2) / 2})`}>
                        <rect 
                            x={capacityInfo ? "-50" : "-30"} 
                            y="-12" 
                            width={capacityInfo ? "100" : "60"} 
                            height={capacityInfo ? "36" : "24"} 
                            rx="4" 
                            fill="#0f172a" 
                            stroke={capacityColor} 
                            strokeWidth="1" 
                        />
                        <text
                            textAnchor="middle"
                            y="4"
                            fill="white"
                            fontSize="10"
                            className="font-mono font-bold pointer-events-none select-none"
                        >
                            {spec?.label} {m}m
                        </text>
                        {capacityInfo && capacityInfo.totalCapacity > 0 && (
                            <>
                                <text
                                    textAnchor="middle"
                                    y="18"
                                    fill={isFull ? "#ef4444" : isNearCapacity ? "#f59e0b" : "#10b981"}
                                    fontSize="9"
                                    className="font-mono font-semibold pointer-events-none select-none"
                                >
                                    {capacityInfo.usedCapacity}/{capacityInfo.totalCapacity} cabos
                                </text>
                                {isFull && (
                                    <g transform="translate(-45, -8)">
                                        <polygon 
                                            points="0,0 -3,6 3,6" 
                                            fill="#ef4444" 
                                            stroke="#ef4444" 
                                            strokeWidth="0.5"
                                        />
                                    </g>
                                )}
                                {!isFull && isNearCapacity && (
                                    <g transform="translate(-45, -8)">
                                        <polygon 
                                            points="0,0 -3,6 3,6" 
                                            fill="#f59e0b" 
                                            stroke="#f59e0b" 
                                            strokeWidth="0.5"
                                        />
                                    </g>
                                )}
                            </>
                        )}
                    </g>
                </>
            )}
        </g>
    );
});

export default InfrastructureView;
