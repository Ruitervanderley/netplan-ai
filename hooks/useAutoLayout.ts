
import { useCallback } from 'react';
import { ProjectState } from '../types';

export function useAutoLayout(
    setProject: (value: ProjectState | ((prev: ProjectState) => ProjectState), commitToHistory?: boolean) => void
) {

    const handleAutoLayout = useCallback(() => {
        setProject(prev => {
            // Create deep copy of nodes to mutate
            const nodes = prev.nodes.map(n => ({ ...n }));
            const edges = prev.connections;
            const fixedNodeId = prev.selectedIds[0];

            const ITERATIONS = 120;
            const REPULSION = 8000;
            const ATTRACTION = 0.05;
            const K = 180;
            const CENTER = { x: 800, y: 600 };

            for (let i = 0; i < ITERATIONS; i++) {
                const temperature = (1 - i / ITERATIONS);
                const forces = nodes.map(() => ({ fx: 0, fy: 0 }));

                // Repulsion (Coulomb's Law-ish)
                for (let a = 0; a < nodes.length; a++) {
                    for (let b = a + 1; b < nodes.length; b++) {
                        const dx = nodes[a].x - nodes[b].x;
                        const dy = nodes[a].y - nodes[b].y;
                        const distSq = dx * dx + dy * dy;
                        const dist = Math.sqrt(distSq) || 1;
                        const f = (REPULSION * REPULSION) / distSq;
                        const fx = (dx / dist) * f;
                        const fy = (dy / dist) * f;
                        forces[a].fx += fx; forces[a].fy += fy;
                        forces[b].fx -= fx; forces[b].fy -= fy;
                    }
                }

                // Attraction (Springs)
                edges.forEach(edge => {
                    const uIdx = nodes.findIndex(n => n.id === edge.sourceId);
                    const vIdx = nodes.findIndex(n => n.id === edge.targetId);
                    if (uIdx === -1 || vIdx === -1) return;
                    const u = nodes[uIdx]; const v = nodes[vIdx];
                    const dx = v.x - u.x; const dy = v.y - u.y;
                    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                    const f = (dist * dist) / K;
                    const fx = (dx / dist) * f * ATTRACTION;
                    const fy = (dy / dist) * f * ATTRACTION;
                    forces[uIdx].fx += fx; forces[uIdx].fy += fy;
                    forces[vIdx].fx -= fx; forces[vIdx].fy -= fy;
                });

                // Apply Forces & Gravity to Center/Fixed Node
                nodes.forEach((node, idx) => {
                    if (node.id === fixedNodeId) return;
                    const anchorX = fixedNodeId ? (nodes.find(n => n.id === fixedNodeId)?.x || CENTER.x) : CENTER.x;
                    const anchorY = fixedNodeId ? (nodes.find(n => n.id === fixedNodeId)?.y || CENTER.y) : CENTER.y;
                    const dxC = anchorX - node.x; const dyC = anchorY - node.y;
                    forces[idx].fx += dxC * 0.08; forces[idx].fy += dyC * 0.08;

                    const moveX = forces[idx].fx * 0.001 * temperature;
                    const moveY = forces[idx].fy * 0.001 * temperature;
                    const maxMove = 50 * temperature;

                    node.x += Math.max(-maxMove, Math.min(maxMove, moveX));
                    node.y += Math.max(-maxMove, Math.min(maxMove, moveY));
                });
            }

            const finalNodes = nodes.map(n => ({ ...n, x: Math.round(n.x / 20) * 20, y: Math.round(n.y / 20) * 20 }));
            return { ...prev, nodes: finalNodes };
        }, true);
    }, [setProject]);

    return { handleAutoLayout };
}
