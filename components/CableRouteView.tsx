/**
 * CableRouteView Component
 * Renders intelligent cable paths on canvas with visualization
 */

import React from 'react';
import { CableRoute } from '../hooks/useCableRouting';

interface CableRouteViewProps {
  routes: Map<string, CableRoute>;
  bundledCables?: Array<{
    id: string;
    types: string[];
    count: number;
    mainPath: Array<{ x: number; y: number }>;
    length: number;
  }>;
  showRoutes: boolean;
  bundleVisualization: boolean;
  scale?: number;
  onSelect?: (id: string) => void;
  selectedId?: string | null;
  disablePointerEvents?: boolean; // NEW: Disable clicks when drawing infrastructure
  isInteractionActive?: boolean; // NEW: Fast rendering trigger
}

// Helper: convert hex color to RGB
const hexToRgb = (hex: string): { r: number; g: number; b: number } => {
  const h = hex.replace('#', '');
  const bigint = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return { r, g, b };
};

// Helper: convert RGB to hex
const rgbToHex = (r: number, g: number, b: number): string => {
  const toHex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

// Helper: lighten a hex color by mixing with white
const lightenColor = (hex: string, amount: number): string => {
  const { r, g, b } = hexToRgb(hex);
  const nr = Math.min(255, Math.round(r + (255 - r) * amount));
  const ng = Math.min(255, Math.round(g + (255 - g) * amount));
  const nb = Math.min(255, Math.round(b + (255 - b) * amount));
  return rgbToHex(nr, ng, nb);
};

// Catmull-Rom to Bezier smoothing: convert a list of points to a smooth path string
const smoothPath = (points: Array<{ x: number; y: number }>): string => {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 2] || points[i - 1];
    const p1 = points[i - 1];
    const p2 = points[i];
    const p3 = points[i + 1] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
};

const CableRouteItem = React.memo(({ route, isSelected, onSelect, scale, disablePointerEvents, isInteractionActive }: {
  route: CableRoute;
  isSelected: boolean;
  onSelect?: (id: string) => void;
  scale: number;
  disablePointerEvents?: boolean;
  isInteractionActive?: boolean; // NEW: Triggers fast rendering
}) => {
  const [isHovered, setIsHovered] = React.useState(false);

  // OPTIMIZATION: Skip expensive smoothing during interactions (drag/draw)
  const d = React.useMemo(() => {
    if (isInteractionActive) {
      // Fast path: straight lines
      return route.path.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
    }
    return smoothPath(route.path);
  }, [route.path, isInteractionActive]);

  // Gradient id for this route
  const gradId = `grad-route-${route.connectionId}`;

  // Lightweight color transform for gradient
  const gradientStart = lightenColor(route.color, 0.6);

  // Endpoints for markers
  const startPt = route.path[0];
  const endPt = route.path[route.path.length - 1];

  // Compute mid label position for length display
  const midIdx = Math.floor(route.path.length / 2);
  const midPt = route.path[midIdx];

  // Path length in pixels for visual effects (approx)
  // OPTIMIZATION: Use simplified length calc during interaction
  const pxLength = React.useMemo(() => {
    if (disablePointerEvents) return 100; // Dummy value, animation disabled anyway
    let len = 0;
    for (let i = 1; i < route.path.length; i++) {
      const dx = route.path[i].x - route.path[i - 1].x;
      const dy = route.path[i].y - route.path[i - 1].y;
      len += Math.sqrt(dx * dx + dy * dy);
    }
    return len;
  }, [route.path]);

  // Simple draw animation
  const [animate, setAnimate] = React.useState(false);
  React.useEffect(() => {
    const t = setTimeout(() => setAnimate(true), 60);
    return () => clearTimeout(t);
  }, []);

  return (
    <g
      onClick={(e) => {
        if (onSelect) {
          e.stopPropagation();
          onSelect(route.connectionId);
        }
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        cursor: onSelect ? 'pointer' : 'default',
        pointerEvents: disablePointerEvents ? 'none' : 'all'
      }}
    >
      {/* Invisible Hit Area (Extra wide for easy selection) */}
      {d && (
        <path d={d} fill="none" stroke="transparent" strokeWidth={28 * scale} strokeLinecap="round" strokeLinejoin="round" />
      )}

      {/* Hover Highlight and Selection Glow */}
      {((isHovered || isSelected) && d) && (
        <path d={d} fill="none" stroke="white" strokeWidth={6 * scale} strokeLinecap="round" strokeLinejoin="round" opacity={isSelected ? 0.5 : 0.3} />
      )}

      {/* Core Cable Path with animation and gradient stroke */}
      {d && (
        <path
          d={d}
          fill="none"
          stroke={route.color} // PERF: Solid color is much faster than gradient
          strokeWidth={route.usesInfrastructure ? 4 * scale : 2 * scale}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={isInteractionActive ? 'none' : (route.usesInfrastructure ? pxLength : `${pxLength * 0.97}, ${pxLength * 0.03}`)}
          strokeDashoffset={animate ? 0 : pxLength}
          opacity={route.usesInfrastructure ? 1.0 : (route.success ? 0.85 : 0.7)}
          // filter={isInteractionActive ? undefined : "url(#cableShadow)"} // PERF: Disabled shadow for FPS
          style={{ transition: isInteractionActive ? 'none' : 'stroke-dashoffset 1s ease-out' }}
        />
      )}

      {/* Definition Outline (Contrast) */}
      {d && (
        <path
          d={d}
          fill="none"
          stroke="black"
          strokeWidth={3 * scale}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={pxLength}
          strokeOpacity={0.2}
          pointerEvents="none"
        />
      )}

      {/* Selection Markers and Endpoints */}
      {startPt && (
        <circle cx={startPt.x} cy={startPt.y} r={4 * scale} fill="#fff" stroke={route.color} strokeWidth={2 * scale} />
      )}
      {endPt && (
        <circle cx={endPt.x} cy={endPt.y} r={4 * scale} fill="#fff" stroke={route.color} strokeWidth={2 * scale} />
      )}

      {/* Joints / Vertices */}
      {(isHovered || isSelected) && route.path.slice(1, -1).map((point, idx) => (
        <circle
          key={`joint-${route.connectionId}-${idx}`}
          cx={point.x}
          cy={point.y}
          r={4 * scale}
          fill="white"
          stroke={route.color}
          strokeWidth={2 * scale}
        />
      ))}

      {/* Length Label */}
      {route.path.length > 2 && (
        <g opacity={isHovered || isSelected ? 1 : 0.6}>
          {(() => {
            const midIdx2 = Math.floor(route.path.length / 2);
            const midPoint = route.path[midIdx2];
            const nextPoint = route.path[Math.min(midIdx2 + 1, route.path.length - 1)];
            const angle = Math.atan2(nextPoint.y - midPoint.y, nextPoint.x - midPoint.x) * (180 / Math.PI);

            return (
              <text
                x={midPoint.x + 20}
                y={midPoint.y - 10}
                fontSize={12 * scale}
                fill="white"
                fontWeight="bold"
                textAnchor="middle"
                transform={`rotate(${angle} ${midPoint.x + 20} ${midPoint.y - 10})`}
                style={{ textShadow: '0 1px 2px rgba(0,0,0,0.9)', pointerEvents: 'none' }}
              >
                {route.length.toFixed(1)}m
              </text>
            );
          })()}
        </g>
      )}

      {/* Error Indicator */}
      {!route.success && route.path.length > 0 && (() => {
        const mid = route.path[Math.floor(route.path.length / 2)];
        return (
          <g>
            <circle cx={mid.x} cy={mid.y} r={12 * scale} fill="#FF6B6B" stroke="white" strokeWidth={2 * scale} />
            <text x={mid.x} y={mid.y + 4} fontSize={14 * scale} fill="white" textAnchor="middle" fontWeight="bold">!</text>
          </g>
        );
      })()}

      {/* Title / Tooltip */}
      <title>{`Rota ${route.connectionId} - ${route.length.toFixed(1)}m`}</title>
    </g>
  );
});

export const CableRouteView: React.FC<CableRouteViewProps> = ({
  routes,
  bundledCables,
  showRoutes,
  bundleVisualization,
  scale = 1,
  onSelect,
  selectedId,
  disablePointerEvents,
  isInteractionActive // EXTRACTED HERE
}) => {
  if (!showRoutes || routes.size === 0) {
    return null;
  }

  const routeArray: CableRoute[] = Array.from(routes.values());

  return (
    <g className="cable-routing-layer">
      {Array.from(routes.values()).map(route => (
        <CableRouteItem
          key={route.connectionId}
          route={route}
          isSelected={selectedId === route.connectionId}
          onSelect={onSelect}
          scale={scale}
          disablePointerEvents={disablePointerEvents}
          isInteractionActive={isInteractionActive} // NOW DEFINED
        />
      ))}

      {/* Bundles visualization kept simple for now; could be extended similarly */}
      {bundleVisualization && bundledCables && bundledCables.map((bundle: any, bundleIdx: number) => {
        if (bundle.count <= 1) return null;
        const mainPath = bundle.mainPath;
        const bundleWidth = 8 + bundle.count * 2;
        return (
          <g key={`bundle-${bundleIdx}`} opacity="0.4" style={{ pointerEvents: 'none' }}>
            <polyline
              points={mainPath.map((p: { x: number; y: number }) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={bundleWidth * scale}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="5,5"
              opacity={0.3}
            />
          </g>
        );
      })}
    </g>
  );
};

export default CableRouteView;
