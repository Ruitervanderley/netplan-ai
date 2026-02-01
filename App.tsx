
import React, { useState, useMemo, useCallback } from 'react';
import { Bot, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { Connection } from './types';
import Toolbar from './components/Toolbar';
import PropertiesPanel from './components/PropertiesPanel';
import Canvas from './components/Canvas';
import Chat from './components/Chat';
import ExportDialog from './components/ExportDialog';
import { PointsSchedule } from './components/PointsSchedule'; // NEW
import { TechnicalMemorial } from './components/TechnicalMemorial'; // NEW
import { useProjectState } from './hooks/useProjectState';
import { useProjectActions } from './hooks/useProjectActions';
import { useFileIO } from './hooks/useFileIO';
import { useAutoLayout } from './hooks/useAutoLayout';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useCableRouting } from './hooks/useCableRouting';
import { useAdvancedZoneDetection } from './hooks/useAdvancedZoneDetection';
import { useInfrastructureCapacity } from './hooks/useInfrastructureCapacity';
import { useToast } from './components/Toast';
import { validateProject } from './utils/projectValidation';
import ValidationPanel from './components/ValidationPanel';

const App: React.FC = () => {
  const { warning: toastWarning } = useToast();
  // 1. State Management
  const {
    project, setProject, undo, redo, canUndo, canRedo, clearProject
  } = useProjectState();

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [isPointsScheduleOpen, setIsPointsScheduleOpen] = useState(false);
  const [isTechnicalMemorialOpen, setIsTechnicalMemorialOpen] = useState(false);
  const [showValidationPanel, setShowValidationPanel] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [toolbarVisible, setToolbarVisible] = useState(true);
  const [propertiesPanelVisible, setPropertiesPanelVisible] = useState(true);
  const [viewMode, setViewMode] = useState<'normal' | 'compact' | 'micro'>('normal');

  const validationIssues = useMemo(() => validateProject(project), [project]);

  // Memoize arrays to prevent unnecessary re-renders in Canvas (which is memoized)
  // These are stable references unless their content actually changes
  const memoizedWalls = useMemo(() => project.walls || [], [project.walls]);
  const memoizedNodes = useMemo(() => project.nodes || [], [project.nodes]);
  const memoizedConnections = useMemo(() => project.connections || [], [project.connections]);
  const memoizedStructures = useMemo(() => project.structures || [], [project.structures]);
  const memoizedNotes = useMemo(() => project.notes || [], [project.notes]);
  const memoizedRooms = useMemo(() => project.rooms || [], [project.rooms]);
  const memoizedInfrastructure = useMemo(() => project.infrastructure || [], [project.infrastructure]);
  const memoizedSelectedIds = useMemo(() => project.selectedIds || [], [project.selectedIds]);

  // 2. Logic & Handlers
  const actions = useProjectActions(project, setProject);

  // 3. File I/O
  const fileIO = useFileIO(project, setProject);

  // 4. Auto Layout

  const { handleAutoLayout } = useAutoLayout(setProject);

  // 5. Cable Routing (with infrastructure support)
  const cableRouting = useCableRouting(
    memoizedWalls,
    memoizedNodes,
    memoizedConnections,
    memoizedInfrastructure // Pass infrastructure so cables can follow it
  );

  const handleRecalculateMetrics = useCallback(() => {
    const newRoutes = cableRouting.recalculateAllRoutes();

    const updates: { id: string, changes: Partial<Connection> }[] = [];

    newRoutes.forEach((route, connId) => {
      const conn = project.connections.find(c => c.id === connId);
      if (conn && typeof route.length === 'number' && !Number.isNaN(route.length) && route.length >= 0) {
        const currentLen = parseFloat(String(conn.metadata?.length || '0')) || 0;
        const newLen = Math.round(route.length * 10) / 10;

        if (Math.abs(currentLen - newLen) > 0.05 || !conn.metadata?.length) {
          updates.push({
            id: connId,
            changes: {
              metadata: { ...conn.metadata, length: newLen.toFixed(1) }
            }
          });
        }
      }
    });

    if (updates.length > 0) {
      actions.handleBulkConnectionUpdate(updates);
    }
  }, [cableRouting.recalculateAllRoutes, project.connections, actions]);

  // 6. Advanced Zone Detection
  const zoneDetection = useAdvancedZoneDetection(
    memoizedRooms,
    memoizedWalls,
    memoizedStructures
  );

  // 7. Infrastructure Capacity Management
  const infrastructureCapacity = useInfrastructureCapacity(
    memoizedInfrastructure,
    memoizedConnections
  );

  // 8. Global Keyboard Shortcuts
  useKeyboardShortcuts({
    handleDeleteSelection: actions.handleDeleteSelection,
    setProject,
    handleRotateStep: actions.handleRotateStep,
    handleUndo: undo,
    handleRedo: redo,
    handleCopy: actions.handleCopy,
    handlePaste: actions.handlePaste,
    clipboard: actions.clipboard,
    selectedIds: project.selectedIds,
    onShowHelp: () => setShowHelp(true)
  });

  // 9. Auto-Calculate Cable Routes (Debounced with improved performance)
  React.useEffect(() => {
    // Skip if no content to route
    if (project.walls.length === 0 || project.connections.length === 0) {
      return;
    }

    // Increased debounce for better performance during rapid changes
    const timer = setTimeout(() => {
      cableRouting.recalculateAllRoutes();
    }, 250); // 250ms debounce - optimized for drag operations

    return () => clearTimeout(timer);
  }, [project.walls, project.connections, project.nodes, cableRouting]);

  // 9. Auto-Enhance Zones when rooms/walls/structures change
  React.useEffect(() => {
    if (zoneDetection.config.autoEnhance && project.rooms.length > 0) {
      // Atualizar rooms com metadados aprimorados
      const enhanced = zoneDetection.enhancedZones;
      if (JSON.stringify(enhanced) !== JSON.stringify(project.rooms)) {
        setProject(prev => ({ ...prev, rooms: enhanced }));
      }
    }
  }, [project.rooms, project.walls, project.structures, zoneDetection.config.autoEnhance]);


  // 6. Intelligent Features: Auto-Detect Rooms
  // DISABLED: Using manual detection button in toolbar instead
  // React.useEffect(() => {
  //   // Debounce detection to avoid performance issues during drag
  //   const timer = setTimeout(() => {
  //     if (project.walls && project.walls.length >= 3) {
  //       actions.handleAutoDetectRooms();
  //     }
  //   }, 800);
  //   return () => clearTimeout(timer);
  // }, [project.walls, actions.handleAutoDetectRooms]);

  return (
    <div className="flex h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* Left Toolbar */}
      {toolbarVisible && (
      <Toolbar
        activeType={project.addingType}
        activeStructureType={project.addingStructureType}
        activeInfraType={project.assigningInfraType}
        mode={project.mode}
        setMode={actions.setMode}
        onSelectType={actions.handleSelectType}
        onSelectStructureType={actions.handleSelectStructureType}
        onSelectDrawInfra={actions.handleSelectDrawInfra} // NEW
        onSelectInfraType={actions.handleSelectInfraType}
        activeDrawInfraType={project.addingInfraType} // NEW
        onClear={clearProject}
        onImageUpload={fileIO.handleImageUpload}
        onDownloadJSON={fileIO.handleDownloadJSON}
        onLoadJSON={fileIO.handleLoadJSON}
        onOpenExport={() => setIsExportDialogOpen(true)}
        onOpenPointsSchedule={() => setIsPointsScheduleOpen(true)}
        onOpenTechnicalMemorial={() => setIsTechnicalMemorialOpen(true)}
        onExportBOMCSV={fileIO.handleExportBOMCSV}
        onExportListaCompraCSV={fileIO.handleExportListaCompraCSV}
        onDetectRooms={actions.handleAutoDetectRooms}
        onQuickExportPNG={() => fileIO.handleExportProfessional({
          format: 'png',
          title: 'Projeto_QuickExport',
          client: '',
          author: 'NetPlan AI',
          scale: 'fit',
          orientation: 'landscape',
          paperSize: 'a4',
          showTitleBlock: true,
          showLegends: true,
          layers: { nodes: true, connections: true, walls: true, structures: true, rooms: true, notes: true }
        })}
        onExportPDF={fileIO.handleExportReport}
        onAutoLayout={handleAutoLayout}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        backgroundImageOpacity={project.backgroundImage?.opacity}
        onUpdateBackgroundOpacity={(opacity) => actions.handleUpdateBackground({ opacity })}
        layerVisibility={project.layerVisibility}
        onToggleLayer={actions.toggleLayer}
        viewMode={viewMode}
        onToggleViewMode={() => setViewMode(m => (m === 'normal' ? 'compact' : m === 'compact' ? 'micro' : 'normal'))}
        onValidate={() => setShowValidationPanel(true)}
        validationCount={validationIssues.length}
        onShowHelp={() => setShowHelp(true)}
      />
      )}

      {/* Main Canvas Area */}
      <div className="flex-1 flex flex-col relative">
        {/* Seta esquerda: ocultar/mostrar Toolbar */}
        <button
          type="button"
          onClick={() => setToolbarVisible((v) => !v)}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-30 w-8 h-12 flex items-center justify-center rounded-r-lg bg-slate-900/90 hover:bg-slate-800 border border-l-0 border-white/10 text-slate-400 hover:text-white shadow-md backdrop-blur-sm transition-colors"
          title={toolbarVisible ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
        >
          {toolbarVisible ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        {/* Seta direita: ocultar/mostrar painel de propriedades */}
        <button
          type="button"
          onClick={() => setPropertiesPanelVisible((v) => !v)}
          className="absolute right-0 top-1/2 -translate-y-1/2 z-30 w-8 h-12 flex items-center justify-center rounded-l-lg bg-slate-900/90 hover:bg-slate-800 border border-r-0 border-white/10 text-slate-400 hover:text-white shadow-md backdrop-blur-sm transition-colors"
          title={propertiesPanelVisible ? 'Ocultar painel direito' : 'Mostrar painel direito'}
        >
          {propertiesPanelVisible ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <Canvas
          nodes={memoizedNodes}
          connections={memoizedConnections}
          walls={memoizedWalls}
          structures={memoizedStructures}
          notes={memoizedNotes}
          rooms={memoizedRooms}
          infrastructure={memoizedInfrastructure} // NEW
          infrastructureCapacity={infrastructureCapacity} // NEW: Capacity info
          backgroundImage={project.backgroundImage}
          mode={project.mode as any} // Cast to any to avoid strict type mismatch during dev if types.ts is lagging
          addingType={project.addingType}
          addingInfraType={project.addingInfraType} // NEW
          addingStructureType={project.addingStructureType}
          selectedIds={memoizedSelectedIds}
          onNodeAdd={actions.handleNodeAdd}
          onWallAdd={actions.handleAddWall}
          onStructureAdd={actions.handleAddStructure}
          onNoteAdd={actions.handleAddNote}
          onInfraAdd={actions.handleAddInfra} // NEW
          onNodeMove={actions.handleNodeMove}
          onBatchMove={actions.handleBatchMove}
          onWallMove={actions.handleWallMove}
          onSelect={actions.handleSelect}
          onConnect={actions.handleConnect}
          onConnectionRejected={(msg) => toastWarning(msg, 4500)}
          onRotationChange={actions.handleUpdateRotation}
          onDelete={actions.handleDeleteSelection}
          onConnectionUpdate={actions.handleUpdateConnection}
          onDetectRoomAtPoint={actions.handleDetectRoomAtPoint}
          cableRouting={{
            routes: cableRouting.routes,
            bundledCables: cableRouting.bundledCables,
            bundleVisualization: cableRouting.bundleVisualization
          }}
          layerVisibility={project.layerVisibility}
          viewMode={viewMode}
        />

        {/* AI Chat component */}
        <Chat
          project={project}
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
        />

        {/* AI Chat Floating Button */}
        {!isChatOpen && (
          <button
            onClick={() => setIsChatOpen(true)}
            className="absolute bottom-6 right-6 bg-blue-600 hover:bg-blue-500 text-white p-4 rounded-full shadow-lg z-20 flex items-center gap-2 group transition-all"
          >
            <Bot className="w-6 h-6 group-hover:rotate-12 transition-transform" /> <span className="font-semibold pr-1">IA</span>
          </button>
        )}
      </div>

      {/* Right Properties Panel */}
      {propertiesPanelVisible && (
      <PropertiesPanel
        selectedId={project.selectedIds[0] || null} // Backwards compatibility if panel expects single ID
        selectedIds={project.selectedIds}
        project={project}
        onUpdateNode={actions.handleUpdateNode}
        onUpdateStructure={actions.handleUpdateStructure}
        onUpdateWall={actions.handleUpdateWall}
        onUpdateInfrastructure={actions.handleUpdateInfra}
        infrastructureCapacity={infrastructureCapacity}
        onUpdateConnection={actions.handleUpdateConnection}
        onDeleteConnection={actions.handleDeleteConnection}
        onUpdateNote={actions.handleUpdateNote}
        onUpdateBackground={actions.handleUpdateBackground}
        onUpdateRoom={actions.handleUpdateRoom}
        onDeleteRoom={actions.handleDeleteRoom}
        deleteSelection={actions.handleDeleteSelection}
        onBatchUpdate={actions.handleBatchUpdate}
        onBatchConnect={actions.handleBatchConnect}
        onAutoDetectRooms={actions.handleAutoDetectRooms}
        onToggleLayer={actions.toggleLayer}
        onSelectIds={actions.handleSelect}
        onRecalculateMetrics={handleRecalculateMetrics}
      />
      )}

      <ExportDialog
        isOpen={isExportDialogOpen}
        onClose={() => setIsExportDialogOpen(false)}
        onExport={fileIO.handleExportProfessional}
        project={project}
      />

      {/* Reports Overlays */}
      <PointsSchedule
        isOpen={isPointsScheduleOpen}
        onClose={() => setIsPointsScheduleOpen(false)}
        nodes={memoizedNodes}
        connections={memoizedConnections}
        rooms={memoizedRooms}
        onAutoLabel={actions.handleAutoLabel}
        onRecalculate={handleRecalculateMetrics}
      />

      <TechnicalMemorial
        isOpen={isTechnicalMemorialOpen}
        onClose={() => setIsTechnicalMemorialOpen(false)}
        project={project}
      />

      {showValidationPanel && (
        <ValidationPanel
          issues={validationIssues}
          onClose={() => setShowValidationPanel(false)}
          onSelectIssue={(ids) => {
            setShowValidationPanel(false);
            actions.handleSelect(ids);
          }}
          onFixIssue={(issue) => {
            if (issue.fixType === 'FIX_CABLE_TYPE' && issue.affectedIds) {
              issue.affectedIds.forEach(connId => {
                const conn = project.connections.find(c => c.id === connId);
                if (conn) actions.handleUpdateConnection(connId, { type: 'coax', cableType: 'coax' });
              });
              setShowValidationPanel(false);
            }
            if (issue.fixType === 'DELETE_NODE' && issue.affectedIds?.[0]) {
              actions.handleSelect([issue.affectedIds[0]]);
              actions.handleDeleteSelection();
              setShowValidationPanel(false);
            }
          }}
        />
      )}

      {showHelp && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setShowHelp(false)}>
          <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl max-w-md w-full p-6 text-left" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><span className="text-blue-400">⌨</span> Atalhos de teclado</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li><kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">Ctrl+Z</kbd> Desfazer</li>
              <li><kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">Ctrl+Y</kbd> ou <kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">Ctrl+Shift+Z</kbd> Refazer</li>
              <li><kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">Ctrl+C</kbd> Copiar</li>
              <li><kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">Ctrl+V</kbd> Colar</li>
              <li><kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">Ctrl+S</kbd> Salvar</li>
              <li><kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">R</kbd> Girar 90°</li>
              <li><kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">Delete</kbd> / <kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">Backspace</kbd> Excluir</li>
              <li><kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">Esc</kbd> Limpar seleção</li>
              <li><kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">F1</kbd> ou <kbd className="px-2 py-0.5 bg-slate-800 rounded font-mono">?</kbd> Esta ajuda</li>
            </ul>
            <p className="mt-4 text-xs text-slate-500">Clique fora para fechar.</p>
            <button onClick={() => setShowHelp(false)} className="mt-4 w-full py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-medium">Fechar</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
