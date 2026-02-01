import { Node, Connection } from '../types';

/**
 * Calculate port usage for a specific node
 */
export function calculatePortUsage(nodeId: string, connections: Connection[] = []): { used: number } {
    if (!connections) return { used: 0 };
    const used = connections.filter(
        c => c.sourceId === nodeId || c.targetId === nodeId
    ).length;

    return { used };
}

/**
 * Update ports information for a node
 */
export function updateNodePorts(node: Node, connections: Connection[]): Node {
    if (!node.ports) return node;

    const { used } = calculatePortUsage(node.id, connections);

    return {
        ...node,
        ports: {
            ...node.ports,
            used,
            available: node.ports.total - used
        }
    };
}

/**
 * Check if a node has available ports
 */
export function hasAvailablePorts(node: Node, connections: Connection[]): boolean {
    if (!node.ports) return true; // No port limit

    const { used } = calculatePortUsage(node.id, connections);
    return used < node.ports.total;
}

/**
 * Get port utilization percentage
 */
export function getPortUtilization(node: Node, connections: Connection[]): number {
    if (!node.ports) return 0;

    const { used } = calculatePortUsage(node.id, connections);
    return (used / node.ports.total) * 100;
}

/**
 * Get color based on port utilization
 */
export function getPortColor(utilization: number): string {
    if (utilization >= 100) return '#ef4444'; // red-500
    if (utilization >= 90) return '#f97316'; // orange-500
    if (utilization >= 70) return '#eab308'; // yellow-500
    return '#10b981'; // green-500
}
