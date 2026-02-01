/**
 * USE WALL SNAP HOOK
 * Hook React para snap magnético de dispositivos em paredes
 */

import { useState, useCallback, useMemo } from 'react';
import { Node, Wall } from '../types';
import {
    findHostWall,
    calculateWallOffset,
    getPositionOnWall,
    determineMountingSide,
    SNAP_THRESHOLD
} from '../utils/wallMounting';
import { perpendicularDistance } from '../utils/geometryUtils';

export interface SnapResult {
    snapped: boolean;
    position: { x: number; y: number };
    hostWall: Wall | null;
    offset: number;
    distance: number;
    mountingSide: 'internal' | 'external';
    previewLine?: {
        from: { x: number; y: number };
        to: { x: number; y: number };
    };
}

export interface UseWallSnapOptions {
    enabled?: boolean;
    threshold?: number;
    snapStrength?: number; // 0-1, quanto mais próximo de 1, mais "forte" o snap
}

/**
 * Hook para gerenciar snap magnético de dispositivos em paredes
 */
export function useWallSnap(
    walls: Wall[],
    options: UseWallSnapOptions = {}
) {
    const {
        enabled = true,
        threshold = SNAP_THRESHOLD,
        snapStrength = 0.8
    } = options;

    const [snapPreview, setSnapPreview] = useState<SnapResult | null>(null);

    /**
     * Calcula o snap para uma posição de drag
     */
    const calculateSnap = useCallback((
        dragPosition: { x: number; y: number }
    ): SnapResult | null => {
        if (!enabled || walls.length === 0) {
            return null;
        }

        // Encontrar parede hospedeira
        const hostWall = findHostWall(dragPosition, walls, threshold);

        if (!hostWall) {
            return null;
        }

        // Calcular offset ao longo da parede
        const offset = calculateWallOffset(dragPosition, hostWall);

        // Calcular posição de snap
        const snappedPosition = getPositionOnWall(hostWall, offset);

        // Calcular distância perpendicular
        const distance = perpendicularDistance(
            dragPosition,
            { x: hostWall.x1, y: hostWall.y1 },
            { x: hostWall.x2, y: hostWall.y2 }
        );

        // Determinar lado de montagem
        const mountingSide = determineMountingSide(dragPosition, hostWall);

        // Aplicar snap se dentro do threshold
        const shouldSnap = distance <= threshold;

        if (shouldSnap) {
            // Interpolar entre posição atual e snap baseado na força
            const finalX = dragPosition.x + (snappedPosition.x - dragPosition.x) * snapStrength;
            const finalY = dragPosition.y + (snappedPosition.y - dragPosition.y) * snapStrength;

            return {
                snapped: true,
                position: { x: finalX, y: finalY },
                hostWall,
                offset,
                distance,
                mountingSide,
                previewLine: {
                    from: dragPosition,
                    to: snappedPosition
                }
            };
        }

        return null;
    }, [enabled, walls, threshold, snapStrength]);

    /**
     * Atualiza o preview de snap durante drag
     */
    const updateSnapPreview = useCallback((
        dragPosition: { x: number; y: number } | null
    ) => {
        if (!dragPosition) {
            setSnapPreview(null);
            return;
        }

        const snap = calculateSnap(dragPosition);
        setSnapPreview(snap);
    }, [calculateSnap]);

    /**
     * Limpa o preview de snap
     */
    const clearSnapPreview = useCallback(() => {
        setSnapPreview(null);
    }, []);

    /**
     * Aplica snap a uma posição final (ao soltar)
     */
    const applySnap = useCallback((
        position: { x: number; y: number }
    ): { x: number; y: number } => {
        const snap = calculateSnap(position);

        if (snap && snap.snapped) {
            return snap.position;
        }

        return position;
    }, [calculateSnap]);

    /**
     * Verifica se uma posição está próxima de alguma parede
     */
    const isNearWall = useCallback((
        position: { x: number; y: number }
    ): boolean => {
        const snap = calculateSnap(position);
        return snap !== null;
    }, [calculateSnap]);

    return {
        snapPreview,
        calculateSnap,
        updateSnapPreview,
        clearSnapPreview,
        applySnap,
        isNearWall
    };
}

/**
 * Hook simplificado para snap em tempo real durante drag
 */
export function useRealtimeSnap(
    walls: Wall[],
    isDragging: boolean,
    dragPosition: { x: number; y: number } | null
) {
    const { snapPreview, updateSnapPreview, clearSnapPreview } = useWallSnap(walls);

    // Atualizar preview quando posição muda
    useMemo(() => {
        if (isDragging && dragPosition) {
            updateSnapPreview(dragPosition);
        } else {
            clearSnapPreview();
        }
    }, [isDragging, dragPosition, updateSnapPreview, clearSnapPreview]);

    return snapPreview;
}
