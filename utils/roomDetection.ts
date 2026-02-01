import { Wall, Room } from '../types';
import { PIXELS_PER_METER } from '../constants';

/**
 * Professional room detection using ray-casting algorithm with precision selection
 */

// Color palette for rooms
const ROOM_COLORS = [
  '#3b82f6', // Azul
  '#10b981', // Verde
  '#f59e0b', // Laranja
  '#8b5cf6', // Roxo
  '#ec4899', // Rosa
  '#06b6d4', // Ciano
  '#f97316', // Laranja escuro
  '#14b8a6', // Teal
  '#a855f7', // Roxo claro
  '#ef4444'  // Vermelho
];

// Room type counters (global state for sequential numbering)
const roomTypeCounters: Record<string, number> = {};

interface Point {
  x: number;
  y: number;
}

interface LineSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Classify room type based on dimensions
 */
function classifyRoomType(area: number, width: number, height: number): string {
  const aspectRatio = Math.max(width, height) / Math.min(width, height);

  // Muito pequeno
  if (area < 2) return 'Depósito';

  // Pequeno e quadrado
  if (area < 4 && aspectRatio < 1.5) return 'Banheiro';

  // Longo e estreito
  if (aspectRatio > 3) return 'Corredor';

  // Pequeno/médio
  if (area < 12) return 'Sala';

  // Médio
  if (area < 25) return 'Sala Grande';

  // Grande
  if (area < 50) return 'Salão';

  return 'Área';
}

/**
 * Get next room number for a given type
 */
function getNextRoomNumber(type: string): number {
  if (!roomTypeCounters[type]) {
    roomTypeCounters[type] = 0;
  }
  roomTypeCounters[type]++;
  return roomTypeCounters[type];
}

/**
 * MAIN DETECTION FUNCTION
 * Detects the SMALLEST room containing the clicked point
 */
export function detectRoomAtPoint(x: number, y: number, walls: Wall[]): Room | null {
  if (walls.length === 0) return null;

  const clickPoint = { x, y };
  const segments: LineSegment[] = walls.map(w => ({
    x1: w.x1,
    y1: w.y1,
    x2: w.x2,
    y2: w.y2
  }));

  // Use balanced precision (240 rays) - enough for accuracy without performance issues
  const polygon = castRaysFromPoint(clickPoint, segments, 240);

  if (polygon && polygon.length >= 3 && isPointInPolygon(clickPoint, polygon)) {
    const area = calculatePolygonArea(polygon);
    const bounds = calculateBounds(polygon);
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;

    // Classify room type based on dimensions
    const widthMeters = bounds.width / PIXELS_PER_METER;
    const heightMeters = bounds.height / PIXELS_PER_METER;
    const roomType = classifyRoomType(area, widthMeters, heightMeters);

    // Get sequential number for this type
    const roomNumber = getNextRoomNumber(roomType);

    // Generate label with type and area (always show m²)
    const label = roomType === 'Corredor' || roomType === 'Depósito'
      ? `${roomType}\n${area.toFixed(1)}m²`
      : `${roomType} ${roomNumber}\n${area.toFixed(1)}m²`;

    // Assign color from palette (cycle through colors)
    const colorIndex = (roomNumber - 1) % ROOM_COLORS.length;
    const color = ROOM_COLORS[colorIndex];

    return {
      id: `room_${Date.now()}`,
      label,
      type: 'room',
      color,
      bounds,
      area,
      centerX,
      centerY,
      polygon,
      manual: true
    };
  }

  // If we got here, detection failed
  console.warn('Room detection failed: could not find valid enclosed area at point', { x, y });
  return null;
}

/**
 * Cast rays from a point to find wall intersections
 * Uses a hybrid approach: uniform rays + targeted rays at wall endpoints for maximum precision
 */
function castRaysFromPoint(point: Point, segments: LineSegment[], rayCount: number): Point[] | null {
  const intersections: { x: number; y: number; angle: number; distance: number }[] = [];
  const uniqueAngles = new Set<number>();

  // 1. Uniform rays (base coverage for curves/gaps)
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    uniqueAngles.add(angle);
  }

  // 2. Targeted rays (aim at EVERY wall endpoint to catch corners perfectly)
  segments.forEach(seg => {
    // Calculate angle from click point to wall endpoints
    const angle1 = Math.atan2(seg.y1 - point.y, seg.x1 - point.x);
    const angle2 = Math.atan2(seg.y2 - point.y, seg.x2 - point.x);

    // Add exact angles
    uniqueAngles.add(angle1);
    uniqueAngles.add(angle2);

    // Add more offsets to ensure we catch corners perfectly
    const EPSILON = 0.00005; // Smaller epsilon for better precision
    uniqueAngles.add(angle1 - EPSILON);
    uniqueAngles.add(angle1 + EPSILON);
    uniqueAngles.add(angle2 - EPSILON);
    uniqueAngles.add(angle2 + EPSILON);

    // Add intermediate angles for better coverage
    uniqueAngles.add(angle1 - EPSILON * 2);
    uniqueAngles.add(angle1 + EPSILON * 2);
    uniqueAngles.add(angle2 - EPSILON * 2);
    uniqueAngles.add(angle2 + EPSILON * 2);
  });

  // Sort angles to sweep in order
  // Normalize everything to 0-2PI for consistency with uniform rays
  const sortedAngles = Array.from(uniqueAngles)
    .map(a => {
      let normalized = a % (Math.PI * 2);
      if (normalized < 0) normalized += Math.PI * 2;
      return normalized;
    })
    .sort((a, b) => a - b);

  for (const angle of sortedAngles) {
    const rayEnd = {
      x: point.x + Math.cos(angle) * 10000,
      y: point.y + Math.sin(angle) * 10000
    };

    let closestIntersection: { x: number; y: number; distance: number } | null = null;
    let minDistance = Infinity;

    for (const seg of segments) {
      const intersection = getLineIntersection(
        point,
        rayEnd,
        { x: seg.x1, y: seg.y1 },
        { x: seg.x2, y: seg.y2 }
      );

      if (intersection) {
        const dist = Math.hypot(intersection.x - point.x, intersection.y - point.y);
        // Only accept intersections that are reasonably far from the start point
        // Must be at least 10px away to account for wall thickness (20px)
        if (dist < minDistance && dist > 10) { // Increased to 10px to avoid wall thickness issues
          minDistance = dist;
          closestIntersection = { ...intersection, distance: dist };
        }
      }
    }

    if (closestIntersection) {
      // Only add if it's not too close to the last one (optimization)
      const last = intersections[intersections.length - 1];
      if (!last || Math.hypot(closestIntersection.x - last.x, closestIntersection.y - last.y) > 0.1) {
        intersections.push({
          ...closestIntersection,
          angle: angle // Store original angle for consistency
        });
      }
    }
  }

  if (intersections.length < 3) {
    return null;
  }

  return intersections.map(i => ({ x: i.x, y: i.y }));
}

/**
 * Get intersection point between two line segments
 */
function getLineIntersection(p1: Point, p2: Point, p3: Point, p4: Point): Point | null {
  const x1 = p1.x, y1 = p1.y;
  const x2 = p2.x, y2 = p2.y;
  const x3 = p3.x, y3 = p3.y;
  const x4 = p4.x, y4 = p4.y;

  const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
  if (Math.abs(denom) < 0.0001) return null;

  const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
  const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;

  if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1) {
    return {
      x: x1 + ua * (x2 - x1),
      y: y1 + ua * (y2 - y1)
    };
  }

  return null;
}

/**
 * Check if point is inside polygon using ray-casting
 */
function isPointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;

    const intersect = ((yi > point.y) !== (yj > point.y))
      && (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Calculate polygon area using shoelace formula
 */
function calculatePolygonArea(polygon: Point[]): number {
  let area = 0;
  for (let i = 0; i < polygon.length; i++) {
    const j = (i + 1) % polygon.length;
    area += polygon[i].x * polygon[j].y;
    area -= polygon[j].x * polygon[i].y;
  }
  return Math.abs(area / 2) / (PIXELS_PER_METER * PIXELS_PER_METER);
}

/**
 * Calculate bounding box of polygon
 */
function calculateBounds(polygon: Point[]): { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number } {
  const xs = polygon.map(p => p.x);
  const ys = polygon.map(p => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY
  };
}

/**
 * Detect all rooms automatically by sampling points near walls
 */
export function detectRooms(walls: Wall[]): Room[] {
  if (walls.length < 3) return [];

  const rooms: Room[] = [];
  const seenAreas = new Set<string>();
  const segments: LineSegment[] = walls.map(w => ({
    x1: w.x1,
    y1: w.y1,
    x2: w.x2,
    y2: w.y2
  }));

  walls.forEach(wall => {
    // Calculate midpoint
    const midX = (wall.x1 + wall.x2) / 2;
    const midY = (wall.y1 + wall.y2) / 2;

    // Calculate normal vector
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;

    const nx = -dy / len;
    const ny = dx / len;

    // Test points on both sides of the wall (offset by 25 pixels to clear wall thickness)
    const testPoints = [
      { x: midX + nx * 25, y: midY + ny * 25 },
      { x: midX - nx * 25, y: midY - ny * 25 }
    ];

    testPoints.forEach(pt => {
      // Use lower ray count for auto-detection to improve performance
      const polygon = castRaysFromPoint(pt, segments, 72);

      if (polygon && polygon.length >= 3 && isPointInPolygon(pt, polygon)) {
        const area = calculatePolygonArea(polygon);
        const bounds = calculateBounds(polygon);
        const centerX = (bounds.minX + bounds.maxX) / 2;
        const centerY = (bounds.minY + bounds.maxY) / 2;

        // Precision-based key using center and area to avoid duplicates
        const areaKey = `${area.toFixed(1)}_${Math.round(centerX / 10)}_${Math.round(centerY / 10)}`;

        if (!seenAreas.has(areaKey)) {
          rooms.push({
            id: `auto_room_${Date.now()}_${rooms.length}`,
            label: `Ambiente ${Math.floor(area)}m²`,
            type: 'room',
            color: '#10b981',
            bounds,
            area,
            centerX,
            centerY,
            polygon,
            manual: false
          });
          seenAreas.add(areaKey);
        }
      }
    });
  });

  return rooms;
}

/**
 * INTELLIGENT ROOM DETECTION WITH FLOOD-FILL
 * Detects ALL enclosed spaces with smart naming and classification
 */

export interface DetectedSpace {
  name: string;
  polygon: Array<{ x: number; y: number }>;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  area: number; // in m²
  type: 'sala' | 'corredor' | 'entrada' | 'banheiro' | 'cozinha' | 'area' | 'armario';
  confidence: number; // 0-1
}

const FLOOD_GRID_SIZE = 30; // Pixel size for flood fill grid
const MIN_ROOM_AREA_PX = 2000; // Minimum area in pixels to consider as room

// Create grid with wall obstacles
interface FloodGrid {
  width: number;
  height: number;
  cells: boolean[][];
  cellSize: number;
}

const createFloodGrid = (walls: Wall[], canvasWidth: number, canvasHeight: number): FloodGrid => {
  const cellSize = FLOOD_GRID_SIZE;
  const width = Math.ceil(canvasWidth / cellSize);
  const height = Math.ceil(canvasHeight / cellSize);

  const cells: boolean[][] = Array(height).fill(null).map(() => Array(width).fill(false));

  // Mark wall cells with padding
  for (const wall of walls) {
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const length = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.ceil(length / cellSize);

    for (let i = 0; i <= steps; i++) {
      const t = steps > 0 ? i / steps : 0;
      const x = wall.x1 + t * dx;
      const y = wall.y1 + t * dy;
      const cellX = Math.floor(x / cellSize);
      const cellY = Math.floor(y / cellSize);

      if (cellX >= 0 && cellX < width && cellY >= 0 && cellY < height) {
        // Mark wall and padding
        const padding = 2;
        for (let px = -padding; px <= padding; px++) {
          for (let py = -padding; py <= padding; py++) {
            const cx = cellX + px;
            const cy = cellY + py;
            if (cx >= 0 && cx < width && cy >= 0 && cy < height) {
              cells[cy][cx] = true;
            }
          }
        }
      }
    }
  }

  return { width, height, cells, cellSize };
};

// Flood fill algorithm
interface FloodRegion {
  cells: Set<string>;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

const floodFill = (grid: FloodGrid, startX: number, startY: number, visited: Set<string>): FloodRegion | null => {
  if (
    startX < 0 || startX >= grid.width ||
    startY < 0 || startY >= grid.height ||
    grid.cells[startY][startX]
  ) {
    return null;
  }

  const key = (x: number, y: number) => `${x},${y}`;
  const startKey = key(startX, startY);

  if (visited.has(startKey)) return null;

  const region: FloodRegion = {
    cells: new Set(),
    bounds: { minX: startX, minY: startY, maxX: startX, maxY: startY }
  };

  const queue: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentKey = key(current.x, current.y);

    if (visited.has(currentKey) || grid.cells[current.y][current.x]) {
      continue;
    }

    visited.add(currentKey);
    region.cells.add(currentKey);

    region.bounds.minX = Math.min(region.bounds.minX, current.x);
    region.bounds.maxX = Math.max(region.bounds.maxX, current.x);
    region.bounds.minY = Math.min(region.bounds.minY, current.y);
    region.bounds.maxY = Math.max(region.bounds.maxY, current.y);

    // 4-directional neighbors
    const neighbors = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 }
    ];

    for (const neighbor of neighbors) {
      const nKey = key(neighbor.x, neighbor.y);
      if (
        !visited.has(nKey) &&
        neighbor.x >= 0 && neighbor.x < grid.width &&
        neighbor.y >= 0 && neighbor.y < grid.height &&
        !grid.cells[neighbor.y][neighbor.x]
      ) {
        queue.push(neighbor);
      }
    }
  }

  return region.cells.size > 0 ? region : null;
};

// Determine room type
const determineSpaceType = (
  area: number,
  width: number,
  height: number,
  aspect: number
): 'sala' | 'corredor' | 'entrada' | 'banheiro' | 'cozinha' | 'area' | 'armario' => {
  // Very small spaces
  if (area < 3) return 'armario';
  if (area < 6) return 'banheiro';

  // Long and narrow
  if (aspect > 4 || aspect < 0.25) return 'corredor';

  // Medium spaces
  if (area < 20) return 'sala';

  // Large spaces
  return 'area';
};

// Generate Portuguese room names
const generateSpaceName = (type: string, index: number, area: number): string => {
  const names: Record<string, string> = {
    sala: `Sala ${index}`,
    corredor: `Corredor`,
    entrada: `Entrada`,
    banheiro: `Banheiro ${index}`,
    cozinha: `Cozinha`,
    area: `Área ${index}`,
    armario: `Armário`
  };
  return names[type] || `Espaço ${index}`;
};

// Detect all spaces in layout
export const detectAllSpaces = (walls: Wall[], canvasWidth = 1200, canvasHeight = 800): DetectedSpace[] => {
  if (walls.length === 0) return [];

  const grid = createFloodGrid(walls, canvasWidth, canvasHeight);
  const visited = new Set<string>();
  const regions: FloodRegion[] = [];

  // Find all regions
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const key = `${x},${y}`;
      if (!visited.has(key) && !grid.cells[y][x]) {
        const region = floodFill(grid, x, y, visited);
        if (region && region.cells.size * grid.cellSize * grid.cellSize > MIN_ROOM_AREA_PX) {
          regions.push(region);
        }
      }
    }
  }

  // Convert regions to spaces
  const typeIndexes = new Map<string, number>();

  return regions.map(region => {
    const boundsPixels = {
      minX: region.bounds.minX * grid.cellSize,
      minY: region.bounds.minY * grid.cellSize,
      maxX: (region.bounds.maxX + 1) * grid.cellSize,
      maxY: (region.bounds.maxY + 1) * grid.cellSize
    };

    const width = boundsPixels.maxX - boundsPixels.minX;
    const height = boundsPixels.maxY - boundsPixels.minY;
    const areaPixels = width * height;
    const areaMeters = areaPixels / (PIXELS_PER_METER * PIXELS_PER_METER);
    const aspect = width / height;

    const type = determineSpaceType(areaMeters, width, height, aspect);
    const typeIndex = (typeIndexes.get(type) || 0) + 1;
    typeIndexes.set(type, typeIndex);

    // Create rectangular polygon
    const polygon = [
      { x: boundsPixels.minX, y: boundsPixels.minY },
      { x: boundsPixels.maxX, y: boundsPixels.minY },
      { x: boundsPixels.maxX, y: boundsPixels.maxY },
      { x: boundsPixels.minX, y: boundsPixels.maxY }
    ];

    return {
      name: generateSpaceName(type, typeIndex, areaMeters),
      polygon,
      bounds: boundsPixels,
      area: areaMeters,
      type,
      confidence: Math.min(1, (region.cells.size / 100) * 0.5)
    };
  }).sort((a, b) => b.area - a.area);
};
