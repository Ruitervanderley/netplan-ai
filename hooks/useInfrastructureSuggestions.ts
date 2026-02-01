import { useMemo } from 'react';
import { InfrastructureSegment, InfrastructureType } from '../types';
import { CableRoute } from './useCableRouting';

export interface InfrastructureSuggestion {
    id: string;
    type: InfrastructureType;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    reason: string;
    cableCount: number;
    estimatedCost: number;
}

/**
 * Analyzes cable routes and suggests infrastructure placement
 * Detects high-density areas and parallel cable runs
 */
export function useInfrastructureSuggestions(
    routes: Map<string, CableRoute>,
    infrastructure: InfrastructureSegment[]
): InfrastructureSuggestion[] {
    return useMemo(() => {
        const suggestions: InfrastructureSuggestion[] = [];
        const routeArray = Array.from(routes.values());

        if (routeArray.length < 3) return []; // Need at least 3 cables to suggest

        // Convert routes to line segments for analysis
        interface LineSegment {
            x1: number;
            y1: number;
            x2: number;
            y2: number;
            routeId: string;
        }

        const segments: LineSegment[] = [];
        routeArray.forEach(route => {
            for (let i = 0; i < route.path.length - 1; i++) {
                segments.push({
                    x1: route.path[i].x,
                    y1: route.path[i].y,
                    x2: route.path[i + 1].x,
                    y2: route.path[i + 1].y,
                    routeId: route.connectionId
                });
            }
        });

        // Find parallel segments (cables running together)
        const PARALLEL_THRESHOLD = 50; // pixels
        const MIN_CABLES_FOR_SUGGESTION = 3;

        const parallelGroups: Map<string, LineSegment[]> = new Map();

        segments.forEach((seg1, idx1) => {
            segments.forEach((seg2, idx2) => {
                if (idx1 >= idx2) return;
                if (seg1.routeId === seg2.routeId) return; // Same cable

                // Check if segments are parallel and close
                const dist = distanceBetweenSegments(seg1, seg2);
                if (dist < PARALLEL_THRESHOLD) {
                    const key = `${Math.min(idx1, idx2)}-${Math.max(idx1, idx2)}`;
                    if (!parallelGroups.has(key)) {
                        parallelGroups.set(key, [seg1, seg2]);
                    }
                }
            });
        });

        // Analyze parallel groups and create suggestions
        const processedAreas = new Set<string>();

        parallelGroups.forEach((group, key) => {
            const uniqueCables = new Set(group.map(s => s.routeId));
            if (uniqueCables.size < MIN_CABLES_FOR_SUGGESTION) return;

            // Calculate average position for suggestion
            const avgX1 = group.reduce((sum, s) => sum + s.x1, 0) / group.length;
            const avgY1 = group.reduce((sum, s) => sum + s.y1, 0) / group.length;
            const avgX2 = group.reduce((sum, s) => sum + s.x2, 0) / group.length;
            const avgY2 = group.reduce((sum, s) => sum + s.y2, 0) / group.length;

            // Check if already covered by infrastructure
            const alreadyCovered = infrastructure.some(infra => {
                return isPointNearSegment({ x: avgX1, y: avgY1 }, infra, 100) &&
                    isPointNearSegment({ x: avgX2, y: avgY2 }, infra, 100);
            });

            if (alreadyCovered) return;

            // Check if we already suggested something nearby
            const areaKey = `${Math.round(avgX1 / 200)},${Math.round(avgY1 / 200)}`;
            if (processedAreas.has(areaKey)) return;
            processedAreas.add(areaKey);

            const length = Math.sqrt((avgX2 - avgX1) ** 2 + (avgY2 - avgY1) ** 2);
            const cableCount = uniqueCables.size;

            // Suggest TRAY for 5+ cables, CONDUIT for 3-4
            const suggestedType = cableCount >= 5 ? InfrastructureType.TRAY : InfrastructureType.CONDUIT;
            const costPerMeter = suggestedType === InfrastructureType.TRAY ? 50 : 30;

            suggestions.push({
                id: `suggestion-${suggestions.length}`,
                type: suggestedType,
                x1: avgX1,
                y1: avgY1,
                x2: avgX2,
                y2: avgY2,
                reason: `${cableCount} cabos detectados em paralelo`,
                cableCount,
                estimatedCost: (length / 50) * costPerMeter // Convert pixels to meters (approx)
            });
        });

        return suggestions;
    }, [routes, infrastructure]);
}

// Helper: Calculate distance between two line segments
function distanceBetweenSegments(seg1: any, seg2: any): number {
    const midX1 = (seg1.x1 + seg1.x2) / 2;
    const midY1 = (seg1.y1 + seg1.y2) / 2;
    const midX2 = (seg2.x1 + seg2.x2) / 2;
    const midY2 = (seg2.y1 + seg2.y2) / 2;
    return Math.sqrt((midX2 - midX1) ** 2 + (midY2 - midY1) ** 2);
}

// Helper: Check if point is near a segment
function isPointNearSegment(
    point: { x: number; y: number },
    segment: { x1: number; y1: number; x2: number; y2: number },
    threshold: number
): boolean {
    const A = point.x - segment.x1;
    const B = point.y - segment.y1;
    const C = segment.x2 - segment.x1;
    const D = segment.y2 - segment.y1;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;
    if (lenSq !== 0) param = dot / lenSq;

    let xx, yy;
    if (param < 0) {
        xx = segment.x1;
        yy = segment.y1;
    } else if (param > 1) {
        xx = segment.x2;
        yy = segment.y2;
    } else {
        xx = segment.x1 + param * C;
        yy = segment.y1 + param * D;
    }

    const dx = point.x - xx;
    const dy = point.y - yy;
    return Math.sqrt(dx * dx + dy * dy) < threshold;
}
