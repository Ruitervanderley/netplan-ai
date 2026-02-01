import React from 'react';
import { Node, Connection } from '../types';
import { getPortUtilization, getPortColor } from '../utils/portManagement';

interface PortBadgeProps {
    node: Node;
    connections: Connection[];
    viewMode?: 'normal' | 'compact' | 'micro';
}

const PortBadge: React.FC<PortBadgeProps> = ({ node, connections, viewMode = 'normal' }) => {
    if (!node.ports) return null;

    const utilization = getPortUtilization(node, connections);
    const color = getPortColor(utilization);
    const isOverloaded = utilization >= 100;

    // Hide badges in micro mode, scale down in compact
    if (viewMode === 'micro') return null;
    const scale = viewMode === 'compact' ? 0.7 : 1;

    return (
        <g transform={`translate(0, ${-45 * scale}) scale(${scale})`} className="print-hide">
            <rect
                x="-20"
                y="-10"
                width="40"
                height="18"
                rx="4"
                fill={color}
                fillOpacity="0.9"
                stroke="white"
                strokeWidth="1"
                className={isOverloaded ? 'animate-pulse' : ''}
            />
            <text
                textAnchor="middle"
                y="3"
                fill="white"
                fontSize="10"
                fontWeight="bold"
                className="pointer-events-none select-none font-mono"
            >
                {node.ports.used}/{node.ports.total}
            </text>
        </g>
    );
};

export default PortBadge;
