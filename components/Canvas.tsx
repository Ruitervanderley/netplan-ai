
import React, { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import { Node, Connection, DeviceType, Wall, Note, Structure, StructureType, ProjectState, ZoneAmbiguity } from '../types';
import { DEVICE_CATALOG, GRID_SIZE, PIXELS_PER_METER, renderIcon } from '../constants';
import { ZoomIn, ZoomOut, Maximize, RotateCw, Trash2, Move, GripHorizontal } from 'lucide-react';
import ZoomControls from './ZoomControls';
import PortBadge from './PortBadge';
import RoomOverlay from './RoomOverlay';
import ContextMenu from './ContextMenu';
import CableRouteView from './CableRouteView';
import ZoneAmbiguityOverlay from './ZoneAmbiguityOverlay';
import { Room } from '../types';
import { Edit, Palette, Type as TypeIcon } from 'lucide-react';
// Wall Mounting System
import { useWallSnap } from '../hooks/useWallSnap';
import SnapPreview from './SnapPreview';
import WallMountIndicator from './WallMountIndicator';
import { attachNodeToWall } from '../utils/wallMounting';
import { canConnect } from '../utils/connectionCompatibility';
import InfrastructureView from './InfrastructureView'; // NEW
import { InfrastructureSegment, InfrastructureType } from '../types';
import { INFRASTRUCTURE_SPECS } from '../constants';
import { InfrastructureCapacityInfo } from '../hooks/useInfrastructureCapacity';

interface CanvasProps {
  nodes: Node[];
  connections: Connection[];
  walls: Wall[];
  structures: Structure[];
  notes: Note[];
  rooms: Room[];
  infrastructure?: InfrastructureSegment[]; // NEW
  infrastructureCapacity?: Map<string, InfrastructureCapacityInfo>; // NEW: Capacity info
  backgroundImage: ProjectState['backgroundImage'];
  mode: 'SELECT' | 'CONNECT' | 'ADD' | 'DRAW_WALL' | 'ADD_NOTE' | 'ADD_STRUCTURE' | 'ASSIGN_INFRA' | 'DETECT_ROOM' | 'DRAW_INFRA';
  addingType: DeviceType | null;
  addingStructureType: StructureType | null;
  addingInfraType?: InfrastructureType | null; // NEW
  selectedIds: string[];
  onNodeAdd: (node: Node) => void;
  onWallAdd: (wall: Wall) => void;
  onInfraAdd?: (segment: InfrastructureSegment) => void; // NEW
  onStructureAdd: (structure: Structure) => void;
  onNoteAdd: (note: Note) => void;
  onNodeMove: (id: string, x: number, y: number) => void;
  onBatchMove?: (updates: { id: string, x: number, y: number }[]) => void;
  onWallMove: (id: string, x1: number, y1: number, x2: number, y2: number) => void;
  onSelect: (ids: string[]) => void;
  onConnect: (sourceId: string, targetId: string) => void;
  onConnectionRejected?: (message: string) => void;
  onRotationChange?: (id: string, angle: number) => void;
  onDelete?: () => void;
  onConnectionUpdate?: (id: string, updates: Partial<Connection>) => void;
  onDetectRoomAtPoint?: (x: number, y: number) => Room | null;
  cableRouting?: {
    routes: Map<string, any>;
    bundledCables: any[];
    bundleVisualization: boolean;
  };
  layerVisibility?: {
    nodes: boolean;
    connections: boolean;
    structures: boolean;
    walls: boolean;
    notes: boolean;
    rooms: boolean;
    infrastructure?: boolean;
  };
  viewMode?: 'normal' | 'compact' | 'micro';
  zoneAmbiguities?: Array<{
    zoneId: string;
    zoneName: string;
    ambiguity: ZoneAmbiguity;
  }>;
  showAmbiguities?: boolean;
}

const generateId = () => Math.random().toString(36).substring(2, 9) + Date.now().toString(36);

// --- HELPER FUNCTIONS ---

const getIntersection = (p1: { x: number, y: number }, p2: { x: number, y: number }, p3: { x: number, y: number }, p4: { x: number, y: number }) => {
  const x1 = p1.x, y1 = p1.y, x2 = p2.x, y2 = p2.y;
  const x3 = p3.x, y3 = p3.y, x4 = p4.x, y4 = p4.y;

  const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
  if (denom === 0) return null;

  const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;

  if (ua >= 0 && ua <= 1) {
    const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;
    if (ub >= 0 && ub <= 1) {
      return {
        x: x1 + ua * (x2 - x1),
        y: y1 + ua * (y2 - y1),
        distance: ua
      };
    }
  }
  return null;
};

// --- MEMOIZED SUB-COMPONENTS ---
// Removed custom comparison functions to ensure event handler updates propagate correctly for dragging.

const WallView = React.memo(({ wall, isSelected, onPointerDown }: { wall: Wall, isSelected: boolean, onPointerDown: any }) => {
  const m = (Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) / PIXELS_PER_METER).toFixed(1);
  const thickness = wall.thickness || 8; // Default 8px thickness
  const strokeColor = wall.isLoadBearing ? '#0f172a' : '#cbd5e1'; // Darker if load-bearing

  return (
    <g onPointerDown={(e) => onPointerDown(e, wall.id, 'wall')} className="cursor-pointer group">
      {/* Invisible wider hit area for easy selection */}
      <line x1={wall.x1} y1={wall.y1} x2={wall.x2} y2={wall.y2} stroke="transparent" strokeWidth="24" />

      {/* Outer shadow for depth (if load-bearing) */}
      {wall.isLoadBearing && (
        <line x1={wall.x1} y1={wall.y1} x2={wall.x2} y2={wall.y2} stroke="rgba(0,0,0,0.1)" strokeWidth={thickness + 2} strokeLinecap="square" />
      )}

      {/* Main wall line with material pattern */}
      <line x1={wall.x1} y1={wall.y1} x2={wall.x2} y2={wall.y2} stroke={strokeColor} strokeWidth={thickness} strokeLinecap="square" className="print-wall-base" />

      {/* Interior texture/pattern */}
      <line x1={wall.x1} y1={wall.y1} x2={wall.x2} y2={wall.y2} stroke="url(#wallPattern)" strokeWidth={Math.max(thickness - 2, 4)} strokeLinecap="square" opacity="0.6" />

      {/* Technical Passages */}
      {wall.passages?.map(passage => {
        const pos = passage.position; // 0 to 1
        const px = wall.x1 + (wall.x2 - wall.x1) * pos;
        const py = wall.y1 + (wall.y2 - wall.y1) * pos;

        // Size calculation (mm to pixels, min 6px for visibility)
        const sizePx = Math.max((passage.size || 100) / 1000 * PIXELS_PER_METER, 6);

        return (
          <g key={passage.id} transform={`translate(${px},${py})`}>
            {passage.type === 'conduit' && (
              <circle r={sizePx / 2} fill="#334155" stroke="#94a3b8" strokeWidth="1" />
            )}
            {passage.type === 'cable-tray' && (
              <rect x={-sizePx / 2} y={-sizePx / 2} width={sizePx} height={sizePx} fill="#475569" stroke="#cbd5e1" strokeWidth="1" rx="1" />
            )}
            {(passage.type === 'perforation' || passage.type === 'opening' || passage.type === 'box') && (
              <g>
                {/* White background to simulate hole */}
                <circle r={sizePx / 2 + 1} fill="#0f172a" />
                <circle r={sizePx / 2} fill="transparent" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="3,2" />
              </g>
            )}
            {/* Tooltip on hover could go here */}
          </g>
        );
      })}


      {/* Selection highlight */}
      {isSelected && (
        <>
          <line x1={wall.x1} y1={wall.y1} x2={wall.x2} y2={wall.y2} stroke="#3b82f6" strokeWidth={thickness + 6} strokeOpacity="0.3" strokeLinecap="square" />

          {/* Draggable endpoints */}
          <circle cx={wall.x1} cy={wall.y1} r="7" fill="white" stroke="#3b82f6" strokeWidth="2" onPointerDown={(e) => onPointerDown(e, wall.id, 'wall-handle-1')} className="hover:scale-125 transition-transform cursor-move" />
          <circle cx={wall.x2} cy={wall.y2} r="7" fill="white" stroke="#3b82f6" strokeWidth="2" onPointerDown={(e) => onPointerDown(e, wall.id, 'wall-handle-2')} className="hover:scale-125 transition-transform cursor-move" />

          {/* Length label */}
          <g transform={`translate(${(wall.x1 + wall.x2) / 2}, ${(wall.y1 + wall.y2) / 2})`}>
            <rect x="-28" y="-28" width="56" height="20" rx="4" fill="#3b82f6" stroke="white" strokeWidth="1" />
            <text textAnchor="middle" y="-13" fill="white" fontSize="11" className="font-mono font-bold pointer-events-none select-none">{wall.metadata?.length || `${m}m`}</text>

            {/* Material/Type label */}
            {wall.material && (
              <g transform="translate(0, 12)">
                <rect x="-20" y="0" width="40" height="14" rx="3" fill="#1e293b" stroke="#3b82f6" strokeWidth="0.5" opacity="0.8" />
                <text textAnchor="middle" y="10" fill="#93c5fd" fontSize="8" className="font-semibold pointer-events-none select-none uppercase">{wall.material}</text>
              </g>
            )}

            {/* Custom label if present */}
            {wall.metadata?.label && (
              <g transform="translate(0, -12)">
                <rect x={-(wall.metadata.label.length * 2.5 + 8)} y="0" width={wall.metadata.label.length * 5 + 16} height="16" rx="4" fill="#0f172a" stroke="#3b82f6" strokeWidth="1" />
                <text textAnchor="middle" y="11" fill="#93c5fd" fontSize="9" className="font-bold pointer-events-none select-none tracking-tight uppercase">{wall.metadata.label}</text>
              </g>
            )}
          </g>
        </>
      )}

      {/* Load-bearing indicator dot */}
      {wall.isLoadBearing && !isSelected && (
        <circle cx={(wall.x1 + wall.x2) / 2} cy={(wall.y1 + wall.y2) / 2} r="3" fill="#ef4444" opacity="0.6" className="group-hover:opacity-100" />
      )}
    </g>
  );
});

const StructureView = React.memo(({ structure, isSelected, renderRotateHandle, onPointerDown }: { structure: Structure, isSelected: boolean, renderRotateHandle: any, onPointerDown: any }) => {
  return (
    <g transform={`translate(${structure.x},${structure.y}) rotate(${structure.rotation})`} onPointerDown={(e) => onPointerDown(e, structure.id, 'structure')} className="cursor-pointer">
      {structure.type === 'DOOR' && (
        <g transform="translate(-20, -20)" className="print-structure-door">
          <path d="M 0 40 L 40 40 A 40 40 0 0 0 0 0 Z" fill="rgba(148, 163, 184, 0.2)" className="print-door-swing" />
          <path d="M 0 40 A 40 40 0 0 0 40 0" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4,2" className="print-door-arc" />
          <rect x="-4" y="-4" width="8" height="48" fill="#475569" stroke="#1e293b" className="print-structure-rect" />
          <rect x="-2" y="38" width="42" height="6" fill="#cbd5e1" stroke="#475569" className="print-structure-rect" />
        </g>
      )}
      {structure.type === 'WINDOW' && (
        <g transform="translate(-25, -5)" className="print-structure-window">
          <rect x="0" y="0" width="50" height="10" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" className="print-window-glass" />
          <line x1="0" y1="3" x2="50" y2="3" stroke="#94a3b8" strokeWidth="1" className="print-window-muntin" />
          <line x1="0" y1="7" x2="50" y2="7" stroke="#94a3b8" strokeWidth="1" className="print-window-muntin" />
        </g>
      )}
      {isSelected && (
        <>
          <rect x="-25" y="-25" width="50" height="50" fill="none" stroke="#3b82f6" strokeWidth="2" strokeDasharray="4,4" />
          {renderRotateHandle(structure.id, 40)}
        </>
      )}
    </g>
  );
});

const ConnectionView = React.memo(({ conn, source, target, isSelected, isDirectlyConnected, mode, onPointerDown, onSelect }: any) => {
  if (!source || !target) return null;

  let strokeColor = "#475569";
  let strokeDash = "0";
  let strokeWidth = isSelected ? 3 : 2;
  let opacity = 0.8;

  if (conn.type === 'fiber') {
    strokeColor = "#f97316";
    opacity = 0.9;
  } else if (conn.type === 'wireless') {
    strokeColor = "#38bdf8";
    strokeDash = "4,4";
    opacity = 0.6;
  } else if (conn.type === 'coax') {
    strokeColor = "#3f3f46";
    strokeWidth = isSelected ? 3.5 : 2.5;
  } else {
    strokeColor = "#94a3b8";
  }

  if (isDirectlyConnected && !isSelected) {
    strokeColor = "#06b6d4";
    strokeWidth = 3;
    opacity = 1;
  }

  if (isSelected) {
    strokeColor = "#3b82f6";
    opacity = 1;
  }

  const midX = (source.x + target.x) / 2;
  const midY = (source.y + target.y) / 2;
  const offsetX = conn.textOffset?.x || 0;
  const offsetY = conn.textOffset?.y || 0;
  const labelX = midX + offsetX;
  const labelY = midY + offsetY;

  const lengthVal = conn.metadata?.length
    ? conn.metadata.length
    : (Math.hypot(target.x - source.x, target.y - source.y) / PIXELS_PER_METER * 1.2).toFixed(1) + "m";

  return (
    <g onClick={(e) => { e.stopPropagation(); onSelect([conn.id]); }} className={`cursor-pointer group ${mode === 'ASSIGN_INFRA' ? 'cursor-cell' : ''}`}>
      <line x1={source.x} y1={source.y} x2={target.x} y2={target.y} stroke="transparent" strokeWidth="16" />
      <line
        x1={source.x} y1={source.y} x2={target.x} y2={target.y}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={strokeDash}
        strokeLinecap="round"
        strokeOpacity={opacity}
        className="transition-all duration-300 print-connection"
      />
      {(isSelected || isDirectlyConnected) && (
        <g>
          <circle cx={source.x} cy={source.y} r={isSelected ? "3" : "2"} fill={strokeColor} />
          <circle cx={target.x} cy={target.y} r={isSelected ? "3" : "2"} fill={strokeColor} />
          {isSelected && (Math.abs(offsetX) > 10 || Math.abs(offsetY) > 10) && (
            <line x1={midX} y1={midY} x2={labelX} y2={labelY} stroke={strokeColor} strokeWidth="1" strokeDasharray="2,2" opacity="0.5" />
          )}
          {isSelected && (
            <g
              transform={`translate(${labelX}, ${labelY})`}
              onPointerDown={(e) => onPointerDown(e, conn.id, 'connection-label')}
              className="cursor-grab active:cursor-grabbing"
            >
              <rect x="-24" y="-10" width="48" height="20" rx="4" fill="#0f172a" stroke={strokeColor} strokeWidth="1" />
              <text textAnchor="middle" y="4" fill="white" fontSize="10" className="font-mono font-bold select-none pointer-events-none print-label fa-print-text">
                {lengthVal}
              </text>
            </g>
          )}
        </g>
      )}
    </g>
  );
});

const NoteView = React.memo(({ note, isSelected, renderRotateHandle, onPointerDown }: { note: Note, isSelected: boolean, renderRotateHandle: any, onPointerDown: any }) => {
  const isZone = note.style === 'zone';
  const w = note.width || 200;
  const h = note.height || 150;
  const widthApprox = note.text.length * (note.fontSize || 16) * 0.6 + 20;
  const heightApprox = (note.fontSize || 16) * 1.4;

  return (
    <g transform={`translate(${note.x},${note.y}) rotate(${note.rotation || 0})`} onPointerDown={(e) => onPointerDown(e, note.id, 'note')} className="cursor-pointer group">
      {isZone && (
        <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={note.color || '#94a3b8'} fillOpacity="0.15" stroke={note.color || '#94a3b8'} strokeWidth="2" strokeDasharray="4,2" className="transition-all" />
      )}
      <text textAnchor="middle" dominantBaseline="middle" fill={isZone ? (note.color || '#94a3b8') : (note.color || '#64748b')} style={{ fontSize: `${note.fontSize || 16}px`, fontWeight: 'bold', fontFamily: 'JetBrains Mono' }} className="print-note-text">{note.text}</text>
      {isSelected && (
        <>
          {!isZone && <rect x={-(widthApprox / 2)} y={-heightApprox / 2} width={widthApprox} height={heightApprox} fill="none" stroke="#3b82f6" strokeWidth="1" strokeDasharray="2,2" rx="4" />}
          {renderRotateHandle(note.id, isZone ? h / 2 + 20 : heightApprox / 2 + 15)}
          {isZone && <rect x={w / 2 - 6} y={h / 2 - 6} width="12" height="12" fill="white" stroke="#3b82f6" strokeWidth="2" className="cursor-nwse-resize" />}
        </>
      )}
    </g>
  );
});

const NodeView = React.memo(({ node, isSelected, isConnectSource, walls, connections, viewMode = 'normal', renderRotateHandle, onPointerDown }: any) => {
  const scale = viewMode === 'micro' ? 0.5 : viewMode === 'compact' ? 0.75 : 1;
  const showLabel = viewMode !== 'micro';

  const renderDynamicFOV = () => {
    if (!node.type.includes('CAMERA')) return null;
    const fovAngle = node.config.fov || 90;
    const range = node.config.range || 150;

    // Use wall-based orientation if mounted, otherwise use node rotation
    let rotation = node.rotation || 0;
    if (node.wallMount) {
      const wall = walls.find((w: Wall) => w.id === node.wallMount!.hostWallId);
      if (wall) {
        const { calculateDeviceOrientation } = require('../utils/wallMounting');
        rotation = calculateDeviceOrientation(node.wallMount, wall);
      }
    }

    let d = `M 0 0`;
    const startAngle = -fovAngle / 2;
    const endAngle = fovAngle / 2;
    const step = fovAngle / 40;

    const worldX = node.x;
    const worldY = node.y;

    for (let a = startAngle; a <= endAngle; a += step) {
      const rayAngleWorld = (rotation + a) * (Math.PI / 180);
      const rayDirX = Math.cos(rayAngleWorld);
      const rayDirY = Math.sin(rayAngleWorld);
      const maxRayEndX = worldX + rayDirX * range;
      const maxRayEndY = worldY + rayDirY * range;
      let shortestDist = range;

      // Wall intersection check
      walls.forEach((w: Wall) => {
        const intersection = getIntersection(
          { x: worldX, y: worldY },
          { x: maxRayEndX, y: maxRayEndY },
          { x: w.x1, y: w.y1 },
          { x: w.x2, y: w.y2 }
        );
        if (intersection) {
          const distInPixels = intersection.distance * range;
          if (distInPixels < shortestDist) shortestDist = distInPixels;
        }
      });

      const endPointX = shortestDist * Math.cos(a * Math.PI / 180);
      const endPointY = shortestDist * Math.sin(a * Math.PI / 180);
      d += ` L ${endPointX} ${endPointY}`;
    }
    d += ` Z`;

    return (
      <path
        d={d}
        fill="url(#fovGradient)"
        stroke="rgba(16, 185, 129, 0.4)"
        strokeWidth="1"
        className="pointer-events-none"
        style={{ filter: 'drop-shadow(0 0 10px rgba(16, 185, 129, 0.2))' }}
      />
    );
  };

  return (
    <g transform={`translate(${node.x},${node.y}) scale(${scale})`} onPointerDown={(e) => onPointerDown(e, node.id, 'node')} className="cursor-pointer">
      <g transform={`rotate(${node.rotation || 0})`}>
        {isSelected && renderDynamicFOV()}
      </g>
      <g transform={`rotate(${node.rotation || 0})`}>
        {node.type === 'RACK' ? (
          // RACK VISUALIZATION
          <g>
            {/* Base Cabinet Rect */}
            <rect
              x={-((node.rackConfig?.width || 600) / 1000 * 50) / 2}
              y={-((node.rackConfig?.depth || 800) / 1000 * 50) / 2}
              width={(node.rackConfig?.width || 600) / 1000 * 50}
              height={(node.rackConfig?.depth || 800) / 1000 * 50}
              fill={isSelected ? "#1e293b" : "#0f172a"}
              stroke={isSelected ? "#3b82f6" : "#334155"}
              strokeWidth={isSelected ? 3 : 2}
              rx="2"
              className={`transition-all duration-200 ${isSelected ? 'animate-pulse' : ''}`}
            />
            {/* Inner Rails */}
            <rect
              x={-((node.rackConfig?.width || 600) / 1000 * 50) / 2 + 4}
              y={-((node.rackConfig?.depth || 800) / 1000 * 50) / 2 + 4}
              width={(node.rackConfig?.width || 600) / 1000 * 50 - 8}
              height={(node.rackConfig?.depth || 800) / 1000 * 50 - 8}
              fill="none"
              stroke="#334155"
              strokeWidth="1"
              strokeDasharray="2,2"
            />
            {/* Center Icon */}
            <g transform="translate(-10, -10)" className={isSelected ? "text-blue-400" : "text-slate-600"}>
              {renderIcon('Server', "w-5 h-5")}
            </g>
          </g>
        ) : (
          // STANDARD DEVICE VISUALIZATION
          <>
            <circle
              r="22"
              fill={isSelected || isConnectSource ? "#1e293b" : "#020617"}
              stroke={isSelected || isConnectSource ? "#3b82f6" : "#475569"}
              strokeWidth={isSelected || isConnectSource ? "3" : "2"}
              className={`transition-all duration-200 print-node-circle ${isSelected ? 'animate-pulse' : ''}`}
              style={{ filter: isSelected ? "drop-shadow(0 0 8px rgba(59, 130, 246, 0.5))" : "" }}
            />
            <g transform="translate(-10, -10)" className={isSelected || isConnectSource ? "text-blue-400 print-node-icon" : "text-slate-400 print-node-icon"}>
              {renderIcon(DEVICE_CATALOG[node.type as DeviceType]?.icon || 'Circle', "w-5 h-5")}
            </g>
          </>
        )}
        {isSelected && renderRotateHandle(node.id, 35)}
      </g>
      {showLabel && (
        <g transform="translate(0, 38)">
          <rect x={-(node.label.length * 3 + 8)} y="-10" width={node.label.length * 6 + 16} height="16" rx="4" fill="rgba(15, 23, 42, 0.8)" />
          <text y="2" textAnchor="middle" fill={isSelected ? "#93c5fd" : "#94a3b8"} fontSize="10" className="font-bold tracking-tight pointer-events-none select-none print-node-label">{node.label}</text>
        </g>
      )}
      {/* Port Badge */}
      <PortBadge node={node} connections={connections} viewMode={viewMode} />
    </g>
  );
});


const Canvas: React.FC<CanvasProps> = ({
  nodes,
  connections,
  walls,
  structures,
  notes,
  rooms,
  infrastructure = [], // Default empty
  infrastructureCapacity, // NEW: Capacity info
  backgroundImage,
  mode,
  addingType,
  addingStructureType,
  addingInfraType,
  selectedIds,
  onNodeAdd,
  onWallAdd,
  onInfraAdd,
  onStructureAdd,
  onNoteAdd,
  onNodeMove,
  onBatchMove,
  onWallMove,
  onSelect,
  onConnect,
  onConnectionRejected,
  onRotationChange,
  onDelete,
  onConnectionUpdate,
  onDetectRoomAtPoint,
  cableRouting,
  layerVisibility,
  viewMode = 'normal'
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0 });
  const spacePressedRef = useRef(false);
  const shiftPressedRef = useRef(false);

  // Cable routing visualization states
  const [showCableRoutes, setShowCableRoutes] = useState(false);
  const [bundleCables, setBundleCables] = useState(false);

  // Wall Mounting & Snap System
  const {
    snapPreview,
    updateSnapPreview,
    clearSnapPreview,
    applySnap
  } = useWallSnap(walls, {
    enabled: true,
    threshold: 30,
    snapStrength: 0.8
  });

  // Viewport Calculation for Virtualization
  // Calculate the world coordinates of the visible area
  const visibleBounds = useMemo(() => {
    // Calculate visible world area
    // worldX = (screenX - panX) / scale
    const x1 = -pan.x / scale;
    const y1 = -pan.y / scale;
    const x2 = (window.innerWidth - pan.x) / scale;
    const y2 = (window.innerHeight - pan.y) / scale;

    const margin = 200; // Buffer in pixels
    return { x: x1 - margin, y: y1 - margin, w: x2 - x1 + margin * 2, h: y2 - y1 + margin * 2 };
  }, [pan, scale]);

  const isVisible = useCallback((x: number, y: number) => {
    return x >= visibleBounds.x && x <= visibleBounds.x + visibleBounds.w &&
      y >= visibleBounds.y && y <= visibleBounds.y + visibleBounds.h;
  }, [visibleBounds]);

  const isRectVisible = useCallback((minX: number, minY: number, maxX: number, maxY: number) => {
    return maxX >= visibleBounds.x && minX <= visibleBounds.x + visibleBounds.w &&
      maxY >= visibleBounds.y && minY <= visibleBounds.y + visibleBounds.h;
  }, [visibleBounds]);

  // Memoize visible items to avoid filtering on every render
  const visibleNodes = useMemo(() => {
    return nodes.filter(n => isVisible(n.x, n.y));
  }, [nodes, isVisible]);

  const visibleWalls = useMemo(() => {
    return walls.filter(w => isRectVisible(Math.min(w.x1, w.x2), Math.min(w.y1, w.y2), Math.max(w.x1, w.x2), Math.max(w.y1, w.y2)));
  }, [walls, isRectVisible]);

  const visibleStructures = useMemo(() => {
    return structures.filter(s => isRectVisible(s.x - (s.width ?? 0) / 2, s.y - (s.height ?? 0) / 2, s.x + (s.width ?? 0) / 2, s.y + (s.height ?? 0) / 2));
  }, [structures, isRectVisible]);

  const visibleNotes = useMemo(() => {
    return notes.filter(n => isVisible(n.x, n.y));
  }, [notes, isVisible]);

  const visibleInfrastructure = useMemo(() => {
    return (infrastructure || []).filter(i => isRectVisible(Math.min(i.x1, i.x2), Math.min(i.y1, i.y2), Math.max(i.x1, i.x2), Math.max(i.y1, i.y2)));
  }, [infrastructure, isRectVisible]);

  const [boxSelection, setBoxSelection] = useState<{ start: { x: number, y: number }, current: { x: number, y: number } } | null>(null);

  const [dragState, setDragState] = useState<{
    id: string,
    type: 'node' | 'note' | 'structure' | 'wall' | 'wall-handle-1' | 'wall-handle-2' | 'rotate' | 'connection-label' | 'infrastructure',
    offsetX: number,
    offsetY: number,
    centerX?: number,
    centerY?: number,
    initialPoints?: { x1: number, y1: number, x2: number, y2: number },
    initialSelectionPositions?: Map<string, { x: number, y: number }>
  } | null>(null);

  const [connectSource, setConnectSource] = useState<{ id: string, x: number, y: number } | null>(null);
  const [wallStart, setWallStart] = useState<{ x: number, y: number } | null>(null);
  const [infraStart, setInfraStart] = useState<{ x: number, y: number } | null>(null); // NEW
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; id: string | null; roomId?: string } | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') spacePressedRef.current = true;
      if (e.key === 'Shift') shiftPressedRef.current = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spacePressedRef.current = false;
      if (e.key === 'Shift') shiftPressedRef.current = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  useEffect(() => {
    const svgElement = svgRef.current;
    const wheelHandler = handleWheel as unknown as EventListener;

    if (svgElement) {
      // Use non-passive listener for wheel events to allow preventDefault
      svgElement.addEventListener('wheel', wheelHandler, { passive: false });
    }

    return () => {
      if (svgElement) {
        svgElement.removeEventListener('wheel', wheelHandler);
      }
    };
  }, [scale, pan]); // Dependencies ensure the event listener is re-attached if scale/pan change, though handleWheel uses refs for pan/scale.

  const getLocalCoords = (e: React.PointerEvent | React.MouseEvent | React.WheelEvent) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const CTM = svgRef.current.getScreenCTM();
    if (!CTM) return { x: 0, y: 0 };
    const rawX = (e.clientX - CTM.e) / CTM.a;
    const rawY = (e.clientY - CTM.f) / CTM.d;
    return { x: (rawX - pan.x) / scale, y: (rawY - pan.y) / scale };
  };

  const snapToGrid = (val: number) => {
    if (shiftPressedRef.current) return val;
    return Math.round(val / GRID_SIZE) * GRID_SIZE;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomSensitivity = 0.001;
    const delta = -e.deltaY * zoomSensitivity;
    const newScale = Math.min(Math.max(0.1, scale * (1 + delta)), 5);

    if (!svgRef.current) return;
    const CTM = svgRef.current.getScreenCTM();
    if (!CTM) return;

    const mouseX = (e.clientX - CTM.e) / CTM.a;
    const mouseY = (e.clientY - CTM.f) / CTM.d;

    const worldX = (mouseX - pan.x) / scale;
    const worldY = (mouseY - pan.y) / scale;

    const newPanX = mouseX - worldX * newScale;
    const newPanY = mouseY - worldY * newScale;

    setScale(newScale);
    setPan({ x: newPanX, y: newPanY });
  };

  const handleZoomIn = () => {
    const newScale = Math.min(scale * 1.2, 5);
    setScale(newScale);
  };

  const handleZoomOut = () => {
    const newScale = Math.max(scale / 1.2, 0.1);
    setScale(newScale);
  };

  const handleResetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const target = e.target as Element;
    const isRoom = target.getAttribute('data-type') === 'room';
    const isBackground = target.tagName === 'svg' || target.id === 'bg-rect' || target.tagName === 'image' || isRoom;

    if (e.button === 2) {
      if (isBackground) setContextMenu(null);
      return;
    }

    if (e.button === 1 || (e.button === 0 && spacePressedRef.current)) {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX, y: e.clientY };
      (e.target as Element).setPointerCapture(e.pointerId);
      return;
    }

    if (e.button !== 0) return;

    const coords = getLocalCoords(e);
    const sx = snapToGrid(coords.x);
    const sy = snapToGrid(coords.y);

    if (isBackground) {
      if (mode === 'CONNECT') {
        setConnectSource(null);
        onSelect([]);
        return;
      }

      if (mode === 'DETECT_ROOM' && onDetectRoomAtPoint) {
        const coords = getLocalCoords(e);
        onDetectRoomAtPoint(coords.x, coords.y);
        return;
      }

      if (mode === 'ADD' && addingType) {
        const catalogItem = DEVICE_CATALOG[addingType];

        onNodeAdd({
          id: generateId(),
          type: addingType,
          x: sx,
          y: sy,
          rotation: 0,
          label: catalogItem.label,
          config: { fov: 90, range: 150 },
          // Initialize ports if device has defaultPorts (Switches, NVRs)
          ...(catalogItem.defaultPorts ? {
            ports: {
              total: catalogItem.defaultPorts,
              used: 0,
              available: catalogItem.defaultPorts
            }
          } : {})
        });
      } else if (mode === 'ADD_STRUCTURE' && addingStructureType) {
        onStructureAdd({
          id: generateId(),
          type: addingStructureType,
          x: sx,
          y: sy,
          rotation: 0
        });
      } else if (mode === 'ADD_NOTE') {
        onNoteAdd({
          id: generateId(),
          x: sx,
          y: sy,
          text: 'Área Livre',
          fontSize: 16,
          color: '#94a3b8',
          rotation: 0,
          style: 'zone',
          width: 200,
          height: 150
        });
      } else if (mode === 'DRAW_WALL') {
        setWallStart({ x: sx, y: sy });
      } else if (mode === 'DRAW_INFRA') {
        setInfraStart({ x: sx, y: sy });
      } else if (mode === 'SELECT') {
        (e.target as Element).setPointerCapture(e.pointerId);
        setBoxSelection({ start: coords, current: coords });
        if (!shiftPressedRef.current) {
          onSelect([]);
        }
      } else {
        onSelect([]);
      }
    }
  };

  const handleItemPointerDown = useCallback((e: React.PointerEvent, id: string, type: 'node' | 'note' | 'structure' | 'wall' | 'wall-handle-1' | 'wall-handle-2' | 'rotate' | 'connection-label' | 'infrastructure') => {
    e.stopPropagation();

    if (e.button === 2) {
      e.preventDefault();
      if (!selectedIds.includes(id)) {
        onSelect([id]);
      }
      setContextMenu({ x: e.clientX, y: e.clientY, id });
      return;
    }

    if (e.button !== 0) return;

    if (mode === 'CONNECT' && type === 'node') {
      const node = nodes.find(n => n.id === id);
      if (node) {
        if (!connectSource) {
          setConnectSource({ id, x: node.x, y: node.y });
          onSelect([id]);
        } else {
          if (connectSource.id !== id) {
            const sourceNode = nodes.find(n => n.id === connectSource.id);
            const targetNode = node;
            if (sourceNode && targetNode) {
              const check = canConnect(sourceNode, targetNode);
              if (!check.allowed) {
                let msg = check.reason || 'Conexão não permitida.';
                if (check.suggestedType === 'coax') msg += ' Conecte a um DVR.';
                else if (check.suggestedType === 'ethernet') msg += ' Use NVR ou Switch PoE.';
                onConnectionRejected?.(msg);
                setConnectSource(null);
                return;
              }
            }
            onConnect(connectSource.id, id);
            setConnectSource(null);
          }
        }
      }
      return;
    }

    if (mode !== 'SELECT') {
      if (mode === 'ASSIGN_INFRA' && (type === 'connection-label' || connections.find(c => c.id === id))) {
        onSelect([id]);
        return;
      }
      return;
    }

    (e.target as Element).setPointerCapture(e.pointerId);

    const coords = getLocalCoords(e);

    if (type === 'rotate') {
      let cx = 0, cy = 0;
      const n = nodes.find(x => x.id === id);
      const s = structures.find(x => x.id === id);
      const nt = notes.find(x => x.id === id);
      if (n) { cx = n.x; cy = n.y; }
      else if (s) { cx = s.x; cy = s.y; }
      else if (nt) { cx = nt.x; cy = nt.y; }

      setDragState({
        id, type: 'rotate', offsetX: 0, offsetY: 0, centerX: cx, centerY: cy
      });
      return;
    }

    if (type === 'connection-label') {
      onSelect([id]);
      const conn = connections.find(c => c.id === id);
      if (conn) {
        const source = nodes.find(n => n.id === conn.sourceId);
        const target = nodes.find(n => n.id === conn.targetId);
        if (source && target) {
          const midX = (source.x + target.x) / 2;
          const midY = (source.y + target.y) / 2;
          const currentLabelX = midX + (conn.textOffset?.x || 0);
          const currentLabelY = midY + (conn.textOffset?.y || 0);
          setDragState({
            id,
            type: 'connection-label',
            offsetX: coords.x - currentLabelX,
            offsetY: coords.y - currentLabelY
          });
        }
      }
      return;
    }

    let newSelectedIds = [...selectedIds];
    if (shiftPressedRef.current) {
      if (newSelectedIds.includes(id)) {
        newSelectedIds = newSelectedIds.filter(idx => idx !== id);
      } else {
        newSelectedIds.push(id);
      }
    } else {
      if (!newSelectedIds.includes(id)) {
        newSelectedIds = [id];
      }
    }

    onSelect(newSelectedIds);

    if (type === 'wall' || type === 'wall-handle-1' || type === 'wall-handle-2') {
      if (type.includes('handle')) {
        onSelect([id]);
        newSelectedIds = [id];
      }
      const wall = walls.find(w => w.id === id);
      if (wall) {
        setDragState({
          id,
          type,
          offsetX: coords.x,
          offsetY: coords.y,
          initialPoints: { x1: wall.x1, y1: wall.y1, x2: wall.x2, y2: wall.y2 }
        });
      }
    } else {
      const initialPositions = new Map<string, { x: number, y: number }>();
      newSelectedIds.forEach(selId => {
        const n = nodes.find(x => x.id === selId);
        if (n) initialPositions.set(selId, { x: n.x, y: n.y });
        const s = structures.find(x => x.id === selId);
        if (s) initialPositions.set(selId, { x: s.x, y: s.y });
        const no = notes.find(x => x.id === selId);
        if (no) initialPositions.set(selId, { x: no.x, y: no.y });
      });

      let itemX = 0, itemY = 0;
      if (type === 'node') { const n = nodes.find(n => n.id === id); if (n) { itemX = n.x; itemY = n.y; } }
      else if (type === 'note') { const n = notes.find(n => n.id === id); if (n) { itemX = n.x; itemY = n.y; } }
      else if (type === 'structure') { const s = structures.find(s => s.id === id); if (s) { itemX = s.x; itemY = s.y; } }

      setDragState({
        id,
        type,
        offsetX: coords.x - itemX,
        offsetY: coords.y - itemY,
        initialSelectionPositions: initialPositions
      });
    }
  }, [mode, nodes, connections, walls, structures, notes, selectedIds, onSelect, connectSource, onConnect, onConnectionRejected, getLocalCoords]);

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isPanning) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan(prev => ({ x: prev.x + dx, y: prev.y + dy }));
      panStartRef.current = { x: e.clientX, y: e.clientY };
      return;
    }
    const coords = getLocalCoords(e);
    setMousePos(coords);

    if (boxSelection) {
      setBoxSelection(prev => prev ? { ...prev, current: coords } : null);
      return;
    }

    if (dragState) {
      if (dragState.type === 'rotate' && dragState.centerX !== undefined && dragState.centerY !== undefined && onRotationChange) {
        const deltaX = coords.x - dragState.centerX;
        const deltaY = coords.y - dragState.centerY;
        let angle = Math.atan2(deltaY, deltaX) * (180 / Math.PI);
        angle = (angle + 90 + 360) % 360;
        if (shiftPressedRef.current) angle = Math.round(angle / 15) * 15;
        onRotationChange(dragState.id, Math.round(angle));

      } else if (dragState.type === 'connection-label' && onConnectionUpdate) {
        const conn = connections.find(c => c.id === dragState.id);
        if (conn) {
          const source = nodes.find(n => n.id === conn.sourceId);
          const target = nodes.find(n => n.id === conn.targetId);
          if (source && target) {
            const midX = (source.x + target.x) / 2;
            const midY = (source.y + target.y) / 2;
            const targetLabelX = coords.x - dragState.offsetX;
            const targetLabelY = coords.y - dragState.offsetY;
            onConnectionUpdate(dragState.id, {
              textOffset: { x: targetLabelX - midX, y: targetLabelY - midY }
            });
          }
        }
      } else if (dragState.type === 'wall' && dragState.initialPoints) {
        const dx = coords.x - dragState.offsetX;
        const dy = coords.y - dragState.offsetY;
        onWallMove(dragState.id, snapToGrid(dragState.initialPoints.x1 + dx), snapToGrid(dragState.initialPoints.y1 + dy), snapToGrid(dragState.initialPoints.x2 + dx), snapToGrid(dragState.initialPoints.y2 + dy));
      } else if (dragState.type.includes('wall-handle') && dragState.initialPoints) {
        if (dragState.type === 'wall-handle-1') onWallMove(dragState.id, snapToGrid(coords.x), snapToGrid(coords.y), dragState.initialPoints.x2, dragState.initialPoints.y2);
        else onWallMove(dragState.id, dragState.initialPoints.x1, dragState.initialPoints.y1, snapToGrid(coords.x), snapToGrid(coords.y));
      } else {
        const currentTargetX = snapToGrid(coords.x - dragState.offsetX);
        const currentTargetY = snapToGrid(coords.y - dragState.offsetY);
        const leaderInit = dragState.initialSelectionPositions?.get(dragState.id);

        // Update snap preview for camera nodes
        const draggedNode = nodes.find(n => n.id === dragState.id);
        if (draggedNode && draggedNode.type.includes('CAMERA')) {
          updateSnapPreview({ x: currentTargetX, y: currentTargetY });
        }

        if (leaderInit && onBatchMove) {
          const dx = currentTargetX - leaderInit.x;
          const dy = currentTargetY - leaderInit.y;
          const updates: { id: string, x: number, y: number }[] = [];
          dragState.initialSelectionPositions?.forEach((initPos, id) => {
            updates.push({ id, x: initPos.x + dx, y: initPos.y + dy });
          });
          onBatchMove(updates);
        } else {
          onNodeMove(dragState.id, currentTargetX, currentTargetY);
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    (e.target as Element).releasePointerCapture(e.pointerId);
    if (isPanning) { setIsPanning(false); return; }

    if (boxSelection) {
      const x1 = Math.min(boxSelection.start.x, boxSelection.current.x);
      const y1 = Math.min(boxSelection.start.y, boxSelection.current.y);
      const x2 = Math.max(boxSelection.start.x, boxSelection.current.x);
      const y2 = Math.max(boxSelection.start.y, boxSelection.current.y);

      const newSelection: string[] = shiftPressedRef.current ? [...selectedIds] : [];

      nodes.forEach(n => {
        if (n.x >= x1 && n.x <= x2 && n.y >= y1 && n.y <= y2) {
          if (!newSelection.includes(n.id)) newSelection.push(n.id);
        }
      });
      structures.forEach(s => {
        if (s.x >= x1 && s.x <= x2 && s.y >= y1 && s.y <= y2) {
          if (!newSelection.includes(s.id)) newSelection.push(s.id);
        }
      });
      notes.forEach(n => {
        if (n.x >= x1 && n.x <= x2 && n.y >= y1 && n.y <= y2) {
          if (!newSelection.includes(n.id)) newSelection.push(n.id);
        }
      });
      walls.forEach(w => {
        const cx = (w.x1 + w.x2) / 2;
        const cy = (w.y1 + w.y2) / 2;
        if (cx >= x1 && cx <= x2 && cy >= y1 && cy <= y2) {
          if (!newSelection.includes(w.id)) newSelection.push(w.id);
        }
      });

      onSelect(newSelection);
      setBoxSelection(null);
    }

    if (mode === 'DRAW_WALL' && wallStart) {
      const sx = snapToGrid(mousePos.x);
      const sy = snapToGrid(mousePos.y);
      if (wallStart.x !== sx || wallStart.y !== sy) {
        onWallAdd({ id: generateId(), x1: wallStart.x, y1: wallStart.y, x2: sx, y2: sy, passages: [], allowPerforation: true, perforationCost: 10 });
      }
      setWallStart(null);
    }

    // DRAW INFRA FINALIZE
    if (mode === 'DRAW_INFRA' && infraStart && onInfraAdd && addingInfraType) {
      const sx = snapToGrid(mousePos.x);
      const sy = snapToGrid(mousePos.y);

      // Prevent zero-length
      if (infraStart.x !== sx || infraStart.y !== sy) {
        onInfraAdd({
          id: generateId(),
          type: addingInfraType,
          x1: infraStart.x,
          y1: infraStart.y,
          x2: sx,
          y2: sy,
          width: INFRASTRUCTURE_SPECS[addingInfraType]?.defaultWidth || 10,
          capacity: INFRASTRUCTURE_SPECS[addingInfraType]?.defaultCapacity || 8,
          costMultiplier: INFRASTRUCTURE_SPECS[addingInfraType]?.cost || 0.5
        });
      }
      setInfraStart(null);
    }

    // Apply snap and wall mounting when dropping a node
    if (dragState && dragState.type === 'node') {
      const draggedNode = nodes.find(n => n.id === dragState.id);

      if (draggedNode && draggedNode.type.includes('CAMERA')) {
        const coords = getLocalCoords(e);
        const currentX = snapToGrid(coords.x - dragState.offsetX);
        const currentY = snapToGrid(coords.y - dragState.offsetY);

        // Apply snap
        const finalPosition = applySnap({ x: currentX, y: currentY });

        // Try to attach to wall
        const nodeWithMount = attachNodeToWall(
          { ...draggedNode, x: finalPosition.x, y: finalPosition.y },
          walls
        );

        // Update node with final position and wall mount
        if (nodeWithMount.wallMount) {
          onNodeMove(dragState.id, nodeWithMount.x, nodeWithMount.y);
          // Note: wallMount and rotation would need to be updated via a separate handler
          // For now, just update position
        }

        // Clear snap preview
        clearSnapPreview();
      }
    }

    setDragState(null);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const renderRotateHandle = useCallback((id: string, verticalOffset: number = 30) => {
    return (
      <g className="rotate-handle group">
        <line x1="0" y1="0" x2="0" y2={-verticalOffset} stroke="#3b82f6" strokeWidth="1" strokeDasharray="2,2" />
        <circle
          cx="0" cy={-verticalOffset} r="5"
          fill="white" stroke="#3b82f6" strokeWidth="2"
          className="cursor-grab active:cursor-grabbing hover:scale-125 transition-transform"
          onPointerDown={(e) => handleItemPointerDown(e, id, 'rotate')}
        />
      </g>
    )
  }, [handleItemPointerDown]);
  return (
    <div className={`flex-1 bg-[#020617] overflow-hidden relative cursor-crosshair select-none ${mode === 'ASSIGN_INFRA' ? 'cursor-cell' : ''}`} onContextMenu={handleContextMenu}>
      <svg
        id="project-canvas"
        ref={svgRef}
        className={`absolute top-0 left-0 w-full h-full cursor-crosshair transform-gpu block touch-none outline-none ${isPanning ? 'cursor-grabbing' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <defs>
          <pattern id="gridSub" width={GRID_SIZE} height={GRID_SIZE} patternUnits="userSpaceOnUse">
            <rect width={GRID_SIZE} height={GRID_SIZE} fill="none" />
            <circle cx={1} cy={1} r={0.5} fill="#334155" opacity="0.5" />
          </pattern>
          <pattern id="gridMain" width={GRID_SIZE * 5} height={GRID_SIZE * 5} patternUnits="userSpaceOnUse">
            <rect width={GRID_SIZE * 5} height={GRID_SIZE * 5} fill="url(#gridSub)" />
            <path d={`M ${GRID_SIZE * 5} 0 L 0 0 0 ${GRID_SIZE * 5}`} fill="none" stroke="#334155" strokeWidth="0.5" opacity="0.3" />
          </pattern>
          <radialGradient id="fovGradient" cx="0" cy="0" r="100%" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(16, 185, 129, 0.15)" />
            <stop offset="100%" stopColor="rgba(16, 185, 129, 0.45)" />
          </radialGradient>
          <filter id="glow-blue" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
          <pattern id="wallPattern" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill="#1e293b" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#334155" strokeWidth="2" />
          </pattern>
        </defs>

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${scale})`}>
          <rect id="bg-rect" x="-20000" y="-20000" width="40000" height="40000" fill="url(#gridMain)" />

          {backgroundImage && (
            <image href={backgroundImage.url || backgroundImage.data || ''} x={backgroundImage.x} y={backgroundImage.y} width={backgroundImage.width} height={backgroundImage.height} opacity={backgroundImage.opacity} className="pointer-events-none print-bg-image" />
          )}

          {/* Room Overlay */}
          {(layerVisibility?.rooms ?? true) && (
            <RoomOverlay
              rooms={rooms}
              visible={true}
              mode={mode}
              onSelect={onSelect}
              selectedIds={selectedIds}
              onContextMenu={(roomId, x, y) => setContextMenu({ roomId, x, y, id: null })}
            />
          )}

          {/* INFRASTRUCTURE LAYER (BELOW WALLS USUALLY OR ABOVE?) Trays above walls, Underfloor below? For now, render below nodes but above background grid */}
          {(layerVisibility?.infrastructure ?? true) && (
            <g className="layer-infrastructure">
              {visibleInfrastructure.map(seg => (
                <InfrastructureView
                  key={seg.id}
                  segment={seg}
                  isSelected={selectedIds.includes(seg.id)}
                  capacityInfo={infrastructureCapacity?.get(seg.id)}
                  onPointerDown={(e: any) => handleItemPointerDown(e, seg.id, 'infrastructure' as any)}
                />
              ))}
              {/* PREVIEW */}
              {mode === 'DRAW_INFRA' && infraStart && (
                <line
                  x1={infraStart.x} y1={infraStart.y}
                  x2={snapToGrid(mousePos.x)} y2={snapToGrid(mousePos.y)}
                  stroke={INFRASTRUCTURE_SPECS[addingInfraType || InfrastructureType.CONDUIT]?.color || '#cbd5e1'}
                  strokeWidth={INFRASTRUCTURE_SPECS[addingInfraType || InfrastructureType.CONDUIT]?.defaultWidth || 10}
                  opacity="0.5"
                  strokeDasharray="4,4"
                />
              )}
            </g>
          )}

          {(layerVisibility?.walls ?? true) && (
            <g className="layer-walls">
              {visibleWalls.map(wall => (
                <WallView
                  key={wall.id}
                  wall={wall}
                  isSelected={selectedIds.includes(wall.id)}
                  onPointerDown={handleItemPointerDown}
                />
              ))}
            </g>
          )}

          {(layerVisibility?.structures ?? true) && (
            <g className="layer-structures">
              {visibleStructures.map(structure => (
                <StructureView
                  key={structure.id}
                  structure={structure}
                  isSelected={selectedIds.includes(structure.id)}
                  renderRotateHandle={renderRotateHandle}
                  onPointerDown={handleItemPointerDown}
                />
              ))}
            </g>
          )}

          {(layerVisibility?.connections ?? true) && (
            <g className="layer-connections">
              {connections.map(conn => {
                const source = nodes.find(n => n.id === conn.sourceId);
                const target = nodes.find(n => n.id === conn.targetId);
                if (!source || !target) return null;

                // Skip rendering if intelligent routing is active for this connection
                if (cableRouting?.routes.has(conn.id)) {
                  return null;
                }

                // Correct viewport culling for connections
                if (!isRectVisible(Math.min(source.x, target.x), Math.min(source.y, target.y), Math.max(source.x, target.x), Math.max(source.y, target.y))) {
                  return null;
                }

                const isSel = selectedIds.includes(conn.id);
                const isDirectlyConnected = selectedIds.length === 1 && (conn.sourceId === selectedIds[0] || conn.targetId === selectedIds[0]);

                return (
                  <ConnectionView
                    key={conn.id}
                    conn={conn}
                    source={source}
                    target={target}
                    isSelected={isSel}
                    isDirectlyConnected={isDirectlyConnected}
                    mode={mode}
                    onPointerDown={handleItemPointerDown}
                    onSelect={onSelect}
                  />
                )
              })}
            </g>
          )}

          {mode === 'ADD' && addingType && (
            <g transform={`translate(${snapToGrid(mousePos.x)},${snapToGrid(mousePos.y)})`} className="opacity-60 pointer-events-none">
              <circle r="24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeDasharray="4,4" />
              <circle r="120" fill="rgba(59, 130, 246, 0.05)" stroke="rgba(59, 130, 246, 0.2)" strokeWidth="1" strokeDasharray="8,4" />
              <g transform="translate(-10, -10)" className="text-blue-400">
                {renderIcon(DEVICE_CATALOG[addingType].icon, "w-5 h-5")}
              </g>
            </g>
          )}

          {mode === 'CONNECT' && connectSource && (
            <line x1={connectSource.x} y1={connectSource.y} x2={mousePos.x} y2={mousePos.y} stroke="#3b82f6" strokeWidth="2" strokeDasharray="4,4" className="pointer-events-none opacity-60" />
          )}

          {mode === 'DRAW_WALL' && wallStart && (
            <g>
              <line x1={wallStart.x} y1={wallStart.y} x2={snapToGrid(mousePos.x)} y2={snapToGrid(mousePos.y)} stroke="#3b82f6" strokeWidth="4" strokeOpacity="0.5" strokeDasharray="4,2" />
              <g transform={`translate(${(wallStart.x + snapToGrid(mousePos.x)) / 2}, ${(wallStart.y + snapToGrid(mousePos.y)) / 2})`}>
                <rect x="-24" y="-24" width="48" height="18" rx="4" fill="#3b82f6" />
                <text textAnchor="middle" y="-11" fill="white" fontSize="11" className="font-mono font-bold pointer-events-none select-none">{(Math.hypot(snapToGrid(mousePos.x) - wallStart.x, snapToGrid(mousePos.y) - wallStart.y) / PIXELS_PER_METER).toFixed(1)}m</text>
              </g>
            </g>
          )}

          {(layerVisibility?.notes ?? true) && (
            <g className="layer-notes">
              {visibleNotes.map(note => (
                <NoteView
                  key={note.id}
                  note={note}
                  isSelected={selectedIds.includes(note.id)}
                  renderRotateHandle={renderRotateHandle}
                  onPointerDown={handleItemPointerDown}
                />
              ))}
            </g>
          )}

          {/* Cable Routes Visualization - Rendered beneath nodes */}
          {cableRouting && (
            <CableRouteView
              routes={cableRouting.routes}
              showRoutes={layerVisibility?.connections ?? true}
              bundleVisualization={cableRouting.bundleVisualization}
              scale={1 / scale}
              onSelect={(id) => onSelect([id])}
              selectedId={selectedIds[0] || null}
              isInteractionActive={!!dragState || !!connectSource || !!boxSelection || mode.startsWith('DRAW') || mode.startsWith('ADD')}
            />
          )}

          {(layerVisibility?.nodes ?? true) && (
            <g className="layer-nodes">
              {visibleNodes.map(node => (
                <NodeView
                  key={node.id}
                  node={node}
                  isSelected={selectedIds.includes(node.id)}
                  isConnectSource={connectSource?.id === node.id}
                  walls={walls}
                  connections={connections}
                  viewMode={viewMode}
                  renderRotateHandle={renderRotateHandle}
                  onPointerDown={handleItemPointerDown}
                />
              ))}
            </g>
          )}

          {/* Wall Mount Indicators */}
          {(layerVisibility?.nodes ?? true) && (
            <g className="wall-mount-indicators" style={{ pointerEvents: 'none' }}>
              {nodes.map(node => {
                if (!node.wallMount) return null;

                const wall = walls.find(w => w.id === node.wallMount!.hostWallId);
                if (!wall) return null;

                return (
                  <WallMountIndicator
                    key={`mount-${node.id}`}
                    node={node}
                    wall={wall}
                    scale={1 / scale}
                    showDetails={selectedIds.includes(node.id)}
                  />
                );
              })}
            </g>
          )}

          {/* Snap Preview */}
          {snapPreview && (
            <SnapPreview
              snap={snapPreview}
              scale={1 / scale}
            />
          )}

          {/* Rubber Band Selection Box */}
          {boxSelection && (
            <rect
              x={Math.min(boxSelection.start.x, boxSelection.current.x)}
              y={Math.min(boxSelection.start.y, boxSelection.current.y)}
              width={Math.abs(boxSelection.current.x - boxSelection.start.x)}
              height={Math.abs(boxSelection.current.y - boxSelection.start.y)}
              fill="rgba(59, 130, 246, 0.1)"
              stroke="#3b82f6"
              strokeWidth="1"
              strokeDasharray="4,2"
              className="pointer-events-none"
            />
          )}

        </g>
      </svg >

      {/* Cable Routes Visualization */}
      {/* Cable Routes overlay removed - moved inside SVG */}

      {contextMenu && onDelete && onRotationChange && (
        <div
          className="absolute bg-slate-900 border border-slate-700 rounded-lg shadow-xl p-1.5 flex flex-col gap-1 min-w-[140px] z-50 animate-in fade-in zoom-in-95 duration-100"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <button onClick={() => { onRotationChange(contextMenu.id!, 90); setContextMenu(null); }} className="flex items-center gap-2 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 rounded-md transition-colors">
            <RotateCw className="w-3.5 h-3.5" /> Rotacionar +90°
          </button>
          <button onClick={() => { onDelete(); setContextMenu(null); }} className="flex items-center gap-2 px-3 py-2 text-xs text-rose-400 hover:bg-rose-950/30 rounded-md transition-colors">
            <Trash2 className="w-3.5 h-3.5" /> Excluir
          </button>
        </div>
      )}

      {/* HUD: Status */}
      <div className="absolute top-6 left-6 flex items-center gap-4 pointer-events-none select-none">
        <div className="glass-panel px-4 py-2 rounded-2xl border border-white/5 shadow-2xl flex items-center gap-3 backdrop-blur-xl bg-slate-900/80">
          <div className={`w-2.5 h-2.5 rounded-full ${mode === 'SELECT' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-blue-500 animate-pulse'}`}></div>
          <div className="flex flex-col">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none">Status</span>
            <span className="text-xs font-bold text-white leading-tight">{mode.replace('_', ' ')}</span>
          </div>
        </div>
        {mode === 'ASSIGN_INFRA' && (
          <div className="glass-panel px-3 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 shadow-glow flex items-center gap-2 animate-in fade-in slide-in-from-left-4">
            <span className="text-[10px] font-bold text-amber-300 uppercase">Clique na conexão para aplicar</span>
          </div>
        )}
      </div>

      {/* HUD: Controls */}
      {/* Context Menu for Rooms */}
      {
        contextMenu && (
          <ContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            onClose={() => setContextMenu(null)}
            options={[
              {
                label: 'Editar Nome',
                icon: <Edit className="w-4 h-4" />,
                onClick: () => {
                  if (contextMenu.roomId) onSelect([contextMenu.roomId]);
                }
              },
              {
                label: 'Mudar Tipo',
                icon: <TypeIcon className="w-4 h-4" />,
                onClick: () => {
                  if (contextMenu?.roomId) onSelect([contextMenu.roomId]);
                }
              },
              {
                label: 'Mudar Cor',
                icon: <Palette className="w-4 h-4" />,
                onClick: () => {
                  if (contextMenu?.roomId) onSelect([contextMenu.roomId]);
                }
              },
              {
                label: 'Excluir Ambiente',
                icon: <Trash2 className="w-4 h-4" />,
                color: 'danger',
                divider: true,
                onClick: () => {
                  const room = rooms.find(r => r.id === contextMenu.roomId);
                  if (room && window.confirm(`Excluir "${room.label}"?`)) {
                    // Call delete through onDelete which will handle room deletion
                    if (contextMenu?.roomId) {
                      onSelect([contextMenu.roomId]);
                      setTimeout(() => onDelete?.(), 50);
                    }
                  }
                }
              }
            ]}
          />
        )
      }

      {/* Zoom Controls */}
      <ZoomControls
        scale={scale}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetView={handleResetView}
      />
    </div >
  );
};

Canvas.displayName = 'Canvas';

export default Canvas;
