/**
 * PATHFINDING ALGORITHM - A* for intelligent cable routing
 * Finds optimal path avoiding walls and obstacles
 */

import { Wall, Node, InfrastructureSegment } from '../types';
import { PIXELS_PER_METER, GRID_SIZE } from '../constants';

export interface PathPoint {
  x: number;
  y: number;
  g: number; // Cost from start
  h: number; // Heuristic to goal
  f: number; // g + h
  parent?: PathPoint;
}

export interface PathResult {
  path: Array<{ x: number; y: number }>;
  length: number; // in meters
  success: boolean;
}

// Check if a point is near infrastructure (for routing preference) - raio maior para cabos passarem dentro da eletrocalha
const isNearInfrastructure = (
  x: number,
  y: number,
  infrastructure: InfrastructureSegment[],
  maxDistance: number = 90
): InfrastructureSegment | null => {
  for (const segment of infrastructure) {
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

    const PIXELS_PER_METER = 40;
    const segmentWidthPx = (segment.width || 20) * (PIXELS_PER_METER / 1000);
    if (distance <= (segmentWidthPx / 2 + maxDistance)) {
      return segment;
    }
  }
  return null;
};

// Check if a point is blocked by walls
const isPointBlocked = (x: number, y: number, walls: Wall[], padding: number = 30): boolean => {
  for (const wall of walls) {
    // Get perpendicular distance from point to line segment
    const x1 = wall.x1, y1 = wall.y1, x2 = wall.x2, y2 = wall.y2;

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

    if (distance < padding) {
      // COLLISION DETECTED - NOW CHECK FOR PASSAGES
      // If the point is inside a wall, check if it coincides with a passage position
      if (wall.passages && wall.passages.length > 0) {
        // Calculate point projection ratio along the wall (0 to 1)
        // We use the 'param' calculated above which represents projection position t
        let t = param;
        // Clamp t to 0-1 range to handle endpoints correcty if needed, 
        // though strictly for point-in-segment, we care about the projection
        t = Math.max(0, Math.min(1, t));

        // Check each passage
        for (const passage of wall.passages) {
          // Passage size in ratio units (approximate)
          const wallLength = Math.sqrt(lenSq);
          const passageHalfWidthRatio = (passage.size || 20) / 2 / wallLength; // px size converted to ratio

          // Check if projection 't' is within passage range
          // Multiplied size by 3.0 to handle grid alignment issues (makes passage easier to "hit")
          if (Math.abs(t - passage.position) < passageHalfWidthRatio * 3.0) {
            // Valid passage! Not blocked.
            return false;
          }
        }
      }

      // No passage found at this location -> Blocked
      return true;
    }
  }
  return false;
};

// Heuristic: Manhattan distance
const heuristic = (from: { x: number; y: number }, to: { x: number; y: number }): number => {
  return Math.abs(from.x - to.x) + Math.abs(from.y - to.y);
};

// Priority Queue for A* open set
class PriorityQueue<T extends { f: number }> {
  private heap: T[] = [];

  push(item: T) {
    this.heap.push(item);
    this.bubbleUp();
  }

  pop(): T | undefined {
    if (this.size() === 0) return undefined;
    const top = this.heap[0];
    const bottom = this.heap.pop()!;
    if (this.size() > 0) {
      this.heap[0] = bottom;
      this.sinkDown();
    }
    return top;
  }

  size(): number {
    return this.heap.length;
  }

  private bubbleUp() {
    let index = this.heap.length - 1;
    while (index > 0) {
      let parentIndex = Math.floor((index - 1) / 2);
      if (this.heap[index].f >= this.heap[parentIndex].f) break;
      [this.heap[index], this.heap[parentIndex]] = [this.heap[parentIndex], this.heap[index]];
      index = parentIndex;
    }
  }

  private sinkDown() {
    let index = 0;
    while (true) {
      let left = 2 * index + 1;
      let right = 2 * index + 2;
      let swap = -1;

      if (left < this.size()) {
        if (this.heap[left].f < this.heap[index].f) {
          swap = left;
        }
      }

      if (right < this.size()) {
        if (
          (swap === -1 && this.heap[right].f < this.heap[index].f) ||
          (swap !== -1 && this.heap[right].f < this.heap[left].f)
        ) {
          swap = right;
        }
      }

      if (swap === -1) break;
      [this.heap[index], this.heap[swap]] = [this.heap[swap], this.heap[index]];
      index = swap;
    }
  }
}

// Internal A* implementation
const computeAStar = (
  start: { x: number; y: number },
  end: { x: number; y: number },
  walls: Wall[],
  infrastructure: InfrastructureSegment[],
  strictMode: boolean
): PathResult => {
  const openSet = new PriorityQueue<PathPoint>();
  const openSetMap = new Map<string, PathPoint>();
  const closedSet = new Set<string>();

  const startPoint: PathPoint = {
    x: start.x,
    y: start.y,
    g: 0,
    h: heuristic(start, end),
    f: heuristic(start, end)
  };

  openSet.push(startPoint);
  openSetMap.set(`${Math.round(startPoint.x / GRID_SIZE)},${Math.round(startPoint.y / GRID_SIZE)}`, startPoint);

  let iterations = 0;
  // Increased iteration limit for complex maps
  const MAX_ITERATIONS = strictMode ? 15000 : 30000;

  while (openSet.size() > 0) {
    iterations++;
    const current = openSet.pop()!;
    const currentKey = `${Math.round(current.x / GRID_SIZE)},${Math.round(current.y / GRID_SIZE)}`;
    openSetMap.delete(currentKey);

    // Check if we reached the goal
    if (Math.abs(current.x - end.x) < GRID_SIZE && Math.abs(current.y - end.y) < GRID_SIZE) {
      const path: Array<{ x: number; y: number }> = [];
      let node: PathPoint | undefined = current;

      while (node) {
        path.unshift({ x: node.x, y: node.y });
        node = node.parent;
      }
      path.push(end); // Ensure we snap exactly to end point

      // Calculate total length in meters
      let totalLength = 0;
      for (let i = 1; i < path.length; i++) {
        const dx = path[i].x - path[i - 1].x;
        const dy = path[i].y - path[i - 1].y;
        totalLength += Math.sqrt(dx * dx + dy * dy) / PIXELS_PER_METER;
      }

      return { path, length: totalLength, success: true };
    }

    closedSet.add(currentKey);

    // Check neighbors (4-directional ONLY for cleaner orthogonal lines)
    // Removing diagonals prevents "messy" 45-degree paths and forces Manhattan routing
    const neighbors = [
      { x: GRID_SIZE, y: 0 }, { x: -GRID_SIZE, y: 0 },
      { x: 0, y: GRID_SIZE }, { x: 0, y: -GRID_SIZE }
    ];

    for (const neighbor of neighbors) {
      const newX = current.x + neighbor.x;
      const newY = current.y + neighbor.y;
      const nKey = `${Math.round(newX / GRID_SIZE)},${Math.round(newY / GRID_SIZE)}`;

      if (closedSet.has(nKey)) continue;

      // Colision Checks
      const distToEnd = Math.sqrt((newX - end.x) ** 2 + (newY - end.y) ** 2);
      const isNearTarget = distToEnd < 50;
      const distToStart = Math.sqrt((newX - start.x) ** 2 + (newY - start.y) ** 2);
      const isNearStart = distToStart < 50;

      const blocked = isPointBlocked(newX, newY, walls, 15);

      // STRICT MODE: Skip if blocked (unless near endpoint)
      if (strictMode && blocked && !isNearTarget && !isNearStart) {
        continue;
      }

      let movementCost = Math.sqrt(neighbor.x * neighbor.x + neighbor.y * neighbor.y);

      // INFRASTRUCTURE PREFERENCE: Check if point is near infrastructure (raio 90px para cabos passarem na eletrocalha)
      const nearbyInfra = isNearInfrastructure(newX, newY, infrastructure, 90);
      if (nearbyInfra) {
        // Custo bem menor para forçar rota pela eletrocalha (~50x mais barato que fora da infra)
        movementCost *= nearbyInfra.costMultiplier ?? 0.02; // 0.02 = preferência forte por eletrocalha
      } else {
        // PERMISSIVE MODE: Add penalty for walls
        if (!strictMode && blocked) {
          movementCost += 200; // High penalty for crossing walls
        } else if (!blocked) {
          // WALL AFFINITY & OPEN SPACE PENALTY
          // Instead of just discounting walls, we heavily penalize open space.
          // This forces the cable to go around perimeter (corridors) rather than cutting through
          // large open areas (Pavilions, Yards) even if the diagonal is shorter.

          // Using 60px radius to detect "Corridor Influence"
          if (isPointBlocked(newX, newY, walls, 60)) {
            movementCost *= 1.0; // Normal cost near walls
          } else {
            movementCost *= 10.0; // 10x Penalty (Strict Corridor Adherence)
          }
        }
      }

      const g = current.g + movementCost;
      const h = heuristic({ x: newX, y: newY }, end);
      const f = g + h;

      // Check if this path is better than existing
      const existing = openSetMap.get(nKey);

      if (existing && existing.g <= g) {
        continue;
      }

      if (existing) {
        existing.g = g;
        existing.h = h;
        existing.f = f;
        existing.parent = current;
        // Note: In a standard Binary Heap, we'd need to re-heapify here.
        // For simplicity in this implementation, we'll just push a new entry.
        // The PriorityQueue will handle the duplicate by picking the lower 'f' one first,
        // and the higher 'g' one will be caught by the `existing.g <= g` check if it pops later.
        openSet.push(existing);
      } else {
        const newNode: PathPoint = {
          x: newX,
          y: newY,
          g,
          h,
          f,
          parent: current
        };
        openSet.push(newNode);
        openSetMap.set(nKey, newNode);
      }
    }

    // Timeout check to avoid infinite loops
    if (iterations > MAX_ITERATIONS) {
      break;
    }
  }

  return { path: [], length: 0, success: false };
}

// A* Pathfinding Algorithm - Public Interface
export const findPath = (
  start: { x: number; y: number },
  end: { x: number; y: number },
  walls: Wall[],
  infrastructure: InfrastructureSegment[] = []
): PathResult => {
  // Strategy 1: Strict wall avoidance (with infrastructure preference)
  let result = computeAStar(start, end, walls, infrastructure, true);

  // Strategy 2: Permissive (Wall Penetration with Penalty)
  // If strict mode failed, try again allowing wall traversal but punishing it.
  // This guarantees a path is found (unless iteration limit hit)
  if (!result.success) {
    result = computeAStar(start, end, walls, infrastructure, false);
    // Mark as success even though it crosses walls, because it's better than straight line failure
    if (result.success) {
      // We could mark it visually different if we wanted? 
      // result.success = true; 
    }
  }

  // Fallback: Direct line
  if (!result.success) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const directLength = Math.sqrt(dx * dx + dy * dy) / PIXELS_PER_METER;
    return {
      path: [start, end],
      length: directLength,
      success: false
    };
  }

  return result;
};

// Calculate cable length for a path
export const calculatePathLength = (path: Array<{ x: number; y: number }>): number => {
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const dx = path[i].x - path[i - 1].x;
    const dy = path[i].y - path[i - 1].y;
    length += Math.sqrt(dx * dx + dy * dy);
  }
  return length / PIXELS_PER_METER;
};
