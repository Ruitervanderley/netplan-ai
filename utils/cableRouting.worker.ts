/* eslint-disable no-restricted-globals */
/**
 * CABLE ROUTING WEB WORKER
 * Handles expensive A* pathfinding calculations off the main thread.
 */

import { Connection, Node, Wall, InfrastructureSegment, Structure } from '../types';
import { findPath, PathResult, createOrthogonalPath } from './pathfinding';
import { buildInfrastructureGraph, findNearestInfraAccessPoint, findInfrastructurePath, nodePathToCoordinates, InfrastructureGraph } from './infrastructureGraph';
import { optimizePathWithInfrastructure } from './infrastructureSnapping';
import { detectWallCrossings, validateCablePassage } from './wallPassages';
import { PIXELS_PER_METER } from '../constants';
import { SpatialIndex } from './spatialIndex';

// Define message types
// Define message types
// Define message types
export type WorkerMessage =
    | { type: 'UPDATE_ENVIRONMENT'; payload: { walls?: Wall[]; infrastructure?: InfrastructureSegment[]; structures?: Structure[]; rooms?: any[] } } // Added rooms
    | {
        type: 'LOG_DEBUG'; // Add debug info
        payload: any;
    }
    | {
        type: 'CALCULATE_ROUTE';
        payload: {
            connection: Connection;
            startPoint: { x: number; y: number }; // Explicit points
            endPoint: { x: number; y: number };
            config?: {
                useInfrastructure: boolean;
                strictMode: boolean;
            };
        };
    }
    | { type: 'CLEAR_CACHE' };

// Define response types
export type WorkerResponse =
    | {
        type: 'ROUTE_CALCULATED';
        payload: {
            connectionId: string;
            route: CableRouteResult;
        }
    }
    | {
        type: 'ERROR';
        payload: {
            connectionId: string;
            error: string;
        }
    };

export interface CableRouteResult {
    path: Array<{ x: number; y: number; onInfrastructure?: string }>;
    length: number;
    success: boolean;
    usesInfrastructure: boolean;
    infrastructureSegments: string[];
    costMultiplier: number; // For debugging/metadata
    routeStats?: { // detailed stats calculated off-thread
        totalLength: number;
        breakdown: Array<{ zone: string; infrastructureType: string; length: number }>;
    };
}

// In-worker cache to avoid re-computing infrastructure graph
let cachedInfraGraph: InfrastructureGraph | null = null;
let cachedWallIndex: SpatialIndex<Wall> | null = null;
let lastInfraHash = '';
let lastWallHash = '';

// Persistent State (New Protocol)
let storedWalls: Wall[] = [];
let storedInfrastructure: InfrastructureSegment[] = [];
let storedNodes: Node[] = [];
let storedStructures: Structure[] = [];
let storedRooms: any[] = []; // Store rooms

// Helper to check if infra changed
const getInfraHash = (infra: InfrastructureSegment[]) => {
    // Include geometry in hash to ensure graph rebuilds on move
    // Sample first/last coords to disable stale cache on movement
    return infra.length + ':' + infra.map(i => `${i.id}_${i.x1.toFixed(0)}_${i.y1.toFixed(0)}`).join(',');
};
const getWallHash = (walls: Wall[]) => walls.length + ':' + walls.map(w => `${w.id}_${w.x1.toFixed(0)}`).join(',');

// WASM Module State
let wasmModule: any = null;
let wasmMemory: any = null;

// Load WASM - DISABLED DUE TO STABILITY ISSUES (WASM Abort loop)
/*
(async () => {
    try {
        const response = await fetch('/cable-routing.wasm');
        const buffer = await response.arrayBuffer();
        const { instance } = await WebAssembly.instantiate(buffer, {
            env: {
                abort: () => console.error("WASM Abort")
            }
        });
        wasmModule = instance.exports;
        wasmMemory = wasmModule.memory;
        console.log('[Worker] WASM Module Loaded');
    } catch (e) {
        console.error('[Worker] WASM Load Failed', e);
    }
})();
*/

function syncWallsToWasm(walls: Wall[]) {
    if (!wasmModule) return;

    // 1. Init
    wasmModule.init(walls.length);

    // 2. Write Walls
    const ptr = wasmModule.getWallsPointer();
    const wallsArray = new Float64Array(wasmMemory.buffer, ptr, walls.length * 4);

    for (let i = 0; i < walls.length; i++) {
        wallsArray[i * 4 + 0] = walls[i].x1;
        wallsArray[i * 4 + 1] = walls[i].y1;
        wallsArray[i * 4 + 2] = walls[i].x2;
        wallsArray[i * 4 + 3] = walls[i].y2;
    }

    wasmModule.setWallsCount(walls.length);
}

self.onmessage = (e: MessageEvent<WorkerMessage>) => {
    const msg = e.data;

    if (msg.type === 'UPDATE_ENVIRONMENT') {
        const { walls, infrastructure, structures, rooms } = msg.payload;
        if (walls) storedWalls = walls;
        if (infrastructure) storedInfrastructure = infrastructure;
        if (structures) storedStructures = structures;
        if (rooms) storedRooms = rooms;

        // Manage Infrastructure Graph Cache
        if (infrastructure) {
            const currentInfraHash = getInfraHash(storedInfrastructure);
            if (currentInfraHash !== lastInfraHash || !cachedInfraGraph) {
                cachedInfraGraph = buildInfrastructureGraph(storedInfrastructure);
                lastInfraHash = currentInfraHash;
            }
        }

        // Manage Wall Spatial Index
        if (walls) {
            const currentWallHash = getWallHash(storedWalls);
            if (currentWallHash !== lastWallHash || !cachedWallIndex) {
                cachedWallIndex = new SpatialIndex(storedWalls, (w) => ({
                    minX: Math.min(w.x1, w.x2), minY: Math.min(w.y1, w.y2), maxX: Math.max(w.x1, w.x2), maxY: Math.max(w.y1, w.y2)
                }));
                lastWallHash = currentWallHash;
            }
        }

        // Notify main thread that env is updated (optional, hook doesn't strictly wait for it but good for debug)
        // self.postMessage({ type: 'ENVIRONMENT_UPDATED' });
        return;
    }

    if (msg.type === 'CALCULATE_ROUTE') {
        const { connection, startPoint, endPoint, config } = msg.payload;

        // Use Stored Environment
        const walls = storedWalls;
        const infrastructure = storedInfrastructure;
        const structures = storedStructures;

        // Use explicit points from payload
        if (!startPoint || !endPoint) {
            self.postMessage({
                type: 'ROUTE_CALCULATED',
                payload: {
                    connectionId: connection.id,
                    route: { path: [], length: 0, success: false, usesInfrastructure: false, infrastructureSegments: [], costMultiplier: 0 }
                }
            });
            return;
        }

        const startNode = { x: startPoint.x, y: startPoint.y, id: connection.sourceId };
        const endNode = { x: endPoint.x, y: endPoint.y, id: connection.targetId };

        if (!startNode || !endNode) {
            self.postMessage({
                type: 'ROUTE_CALCULATED',
                payload: {
                    connectionId: connection.id,
                    route: { path: [], length: 0, success: false, usesInfrastructure: false, infrastructureSegments: [], costMultiplier: 0 }
                }
            });
            return;
        }

        const useInfrastructure = config?.useInfrastructure ?? true;
        // const strictMode = config?.strictMode ?? true;

        try {
            // Use Index for Routing
            const routingWalls = cachedWallIndex || new SpatialIndex(walls, (w) => ({ minX: Math.min(w.x1, w.x2), minY: Math.min(w.y1, w.y2), maxX: Math.max(w.x1, w.x2), maxY: Math.max(w.y1, w.y2) }));

            let finalPath: Array<{ x: number; y: number }> = [];
            let wasmSuccess = false;
            let usesInfrastructure = false;
            let infrastructureSegments: string[] = [];

            // 3. Try Infrastructure Routing (if enabled and applicable)
            const directDist = Math.hypot(endNode.x - startNode.x, endNode.y - startNode.y);
            const canUseInfra = infrastructure.length > 0 && directDist > 60; // Don't use infra for tiny jumps

            if (canUseInfra && cachedInfraGraph) {
                // Logic adapted from useCableRouting.ts
                const sourceAccess = findNearestInfraAccessPoint(
                    { x: startNode.x, y: startNode.y },
                    cachedInfraGraph,
                    1500 // Extended radius: 37.5m (was 800)
                );
                const targetAccess = findNearestInfraAccessPoint(
                    { x: endNode.x, y: endNode.y },
                    cachedInfraGraph,
                    1500
                );

                if (sourceAccess && targetAccess) {
                    // Check if Direct Line to infrastructure is valid (not blocked by walls)
                    // We perform a simple wall crossing check on the approach vectors
                    // ORTHOGONAL ROUTING STRATEGY
                    // Instead of checking if a straight line is blocked (which is almost always true for 20m distances),
                    // We calculate a clean L-shaped path to the entry/exit.
                    // This avoids the expensive A* fallback while looking professional.

                    const pStart = sourceAccess.edge.from;
                    const pEnd = targetAccess.edge.from;

                    const pathNodes = findInfrastructurePath(pStart, pEnd, cachedInfraGraph);

                    if (pathNodes) {
                        const infraCoords = nodePathToCoordinates(pathNodes, cachedInfraGraph);

                        // 1. Approach: Start -> Infra Entry
                        const approachPath = createOrthogonalPath(
                            { x: startNode.x, y: startNode.y },
                            { x: sourceAccess.point.x, y: sourceAccess.point.y },
                            walls
                        );

                        // 2. Exit: Infra Exit -> End
                        const exitPath = createOrthogonalPath(
                            { x: targetAccess.point.x, y: targetAccess.point.y },
                            { x: endNode.x, y: endNode.y },
                            walls
                        );

                        // Remove duplicate join points
                        if (approachPath.length > 0) approachPath.pop();
                        if (exitPath.length > 0) exitPath.shift();

                        finalPath = [
                            ...approachPath,
                            { x: sourceAccess.point.x, y: sourceAccess.point.y },
                            ...infraCoords,
                            { x: targetAccess.point.x, y: targetAccess.point.y },
                            ...exitPath
                        ];

                        usesInfrastructure = true;

                        // Extract used segment IDs from the path
                        // Convert pathNodes (Graph Node IDs) back to segment IDs if possible
                        // Or rely on the 'onInfrastructure' property from infraCoords
                        infrastructureSegments = infraCoords
                            .map(c => c.onInfrastructure)
                            .filter((id): id is string => !!id);

                        // Deduplicate
                        infrastructureSegments = [...new Set(infrastructureSegments)];

                    }
                }
            }

            // 4. WASM & A* Fallback
            if (finalPath.length === 0) {
                // TRY WASM
                if (wasmModule) {
                    const sx = startNode.x;
                    const sy = startNode.y;
                    const ex = endNode.x;
                    const ey = endNode.y;

                    // Run WASM
                    if (wasmModule.findPath(sx, sy, ex, ey)) {
                        const len = wasmModule.getPathLength();
                        const ptr = wasmModule.getPathPointer();
                        // Refresh memory view
                        const memBuffer = wasmModule.memory.buffer;
                        const pathArray = new Float64Array(memBuffer, ptr, len * 2);

                        console.log(`[Worker] WASM Success: ${len} points. Start: ${pathArray[0]},${pathArray[1]}`);

                        for (let i = 0; i < len; i++) {
                            finalPath.push({ x: pathArray[i * 2], y: pathArray[i * 2 + 1] });
                        }
                        wasmSuccess = true;
                    } else {
                        console.warn('[Worker] WASM Failed (No path found)');
                    }
                }

                // JS Fallback if WASM failed or not loaded
                if (!wasmSuccess) {
                    const result = findPath(
                        { x: startNode.x, y: startNode.y },
                        { x: endNode.x, y: endNode.y },
                        routingWalls,
                        infrastructure,
                        structures
                    );
                    finalPath = result.path;
                }
            }

            // 5. Post-Processing (Snapping & Validation)
            // Snap to infrastructure if close (even if not fully routed through it)
            // ALWAYS apply snapping to ensure visual alignment with the center of the tray
            // Aggressive snap radius (120px) to catch parallel lines
            const optimizedPath = optimizePathWithInfrastructure(finalPath, infrastructure, 120);

            // Calculate Cost/Success
            let totalRoutingCost = 1.0;
            const crossedWalls = detectWallCrossings(connection, startNode as any, endNode as any, walls);

            for (const wall of crossedWalls) {
                const validation = validateCablePassage(connection, wall);
                if (validation.canPerforate) totalRoutingCost *= (validation.perforationCost || 2.0);
            }

            // Recalculate Length
            let optimizedLength = 0;
            for (let i = 1; i < optimizedPath.length; i++) {
                const dx = optimizedPath[i].x - optimizedPath[i - 1].x;
                const dy = optimizedPath[i].y - optimizedPath[i - 1].y;
                optimizedLength += Math.sqrt(dx * dx + dy * dy);
            }
            optimizedLength = optimizedLength / PIXELS_PER_METER;

            // Calculate Stats (Offload from main thread)
            let routeStats: { totalLength: number; breakdown: Array<{ zone: string; infrastructureType: string; length: number }> } | undefined = undefined;
            if (optimizedPath.length > 1) {
                routeStats = {
                    totalLength: optimizedLength,
                    breakdown: [] as Array<{ zone: string; infrastructureType: string; length: number }>
                };
                const aggregation = new Map<string, number>();

                for (let i = 0; i < optimizedPath.length - 1; i++) {
                    const p1 = optimizedPath[i];
                    const p2 = optimizedPath[i + 1];
                    const dx = p2.x - p1.x;
                    const dy = p2.y - p1.y;
                    const segLen = Math.sqrt(dx * dx + dy * dy) / PIXELS_PER_METER;

                    // Infra Type
                    let infraType = 'LIVRE';
                    if (p1.onInfrastructure) {
                        const seg = infrastructure.find(s => s.id === p1.onInfrastructure);
                        if (seg) infraType = seg.type;
                    }

                    // Zone (Check simple bounds)
                    const midX = (p1.x + p2.x) / 2;
                    const midY = (p1.y + p2.y) / 2;
                    let zone = 'Geral';

                    // Simple zone find
                    for (const room of storedRooms) {
                        if (midX >= room.bounds.minX && midX <= room.bounds.maxX &&
                            midY >= room.bounds.minY && midY <= room.bounds.maxY) {
                            zone = room.label || 'Sem Nome';
                            break;
                        }
                    }

                    const key = `${zone}##${infraType}`;
                    aggregation.set(key, (aggregation.get(key) || 0) + segLen);
                }

                aggregation.forEach((len, key) => {
                    const [z, i] = key.split('##');
                    routeStats!.breakdown.push({
                        zone: z,
                        infrastructureType: i,
                        length: len
                    });
                });
            }

            // Final Result
            const response: WorkerResponse = {
                type: 'ROUTE_CALCULATED',
                payload: {
                    connectionId: connection.id,
                    route: {
                        path: optimizedPath,
                        length: optimizedLength, // Physical length only
                        success: optimizedPath.length > 0,
                        usesInfrastructure,
                        infrastructureSegments,
                        costMultiplier: totalRoutingCost, // Keep metric for debug/A*
                        routeStats // New Payload
                    }
                }
            };

            self.postMessage(response);

        } catch (err: any) {
            self.postMessage({
                type: 'ERROR',
                payload: {
                    connectionId: (msg as any).payload?.connection?.id || 'unknown',
                    error: err.message || 'Worker Error'
                }
            });
        }
    }
};
