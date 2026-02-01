/**
 * INTELLIGENT CABLE ROUTING HOOK
 * Manages cable paths, visualization, and conflict detection
 */

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { Connection, Wall, Node, InfrastructureSegment } from '../types';
import { findPath, PathResult } from '../utils/pathfinding';
import { detectWallCrossings, validateCablePassage } from '../utils/wallPassages';
import { optimizePathWithInfrastructure } from '../utils/infrastructureSnapping';
import { PIXELS_PER_METER } from '../constants';

export interface CableRoute {
  connectionId: string;
  path: Array<{ x: number; y: number }>;
  length: number; // in meters
  type: 'cftv' | 'rede' | 'energia' | 'outro';
  color: string;
  success: boolean;
  usesInfrastructure?: boolean; // Whether route follows infrastructure
  infrastructureSegments?: string[]; // IDs of infrastructure segments used
  label?: string; // Route Label
}

export const useCableRouting = (
  walls: Wall[],
  nodes: Node[],
  connections: Connection[],
  infrastructure: InfrastructureSegment[] = []
) => {
  const [routes, setRoutes] = useState<Map<string, CableRoute>>(new Map());
  const [autoRoute, setAutoRoute] = useState(true);
  const [bundleVisualization, setBundleVisualization] = useState(true);

  // Simple in-memory cache for computed routes to reuse across renders
  const routeCache = useRef<Map<string, CableRoute>>(new Map());

  // Build a deterministic cache key for a connection, considering walls and infra layout
  const computeCacheKey = (connection: Connection): string => {
    const startNode = nodes.find(n => n.id === connection.sourceId);
    const endNode = nodes.find(n => n.id === connection.targetId);
    // Hash walls by id and coordinates
    const wallHash = walls.map(w => w.id + '|' + w.x1 + ',' + w.y1 + ',' + w.x2 + ',' + w.y2).sort().join(';');
    const infraHash = infrastructure.map(i => i.id).sort().join(';');
    const startPart = startNode ? `${startNode.id}:${startNode.x},${startNode.y}` : 'unknown';
    const endPart = endNode ? `${endNode.id}:${endNode.x},${endNode.y}` : 'unknown';
    return `${connection.id}|${startPart}->${endPart}|W:${wallHash}|I:${infraHash}`;
  };

  // Get cable type from connection
  const getCableType = (conn: Connection): 'cftv' | 'rede' | 'energia' | 'outro' => {
    const type = conn.cableType || 'outro';
    if (type.includes('coax') || type.includes('cftv')) return 'cftv';
    if (type.includes('utp') || type.includes('rede') || type.includes('network')) return 'rede';
    if (type.includes('energia') || type.includes('power')) return 'energia';
    return 'outro';
  };

  // Get cable color
  const getCableColor = (type: 'cftv' | 'rede' | 'energia' | 'outro'): string => {
    const colors = {
      cftv: '#FF0000',    // Red
      rede: '#0066FF',    // Blue
      energia: '#FFD700', // Gold
      outro: '#666666'    // Gray
    };
    return colors[type];
  };

  // Calculate optimal route for a connection
  const calculateRoute = useCallback(
    (connection: Connection): CableRoute | null => {
      const startNode = nodes.find(n => n.id === connection.sourceId);
      const endNode = nodes.find(n => n.id === connection.targetId);

      if (!startNode || !endNode) return null;

      const cacheKey = computeCacheKey(connection);
      const cached = routeCache.current.get(cacheKey);
      if (cached) {
        // Return a cloned path to avoid external mutation
        return {
          connectionId: cached.connectionId,
          path: cached.path.map(p => ({ ...p })),
          length: cached.length,
          type: cached.type,
          color: cached.color,
          success: cached.success,
          usesInfrastructure: cached.usesInfrastructure,
          infrastructureSegments: cached.infrastructureSegments ? [...cached.infrastructureSegments] : undefined
        };
      }

      const cableType = getCableType(connection);
      const color = getCableColor(cableType);

      // A* evita paredes e prefere eletrocalha; depois snap para alinhar à banda
      const result = findPath(
        { x: startNode.x, y: startNode.y },
        { x: endNode.x, y: endNode.y },
        walls,
        infrastructure
      );

      const optimizedPath = optimizePathWithInfrastructure(result.path, infrastructure, 55);

      // Validate wall passages
      const crossedWalls = detectWallCrossings(connection, startNode, endNode, walls);

      // A* ensures path is geometrically valid (uses passages), so we assume success if path found
      // We calculate costs for reporting/metadata purposes
      let totalRoutingCost = 1.0;

      // Check each crossed wall for cost calculation
      for (const wall of crossedWalls) {
        const validation = validateCablePassage(connection, wall);

        if (validation.canPerforate) {
          totalRoutingCost *= (validation.perforationCost || 2.0);
        } else if (validation.suggestedPassage) {
          totalRoutingCost *= validation.suggestedPassage.routingCost;
        }
      }

      // Reduce cost if using infrastructure (infrastructure is cheaper)
      const infrastructureUsage = optimizedPath.filter(p => (p as any).onInfrastructure).length;
      if (infrastructureUsage > 0) {
        const infraUsageRatio = infrastructureUsage / optimizedPath.length;
        // Reduce cost by up to 50% when using infrastructure
        totalRoutingCost *= (1 - infraUsageRatio * 0.5);
      }

      // Comprimento geométrico do caminho (metros) — usado no Quadro de Pontos
      let optimizedLength = 0;
      for (let i = 1; i < optimizedPath.length; i++) {
        const dx = optimizedPath[i].x - optimizedPath[i - 1].x;
        const dy = optimizedPath[i].y - optimizedPath[i - 1].y;
        optimizedLength += Math.sqrt(dx * dx + dy * dy);
      }
      optimizedLength = optimizedLength / PIXELS_PER_METER;

      // Track which infrastructure segments are used
      const usedInfrastructureIds = new Set<string>();
      optimizedPath.forEach(p => {
        if ((p as any).onInfrastructure) {
          usedInfrastructureIds.add((p as any).onInfrastructure);
        }
      });

      const route: CableRoute = {
        connectionId: connection.id,
        path: optimizedPath.map(p => ({ x: p.x, y: p.y })),
        length: optimizedLength, // Metragem real do caminho (sem multiplicador de custo)
        type: cableType,
        color,
        success: result.success,
        usesInfrastructure: usedInfrastructureIds.size > 0,
        infrastructureSegments: Array.from(usedInfrastructureIds)
      };

      routeCache.current.set(cacheKey, { ...route, path: route.path.map(p => ({ ...p })) });

      return route;
    }, [walls, nodes, infrastructure]
  );

  // Calculate all routes; returns the new Map so caller can sync lengths immediately
  const recalculateAllRoutes = useCallback((): Map<string, CableRoute> => {
    const newRoutes = new Map<string, CableRoute>();

    connections.forEach(conn => {
      const route = calculateRoute(conn);
      if (route) {
        newRoutes.set(route.connectionId, route);
      }
    });

    setRoutes(newRoutes);
    return newRoutes;
  }, [connections, calculateRoute]);

  // Invalidate cache if walls/infrastructure or connections change
  useEffect(() => {
    routeCache.current.clear();
  }, [walls, infrastructure, connections, nodes]);

  // Check if two paths are similar (run parallel)
  const arePathsSimilar = (path1: Array<{ x: number; y: number }>, path2: Array<{ x: number; y: number }>): boolean => {
    if (path1.length === 0 || path2.length === 0) return false;

    let proximityScore = 0;
    // Increased from 10 to 20 for better precision on long routes
    const samplePoints = Math.min(Math.max(path1.length, path2.length), 20);

    for (let i = 0; i < samplePoints; i++) {
      const idx1 = Math.floor((i / samplePoints) * path1.length);
      const idx2 = Math.floor((i / samplePoints) * path2.length);

      const p1 = path1[idx1];
      const p2 = path2[idx2];

      const dx = p1.x - p2.x;
      const dy = p1.y - p2.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      // Cable bundling threshold from IMPLEMENTATION_NOTES: 150 pixels
      if (distance < 150) proximityScore++;
    }

    return proximityScore > samplePoints * 0.7;
  };

  // Get bundled cables (grouped by proximity)
  const bundledCables = useMemo(() => {
    if (!bundleVisualization) return [];

    const bundles: Array<{
      id: string;
      types: string[];
      count: number;
      mainPath: Array<{ x: number; y: number }>;
      length: number;
    }> = [];

    const processedRoutes = new Set<string>();
    const routeArray = Array.from(routes.values());

    routeArray.forEach((route1: CableRoute) => {
      if (processedRoutes.has(route1.connectionId)) return;

      const bundle = {
        id: `bundle-${route1.connectionId}`,
        types: [route1.type],
        count: 1,
        mainPath: route1.path,
        length: route1.length
      };

      // Check for nearby parallel cables
      routeArray.forEach((route2: CableRoute) => {
        if (
          route1.connectionId !== route2.connectionId &&
          !processedRoutes.has(route2.connectionId)
        ) {
          // Check if routes are similar (rough proximity)
          const similar = arePathsSimilar(route1.path, route2.path);
          if (similar) {
            bundle.types.push(route2.type);
            bundle.count++;
            processedRoutes.add(route2.connectionId);
          }
        }
      });

      processedRoutes.add(route1.connectionId);
      bundles.push(bundle);
    });

    return bundles;
  }, [routes, bundleVisualization]);

  // Get total cable length by type
  const getCableLengthByType = () => {
    const lengths: Record<string, number> = {};
    const routeArray = Array.from(routes.values());

    routeArray.forEach((route: CableRoute) => {
      if (!lengths[route.type]) {
        lengths[route.type] = 0;
      }
      lengths[route.type] += route.length;
    });

    return lengths;
  };

  // Check for routing conflicts
  const checkConflicts = useCallback(() => {
    const conflicts: Array<{
      type: string;
      description: string;
      severity: 'info' | 'warning' | 'error';
    }> = [];

    const routeArray = Array.from(routes.values()) as CableRoute[];

    // Check for excessive bundling
    bundledCables.forEach((bundle: { count: number, connectionId?: string }) => {
      if (bundle.count > 3) {
        conflicts.push({
          type: 'excessive-bundling',
          description: `Rota com ${bundle.count} cabos - considere separação`,
          severity: 'warning'
        });
      }
    });

    // Check for long routes
    routeArray.forEach((route: CableRoute) => {
      if (route.length > 50) {
        conflicts.push({
          type: 'long-route',
          description: `Cabo "${route.connectionId}" com ${route.length.toFixed(1)}m - verificar otimização`,
          severity: 'info'
        });
      }
    });

    // Check for failed routes (using direct line)
    routeArray.forEach((route: CableRoute) => {
      if (!route.success) {
        conflicts.push({
          type: 'failed-routing',
          description: `Rota "${route.connectionId}" não otimizada - usar linha direta`,
          severity: 'warning'
        });
      }
    });

    return conflicts;
  }, [routes, bundledCables]);

  // Auto-recalculate when geometry changes (with debounce for performance)
  useEffect(() => {
    if (!autoRoute) return;

    // Debounce recalculation to avoid excessive computation during drag operations
    const timeoutId = setTimeout(() => {
      recalculateAllRoutes();
    }, 200); // 200ms debounce - increased from immediate for better performance

    return () => clearTimeout(timeoutId);
  }, [autoRoute, walls, nodes, connections, infrastructure, recalculateAllRoutes]);

  return {
    routes,
    bundledCables,
    autoRoute,
    setAutoRoute,
    bundleVisualization,
    setBundleVisualization,
    calculateRoute,
    recalculateAllRoutes,
    getCableLengthByType,
    checkConflicts
  };
};
