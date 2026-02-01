/**
 * WALL MOUNTING SYSTEM
 * Sistema de montagem física de dispositivos em paredes
 */

import { Node, Wall, WallMountConfig } from '../types';
import {
    perpendicularDistance,
    projectPointOnLine,
    calculateWallNormal,
    interpolateOnLine,
    lineLength,
    calculateAlignment,
    distance,
    distanceToSegment,

} from './geometryUtils';

// Constantes de configuração
export const SNAP_THRESHOLD = 30; // pixels
export const MAX_WALL_DISTANCE = 30; // pixels - REDUCED from 50 (was 100) to strictly limit snap range
export const DEFAULT_MOUNTING_HEIGHT = 2.5; // metros

// Limites de rotação por tipo de câmera
export const CAMERA_ROTATION_LIMITS: Record<string, { min: number; max: number }> = {
    'CAMERA_BULLET': { min: -45, max: 45 },   // Limitado
    'CAMERA_DOME': { min: -180, max: 180 },   // 360°
    'CAMERA_PTZ': { min: -180, max: 180 }     // 360°
};

/**
 * Candidato a parede hospedeira
 */
interface WallCandidate {
    wall: Wall;
    distance: number;        // Distância perpendicular
    alignment: number;       // Alinhamento angular (0-1)
    score: number;          // Score final
    offset: number;         // Offset ao longo da parede
}

/**
 * Encontra a parede hospedeira mais adequada para um dispositivo
 */
export function findHostWall(
    nodePosition: { x: number; y: number },
    walls: Wall[],
    maxDistance: number = MAX_WALL_DISTANCE
): Wall | null {
    const candidates: WallCandidate[] = [];

    for (const wall of walls) {
        // 1. Calcular distância ao segmento (evita infinito)
        const dist = distanceToSegment(
            nodePosition,
            { x: wall.x1, y: wall.y1 },
            { x: wall.x2, y: wall.y2 }
        );

        if (dist > maxDistance) continue;

        // 2. Calcular alinhamento angular
        const alignment = calculateAlignment(
            nodePosition,
            { x: wall.x1, y: wall.y1 },
            { x: wall.x2, y: wall.y2 }
        );

        // 3. Calcular offset
        const offset = calculateWallOffset(nodePosition, wall);

        // 4. Score = 90% distância + 10% alinhamento (priorizar proximidade)
        const normalizedDistance = 1 - (dist / maxDistance);
        const score = (normalizedDistance * 0.9) + (alignment * 0.1);

        candidates.push({ wall, distance: dist, alignment, score, offset });
    }

    // Retornar parede com maior score
    if (candidates.length === 0) return null;

    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].wall;
}

/**
 * Calcula o offset normalizado (0.0-1.0) de um ponto ao longo de uma parede
 */
export function calculateWallOffset(
    nodePosition: { x: number; y: number },
    wall: Wall
): number {
    // Projetar ponto na linha da parede
    const projected = projectPointOnLine(
        nodePosition,
        { x: wall.x1, y: wall.y1 },
        { x: wall.x2, y: wall.y2 }
    );

    // Calcular distância do início
    const wallLen = lineLength(
        { x: wall.x1, y: wall.y1 },
        { x: wall.x2, y: wall.y2 }
    );

    if (wallLen === 0) return 0;

    const offsetDistance = distance(
        { x: wall.x1, y: wall.y1 },
        projected
    );

    // Normalizar (0.0 a 1.0)
    return Math.max(0, Math.min(1, offsetDistance / wallLen));
}

/**
 * Obtém a posição absoluta de um ponto ao longo de uma parede
 */
export function getPositionOnWall(
    wall: Wall,
    offset: number
): { x: number; y: number } {
    return interpolateOnLine(
        { x: wall.x1, y: wall.y1 },
        { x: wall.x2, y: wall.y2 },
        offset
    );
}

/**
 * Calcula a orientação automática de um dispositivo baseada na parede
 */
export function calculateDeviceOrientation(
    wallMount: WallMountConfig,
    wall: Wall
): number {
    // Normal da parede (vetor perpendicular)
    const normalVector = calculateWallNormal(
        { x: wall.x1, y: wall.y1 },
        { x: wall.x2, y: wall.y2 }
    );

    // Converter vetor normal para ângulo em graus
    const normalAngle = Math.atan2(normalVector.y, normalVector.x) * (180 / Math.PI);

    // Aplicar orientação relativa
    let finalAngle = normalAngle + wallMount.relativeOrientation;

    // Inverter se montagem interna
    if (wallMount.mountingSide === 'internal') {
        finalAngle += 180;
    }

    // Normalizar (0-360)
    finalAngle = finalAngle % 360;
    if (finalAngle < 0) finalAngle += 360;

    return finalAngle;
}

/**
 * Valida se a orientação relativa está dentro dos limites físicos do dispositivo
 */
export function validateOrientation(
    deviceType: string,
    relativeOrientation: number
): boolean {
    const limits = CAMERA_ROTATION_LIMITS[deviceType];
    if (!limits) return true; // Sem limites definidos

    return relativeOrientation >= limits.min &&
        relativeOrientation <= limits.max;
}

/**
 * Cria uma configuração de montagem padrão
 */
export function createDefaultWallMount(
    hostWallId: string,
    offset: number,
    mountingSide: 'internal' | 'external' = 'internal'
): WallMountConfig {
    return {
        hostWallId,
        offsetAlongWall: offset,
        distanceFromWall: 0,
        mountingSide,
        mountingHeight: DEFAULT_MOUNTING_HEIGHT,
        relativeOrientation: 0, // Perpendicular à parede
        autoSnap: true
    };
}

/**
 * Atualiza a posição de todos os nós montados em uma parede quando ela se move
 */
export function updateMountedNodes(
    wallId: string,
    newWall: Wall,
    nodes: Node[]
): Node[] {
    return nodes.map(node => {
        if (node.wallMount?.hostWallId !== wallId) {
            return node;
        }

        // Recalcular posição baseada no offset
        const newPosition = getPositionOnWall(newWall, node.wallMount.offsetAlongWall);

        // Recalcular orientação
        const newOrientation = calculateDeviceOrientation(node.wallMount, newWall);

        return {
            ...node,
            x: newPosition.x,
            y: newPosition.y,
            rotation: newOrientation
        };
    });
}

/**
 * Determina o lado de montagem baseado na posição relativa
 */
export function determineMountingSide(
    nodePosition: { x: number; y: number },
    wall: Wall
): 'internal' | 'external' {
    // Calcular vetor normal da parede
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;

    // Normal (perpendicular, 90° no sentido horário)
    const normalX = -dy;
    const normalY = dx;

    // Vetor da parede ao ponto
    const toPointX = nodePosition.x - wall.x1;
    const toPointY = nodePosition.y - wall.y1;

    // Produto escalar para determinar lado
    const dotProduct = normalX * toPointX + normalY * toPointY;

    // Se positivo, está do lado da normal (externo), se negativo, interno
    return dotProduct > 0 ? 'external' : 'internal';
}

/**
 * Vincula um nó a uma parede automaticamente
 */
export function attachNodeToWall(
    node: Node,
    walls: Wall[]
): Node {
    const hostWall = findHostWall({ x: node.x, y: node.y }, walls);

    if (!hostWall) {
        // Não há parede próxima, manter sem vínculo
        return node;
    }

    const offset = calculateWallOffset({ x: node.x, y: node.y }, hostWall);
    const mountingSide = determineMountingSide({ x: node.x, y: node.y }, hostWall);

    const wallMount = createDefaultWallMount(hostWall.id, offset, mountingSide);

    // Calcular nova orientação
    const orientation = calculateDeviceOrientation(wallMount, hostWall);

    return {
        ...node,
        wallMount,
        rotation: orientation
    };
}

/**
 * Remove o vínculo de um nó com a parede
 */
export function detachNodeFromWall(node: Node): Node {
    const { wallMount, ...rest } = node;
    return rest;
}

/**
 * Verifica se um nó está montado em uma parede
 */
export function isNodeMounted(node: Node): boolean {
    return !!node.wallMount;
}

/**
 * Obtém todos os nós montados em uma parede específica
 */
export function getNodesOnWall(wallId: string, nodes: Node[]): Node[] {
    return nodes.filter(node => node.wallMount?.hostWallId === wallId);
}
