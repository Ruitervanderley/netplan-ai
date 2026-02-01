# AI_CONTEXT.md — NetPlan AI Master Context

> **FOR AI AGENTS:** READ THIS FILE FIRST. It contains the absolute source of truth for the project state, architecture, and constraints.

## 1. Project Overview
**NetPlan AI** is a web-based CAD-like application for designing structured cabling projects (Network/CFTV).
- **Core Function**: Users draw walls, place devices (Cameras, APs, Racks), and connect them with cables.
- **Key Feature**: Automated A* pathfinding for cables via infrastructure (trays/conduits).
- **Target Users**: Network engineers, CFTV installers, electrical designers.

## 2. Technology Stack
- **Framework**: React 18 (Vite 5+)
- **Language**: TypeScript 5+ (Strict Mode)
- **Styling**: TailwindCSS 3.4 + Lucide React (Icons)
- **State Management**: Centralized `ProjectState` in `App.tsx` with custom history management
- **Graphics**: SVG-based `Canvas.tsx` for rendering (no external canvas libraries)
- **Build**: Vite with TypeScript, ESLint, Prettier
- **Testing**: Vitest + React Testing Library

## 3. Core Architecture

### Data Model (`types.ts`)
The `types.ts` file is the **Single Source of Truth** for all data structures.

**Primary Entities:**
- **`Node`**: Devices (Cameras, Switches, Racks, NVRs, APs, Workstations)
  - Properties: `id`, `type`, `x`, `y`, `rotation`, `label`, `config`, `ports`
  - Optional: `wallMount`, `rackConfig`, `switchConfig`, `nvrConfig`
- **`Connection`**: Cables linking nodes
  - Properties: `id`, `sourceId`, `targetId`, `type`, `cableType`, `metadata`
  - Metadata includes: `length`, `label`, `infraType`
- **`Wall`**: Physical barriers with passage support
  - Properties: `id`, `x1`, `y1`, `x2`, `y2`, `thickness`, `passages`
- **`InfrastructureSegment`**: Cable management infrastructure
  - Types: `CONDUIT`, `TRAY`, `UNDERFLOOR`, `SHAFT`
  - Properties: `id`, `type`, `x1`, `y1`, `x2`, `y2`, `width` (in mm), `capacity`
- **`Room`**: Detected zones from wall geometry
  - Properties: `id`, `label`, `type`, `polygon`, `bounds`, `area`, `color`
- **`Structure`**: Architectural elements (Doors, Windows, Stairs)
- **`Note`**: Text annotations

**Critical Type: `ProjectState`**
```typescript
interface ProjectState {
  nodes: Node[];
  connections: Connection[];
  walls: Wall[];
  structures: Structure[];
  notes: Note[];
  rooms: Room[];
  infrastructure: InfrastructureSegment[];
  grid: { size: number; enabled: boolean; snap: boolean };
  backgroundImage: { url: string | null; data?: string; scale: number; opacity: number; x: number; y: number };
  layerVisibility: LayerVisibility;
  selectedIds: string[];
  mode: 'SELECT' | 'CONNECT' | 'ADD' | 'DRAW_WALL' | 'ADD_NOTE' | 'ADD_STRUCTURE' | 'ASSIGN_INFRA' | 'DETECT_ROOM' | 'DRAW_INFRA' | 'ADD_PASSAGE';
  addingType: DeviceType | null;
  addingStructureType: StructureType | null;
  addingInfraType: InfrastructureType | null;
  assigningInfraType: string | null;
}
```

### Component Hierarchy
```
App.tsx (State Container)
├── Toolbar.tsx (Left Sidebar - Tools & Actions)
├── Canvas.tsx (Main Visualization)
│   ├── RoomOverlay.tsx
│   ├── ZoneAmbiguityOverlay.tsx
│   ├── InfrastructureView.tsx
│   ├── WallView.tsx (via Canvas)
│   ├── StructureView.tsx
│   ├── CableRouteView.tsx / CableRouteCanvas.tsx
│   ├── NodeView.tsx
│   ├── SnapPreview.tsx, WallMountIndicator.tsx
│   └── NoteView.tsx
├── PropertiesPanel.tsx (Right Sidebar - Inspector/Editor)
│   └── BulkEditPanel, PassageEditor, ConnectionEditor, PortBadge, etc.
├── PointsSchedule.tsx (Report Modal)
├── TechnicalMemorial.tsx (Report Modal)
├── MaterialsReport.tsx (BOM/Report)
├── ExportDialog.tsx, ExportPreview.tsx
├── ValidationPanel.tsx, CableValidationPanel.tsx, SuggestionPanel.tsx
├── ContextMenu.tsx, Toast.tsx, ZoomControls.tsx
└── Chat.tsx (AI Assistant)
```

### State Management Pattern
- **Centralized State**: All project data lives in `App.tsx` via `useProjectState` hook
- **Actions**: `useProjectActions` hook provides all mutation functions
- **History**: Undo/Redo managed by `useProjectState` with commit flags
- **Immutability**: All updates use spread syntax (`...prev`)
- **Memoization**: Heavy computations memoized with `useMemo`/`useCallback`

### Key Hooks
- **`useProjectState`**: Manages `ProjectState` with history (undo/redo)
- **`useProjectActions`**: All mutation functions (add, update, delete, move)
- **`useFileIO`**: Save/Load JSON, Image upload, Export
- **`useCableRouting`**: A* pathfinding for cable routes (worker-backed)
- **`useAutoLayout`**: Force-directed graph layout
- **`useInfrastructureCapacity`**: Track cable capacity in infrastructure
- **`useHistory`**: History stack for undo/redo
- **`useAdvancedZoneDetection`**: Advanced room/zone detection
- **`useInfrastructureSuggestions`**: Suggestions for infrastructure placement
- **`useKeyboardShortcuts`**: Global shortcuts
- **`useMaterialStats`**: BOM and material statistics
- **`useWallSnap`**: Snap-to-wall for device placement

## 4. Current State & Features (As of Feb 2026)

### ✅ Implemented
- **Wall & Structure Drawing**: Full geometry support with snap-to-grid
- **Device Placement**: Drag & drop from Toolbar with rotation
- **Infrastructure Drawing**: Conduits/Trays with width/capacity management
- **Cable Routing**: 
  - Smart A* routing following infrastructure
  - Wall passage detection and validation
  - Automatic length calculation
  - Visual route rendering with smoothing
- **Rack System**:
  - Physical cabinet rendering (42U standard)
  - Device mounting (`rackId`, `uPosition`, `uHeight`)
  - Visual rack editor in PropertiesPanel
- **Room Detection**: Flood-fill algorithm for automatic zone detection
- **Reports**:
  - Points Schedule (Quadro de Pontos) with recalculation
  - Technical Memorial (Memorial Técnico)
- **Layer Visibility**: Toggle nodes, connections, walls, infrastructure, rooms
- **Auto-Labeling**: System-generated labels for connections (REDE-01, CFTV-01)
- **Export**: Professional PNG/PDF with title blocks

### 🚧 Recent Fixes (Critical for Context)
1. **Background Image Legacy Support**: Added `data` property fallback for base64 images
2. **Cable Routing Units**: Fixed mm vs cm mismatch (infrastructure width was 10x too large)
3. **Layer Visibility**: Added missing `LayerVisibility` import to `useProjectActions`
4. **UI Stability**: 
   - Project Settings panel when no selection (prevents blank PropertiesPanel)
   - Layers section expanded by default in Toolbar

### 🎯 Next Priorities (aligned with PLAN.md)
- **Export to PDF**: Professional prints with title block (Carimbo)
- **Smart Validation**: Real-time checks (e.g. cable > 90m, conduit fill > 40%)
- **Detailed BOM**: Export Bill of Materials to CSV/Excel
- **Template System**: Common layouts and presets

## 5. Critical Rules for AI Agents

### Type Safety
1. **Types First**: ALWAYS check/update `types.ts` before modifying components
2. **Optional Chaining**: Use `?.` for all nested properties (`node.config?.ip`)
3. **Type Imports**: Import types from `../types` (never `any` unless absolutely necessary)

### Performance
1. **Memoization**: `Canvas.tsx` is heavily memoized - avoid inline functions in render
2. **Batch Updates**: Use `handleBatchUpdate` for multiple node changes
3. **History Management**: Pass `true` to `setProject` only for user actions (not UI toggles)

### Geometry & Units
- **Coordinate System**: Top-left origin (0,0), positive X right, positive Y down
- **Units** (single source: `constants.tsx`):
  - `PIXELS_PER_METER = 40` — pixels do canvas por metro real (não duplicar em outros arquivos)
  - Infrastructure width: **millimeters** (100mm, 600mm)
  - Cable length: **meters** (stored in `connection.metadata.length`)
- **Rotations**: Degrees (0-360), 0° = right, 90° = down

### State Updates
```typescript
// ✅ CORRECT: Immutable update with history
setProject(prev => ({
  ...prev,
  nodes: prev.nodes.map(n => n.id === id ? { ...n, x: newX } : n)
}), true); // true = commit to history

// ❌ WRONG: Direct mutation
project.nodes[0].x = newX; // NEVER DO THIS
```

### File Naming Conventions
- **Components**: PascalCase (`PropertiesPanel.tsx`)
- **Hooks**: camelCase with `use` prefix (`useProjectActions.ts`)
- **Utils**: camelCase (`pathfinding.ts`, `autoLabel.ts`)
- **Types**: PascalCase interfaces (`ProjectState`, `Node`)

## 6. Key File Map

```
d:/PROJETOS/netplan-ai/
├── types.ts                    # ⚠️ CRITICAL - All type definitions
├── constants.tsx               # Device catalog, PIXELS_PER_METER, specs, icons
├── App.tsx                     # Main state container
├── components/
│   ├── Canvas.tsx              # SVG renderer (memoized)
│   ├── Toolbar.tsx             # Left panel tools
│   ├── PropertiesPanel.tsx     # Right panel editor
│   ├── BulkEdit/               # BulkEditPanel, CameraBulkEditFields, NVRBulkEditFields, SwitchBulkEditFields
│   ├── CableRouteView.tsx      # Cable visualization
│   ├── CableRouteCanvas.tsx    # Canvas layer for cable routes
│   ├── CableValidationPanel.tsx
│   ├── ConnectionEditor.tsx
│   ├── ContextMenu.tsx, Toast.tsx, ZoomControls.tsx
│   ├── ErrorBoundary.tsx
│   ├── ExportDialog.tsx, ExportPreview.tsx
│   ├── InfrastructureView.tsx  # Infrastructure rendering
│   ├── MaterialsReport.tsx     # BOM report
│   ├── PassageEditor.tsx, PortBadge.tsx
│   ├── PointsSchedule.tsx      # Quadro de Pontos
│   ├── RoomOverlay.tsx, ZoneAmbiguityOverlay.tsx
│   ├── SnapPreview.tsx, WallMountIndicator.tsx
│   ├── SuggestionPanel.tsx, ValidationPanel.tsx
│   ├── TechnicalMemorial.tsx   # Memorial Técnico
│   └── Chat.tsx                # AI Assistant (Gemini)
├── hooks/
│   ├── useProjectState.ts      # State + history management
│   ├── useProjectActions.ts    # All mutation functions
│   ├── useCableRouting.ts      # A* pathfinding (worker)
│   ├── useFileIO.ts            # Save/Load/Export
│   ├── useAutoLayout.ts        # Graph layout
│   ├── useHistory.ts           # Undo/redo stack
│   ├── useAdvancedZoneDetection.ts
│   ├── useInfrastructureCapacity.ts, useInfrastructureSuggestions.ts
│   ├── useKeyboardShortcuts.ts
│   ├── useMaterialStats.ts     # BOM stats
│   └── useWallSnap.ts
├── utils/
│   ├── pathfinding.ts          # A* algorithm
│   ├── cableRouting.worker.ts  # Web Worker for pathfinding
│   ├── autoLabel.ts            # Label generation (REDE-01, CFTV-01)
│   ├── roomDetection.ts        # Flood-fill zone detection
│   ├── advancedZoneDetection.ts
│   ├── wallPassages.ts         # Wall crossing validation
│   ├── infrastructureSnapping.ts # Cable-to-infra snapping
│   ├── portManagement.ts       # Switch/NVR port tracking
│   ├── dataValidation.ts, projectValidation.ts, validation.ts
│   ├── bomGenerator.ts, infrastructureBOM.ts, cameraSpecs.ts
│   ├── geometryUtils.ts, spatialIndex.ts, wallMounting.ts
│   └── bulkEditValidation.ts
├── services/
│   └── geminiService.ts        # AI Chat (Gemini API)
└── constants/
    └── environmentTemplates.ts # Pre-built layouts
```

## 7. Common Patterns & Examples

### Adding a New Device Type
1. Update `DeviceType` enum in `types.ts`
2. Add entry to `DEVICE_CATALOG` in `constants.tsx`
3. Update `NodeView.tsx` rendering logic
4. Add icon to Toolbar groups

### Adding a New Property to Node
1. Update `Node` interface in `types.ts`
2. Update `PropertiesPanel.tsx` to edit the property
3. Update default values in `handleNodeAdd` (useProjectActions)
4. Update any serialization/migration logic

### Debugging Cable Routing Issues
1. Check `useCableRouting.ts` - verify `calculateRoute` logic
2. Check `pathfinding.ts` - A* algorithm and wall detection
3. Check `infrastructureSnapping.ts` - verify unit conversions (mm!)
4. Check `CableRouteView.tsx` - rendering and `showRoutes` prop

## 8. Known Issues & Workarounds

### Background Image Compatibility
- **Issue**: Old projects use `backgroundImage.data` (base64), new ones use `url`
- **Fix**: Both properties supported, fallback logic in place

### Infrastructure Width Units
- **Issue**: Width stored in mm, but some old code assumed cm
- **Fix**: All calculations now use `/ 1000` for mm → meters conversion

### Layer Visibility Not Working
- **Issue**: Missing `LayerVisibility` import in `useProjectActions.ts`
- **Fix**: Import added, `toggleLayer` function now works

## 9. Testing & Validation

### Running Tests
```bash
npm run test        # Run all tests
npm run test:ui     # Vitest UI
npm run build       # Production build (validates types)
```

### Manual Testing Checklist
- [ ] Add device → drag → rotate → delete
- [ ] Draw wall → add passage → cable crosses through
- [ ] Draw infrastructure → cable snaps to it
- [ ] Toggle layer visibility (nodes, connections, walls)
- [ ] Generate Points Schedule → verify lengths
- [ ] Save project → reload → verify data integrity

## 10. AI Agent Guidelines

### When Editing Code
1. **Read types.ts first** - understand data model
2. **Check existing patterns** - follow established conventions
3. **Test incrementally** - verify after each change
4. **Update documentation** - keep this file current

### When Debugging
1. **Check browser console** - React errors are descriptive
2. **Verify prop types** - TypeScript errors point to issues
3. **Use React DevTools** - inspect component state
4. **Check memoization** - ensure deps arrays are correct

### When Adding Features
1. **Update AI_CONTEXT.md and PLAN.md** - track progress and roadmap
2. **Follow architecture** - don't introduce new patterns
3. **Maintain performance** - profile if needed
4. **Document changes** - keep this file and IMPLEMENTATION_NOTES.md current

---

**Last Updated**: 2026-02-01 by Antigravity  
**Project Status**: Stable, actively developed  
**Critical Files**: `types.ts`, `App.tsx`, `Canvas.tsx`, `useProjectActions.ts`

