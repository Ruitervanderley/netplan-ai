import React, { useRef, useEffect } from 'react';
import { CableRoute } from '../hooks/useCableRouting';

interface CableRouteCanvasProps {
    routes: Map<string, CableRoute>;
    width: number;
    height: number;
    pan: { x: number; y: number };
    scale: number;
    visibleBounds?: { x: number; y: number; w: number; h: number };
    layerVisibility?: boolean;
    onCableClick?: (connectionId: string, position: { x: number, y: number }) => void;
}

const CableRouteCanvas: React.FC<CableRouteCanvasProps> = ({
    routes,
    width,
    height,
    pan,
    scale,
    visibleBounds,
    layerVisibility = true,
    onCableClick
}) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Get context with alpha for transparency
        const ctx = canvas.getContext('2d', { alpha: true });
        if (!ctx) return;

        // High DPI / Retina handling
        const dpr = window.devicePixelRatio || 1;
        // Set actual size in memory (scaled to account for extra pixel density)
        canvas.width = width * dpr;
        canvas.height = height * dpr;

        // Normalize coordinate system to use css pixels
        ctx.scale(dpr, dpr);

        // Set visible style size
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        // Clear canvas
        ctx.clearRect(0, 0, width, height);

        if (!layerVisibility) return;

        // Apply Pan/Zoom Transform
        ctx.save();
        ctx.translate(pan.x, pan.y);
        ctx.scale(scale, scale);

        // Global Styles
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Optimize: Pre-calculate culling vars
        const cull = !!visibleBounds;
        const bx = visibleBounds?.x || 0;
        const by = visibleBounds?.y || 0;
        const bw = visibleBounds?.w || 0;
        const bh = visibleBounds?.h || 0;
        const bRight = bx + bw;
        const bBottom = by + bh;

        // OPTIMIZATION: BATCH DRAWING
        // Group paths by their style (Color + Width + Dash) to minimize State Changes and Draw Calls (ctx.stroke)
        // This effectively reduces draw calls from N (2000+) to K (Style Count, ~5-10)

        type BatchKey = string;
        interface BatchGroup {
            color: string;
            width: number;
            dash: number[];
            paths: { x: number, y: number }[][];
        }
        const batches = new Map<BatchKey, BatchGroup>();

        routes.forEach(route => {
            const path = route.path;
            if (!path || path.length < 2) return;

            // CULLING (Keep existing logic)
            if (cull) {
                const start = path[0];
                const end = path[path.length - 1];
                // Simple fast bounds check (Start/End only)
                // Note: For large U-shapes this might cull incorrectly if start/end are offscreen but middle is on.
                // But for standard cabling it's usually acceptable. 
                // To be safe, checking a mid-point might help, or just leave as is for speed.
                const minX = Math.min(start.x, end.x);
                const maxX = Math.max(start.x, end.x);
                const minY = Math.min(start.y, end.y);
                const maxY = Math.max(start.y, end.y);

                if (maxX < bx || minX > bRight || maxY < by || minY > bBottom) {
                    return;
                }
            }

            // STYLE KEY
            const width = route.usesInfrastructure ? 4 : 2; // Thicker for infra
            const dash = (!route.success && !route.usesInfrastructure) ? [5, 5] : [];
            const key = `${route.color}|${width}|${dash.length}`;

            if (!batches.has(key)) {
                batches.set(key, {
                    color: route.color,
                    width: width,
                    dash: dash,
                    paths: []
                });
            }
            batches.get(key)!.paths.push(path);
        });

        // EXECUTE BATCHES
        batches.forEach(batch => {
            ctx.beginPath();
            ctx.strokeStyle = batch.color;
            ctx.lineWidth = batch.width;
            ctx.setLineDash(batch.dash);

            for (const path of batch.paths) {
                // Move to start
                ctx.moveTo(path[0].x, path[0].y);
                // Draw segments
                for (let i = 1; i < path.length; i++) {
                    ctx.lineTo(path[i].x, path[i].y);
                }
            }
            ctx.stroke();
        });

        // DRAW LABELS (Separate Pass for Z-index)
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        routes.forEach(route => {
            if (!route.label || !route.path || route.path.length < 2) return;

            // Only draw label if visible (culling check)
            const midIndex = Math.floor(route.path.length / 2);
            const midPoint = route.path[midIndex];

            if (cull) {
                if (midPoint.x < bx || midPoint.x > bRight || midPoint.y < by || midPoint.y > bBottom) return;
            }

            // Draw Label Background (Halo)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            const textMetrics = ctx.measureText(route.label);
            const padding = 2;
            ctx.fillRect(
                midPoint.x - (textMetrics.width / 2) - padding,
                midPoint.y - 6,
                textMetrics.width + (padding * 2),
                12
            );

            // Draw Text
            ctx.fillStyle = '#ffffff';
            ctx.fillText(route.label, midPoint.x, midPoint.y);
        });

        ctx.restore();

    }, [routes, width, height, pan, scale, visibleBounds, layerVisibility]);

    // Interaction Handler
    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!onCableClick) return;

        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;

        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;

        // Transform click to world coordinates
        const worldX = (clickX - pan.x) / scale;
        const worldY = (clickY - pan.y) / scale;

        // Hit Detection Parameters
        const HIT_THRESHOLD = 5 / scale; // 5 pixels tolerance (scaled)

        // Check all routes
        // We iterate in insertion order (usually), or reverse to select top-most?
        // Maps iterate in insertion order. Last drawn is usually top.
        // Let's iterate and find the closest one within threshold.

        let closestDist = HIT_THRESHOLD;
        let closestConnId: string | null = null;

        routes.forEach((route, connId) => {
            if (!route.path || route.path.length < 2) return;

            for (let i = 1; i < route.path.length; i++) {
                const p1 = route.path[i - 1];
                const p2 = route.path[i];
                const dist = pointToSegmentDistance({ x: worldX, y: worldY }, p1, p2);

                if (dist < closestDist) {
                    closestDist = dist;
                    closestConnId = connId;
                }
            }
        });

        if (closestConnId) {
            onCableClick(closestConnId, { x: e.clientX, y: e.clientY });
        }
    };

    return <canvas
        ref={canvasRef}
        className="absolute top-0 left-0 z-10 cursor-pointer" // Enabled pointer events
        onClick={handleCanvasClick}
    />;
};

// Helper for Hit Test
function pointToSegmentDistance(p: { x: number, y: number }, v: { x: number, y: number }, w: { x: number, y: number }) {
    const l2 = (v.x - w.x) ** 2 + (v.y - w.y) ** 2;
    if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)));
}

export default CableRouteCanvas;
