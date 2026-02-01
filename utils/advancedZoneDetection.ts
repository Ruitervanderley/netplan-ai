/**
 * ADVANCED ZONE DETECTION
 * Detecção híbrida de zonas com classificação inteligente e análise de ambiguidades
 */

import { Wall, Room, Structure, ZoneType, ZoneConnectivity, ZoneConfidence, ZoneMetadata, ZoneAmbiguity } from '../types';
import { PIXELS_PER_METER } from '../constants';

// ============================================================================
// CONSTANTS
// ============================================================================

const MIN_ZONE_AREA_M2 = 1.5;           // Área mínima para considerar como zona válida
const SUBZONE_THRESHOLD_M2 = 50;        // Zonas maiores que isso podem ter subzonas
const CORRIDOR_ASPECT_RATIO = 3.5;      // Proporção mínima para corredor
const CORRIDOR_MIN_ACCESSES = 3;        // Acessos mínimos para corredor
const GAP_THRESHOLD_PX = 15;            // Gap máximo tolerável (pixels)
const THIN_WALL_THRESHOLD_PX = 3;       // Espessura mínima de parede

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Calcula perímetro de um polígono
 */
function calculatePerimeter(polygon: { x: number; y: number }[]): number {
    let perimeter = 0;
    for (let i = 0; i < polygon.length; i++) {
        const j = (i + 1) % polygon.length;
        const dx = polygon[j].x - polygon[i].x;
        const dy = polygon[j].y - polygon[i].y;
        perimeter += Math.sqrt(dx * dx + dy * dy);
    }
    return perimeter / PIXELS_PER_METER;
}

/**
 * Calcula compacidade (0-1, onde 1 = círculo perfeito)
 * Fórmula: 4π * área / perímetro²
 */
function calculateCompactness(area: number, perimeter: number): number {
    if (perimeter === 0) return 0;
    const compactness = (4 * Math.PI * area) / (perimeter * perimeter);
    return Math.min(1, compactness);
}

/**
 * Conta número de acessos (portas) em uma zona
 */
function countAccesses(zone: Room, structures: Structure[]): number {
    let count = 0;

    for (const structure of structures) {
        if (structure.type !== 'DOOR') continue;

        // Verifica se a porta está dentro ou próxima da zona
        const isInside =
            structure.x >= zone.bounds.minX &&
            structure.x <= zone.bounds.maxX &&
            structure.y >= zone.bounds.minY &&
            structure.y <= zone.bounds.maxY;

        if (isInside) count++;
    }

    return count;
}

/**
 * Determina conectividade baseada no número de acessos
 */
function determineConnectivity(accessCount: number): ZoneConnectivity {
    if (accessCount === 0) return 'isolated';
    if (accessCount === 1) return 'single';
    if (accessCount >= 3) return 'corridor';
    return 'multiple';
}

// ============================================================================
// ZONE CLASSIFICATION
// ============================================================================

/**
 * Classifica zona baseada em propriedades geométricas e conectividade
 */
export function classifyZone(
    zone: Room,
    walls: Wall[],
    structures: Structure[],
    allZones: Room[]
): ZoneType {
    const area = zone.area;
    const aspectRatio = zone.bounds.width / zone.bounds.height;
    const accessCount = countAccesses(zone, structures);

    // Verificar se é subzona (está contida em outra zona maior)
    const parentZone = allZones.find(z =>
        z.id !== zone.id &&
        z.bounds.minX < zone.bounds.minX &&
        z.bounds.maxX > zone.bounds.maxX &&
        z.bounds.minY < zone.bounds.minY &&
        z.bounds.maxY > zone.bounds.maxY
    );

    if (parentZone) return 'subzone';

    // Área muito pequena → técnica
    if (area < 4) return 'technical';

    // Proporção muito alongada + múltiplos acessos → corredor
    if ((aspectRatio > CORRIDOR_ASPECT_RATIO || aspectRatio < 1 / CORRIDOR_ASPECT_RATIO) &&
        accessCount >= CORRIDOR_MIN_ACCESSES) {
        return 'corridor';
    }

    // Área pequena + baixa conectividade → serviço (banheiro, copa)
    if (area < 10 && accessCount <= 1) return 'service';

    // Sem acessos ou perímetro externo → outdoor
    if (accessCount === 0 || isOuterBoundary(zone, walls)) return 'outdoor';

    // Padrão: sala
    return 'room';
}

/**
 * Verifica se a zona está no perímetro externo
 */
function isOuterBoundary(zone: Room, walls: Wall[]): boolean {
    // Heurística simples: se a zona toca as bordas do canvas
    const MARGIN = 50;
    return (
        zone.bounds.minX < MARGIN ||
        zone.bounds.minY < MARGIN
    );
}

// ============================================================================
// AMBIGUITY DETECTION
// ============================================================================

/**
 * Detecta ambiguidades na detecção de zona
 */
export function detectAmbiguities(
    zone: Room,
    walls: Wall[],
    allZones: Room[]
): ZoneAmbiguity[] {
    const ambiguities: ZoneAmbiguity[] = [];

    // 1. Detectar gaps (buracos nas paredes)
    const gaps = detectGaps(zone, walls);
    ambiguities.push(...gaps);

    // 2. Detectar sobreposições com outras zonas
    const overlaps = detectOverlaps(zone, allZones);
    ambiguities.push(...overlaps);

    // 3. Detectar paredes muito finas
    const thinWalls = detectThinWalls(zone, walls);
    ambiguities.push(...thinWalls);

    return ambiguities;
}

/**
 * Detecta gaps (buracos) nas paredes da zona
 */
function detectGaps(zone: Room, walls: Wall[]): ZoneAmbiguity[] {
    const gaps: ZoneAmbiguity[] = [];

    if (!zone.polygon || zone.polygon.length < 3) return gaps;

    // Verificar cada segmento do polígono
    for (let i = 0; i < zone.polygon.length; i++) {
        const j = (i + 1) % zone.polygon.length;
        const p1 = zone.polygon[i];
        const p2 = zone.polygon[j];

        const segmentLength = Math.hypot(p2.x - p1.x, p2.y - p1.y);

        // Se o segmento é muito longo, pode ser um gap
        if (segmentLength > GAP_THRESHOLD_PX) {
            // Verificar se há parede próxima
            const hasWallNearby = walls.some(wall => {
                const dist = distanceToLineSegment(
                    { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
                    { x: wall.x1, y: wall.y1 },
                    { x: wall.x2, y: wall.y2 }
                );
                return dist < GAP_THRESHOLD_PX;
            });

            if (!hasWallNearby) {
                gaps.push({
                    type: 'gap',
                    severity: segmentLength > GAP_THRESHOLD_PX * 2 ? 'high' : 'medium',
                    location: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
                    description: `Gap de ${Math.round(segmentLength)}px detectado`
                });
            }
        }
    }

    return gaps;
}

/**
 * Detecta sobreposições com outras zonas
 */
function detectOverlaps(zone: Room, allZones: Room[]): ZoneAmbiguity[] {
    const overlaps: ZoneAmbiguity[] = [];

    for (const otherZone of allZones) {
        if (otherZone.id === zone.id) continue;

        // Verificar sobreposição de bounds
        const overlapX = Math.max(0,
            Math.min(zone.bounds.maxX, otherZone.bounds.maxX) -
            Math.max(zone.bounds.minX, otherZone.bounds.minX)
        );

        const overlapY = Math.max(0,
            Math.min(zone.bounds.maxY, otherZone.bounds.maxY) -
            Math.max(zone.bounds.minY, otherZone.bounds.minY)
        );

        const overlapArea = (overlapX * overlapY) / (PIXELS_PER_METER * PIXELS_PER_METER);

        if (overlapArea > 0.5) { // Sobreposição maior que 0.5m²
            overlaps.push({
                type: 'overlap',
                severity: overlapArea > 2 ? 'high' : 'low',
                location: {
                    x: (Math.max(zone.bounds.minX, otherZone.bounds.minX) +
                        Math.min(zone.bounds.maxX, otherZone.bounds.maxX)) / 2,
                    y: (Math.max(zone.bounds.minY, otherZone.bounds.minY) +
                        Math.min(zone.bounds.maxY, otherZone.bounds.maxY)) / 2
                },
                description: `Sobreposição de ${overlapArea.toFixed(1)}m² com ${otherZone.label}`
            });
        }
    }

    return overlaps;
}

/**
 * Detecta paredes muito finas que podem causar vazamentos
 */
function detectThinWalls(zone: Room, walls: Wall[]): ZoneAmbiguity[] {
    const thinWalls: ZoneAmbiguity[] = [];

    // Verificar paredes que fazem parte do perímetro da zona
    for (const wall of walls) {
        const thickness = wall.thickness ?? 8;

        if (thickness < THIN_WALL_THRESHOLD_PX) {
            // Verificar se a parede está próxima da zona
            const wallCenter = { x: (wall.x1 + wall.x2) / 2, y: (wall.y1 + wall.y2) / 2 };

            const isNearZone =
                wallCenter.x >= zone.bounds.minX - 50 &&
                wallCenter.x <= zone.bounds.maxX + 50 &&
                wallCenter.y >= zone.bounds.minY - 50 &&
                wallCenter.y <= zone.bounds.maxY + 50;

            if (isNearZone) {
                thinWalls.push({
                    type: 'thin-wall',
                    severity: 'low',
                    location: wallCenter,
                    description: `Parede fina (${thickness}px) pode causar vazamento`
                });
            }
        }
    }

    return thinWalls;
}

/**
 * Calcula distância de um ponto a um segmento de linha
 */
function distanceToLineSegment(
    point: { x: number; y: number },
    lineStart: { x: number; y: number },
    lineEnd: { x: number; y: number }
): number {
    const A = point.x - lineStart.x;
    const B = point.y - lineStart.y;
    const C = lineEnd.x - lineStart.x;
    const D = lineEnd.y - lineStart.y;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;

    if (lenSq !== 0) param = dot / lenSq;

    let xx: number, yy: number;

    if (param < 0) {
        xx = lineStart.x;
        yy = lineStart.y;
    } else if (param > 1) {
        xx = lineEnd.x;
        yy = lineEnd.y;
    } else {
        xx = lineStart.x + param * C;
        yy = lineStart.y + param * D;
    }

    const dx = point.x - xx;
    const dy = point.y - yy;

    return Math.sqrt(dx * dx + dy * dy);
}

// ============================================================================
// CONFIDENCE CALCULATION
// ============================================================================

/**
 * Calcula nível de confiança da detecção
 */
export function calculateConfidence(
    zone: Room,
    ambiguities: ZoneAmbiguity[],
    manual: boolean
): ZoneConfidence {
    if (manual) return 'manual';

    // Contar ambiguidades por severidade
    const highSeverity = ambiguities.filter(a => a.severity === 'high').length;
    const mediumSeverity = ambiguities.filter(a => a.severity === 'medium').length;

    if (highSeverity > 0) return 'low';
    if (mediumSeverity > 1) return 'medium';
    if (ambiguities.length > 3) return 'medium';

    return 'high';
}

// ============================================================================
// METADATA GENERATION
// ============================================================================

/**
 * Gera metadados completos para uma zona
 */
export function generateZoneMetadata(
    zone: Room,
    walls: Wall[],
    structures: Structure[],
    allZones: Room[],
    gridSize: number,
    detectionMethod: 'flood-fill' | 'ray-cast' | 'manual' | 'subdivision'
): ZoneMetadata {
    // Classificação
    const type = classifyZone(zone, walls, structures, allZones);
    const accessCount = countAccesses(zone, structures);
    const connectivity = determineConnectivity(accessCount);

    // Geometria
    const perimeter = zone.polygon ? calculatePerimeter(zone.polygon) : 0;
    const aspectRatio = zone.bounds.width / zone.bounds.height;
    const compactness = calculateCompactness(zone.area, perimeter);

    // Ambiguidades
    const ambiguities = detectAmbiguities(zone, walls, allZones);
    const confidence = calculateConfidence(zone, ambiguities, zone.manual ?? false);

    // Hierarquia
    const parentZone = allZones.find(z =>
        z.id !== zone.id &&
        z.bounds.minX < zone.bounds.minX &&
        z.bounds.maxX > zone.bounds.maxX &&
        z.bounds.minY < zone.bounds.minY &&
        z.bounds.maxY > zone.bounds.maxY
    );

    const subZones = allZones.filter(z =>
        z.id !== zone.id &&
        z.bounds.minX > zone.bounds.minX &&
        z.bounds.maxX < zone.bounds.maxX &&
        z.bounds.minY > zone.bounds.minY &&
        z.bounds.maxY < zone.bounds.maxY
    );

    // Custos de roteamento baseados no tipo
    const routingCosts: { [key: string]: number } = {
        'room': 1.5,
        'corridor': 0.8,
        'technical': 0.7,
        'service': 2.0,
        'outdoor': 1.0,
        'restricted': 5.0,
        'subzone': 1.2
    };

    return {
        autoClassification: {
            type,
            confidence,
            connectivity,
            accessCount
        },
        geometry: {
            area: zone.area,
            perimeter,
            aspectRatio,
            compactness
        },
        parentZoneId: parentZone?.id,
        subZoneIds: subZones.map(z => z.id),
        detectionMethod,
        gridSize,
        ambiguities,
        routing: {
            baseCost: routingCosts[type] ?? 1.0,
            cableTypeCosts: {
                'energia': type === 'service' ? 3.0 : routingCosts[type] ?? 1.0,
                'rede': routingCosts[type] ?? 1.0,
                'cftv': routingCosts[type] ?? 1.0
            }
        }
    };
}

// ============================================================================
// ZONE ENHANCEMENT
// ============================================================================

/**
 * Aprimora zona existente com metadados completos
 */
export function enhanceZone(
    zone: Room,
    walls: Wall[],
    structures: Structure[],
    allZones: Room[],
    gridSize: number = 30
): Room {
    const detectionMethod = zone.manual ? 'manual' : 'ray-cast';

    const metadata = generateZoneMetadata(
        zone,
        walls,
        structures,
        allZones,
        gridSize,
        detectionMethod
    );

    return {
        ...zone,
        type: metadata.autoClassification.type,
        metadata
    };
}

/**
 * Aprimora todas as zonas de um projeto
 */
export function enhanceAllZones(
    zones: Room[],
    walls: Wall[],
    structures: Structure[],
    gridSize: number = 30
): Room[] {
    return zones.map(zone => enhanceZone(zone, walls, structures, zones, gridSize));
}
