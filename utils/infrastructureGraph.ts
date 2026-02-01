/**
 * INFRASTRUCTURE GRAPH UTILITIES
 * Builds a network graph of infrastructure segments for intelligent cable routing
 */

import { InfrastructureSegment } from '../types';

export interface InfraNode {
    id: string;
    x: number;
    y: number;
    connectedSegments: string[];
    connectedNodes: string[];
}

export interface InfraEdge {
    from: string;
    to: string;
    segmentId: string;
    length: number;
    cost: number;
}

export interface InfrastructureGraph {
    nodes: Map<string, InfraNode>;
    edges: InfraEdge[];
    segmentEndpoints: Map<string, { start: string; end: string }>;
}

const ENDPOINT_MERGE_THRESHOLD = 40; // Merge endpoints within 40px (1m)

/**
 * Build a graph from infrastructure segments
 */
export function buildInfrastructureGraph(
    infrastructure: InfrastructureSegment[]
): InfrastructureGraph {
    const nodes = new Map<string, InfraNode>();
    const edges: InfraEdge[] = [];
    const segmentEndpoints = new Map<string, { start: string; end: string }>();

    // Helper to find or create a node at a position
    const getOrCreateNode = (x: number, y: number, segmentId: string): string => {
        // Check if a node already exists nearby (merge close endpoints)
        for (const [nodeId, node] of nodes.entries()) {
            const dist = Math.hypot(node.x - x, node.y - y);
            if (dist < ENDPOINT_MERGE_THRESHOLD) {
                // Merge: add this segment to existing node
                if (!node.connectedSegments.includes(segmentId)) {
                    node.connectedSegments.push(segmentId);
                }
                return nodeId;
            }
        }

        // Create new node
        const nodeId = `node_${x}_${y}_${segmentId}`;
        nodes.set(nodeId, {
            id: nodeId,
            x,
            y,
            connectedSegments: [segmentId],
            connectedNodes: []
        });
        return nodeId;
    };

    // Create nodes and edges from segments
    for (const segment of infrastructure) {
        const startNodeId = getOrCreateNode(segment.x1, segment.y1, segment.id);
        const endNodeId = getOrCreateNode(segment.x2, segment.y2, segment.id);

        // Store segment endpoints
        segmentEndpoints.set(segment.id, { start: startNodeId, end: endNodeId });

        // Calculate edge cost (based on length)
        const length = Math.hypot(segment.x2 - segment.x1, segment.y2 - segment.y1);
        const cost = length * 0.01; // Infrastructure matches A* logic (1% cost)

        // Create bidirectional edges
        edges.push({
            from: startNodeId,
            to: endNodeId,
            segmentId: segment.id,
            length,
            cost
        });

        edges.push({
            from: endNodeId,
            to: startNodeId,
            segmentId: segment.id,
            length,
            cost
        });

        // Update node connections
        const startNode = nodes.get(startNodeId)!;
        const endNode = nodes.get(endNodeId)!;

        if (!startNode.connectedNodes.includes(endNodeId)) {
            startNode.connectedNodes.push(endNodeId);
        }
        if (!endNode.connectedNodes.includes(startNodeId)) {
            endNode.connectedNodes.push(startNodeId);
        }
    }

    return { nodes, edges, segmentEndpoints };
}

/**
 * Find nearest infrastructure node to a point
 */
export function findNearestInfraNode(
    point: { x: number; y: number },
    graph: InfrastructureGraph,
    maxDistance: number = 200 // 5 meters at 40px/m
): { nodeId: string; distance: number; node: InfraNode } | null {
    let nearest: { nodeId: string; distance: number; node: InfraNode } | null = null;

    for (const [nodeId, node] of graph.nodes.entries()) {
        const dist = Math.hypot(node.x - point.x, node.y - point.y);
        if (dist <= maxDistance && (!nearest || dist < nearest.distance)) {
            nearest = { nodeId, distance: dist, node };
        }
    }

    return nearest;
}

/**
 * Access point on an infrastructure segment
 */
export interface InfraAccessPoint {
    point: { x: number; y: number };
    distance: number;
    edge: InfraEdge;
    ratio: number; // 0..1 position on segment
}

/**
 * Find nearest point on the infrastructure network (nodes OR edges)
 */
export function findNearestInfraAccessPoint(
    point: { x: number; y: number },
    graph: InfrastructureGraph,
    maxDistance: number = 300
): InfraAccessPoint | null {
    let nearest: InfraAccessPoint | null = null;

    // Check all edges (segments)
    for (const edge of graph.edges) {
        const nodeA = graph.nodes.get(edge.from);
        const nodeB = graph.nodes.get(edge.to);
        if (!nodeA || !nodeB) continue;

        // Calculate closest point on segment AB
        const dx = nodeB.x - nodeA.x;
        const dy = nodeB.y - nodeA.y;
        const len2 = dx * dx + dy * dy;

        let t = 0;
        let projX = nodeA.x;
        let projY = nodeA.y;

        if (len2 > 0) {
            t = ((point.x - nodeA.x) * dx + (point.y - nodeA.y) * dy) / len2;
            t = Math.max(0, Math.min(1, t));
            projX = nodeA.x + t * dx;
            projY = nodeA.y + t * dy;
        }

        const dist = Math.hypot(point.x - projX, point.y - projY);

        if (dist <= maxDistance && (!nearest || dist < nearest.distance)) {
            nearest = {
                point: { x: projX, y: projY },
                distance: dist,
                edge,
                ratio: t
            };
        }
    }

    return nearest;
}

/**
 * Find path through infrastructure network using Dijkstra's algorithm
 */
export function findInfrastructurePath(
    startNodeId: string,
    endNodeId: string,
    graph: InfrastructureGraph
): string[] | null {
    const distances = new Map<string, number>();
    const previous = new Map<string, string>();
    const unvisited = new Set<string>();

    // Initialize
    for (const nodeId of graph.nodes.keys()) {
        distances.set(nodeId, Infinity);
        unvisited.add(nodeId);
    }
    distances.set(startNodeId, 0);

    while (unvisited.size > 0) {
        // Find node with minimum distance
        let current: string | null = null;
        let minDist = Infinity;
        for (const nodeId of unvisited) {
            const dist = distances.get(nodeId)!;
            if (dist < minDist) {
                minDist = dist;
                current = nodeId;
            }
        }

        if (!current || minDist === Infinity) break;
        if (current === endNodeId) break; // Found destination

        unvisited.delete(current);

        // Check neighbors
        const currentNode = graph.nodes.get(current)!;
        for (const neighborId of currentNode.connectedNodes) {
            if (!unvisited.has(neighborId)) continue;

            // Find edge cost
            const edge = graph.edges.find(
                e => e.from === current && e.to === neighborId
            );
            if (!edge) continue;

            const alt = distances.get(current)! + edge.cost;
            if (alt < distances.get(neighborId)!) {
                distances.set(neighborId, alt);
                previous.set(neighborId, current);
            }
        }
    }

    // Reconstruct path
    if (!previous.has(endNodeId)) return null;

    const path: string[] = [];
    let current: string | undefined = endNodeId;
    while (current) {
        path.unshift(current);
        current = previous.get(current);
    }

    return path.length > 1 ? path : null;
}

/**
 * Convert a node path (IDs) to coordinate points
 */
export function nodePathToCoordinates(
    path: string[],
    graph: InfrastructureGraph
): Array<{ x: number, y: number, onInfrastructure?: string }> {
    const coords: Array<{ x: number, y: number, onInfrastructure?: string }> = [];

    if (path.length === 0) return coords;

    for (let i = 0; i < path.length; i++) {
        const nodeId = path[i];
        const node = graph.nodes.get(nodeId);

        if (node) {
            // Find which segment connects this node to the NEXT node to tag the path
            // Note: This is an approximation. Ideally we tag the EDGE.
            let segmentId: string | undefined;

            if (i < path.length - 1) {
                const nextNodeId = path[i + 1];
                const edge = graph.edges.find(e =>
                    (e.from === nodeId && e.to === nextNodeId) ||
                    (e.from === nextNodeId && e.to === nodeId)
                );
                segmentId = edge?.segmentId;
            } else if (i > 0) {
                // For the last node, use the previous segment
                const prevNodeId = path[i - 1];
                const edge = graph.edges.find(e =>
                    (e.from === nodeId && e.to === prevNodeId) ||
                    (e.from === prevNodeId && e.to === nodeId)
                );
                segmentId = edge?.segmentId;
            }

            coords.push({
                x: node.x,
                y: node.y,
                onInfrastructure: segmentId
            });
        }
    }

    return coords;
}
