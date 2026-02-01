/**
 * WALL PASSAGES SYSTEM
 * Sistema de passagens técnicas em paredes para roteamento de cabos
 */

import { Wall, WallPassage, Connection, Node } from '../types';
import {
    lineIntersectsLine,
    getLineIntersection,
    interpolateOnLine,
    distance
} from './geometryUtils';
import { calculateWallOffset } from './wallMounting';

// Definição de tipos de passagens com propriedades padrão
export const WALL_PASSAGE_TYPES = {
    CONDUIT_3_4: {
        type: 'conduit',
        width: 0.15, // 15cm visual
        height: 0.15,
        capacity: 10,
        routingCost: 1.0,
        label: 'Eletroduto 3/4"'
    },
    CABLE_TRAY_100: {
        type: 'cable-tray',
        width: 0.25, // 25cm visual
        height: 0.10,
        capacity: 30,
        routingCost: 1.2,
        label: 'Eletrocalha 100mm'
    },
    OPENING_BOX: {
        type: 'opening', // mudado de 'box' para manter consistência com string types
        width: 0.30,
        height: 0.30,
        capacity: 50,
        routingCost: 1.5,
        label: 'Caixa de Passagem'
    }
};

export type WallPassageTypeKey = keyof typeof WALL_PASSAGE_TYPES;

/**
 * Gera um ID único para passagem
 */
function generatePassageId(): string {
    return `passage-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Detecta quais paredes um cabo atravessa
 */
export function detectWallCrossings(
    connection: Connection,
    sourceNode: Node,
    targetNode: Node,
    walls: Wall[]
): Wall[] {
    const crossedWalls: Wall[] = [];

    for (const wall of walls) {
        if (lineIntersectsLine(
            { x: sourceNode.x, y: sourceNode.y },
            { x: targetNode.x, y: targetNode.y },
            { x: wall.x1, y: wall.y1 },
            { x: wall.x2, y: wall.y2 }
        )) {
            crossedWalls.push(wall);
        }
    }

    return crossedWalls;
}

/**
 * Resultado de validação de passagem
 */
export interface PassageValidation {
    valid: boolean;
    message?: string;
    suggestedPassage?: WallPassage;
    canPerforate?: boolean;
    perforationCost?: number;
    requiresNewPassage?: boolean;
}

/**
 * Valida se um cabo pode passar por uma parede
 */
export function validateCablePassage(
    connection: Connection,
    wall: Wall
): PassageValidation {
    // 1. Verificar passagens existentes com capacidade disponível
    // SAFETY: wall.passages might be undefined in old projects or walls without passages
    const availablePassages = (wall.passages || []).filter(p => {
        if (!p.capacity) return true; // Sem limite de capacidade
        return p.cables.length < p.capacity;
    });

    if (availablePassages.length > 0) {
        return {
            valid: true,
            suggestedPassage: availablePassages[0],
            message: `Passagem disponível: ${availablePassages[0].type}`
        };
    }

    // 2. Verificar se pode perfurar
    if (wall.allowPerforation) {
        return {
            valid: true,
            canPerforate: true,
            perforationCost: wall.perforationCost,
            requiresNewPassage: true,
            message: `Perfuração necessária (custo: ${wall.perforationCost}x)`
        };
    }

    // 3. Bloqueado
    return {
        valid: false,
        message: 'Parede não possui passagem e não permite perfuração'
    };
}

/**
 * Cria uma nova passagem em uma parede
 */
export function createPassage(
    wall: Wall,
    position: number,
    type: 'conduit' | 'cable-tray' | 'perforation' | 'door' | 'window' = 'perforation',
    size: number = 20
): WallPassage {
    const routingCosts = {
        'conduit': 1.0,
        'cable-tray': 1.2,
        'perforation': 2.0,
        'door': 1.5,
        'window': 1.5
    };

    const capacities = {
        'conduit': 10,
        'cable-tray': 20,
        'perforation': 3,
        'door': 5,
        'window': 5
    };

    return {
        id: generatePassageId(),
        wallId: wall.id,
        position,
        type,
        size,
        routingCost: routingCosts[type],
        capacity: capacities[type],
        cables: []
    };
}

/**
 * Encontra a passagem mais próxima de um ponto de interseção
 */
export function findNearestPassage(
    intersectionPoint: { x: number; y: number },
    wall: Wall,
    maxDistance: number = 50 // pixels
): WallPassage | null {
    if (wall.passages.length === 0) return null;

    let nearest: WallPassage | null = null;
    let minDistance = Infinity;

    for (const passage of wall.passages) {
        const passagePosition = interpolateOnLine(
            { x: wall.x1, y: wall.y1 },
            { x: wall.x2, y: wall.y2 },
            passage.position
        );

        const dist = distance(intersectionPoint, passagePosition);

        if (dist < minDistance && dist <= maxDistance) {
            minDistance = dist;
            nearest = passage;
        }
    }

    return nearest;
}

/**
 * Adiciona um cabo a uma passagem
 */
export function addCableToPassage(
    passage: WallPassage,
    connectionId: string
): WallPassage {
    if (passage.cables.includes(connectionId)) {
        return passage; // Já está na passagem
    }

    return {
        ...passage,
        cables: [...passage.cables, connectionId]
    };
}

/**
 * Remove um cabo de uma passagem
 */
export function removeCableFromPassage(
    passage: WallPassage,
    connectionId: string
): WallPassage {
    return {
        ...passage,
        cables: passage.cables.filter(id => id !== connectionId)
    };
}

/**
 * Verifica se uma passagem está cheia
 */
export function isPassageFull(passage: WallPassage): boolean {
    if (!passage.capacity) return false;
    return passage.cables.length >= passage.capacity;
}

/**
 * Calcula o custo de roteamento através de uma parede
 */
export function calculateWallRoutingCost(
    wall: Wall,
    intersectionPoint: { x: number; y: number }
): number {
    // Procurar passagem próxima
    const passage = findNearestPassage(intersectionPoint, wall);

    if (passage && !isPassageFull(passage)) {
        return passage.routingCost;
    }

    // Se pode perfurar
    if (wall.allowPerforation) {
        return wall.perforationCost;
    }

    // Bloqueado
    return 999; // Custo proibitivo
}

/**
 * Cria passagem automática em ponto de interseção
 */
export function createAutomaticPassage(
    wall: Wall,
    intersectionPoint: { x: number; y: number },
    connectionId: string
): { wall: Wall; passage: WallPassage } {
    // Calcular offset da interseção
    const offset = calculateWallOffset(intersectionPoint, wall);

    // Criar nova passagem
    const newPassage = createPassage(wall, offset, 'perforation');

    // Adicionar cabo à passagem
    const passageWithCable = addCableToPassage(newPassage, connectionId);

    // Atualizar parede
    const updatedWall = {
        ...wall,
        passages: [...wall.passages, passageWithCable]
    };

    return { wall: updatedWall, passage: passageWithCable };
}

/**
 * Atualiza passagens ao mover uma parede
 */
export function updatePassagesOnWallMove(
    wall: Wall,
    newWall: Wall
): WallPassage[] {
    // As passagens mantêm seus offsets relativos
    // Apenas o wallId precisa ser atualizado se mudou
    return wall.passages.map(passage => ({
        ...passage,
        wallId: newWall.id
    }));
}

/**
 * Valida todas as conexões que atravessam paredes
 */
export function validateAllWallCrossings(
    connections: Connection[],
    nodes: Node[],
    walls: Wall[]
): Array<{
    connectionId: string;
    wall: Wall;
    validation: PassageValidation;
}> {
    const validations: Array<{
        connectionId: string;
        wall: Wall;
        validation: PassageValidation;
    }> = [];

    for (const connection of connections) {
        const sourceNode = nodes.find(n => n.id === connection.sourceId);
        const targetNode = nodes.find(n => n.id === connection.targetId);

        if (!sourceNode || !targetNode) continue;

        const crossedWalls = detectWallCrossings(connection, sourceNode, targetNode, walls);

        for (const wall of crossedWalls) {
            const validation = validateCablePassage(connection, wall);
            validations.push({
                connectionId: connection.id,
                wall,
                validation
            });
        }
    }

    return validations;
}

/**
 * Obtém estatísticas de uso de passagens
 */
export function getPassageStats(wall: Wall): {
    total: number;
    full: number;
    available: number;
    totalCapacity: number;
    usedCapacity: number;
} {
    const total = wall.passages.length;
    const full = wall.passages.filter(isPassageFull).length;
    const available = total - full;

    const totalCapacity = wall.passages.reduce((sum, p) => sum + (p.capacity || 0), 0);
    const usedCapacity = wall.passages.reduce((sum, p) => sum + p.cables.length, 0);

    return {
        total,
        full,
        available,
        totalCapacity,
        usedCapacity
    };
}
