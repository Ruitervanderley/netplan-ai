import React, { useMemo } from 'react';
import { ProjectState } from '../types';
import { Eye, AlertCircle, CheckCircle } from 'lucide-react';
import { PIXELS_PER_METER } from '../constants';

interface PreviewProps {
  project: ProjectState;
  config: {
    scale: string;
    orientation: 'portrait' | 'landscape';
    paperSize: 'a4' | 'a3';
    showTitleBlock: boolean;
    onlySelected?: boolean;
  };
}

const ExportPreview: React.FC<PreviewProps> = ({ project, config }) => {
  const preview = useMemo(() => {
    try {
      // Calculate bounding box - PRIORITIZE WALLS (structure) over equipment
      // ============================================================================
      // STEP 1: CALCULATE SMART BOUNDING BOX (IGNORING STRAY ELEMENTS)
      // ============================================================================
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      let hasContent = false;

      // 1. Gather all points of interest
      const points: { x: number, y: number }[] = [];

      // Helper to collect points
      const addObj = (x: number, y: number) => {
        if (Number.isFinite(x) && Number.isFinite(y)) {
          points.push({ x, y });
        }
      };

      const shouldFilter = config.onlySelected && project.selectedIds && project.selectedIds.length > 0;

      // Collect Walls
      const targetWalls = shouldFilter
        ? project.walls.filter(w => project.selectedIds.includes(w.id))
        : project.walls;

      targetWalls?.forEach(w => {
        addObj(w.x1, w.y1);
        addObj(w.x2, w.y2);
      });

      // Collect Structures
      const targetStructures = shouldFilter
        ? project.structures.filter(s => project.selectedIds.includes(s.id))
        : project.structures;
      targetStructures?.forEach(s => addObj(s.x, s.y));

      // Collect Nodes
      const targetNodes = shouldFilter
        ? project.nodes.filter(n => project.selectedIds.includes(n.id))
        : project.nodes;
      targetNodes?.forEach(n => addObj(n.x, n.y));

      // 2. Filter Outliers (Simple Clustering)
      if (points.length > 0) {
        // Find centroid
        const avgX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
        const avgY = points.reduce((sum, p) => sum + p.y, 0) / points.length;

        // Calculate limit distance (e.g. 500 meters = 25000 px)
        // If an item is > 200m away from average, it's likely trash
        const OUTLIER_DIST_SQ = 25000 * 25000;

        // Filter points
        const validPoints = points.filter(p => {
          const dx = p.x - avgX;
          const dy = p.y - avgY;
          return (dx * dx + dy * dy) < OUTLIER_DIST_SQ;
        });

        // If we filtered everything (unlikely), fallback to all
        const finalPoints = validPoints.length > 0 ? validPoints : points;

        // 3. Compute Bounds from Valid Points
        finalPoints.forEach(p => {
          minX = Math.min(minX, p.x);
          minY = Math.min(minY, p.y);
          maxX = Math.max(maxX, p.x);
          maxY = Math.max(maxY, p.y);
          hasContent = true;
        });
      }

      // Expand slightly for width/height compatibility
      if (hasContent) {
        minX -= 20; minY -= 20; maxX += 20; maxY += 20;
      }

      if (!hasContent) {
        return {
          status: 'empty',
          message: 'Sem conteúdo',
          scale: 'N/A',
          occupancy: 0
        };
      }

      // Add 10% padding around the main structure
      const contentW_raw = maxX - minX;
      const contentH_raw = maxY - minY;
      const paddingW = Math.max(contentW_raw * 0.10, 50);
      const paddingH = Math.max(contentH_raw * 0.10, 50);

      minX -= paddingW;
      minY -= paddingH;
      maxX += paddingW;
      maxY += paddingH;

      const contentW = maxX - minX;
      const contentH = maxY - minY;
      const contentW_m = contentW / PIXELS_PER_METER;
      const contentH_m = contentH / PIXELS_PER_METER;

      // Fixed A4 dimensions
      const availableW_mm = 190;
      const availableH_mm = 245;

      let scaleLabel = '';
      let scaleRatio = 0.01; // default 1:100

      if (config.scale === 'fit') {
        const TECHNICAL_SCALES = [1 / 10, 1 / 20, 1 / 25, 1 / 50, 1 / 75, 1 / 100, 1 / 150, 1 / 200, 1 / 500];

        // Smart recommendation based on project size
        const diagonalMeters = Math.sqrt(contentW_m * contentW_m + contentH_m * contentH_m);
        let recommendedScale = 1 / 100;

        if (diagonalMeters < 10) {
          recommendedScale = 1 / 50;
        } else if (diagonalMeters < 30) {
          recommendedScale = 1 / 75;
        } else if (diagonalMeters < 60) {
          recommendedScale = 1 / 100;
        } else if (diagonalMeters < 150) {
          recommendedScale = 1 / 150;
        } else {
          recommendedScale = 1 / 200;
        }

        const scaleW = (availableW_mm / 1000) / contentW_m;
        const scaleH = (availableH_mm / 1000) / contentH_m;
        const maxPossibleScale = Math.min(scaleW, scaleH);

        // Try recommended scale first, then fallback to best fit
        if (recommendedScale <= maxPossibleScale * 0.90) {
          scaleRatio = recommendedScale;
          scaleLabel = `1:${Math.round(1 / recommendedScale)}`;
        } else {
          const targetScale = maxPossibleScale * 0.88; // 88% stable filling
          let chosenRatio = TECHNICAL_SCALES[TECHNICAL_SCALES.length - 1];
          for (let i = TECHNICAL_SCALES.length - 1; i >= 0; i--) {
            if (TECHNICAL_SCALES[i] >= targetScale) {
              chosenRatio = TECHNICAL_SCALES[i];
            }
          }
          scaleRatio = chosenRatio;
          scaleLabel = `1:${Math.round(1 / chosenRatio)}`;
        }
      } else {
        // Parse manual scale like "1:50" -> 1/50
        const parts = config.scale.split(':');
        const denominator = parseInt(parts[1] || '100');
        scaleRatio = 1 / denominator;
        scaleLabel = config.scale;
      }

      const renderW_mm = contentW_m * scaleRatio * 1000;
      const renderH_mm = contentH_m * scaleRatio * 1000;
      const occupancy = (renderW_mm * renderH_mm) / (availableW_mm * availableH_mm);

      let status = occupancy < 0.4 ? 'warning' : (occupancy > 0.75 ? 'good' : 'ok');
      let message = occupancy < 0.4 ? '⚠️ Planta pequena' : (occupancy > 0.75 ? `✓ ${(occupancy * 100).toFixed(0)}%` : `${(occupancy * 100).toFixed(0)}%`);

      return { status, message, scale: scaleLabel, occupancy, renderW: renderW_mm, renderH: renderH_mm };
    } catch (e) {
      console.error('Preview calc error:', e);
      return { status: 'empty', message: 'Erro ao calcular', scale: 'N/A', occupancy: 0, renderW: 0, renderH: 0 };
    }
  }, [project, config]);

  const getColor = () => {
    if (preview.status === 'good') return 'bg-emerald-500/10 border-emerald-500/50';
    if (preview.status === 'warning') return 'bg-amber-500/10 border-amber-500/50';
    return 'bg-slate-500/10 border-slate-500/50';
  };

  return (
    <div className={`border rounded p-2 text-xs ${getColor()}`}>
      <div className="flex items-center gap-2 mb-2">
        <Eye className="w-3 h-3" />
        <span className="font-semibold text-white">A4 Preview:</span>
        <span className="text-slate-300">{preview.message} • {preview.scale}</span>
      </div>

      {/* Tiny visual preview */}
      {preview.status !== 'empty' && (
        <div className="flex justify-center mb-2">
          <div className="w-20 h-28 border-2 border-slate-600 bg-white relative">
            <div
              className="absolute bg-blue-400/40 border border-blue-500"
              style={{
                left: '5%',
                top: '5%',
                width: Math.min(((preview.renderW || 0) / 190) * 100, 90) + '%',
                height: Math.min(((preview.renderH || 0) / 245) * 100, 90) + '%'
              }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-1 text-[10px]">
        <span>Escala: <strong>{preview.scale}</strong></span>
        <span>Ocupação: <strong>{(preview.occupancy * 100).toFixed(0)}%</strong></span>
      </div>
    </div>
  );
};

export default ExportPreview;
