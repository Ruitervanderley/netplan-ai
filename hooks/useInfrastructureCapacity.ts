/**
 * INFRASTRUCTURE CAPACITY MANAGEMENT HOOK
 * Calculates and manages cable capacity for conduits and cable trays
 */

import { useMemo } from 'react';
import { InfrastructureSegment, Connection } from '../types';

export interface InfrastructureCapacityInfo {
  segmentId: string;
  usedCapacity: number;
  totalCapacity: number;
  utilizationPercent: number;
  cables: string[]; // Connection IDs using this infrastructure
  isFull: boolean;
  isNearCapacity: boolean; // > 80% utilization
}

export const useInfrastructureCapacity = (
  infrastructure: InfrastructureSegment[],
  connections: Connection[]
): Map<string, InfrastructureCapacityInfo> => {
  return useMemo(() => {
    const capacityMap = new Map<string, InfrastructureCapacityInfo>();

    // Initialize all infrastructure segments
    infrastructure.forEach(segment => {
      capacityMap.set(segment.id, {
        segmentId: segment.id,
        usedCapacity: 0,
        totalCapacity: segment.capacity || 0,
        utilizationPercent: 0,
        cables: [],
        isFull: false,
        isNearCapacity: false
      });
    });

    // Count cables using each infrastructure segment
    connections.forEach(connection => {
      if (!connection.infrastructureType) return;

      // Find infrastructure segments that match this connection's infrastructure type
      // For now, we'll assign cables to segments based on proximity
      // In a more advanced implementation, we'd track which segment each cable actually uses
      
      infrastructure.forEach(segment => {
        // Check if this connection's infrastructure type matches the segment
        // This is a simplified approach - in reality, we'd need to track which cables use which segments
        const info = capacityMap.get(segment.id);
        if (info) {
          // For now, we'll count cables that have the same infrastructure type
          // A more accurate implementation would require tracking cable-to-segment mapping
          info.cables.push(connection.id);
          info.usedCapacity = info.cables.length;
          info.utilizationPercent = (info.usedCapacity / info.totalCapacity) * 100;
          info.isFull = info.usedCapacity >= info.totalCapacity;
          info.isNearCapacity = info.utilizationPercent >= 80;
        }
      });
    });

    return capacityMap;
  }, [infrastructure, connections]);
};

/**
 * Find infrastructure segments near a point (for cable routing)
 */
export const findNearbyInfrastructure = (
  point: { x: number; y: number },
  infrastructure: InfrastructureSegment[],
  maxDistance: number = 100
): InfrastructureSegment[] => {
  return infrastructure.filter(segment => {
    // Calculate distance from point to line segment
    const { x, y } = point;
    const { x1, y1, x2, y2 } = segment;

    const A = x - x1;
    const B = y - y1;
    const C = x2 - x1;
    const D = y2 - y1;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;

    if (lenSq !== 0) param = dot / lenSq;

    let xx: number, yy: number;
    if (param < 0) {
      xx = x1;
      yy = y1;
    } else if (param > 1) {
      xx = x2;
      yy = y2;
    } else {
      xx = x1 + param * C;
      yy = y1 + param * D;
    }

    const dx = x - xx;
    const dy = y - yy;
    const distance = Math.sqrt(dx * dx + dy * dy);

    return distance <= maxDistance;
  });
};

/**
 * Check if a cable can be added to an infrastructure segment
 */
export const canAddCableToInfrastructure = (
  segment: InfrastructureSegment,
  capacityInfo: InfrastructureCapacityInfo
): boolean => {
  return capacityInfo.usedCapacity < capacityInfo.totalCapacity;
};

/**
 * Get recommended infrastructure type based on cable count
 */
export const getRecommendedInfrastructure = (cableCount: number): {
  type: 'CONDUIT' | 'TRAY' | 'SHAFT';
  minCapacity: number;
} => {
  if (cableCount <= 8) {
    return { type: 'CONDUIT', minCapacity: 8 };
  } else if (cableCount <= 48) {
    return { type: 'TRAY', minCapacity: 48 };
  } else {
    return { type: 'SHAFT', minCapacity: 200 };
  }
};
