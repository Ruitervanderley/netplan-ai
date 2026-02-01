/**
 * INFRASTRUCTURE SNAPPING UTILITIES
 * Snaps cable paths to follow infrastructure segments when nearby
 */

import { InfrastructureSegment } from '../types';
import { PIXELS_PER_METER } from '../constants';

/**
 * Snap a point to the nearest infrastructure segment if within threshold.
 * Threshold maior para que mais pontos do caminho sejam “puxados” para dentro da eletrocalha.
 */
export const snapPointToInfrastructure = (
  point: { x: number; y: number },
  infrastructure: InfrastructureSegment[],
  threshold: number = 55
): { x: number; y: number; snapped: boolean; segmentId?: string } => {
  let closestDistance = Infinity;
  let snappedPoint = point;
  let snappedSegmentId: string | undefined;

  for (const segment of infrastructure) {
    const { x1, y1, x2, y2 } = segment;

    const A = point.x - x1;
    const B = point.y - y1;
    const C = x2 - x1;
    const D = y2 - y1;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;

    if (lenSq !== 0) param = dot / lenSq;
    param = Math.max(0, Math.min(1, param));

    const xx = x1 + param * C;
    const yy = y1 + param * D;

    const dx = point.x - xx;
    const dy = point.y - yy;
    const distance = Math.sqrt(dx * dx + dy * dy);

    const segmentWidthPx = (segment.width || 20) * (PIXELS_PER_METER / 1000);
    const effectiveThreshold = threshold + (segmentWidthPx / 2);

    if (distance < effectiveThreshold && distance < closestDistance) {
      closestDistance = distance;
      snappedPoint = { x: xx, y: yy };
      snappedSegmentId = segment.id;
    }
  }

  return {
    ...snappedPoint,
    snapped: closestDistance < Infinity,
    segmentId: snappedSegmentId
  };
};

/**
 * Optimize a path to follow infrastructure segments when possible.
 * snapThreshold maior (55px) para que mais trechos do cabo fiquem sobre a eletrocalha.
 */
export const optimizePathWithInfrastructure = (
  path: Array<{ x: number; y: number }>,
  infrastructure: InfrastructureSegment[],
  snapThreshold: number = 55
): Array<{ x: number; y: number; onInfrastructure?: string }> => {
  if (path.length === 0) return [];

  const optimized: Array<{ x: number; y: number; onInfrastructure?: string }> = [];

  for (let i = 0; i < path.length; i++) {
    const point = path[i];
    const snapped = snapPointToInfrastructure(point, infrastructure, snapThreshold);

    optimized.push({
      x: snapped.x,
      y: snapped.y,
      onInfrastructure: snapped.snapped ? snapped.segmentId : undefined
    });
  }

  // Remove duplicate consecutive points (when snapped to same segment)
  const cleaned: Array<{ x: number; y: number; onInfrastructure?: string }> = [];
  for (let i = 0; i < optimized.length; i++) {
    const current = optimized[i];
    const prev = optimized[i - 1];

    if (!prev ||
      current.x !== prev.x ||
      current.y !== prev.y ||
      current.onInfrastructure !== prev.onInfrastructure) {
      cleaned.push(current);
    }
  }

  return cleaned;
};

/**
 * Check if a path segment follows infrastructure
 */
export const isPathOnInfrastructure = (
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  infrastructure: InfrastructureSegment[],
  tolerance: number = 20
): InfrastructureSegment | null => {
  // Check if both points are near the same infrastructure segment
  const snap1 = snapPointToInfrastructure(p1, infrastructure, tolerance);
  const snap2 = snapPointToInfrastructure(p2, infrastructure, tolerance);

  if (snap1.snapped && snap2.snapped && snap1.segmentId === snap2.segmentId) {
    return infrastructure.find(seg => seg.id === snap1.segmentId) || null;
  }

  return null;
};
