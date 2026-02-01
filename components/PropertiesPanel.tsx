
import React, { useState, useEffect } from 'react';
import { Node, Connection, DeviceType, ProjectState, Structure, Note, Wall, InfrastructureSegment, InfrastructureType, CameraFunctionalType } from '../types';
import { DEVICE_CATALOG, renderIcon, PIXELS_PER_METER, INFRASTRUCTURE_CATALOG, INFRASTRUCTURE_SPECS, CAMERA_FUNCTIONAL_TYPE_LABELS } from '../constants';
import { calculateInfrastructureLength, calculateUnitsNeeded } from '../utils/infrastructureBOM';
import { Cable, Trash2, Network, Type, BrickWall, Image as ImageIcon, DoorOpen, Compass, Eye, Ruler, Zap, Activity, Box, Server, Palette, Type as TypeIcon, Info, Layout, Router, Signal, Container, Hammer, SquareDashed, Scaling, PlugZap, Layers, Cctv, AlertTriangle, Edit, UtilityPole, CheckCircle2 } from 'lucide-react';
import { InfrastructureCapacityInfo } from '../hooks/useInfrastructureCapacity';
import ValidationPanel from './ValidationPanel';
import { validateProject, ValidationIssue } from '../utils/projectValidation';
import BulkEditPanel from './BulkEdit/BulkEditPanel';

interface PropertiesPanelProps {
  selectedId: string | null;
  selectedIds?: string[]; // Add support for multiple IDs
  project: ProjectState;
  onUpdateNode: (id: string, updates: Partial<Node>) => void;
  onUpdateStructure: (id: string, updates: Partial<Structure>) => void;
  onUpdateConnection: (id: string, updates: Partial<Connection>) => void;
  onDeleteConnection?: (id: string) => void;
  onUpdateWall?: (id: string, updates: Partial<Wall>) => void;
  onUpdateInfrastructure?: (id: string, updates: Partial<InfrastructureSegment>) => void;
  infrastructureCapacity?: Map<string, InfrastructureCapacityInfo>;
  onUpdateBackground: (updates: any) => void;
  onAutoDetectRooms: () => void;
  onBatchUpdate: (ids: string[], updates: Partial<Node> | Partial<Structure> | Partial<Note>) => void;
  onBatchConnect?: (targetId: string, sourceIds: string[]) => void;
  onToggleLayer?: (layer: 'nodes' | 'connections' | 'structures' | 'walls' | 'notes' | 'rooms') => void;
  onDeleteRoom?: (id: string) => void;
  onUpdateNote?: (id: string, updates: Partial<Note>) => void;
  onUpdateRoom?: (id: string, updates: any) => void;
  deleteSelection: () => void;
  /** Ao clicar em um alerta de validação, seleciona os itens afetados no canvas */
  onSelectIds?: (ids: string[]) => void;
  /** Recalcular metragem das conexões (Quadro de Pontos) */
  onRecalculateMetrics?: () => void;
}

// Import PassageEditor
import PassageEditor from './PassageEditor';

// ============================================================================
// COMPONENTES AUXILIARES (GLOBAL SCOPE)
// ============================================================================

// StableInput: Updates local state immediately, commits to parent on blur/enter
const StableInput: React.FC<{
  value: string;
  onCommit: (val: string) => void;
  placeholder?: string;
  label?: string;
  type?: string;
}> = ({ value, onCommit, placeholder, label, type = "text" }) => {
  const [localValue, setLocalValue] = useState(value);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  return (
    <div className="space-y-1.5">
      {label && <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">{label}</label>}
      <input
        type={type}
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={() => onCommit(localValue)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            onCommit(localValue);
            (e.target as HTMLInputElement).blur();
          }
        }}
        placeholder={placeholder}
        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 transition-all font-mono placeholder:text-slate-700"
      />
    </div>
  );
};

// StableNumberInput: Handles number inputs safely, allowing typing of multi-digit numbers
const StableNumberInput: React.FC<{
  value: number;
  onCommit: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
}> = ({ value, onCommit, min, max, step, className }) => {
  const [localValue, setLocalValue] = useState<string>(value.toString());

  useEffect(() => {
    setLocalValue(value.toString());
  }, [value]);

  const handleCommit = () => {
    let parsed = parseFloat(localValue);
    if (isNaN(parsed)) parsed = value; // Revert if invalid
    if (min !== undefined) parsed = Math.max(min, parsed);
    if (max !== undefined) parsed = Math.min(max, parsed);
    onCommit(parsed);
    setLocalValue(parsed.toString());
  };

  return (
    <input
      type="number"
      value={localValue}
      min={min}
      max={max}
      step={step}
      onChange={(e) => setLocalValue(e.target.value)}
      onBlur={handleCommit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          handleCommit();
          (e.target as HTMLInputElement).blur();
        }
      }}
      className={className || "w-16 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white text-center focus:border-blue-500 focus:outline-none"}
    />
  );
};

const PropertySection: React.FC<{ title: string, icon?: any, children: React.ReactNode }> = ({ title, icon: Icon, children }) => (
  <div className="mb-6">
    <div className="flex items-center gap-2 mb-3">
      {Icon && <Icon className="w-3.5 h-3.5 text-blue-500" />}
      <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{title}</h4>
    </div>
    <div className="space-y-4">{children}</div>
  </div>
);

const StatBox: React.FC<{ label: string, value: string | number, unit?: string, icon: any, color: string }> = ({ label, value, unit, icon: Icon, color }) => (
  <div className="bg-black/20 p-3 rounded-xl border border-white/5 flex flex-col gap-1 shadow-inner">
    <div className="flex justify-between items-start">
      <span className="text-[9px] text-slate-500 uppercase font-bold tracking-tight">{label}</span>
      <Icon className={`w-3.5 h-3.5 ${color}`} />
    </div>
    <div className="flex items-baseline gap-1">
      <span className="text-lg font-mono font-medium text-white">{value}</span>
      {unit && <span className="text-[10px] text-slate-500 font-bold">{unit}</span>}
    </div>
  </div>
);

// Common Header
const SelectionHeader = ({ title, sub, icon, color }: any) => {
  let renderedIcon;

  if (React.isValidElement(icon)) {
    renderedIcon = icon;
  } else {
    const IconComp = icon;
    renderedIcon = <IconComp className="w-5 h-5" />;
  }

  return (
    <div className="p-6 border-b border-white/5 bg-black/10">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl bg-${color}-500/10 flex items-center justify-center text-${color}-500 border border-${color}-500/20 shadow-glow`}>
          {renderedIcon}
        </div>
        <div>
          <h3 className="text-sm font-bold text-white tracking-tight">{title}</h3>
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">{sub}</p>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  selectedId,
  selectedIds = [],
  project,
  onUpdateNode: updateNode,
  onUpdateStructure: updateStructure,
  onUpdateConnection: updateConnection,
  onDeleteConnection,
  onUpdateWall: updateWallProp, // Rename prop
  onUpdateInfrastructure: updateInfrastructure,
  infrastructureCapacity,
  onUpdateBackground: updateBackground,
  onAutoDetectRooms,
  onBatchUpdate,
  onBatchConnect,
  onToggleLayer,
  onDeleteRoom: deleteRoom,
  deleteSelection,
  onSelectIds,
  onRecalculateMetrics
}) => {
  // Bulk Edit State
  const [bulkEditMode, setBulkEditMode] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [bulkEditNodes, setBulkEditNodes] = useState<Node[]>([]);

  // Also support multiple selection indirectly via selectedIds prop if needed later (bulk)

  // Helper functions
  const updateWall = (id: string, updates: Partial<Wall>) => {
    if (updateWallProp) {
      updateWallProp(id, updates);
    } else {
      console.warn('updateWall not implemented in props');
    }
  };

  // ... (existing code)

  // Wall Selection


  const updateNote = (id: string, updates: Partial<Note>) => {
    // Note updates não estão na interface, mas vamos manter compatibilidade
    console.warn('updateNote not implemented in props');
  };

  const updateRoom = (id: string, updates: Partial<any>) => {
    // Room updates não estão na interface, mas vamos manter compatibilidade
    console.warn('updateRoom not implemented in props');
  };

  // CRITICAL: All hooks must be called before any conditional returns
  // Calculate selected objects
  const activeId = selectedId || (selectedIds && selectedIds.length === 1 ? selectedIds[0] : null);
  const selectedNode = project.nodes.find(n => n.id === activeId);
  const selectedConnection = project.connections.find(c => c.id === activeId);
  const selectedNote = project.notes.find(n => n.id === activeId);
  const selectedWall = project.walls.find(w => w.id === activeId);
  const selectedStructure = project.structures.find(s => s.id === activeId);
  const selectedInfrastructure = project.infrastructure?.find(i => i.id === activeId);
  const infrastructureCapacityInfo = selectedInfrastructure && infrastructureCapacity
    ? infrastructureCapacity.get(selectedInfrastructure.id)
    : undefined;
  const validationIssues = React.useMemo(() => validateProject(project), [project]);

  const handleFixValidationIssue = React.useCallback((issue: ValidationIssue) => {
    if (issue.fixType === 'FIX_CABLE_TYPE' && issue.affectedIds) {
      issue.affectedIds.forEach(connId => {
        const conn = project.connections.find(c => c.id === connId);
        if (conn) onUpdateConnection(connId, { type: 'coax', cableType: 'coax' });
      });
    }
    if (issue.fixType === 'DELETE_NODE' && issue.affectedIds?.[0] && onSelectIds) {
      onSelectIds([issue.affectedIds[0]]);
      deleteSelection();
    }
  }, [project.connections, onUpdateConnection, onSelectIds, deleteSelection]);

  // Auto-Fix: Initialize ports for Switches/NVRs/DVRs if missing
  useEffect(() => {
    if (selectedNode && (selectedNode.type === DeviceType.SWITCH_POE || selectedNode.type === DeviceType.NVR || selectedNode.type === DeviceType.DVR || selectedNode.type === DeviceType.SWITCH || selectedNode.type === DeviceType.ROUTER) && !selectedNode.ports) {
      const deviceDef = DEVICE_CATALOG[selectedNode.type];
      const defaultPorts = deviceDef ? (deviceDef.defaultPorts || 8) : 8;
      console.log(`Auto-fixing ports for ${selectedNode.type} (${selectedNode.id})`);
      updateNode(selectedNode.id, {
        ports: {
          total: defaultPorts,
          used: 0,
          available: defaultPorts
        }
      });
    }
  }, [selectedNode, updateNode]);

  // Bulk Edit Handlers
  const handleCategoryClick = (categoryName: string) => {
    // Encontrar todos os nós desse tipo
    const deviceType = Object.entries(DEVICE_CATALOG).find(
      ([_, device]) => device.label === categoryName
    )?.[0] as DeviceType;

    if (!deviceType) return;

    const nodesOfType = project.nodes.filter(n => n.type === deviceType);

    if (nodesOfType.length > 0) {
      setBulkEditMode(true);
      setSelectedCategory(categoryName);
      setBulkEditNodes(nodesOfType);
    }
  };

  const handleBulkApply = (changesMap: Map<string, Partial<Node>>) => {
    changesMap.forEach((changes, nodeId) => {
      updateNode(nodeId, changes);
    });

    // Feedback visual
    alert(`✅ ${changesMap.size} ${changesMap.size === 1 ? 'equipamento atualizado' : 'equipamentos atualizados'}!`);

    // Sair do modo bulk edit
    setBulkEditMode(false);
    setSelectedCategory(null);
    setBulkEditNodes([]);
  };

  const handleBulkCancel = () => {
    setBulkEditMode(false);
    setSelectedCategory(null);
    setBulkEditNodes([]);
  };


  const calculateLength = (conn: Connection): number => {
    if (conn.metadata?.length && !isNaN(parseFloat(conn.metadata.length))) return parseFloat(conn.metadata.length);
    const source = project.nodes.find(n => n.id === conn.sourceId);
    const target = project.nodes.find(n => n.id === conn.targetId);
    if (source && target) {
      const distancePx = Math.hypot(target.x - source.x, target.y - source.y);
      return parseFloat(((distancePx / PIXELS_PER_METER) * 1.2).toFixed(1)); // 20% slack
    }
    return 0;
  };

  const calculateWallLength = (wall: Wall): number => {
    const distPx = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
    return parseFloat((distPx / PIXELS_PER_METER).toFixed(1));
  };

  const calculateVoltageDrop = (node: Node) => {
    // Find connection linked to this node
    const connection = project.connections.find(c => c.targetId === node.id || c.sourceId === node.id);
    if (!connection) return null;

    // Skip calculation for Coax or Fiber
    if (connection.type === 'fiber' || connection.type === 'coax') return null;

    // Use default values for standard PoE (802.3af/at)
    const sourceVoltage = 48; // Volts (Standard PoE)
    const deviceDef = DEVICE_CATALOG[node.type];
    const powerDevice = deviceDef ? deviceDef.defaultPower : 0; // Watts
    const length = calculateLength(connection);

    // Cat6 Cable resistance roughly 0.15 Ohms/meter (loop resistance of pair)
    const cableResistancePerMeter = 0.18;

    // I = P / V (Approximation, as V drops, I increases for constant power loads, but good enough for estimate)
    const currentAmps = powerDevice / sourceVoltage;

    // V_drop = I * R * L
    const resistanceTotal = cableResistancePerMeter * length;
    const voltageDrop = currentAmps * resistanceTotal;
    const voltageAtCamera = sourceVoltage - voltageDrop;

    let status = 'OK';
    if (voltageAtCamera < 37) status = 'CRITICO';
    else if (voltageAtCamera < 42) status = 'ALERTA';

    return {
      voltage: voltageAtCamera.toFixed(1),
      drop: voltageDrop.toFixed(1),
      status,
      length: length.toFixed(0)
    };
  };

  const handleManualWallResize = (wall: Wall, newLengthStr: string) => {
    const newLengthMeters = parseFloat(newLengthStr);
    if (isNaN(newLengthMeters) || newLengthMeters <= 0) {
      // Just update metadata if invalid, so user doesn't lose input
      updateWall(wall.id, { metadata: { ...wall.metadata, length: newLengthStr } });
      return;
    }
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const angle = Math.atan2(dy, dx);
    const newLengthPx = newLengthMeters * PIXELS_PER_METER;
    const newX2 = wall.x1 + Math.cos(angle) * newLengthPx;
    const newY2 = wall.y1 + Math.sin(angle) * newLengthPx;
    updateWall(wall.id, {
      x2: newX2,
      y2: newY2,
      metadata: { ...wall.metadata, length: newLengthStr }
    });
  };


  // BULK EDIT MODE - Render BulkEditPanel
  if (bulkEditMode && bulkEditNodes.length > 0) {
    return (
      <BulkEditPanel
        selectedNodes={bulkEditNodes}
        deviceType={bulkEditNodes[0].type}
        onApply={handleBulkApply}
        onCancel={handleBulkCancel}
        availableParents={project.nodes}
        onBatchConnect={onBatchConnect}
      />
    );
  }

  // MULTI-SELECTION STATE
  if (selectedIds && selectedIds.length > 1) {
    return (
      <div className="w-80 glass-panel border-l border-slate-800/50 flex flex-col h-full text-slate-300 shadow-panel">
        <SelectionHeader title="Seleção Múltipla" sub={`${selectedIds.length} Itens Selecionados`} icon={Layers} color="purple" />
        <div className="p-6 space-y-6">
          <div className="bg-black/20 p-4 rounded-xl border border-white/5 space-y-4">
            <p className="text-xs text-slate-400">
              Você selecionou múltiplos objetos. Você pode movê-los, alterar rotação, converter tipo ou excluí-los em grupo. Para editar todos os itens de um mesmo tipo (câmeras, switches, etc.), desmarque e use o painel &quot;Status do Projeto&quot;: clique no tipo na lista de equipamentos.
            </p>
            <div className="space-y-2 pt-2 border-t border-white/5">
              <label className="text-[10px] text-slate-500 font-semibold uppercase">Rotação em Grupo</label>
              <input
                type="range"
                min="0"
                max="360"
                step="15"
                defaultValue="0"
                onChange={(e) => {
                  const angle = parseInt(e.target.value);
                  if (onBatchUpdate) {
                    onBatchUpdate(selectedIds, { rotation: angle });
                  } else {
                    selectedIds.forEach(id => {
                      updateNode(id, { rotation: angle });
                      updateStructure(id, { rotation: angle });
                      updateNote(id, { rotation: angle });
                    });
                  }
                }}
                className="w-full"
              />
              <p className="text-[9px] text-slate-600 italic">Isso definirá a mesma rotação para todos os itens.</p>
            </div>

            {/* Batch Type Conversion - Only if ALL selected items are Nodes */}
            {project.nodes.filter(n => selectedIds.includes(n.id)).length === selectedIds.length && (
              <div className="space-y-2 pt-2 border-t border-white/5">
                <div className="flex items-center gap-2">
                  <TypeIcon className="w-3.5 h-3.5 text-blue-500" />
                  <label className="text-[10px] text-slate-500 font-semibold uppercase">Conversão em Massa</label>
                </div>
                <select
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono"
                  onChange={(e) => {
                    const newType = e.target.value as DeviceType;
                    if (!newType) return;

                    if (confirm(`Tem certeza que deseja converter ${selectedIds.length} itens para "${DEVICE_CATALOG[newType]?.label || newType}"?`)) {
                      const defaultPorts = DEVICE_CATALOG[newType]?.defaultPorts;
                      // Construct update object
                      const updates: Partial<Node> = {
                        type: newType,
                        // If new type has ports, initialize them. If not, maybe clear them?
                        // For safety, let's explicit:
                        ports: defaultPorts ? {
                          total: defaultPorts,
                          used: 0,
                          available: defaultPorts
                        } : undefined
                      };

                      if (onBatchUpdate) {
                        onBatchUpdate(selectedIds, updates);
                      } else {
                        selectedIds.forEach(id => updateNode(id, updates));
                      }
                    }
                  }}
                  defaultValue=""
                >
                  <option value="" disabled>Selecione novo tipo...</option>
                  {Object.values(DEVICE_CATALOG).map(def => (
                    <option key={def.type} value={def.type}>{def.label}</option>
                  ))}
                </select>
                <p className="text-[9px] text-amber-500/80 italic">Atenção: Isso alterará o ícone e propriedades padrão.</p>
              </div>
            )}
          </div>
          <button onClick={deleteSelection} className="w-full flex items-center justify-center gap-2 bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/20 py-3 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all">
            <Trash2 className="w-3.5 h-3.5" /> Excluir Seleção ({selectedIds.length})
          </button>
        </div>
      </div>
    );
  }

  // --- SINGLE SELECTION LOGIC BELOW ---

  if (!activeId) {
    // No Selection: Project Stats
    const totalPower = project.nodes.reduce((acc, node) => acc + (DEVICE_CATALOG[node.type]?.defaultPower || 0), 0);
    const bom: Record<string, number> = {};
    const infraBom: Record<string, number> = {};

    // Safe BOM Calculation
    project.nodes.forEach(n => {
      const deviceDef = DEVICE_CATALOG[n.type];
      if (deviceDef) {
        const label = deviceDef.label || n.type;
        bom[label] = (bom[label] || 0) + 1;
      }
    });

    let totalCable = 0;
    project.connections.forEach(c => {
      const len = calculateLength(c);
      totalCable += len;
      const infraType = c.infrastructureType || 'none';
      if (infraType !== 'none') {
        const label = INFRASTRUCTURE_CATALOG[infraType] || infraType;
        infraBom[label] = (infraBom[label] || 0) + len;
      }
    });

    let totalWalls = 0; project.walls.forEach(w => totalWalls += calculateWallLength(w));

    return (
      <div className="w-80 glass-panel border-l border-slate-800/50 flex flex-col h-full text-slate-300 shadow-panel">
        <div className="p-6 border-b border-white/5 bg-black/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500 border border-blue-500/20">
              <Layout className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">Status do Projeto</h3>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">Visão Consolidada</p>
            </div>
          </div>
        </div>
        <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1">
          <div className="grid grid-cols-2 gap-3">
            <StatBox label="Nós" value={project.nodes.length} icon={Server} color="text-indigo-400" />
            <StatBox label="Metragem" value={totalWalls.toFixed(0)} unit="m" icon={BrickWall} color="text-slate-400" />
            <StatBox label="Cabeamento" value={totalCable.toFixed(0)} unit="m" icon={Cable} color="text-amber-400" />
            <StatBox label="Potência" value={totalPower} unit="W" icon={Zap} color="text-emerald-400" />
          </div>
          {project.backgroundImage && (
            <PropertySection title="Base de Imagem" icon={ImageIcon}>
              <div className="bg-black/20 p-4 rounded-xl border border-white/5 space-y-4">
                <div className="flex justify-between text-[10px] text-slate-500 font-bold">
                  <span>VISIBILIDADE</span>
                  <span className="text-blue-400 font-mono">{Math.round((project.backgroundImage.opacity || 0.5) * 100)}%</span>
                </div>
                <input type="range" min="0" max="1" step="0.1" value={project.backgroundImage.opacity} onChange={(e) => updateBackground({ opacity: parseFloat(e.target.value) })} className="w-full" />
              </div>
            </PropertySection>
          )}

          <PropertySection title="Equipamentos" icon={Box}>
            <p className="text-[10px] text-slate-500 mb-2 px-1">
              Clique em um tipo para editar todos em massa (etiquetas, configuração, conexões).
            </p>
            <div className="bg-black/20 rounded-xl border border-white/5 overflow-hidden">
              {Object.entries(bom).map(([name, count]) => (
                <div
                  key={name}
                  className="flex justify-between items-center text-xs px-4 py-3 border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors cursor-pointer group"
                  onClick={() => handleCategoryClick(name)}
                  title={`Clique para editar ${count} ${name} em massa`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-slate-300 font-medium">{name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-500 bg-slate-950 px-2 py-0.5 rounded border border-white/5">
                      {count}x
                    </span>
                    <button
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-blue-500/10 rounded"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCategoryClick(name);
                      }}
                      title="Editar em massa"
                    >
                      <Edit className="w-3 h-3 text-blue-400" />
                    </button>
                  </div>
                </div>
              ))}
              {Object.keys(bom).length === 0 && <div className="p-4 text-xs text-slate-500 italic text-center">Nenhum equipamento adicionado.</div>}
            </div>
          </PropertySection>

          <PropertySection title="Infraestrutura (Estimativa)" icon={Container}>
            <div className="bg-black/20 rounded-xl border border-white/5 overflow-hidden">
              {Object.entries(infraBom).map(([name, meters]) => (
                <div key={name} className="flex justify-between items-center text-xs px-4 py-3 border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors">
                  <span className="text-slate-300 font-medium">{name}</span>
                  <span className="font-mono text-slate-400">~{Math.ceil(meters)}m</span>
                </div>
              ))}
              {totalCable > 0 && (
                <div className="flex justify-between items-center text-xs px-4 py-3 bg-blue-500/5 border-t border-blue-500/20">
                  <span className="text-blue-300 font-bold">Cabo de Rede (Total)</span>
                  <span className="font-mono text-blue-400">~{Math.ceil(totalCable)}m</span>
                </div>
              )}
              {Object.keys(infraBom).length === 0 && totalCable === 0 && <div className="p-4 text-xs text-slate-500 italic text-center">Nenhuma infraestrutura definida.</div>}
            </div>
          </PropertySection>
        </div>
      </div>
    );
  }

  // (Moved to top of component to comply with React Hooks rules)

  // Show validation issues when nothing is selected (so user can fix before editing)
  if (validationIssues.length > 0 && !activeId) {
    return (
      <div className="w-80 glass-panel border-l border-slate-800/50 flex flex-col h-full text-slate-300 shadow-panel">
        <div className="p-5 border-b border-white/5 bg-slate-900/40">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            Alertas do Projeto ({validationIssues.length})
          </h3>
        </div>
        <div className="p-6 space-y-4 flex-1 overflow-y-auto custom-scrollbar">
          <ValidationPanel
            issues={validationIssues}
            onClose={() => {}}
            onSelectIssue={(ids: string[]) => {
              if (onSelectIds && ids.length > 0) onSelectIds(ids);
            }}
            onFixIssue={handleFixValidationIssue}
          />
        </div>
      </div>
    );
  }

  // Connection Selection
  if (selectedConnection) {
    const sourceNode = project.nodes.find(n => n.id === selectedConnection.sourceId);
    const targetNode = project.nodes.find(n => n.id === selectedConnection.targetId);

    return (
      <div className="w-80 glass-panel border-l border-slate-800/50 flex flex-col h-full text-slate-300 shadow-panel">
        <SelectionHeader title="Conexão de Rede" sub="Cabo de Dados" icon={Cable} color="amber" />
        <div className="p-6 space-y-6 flex-1 overflow-y-auto custom-scrollbar">
          <PropertySection title="Dispositivos Conectados" icon={Network}>
            <div className="space-y-3">
              <div className="bg-black/20 p-3 rounded-xl border border-white/5">
                <div className="text-[10px] text-slate-500 mb-1">Origem</div>
                <div className="text-sm font-medium text-white">{sourceNode?.label || 'Desconhecido'}</div>
                <div className="text-[10px] text-slate-600 font-mono">{sourceNode?.config.ip || 'Sem IP'}</div>
              </div>
              <div className="bg-black/20 p-3 rounded-xl border border-white/5">
                <div className="text-[10px] text-slate-500 mb-1">Destino</div>
                <div className="text-sm font-medium text-white">{targetNode?.label || 'Desconhecido'}</div>
                <div className="text-[10px] text-slate-600 font-mono">{targetNode?.config.ip || 'Sem IP'}</div>
              </div>
            </div>
          </PropertySection>

          <PropertySection title="Tipo de Cabo" icon={Cable}>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] text-slate-500 font-semibold uppercase pl-1 block mb-1">Tipo de Conexão</label>
                <select
                  value={selectedConnection.type || 'ethernet'}
                  onChange={(e) => onUpdateConnection(selectedConnection.id, { type: e.target.value as Connection['type'], cableType: e.target.value === 'coax' ? 'coax' : e.target.value === 'fiber' ? 'fiber' : 'utp' })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-mono"
                >
                  <option value="ethernet">Rede (Ethernet)</option>
                  <option value="coax">Coaxial (CFTV)</option>
                  <option value="fiber">Fibra Óptica</option>
                  <option value="wireless">Sem fio</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-500 font-semibold uppercase pl-1 block mb-1">Cabo Físico</label>
                <select
                  value={selectedConnection.cableType || 'utp'}
                  onChange={(e) => onUpdateConnection(selectedConnection.id, { cableType: e.target.value as 'utp' | 'coax' | 'fiber' })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-mono"
                >
                  <option value="utp">UTP (Cat5e/Cat6)</option>
                  <option value="coax">Coaxial (RG59/RG6)</option>
                  <option value="fiber">Fibra</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-500 font-semibold uppercase pl-1 block mb-1">Infraestrutura de Passagem</label>
                <select
                  value={selectedConnection.infrastructureType || 'none'}
                  onChange={(e) => onUpdateConnection(selectedConnection.id, { infrastructureType: e.target.value || undefined })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-mono"
                >
                  <option value="none">Nenhum / Aéreo</option>
                  {Object.entries(INFRASTRUCTURE_CATALOG).filter(([k]) => k !== 'none').map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>
              {selectedConnection.metadata?.length != null && (
                <div className="text-xs text-slate-400 pt-1 border-t border-white/5">
                  Metragem: <span className="text-white font-mono">{selectedConnection.metadata.length}m</span>
                </div>
              )}
              <div className="pt-2 border-t border-white/5">
                <StableInput
                  label="Observações"
                  value={selectedConnection.metadata?.notes ?? ''}
                  onCommit={(v) => updateConnection(selectedConnection.id, { metadata: { ...selectedConnection.metadata, notes: v || undefined } })}
                  placeholder="Ex: cabo reserva, identificação..."
                />
              </div>
            </div>
            <p className="text-[9px] text-slate-600 mt-2 px-1 italic">
              O traçado segue paredes e prefere eletrocalhas/eletrodutos quando definidos.
            </p>
            {onRecalculateMetrics && (
              <button
                type="button"
                onClick={onRecalculateMetrics}
                className="w-full mt-2 flex items-center justify-center gap-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider"
              >
                <Activity className="w-3.5 h-3.5" /> Recalcular metragens do projeto
              </button>
            )}
          </PropertySection>

          <button
            onClick={() => {
              if (onDeleteConnection) {
                onDeleteConnection(selectedConnection.id);
              } else {
                deleteSelection();
              }
            }}
            className="w-full flex items-center justify-center gap-2 bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/20 py-3 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all"
          >
            <Trash2 className="w-3.5 h-3.5" /> Desconectar
          </button>
        </div>
      </div>
    );
  }

  // Wall Selection
  if (selectedWall) {
    return (
      <div className="w-80 glass-panel border-l border-slate-800/50 flex flex-col h-full text-slate-300 shadow-panel">
        <SelectionHeader title="Parede Técnica" sub="Estrutura Arquitetônica" icon={BrickWall} color="slate" />
        <div className="p-6 space-y-6 flex-1 overflow-y-auto custom-scrollbar">
          <PropertySection title="Dimensões" icon={Ruler}>
            <StableInput
              label={`Comprimento Visual: ${calculateWallLength(selectedWall)}m`}
              value={selectedWall.metadata?.length || ''}
              onCommit={(v) => handleManualWallResize(selectedWall, v)}
              placeholder="Ajuste manual (m)"
            />
            <p className="text-[10px] text-slate-600 px-1 italic leading-tight">
              * Digite e pressione Enter para redimensionar a parede automaticamente na planta.
            </p>
            <StableInput
              label="Nome da Seção"
              value={selectedWall.metadata?.label || ''}
              onCommit={(v) => updateWall(selectedWall.id, { metadata: { ...selectedWall.metadata, label: v } })}
              placeholder="ex: Corredor Norte"
            />
          </PropertySection>

          {/* Passage Editor */}
          <div className="pt-4 border-t border-white/5">
            <PassageEditor
              wall={selectedWall}
              onUpdate={(updates) => updateWall(selectedWall.id, updates)}
            />
          </div>

          <button onClick={deleteSelection} className="w-full flex items-center justify-center gap-2 bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/20 py-3 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all mt-4">
            <Trash2 className="w-3.5 h-3.5" /> Remover
          </button>
        </div>
      </div>
    );
  }

  // Node Selection
  if (selectedNode) {
    const catalogItem = DEVICE_CATALOG[selectedNode.type];
    if (!catalogItem) return <div className="p-4 text-slate-400">Tipo de dispositivo desconhecido: {selectedNode.type}</div>;
    const voltageData = (selectedNode.type.includes('CAMERA') || selectedNode.type === 'WIFI_AP') ? calculateVoltageDrop(selectedNode) : null;

    return (
      <div className="w-80 glass-panel border-l border-slate-800/50 flex flex-col h-full text-slate-300 shadow-panel">
        <SelectionHeader title={selectedNode.label} sub={catalogItem.label} icon={renderIcon(catalogItem.icon, "w-5 h-5")} color="blue" />
        <div className="p-6 space-y-8 flex-1 overflow-y-auto custom-scrollbar">

          {/* PoE Analyzer - Technical Feature */}
          {voltageData && (
            <div className="bg-gradient-to-br from-slate-900 to-slate-950 p-4 rounded-xl border border-white/5 shadow-inner">
              <div className="flex items-center gap-2 mb-3">
                <PlugZap className="w-4 h-4 text-amber-500" />
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Análise de Energia (PoE)</h4>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400">Distância do Cabo</span>
                  <span className="text-xs font-mono font-bold text-white">{voltageData.length}m</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-400">Queda de Tensão</span>
                  <span className="text-xs font-mono text-rose-400">-{voltageData.drop}V</span>
                </div>
                <div className="h-[1px] bg-white/10 my-2"></div>
                <div className="flex justify-between items-end">
                  <span className="text-xs text-slate-400 font-semibold uppercase">Tensão na Ponta</span>
                  <div className="flex flex-col items-end">
                    <span className={`text-lg font-mono font-bold ${voltageData.status === 'OK' ? 'text-emerald-400' : voltageData.status === 'ALERTA' ? 'text-amber-400' : 'text-rose-500'}`}>
                      {voltageData.voltage}V
                    </span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${voltageData.status === 'OK' ? 'bg-emerald-500/10 text-emerald-500' : voltageData.status === 'ALERTA' ? 'bg-amber-500/10 text-amber-500' : 'bg-rose-500/10 text-rose-500'}`}>
                      {voltageData.status}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* RACK SPECIFIC CONFIGURATION */}
          {selectedNode.type === DeviceType.RACK && (
            <PropertySection title="Configuração do Rack" icon={Server}>
              <div className="space-y-4">
                <div className="flex gap-3">
                  <div className="w-1/2">
                    <label className="text-[10px] text-slate-500 font-semibold uppercase">Altura (U)</label>
                    <StableNumberInput
                      value={selectedNode.rackConfig?.totalU || 42}
                      onCommit={(v) => updateNode(selectedNode.id, { rackConfig: { ...selectedNode.rackConfig!, totalU: v } })}
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="w-1/2">
                    <label className="text-[10px] text-slate-500 font-semibold uppercase">Tipo</label>
                    <select
                      value={selectedNode.rackConfig?.type || 'FLOOR'}
                      onChange={(e) => updateNode(selectedNode.id, { rackConfig: { ...selectedNode.rackConfig!, type: e.target.value as any } })}
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
                    >
                      <option value="FLOOR">Piso</option>
                      <option value="WALL">Parede</option>
                    </select>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-1/2">
                    <label className="text-[10px] text-slate-500 font-semibold uppercase">Largura (mm)</label>
                    <StableNumberInput
                      value={selectedNode.rackConfig?.width || 600}
                      onCommit={(v) => updateNode(selectedNode.id, { rackConfig: { ...selectedNode.rackConfig!, width: v } })}
                      step={100}
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="w-1/2">
                    <label className="text-[10px] text-slate-500 font-semibold uppercase">Profundidade (mm)</label>
                    <StableNumberInput
                      value={selectedNode.rackConfig?.depth || 800}
                      onCommit={(v) => updateNode(selectedNode.id, { rackConfig: { ...selectedNode.rackConfig!, depth: v } })}
                      step={100}
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Mounted Devices List */}
                <div className="pt-2 border-t border-white/5">
                  <label className="text-[10px] text-slate-500 font-semibold uppercase mb-2 block">Equipamentos Montados</label>
                  <div className="space-y-1 max-h-40 overflow-y-auto custom-scrollbar bg-black/20 rounded p-1">
                    {project.nodes
                      .filter(n => n.rackId === selectedNode.id)
                      .sort((a, b) => (b.uPosition || 0) - (a.uPosition || 0))
                      .map(n => (
                        <div key={n.id} className="flex items-center gap-2 text-xs p-1 hover:bg-white/5 rounded">
                          <span className="font-mono text-slate-500 w-6 text-right">{n.uPosition || '-'}U</span>
                          <span className="text-slate-300 truncate flex-1">{n.label}</span>
                          <button
                            onClick={() => {
                              updateNode(n.id, { rackId: undefined, uPosition: undefined });
                            }}
                            className="text-rose-500 hover:text-rose-400 p-1"
                            title="Desmontar"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    {project.nodes.filter(n => n.rackId === selectedNode.id).length === 0 && (
                      <div className="text-[10px] text-slate-600 italic text-center py-2">Vazio</div>
                    )}
                  </div>
                </div>
              </div>
            </PropertySection>
          )}

          {/* MOUNTING TO RACK CONFIGURATION (For Non-Rack Devices) */}
          {selectedNode.type !== DeviceType.RACK && (selectedNode.type.includes('SWITCH') || selectedNode.type === 'NVR' || selectedNode.type === 'DVR' || selectedNode.type === 'SERVER' || selectedNode.type === 'ROUTER') && (
            <PropertySection title="Instalação em Rack" icon={Server}>
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase pl-1">Rack de Destino</label>
                  <select
                    value={selectedNode.rackId || ''}
                    onChange={(e) => {
                      const rawVal = e.target.value;
                      const val = rawVal === '' ? undefined : rawVal;
                      updateNode(selectedNode.id, { rackId: val, uPosition: val ? 1 : undefined });
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono"
                  >
                    <option value="">(Não montado)</option>
                    {project.nodes
                      .filter(n => n.type === DeviceType.RACK)
                      .map(rack => (
                        <option key={rack.id} value={rack.id}>{rack.label}</option>
                      ))}
                  </select>
                </div>
                {selectedNode.rackId && (
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-500 font-semibold uppercase pl-1 mb-1">
                      <span>Posição Vertical (U)</span>
                      <span className="text-blue-400">Total: {project.nodes.find(n => n.id === selectedNode.rackId)?.rackConfig?.totalU || 42}U</span>
                    </div>
                    <StableNumberInput
                      value={selectedNode.uPosition || 1}
                      onCommit={(v) => updateNode(selectedNode.id, { uPosition: v })}
                      min={1}
                      max={project.nodes.find(n => n.id === selectedNode.rackId)?.rackConfig?.totalU || 42}
                      className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </PropertySection>
          )}

          <PropertySection title="Identificação" icon={Info}>
            <StableInput label="Nome do Dispositivo" value={selectedNode.label} onCommit={(v) => updateNode(selectedNode.id, { label: v })} />
            <StableInput label="Endereço IP" value={selectedNode.config.ip || ''} onCommit={(v) => updateNode(selectedNode.id, { config: { ...selectedNode.config, ip: v } })} placeholder="192.168.1.XX" />
          </PropertySection>

          {/* Port Capacity Configuration */}
          {selectedNode.ports && (
            <PropertySection title="Capacidade de Portas" icon={Network}>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">Total de Portas</label>
                  <select
                    value={selectedNode.ports.total}
                    onChange={(e) => {
                      const newTotal = parseInt(e.target.value);
                      updateNode(selectedNode.id, {
                        ports: {
                          ...selectedNode.ports!,
                          total: newTotal,
                          available: newTotal - (selectedNode.ports?.used || 0)
                        }
                      });
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono"
                  >
                    <option value="4">4 portas</option>
                    <option value="8">8 portas</option>
                    <option value="16">16 portas</option>
                    <option value="24">24 portas</option>
                    <option value="32">32 portas (DVR)</option>
                    <option value="48">48 portas (Switch)</option>
                  </select>
                </div>

                {/* Port Usage Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[9px] text-slate-500">
                    <span>Ocupação</span>
                    <span className="font-mono font-bold">{selectedNode.ports.used}/{selectedNode.ports.total}</span>
                  </div>
                  <div className="h-2 bg-slate-900 rounded-full overflow-hidden border border-white/5">
                    <div
                      className={`h-full transition-all duration-300 ${(selectedNode.ports.used / selectedNode.ports.total) >= 1 ? 'bg-red-500' :
                        (selectedNode.ports.used / selectedNode.ports.total) >= 0.9 ? 'bg-orange-500' :
                          (selectedNode.ports.used / selectedNode.ports.total) >= 0.7 ? 'bg-yellow-500' :
                            'bg-green-500'
                        }`}
                      style={{ width: `${(selectedNode.ports.used / selectedNode.ports.total) * 100}%` }}
                    />
                  </div>
                  <p className="text-[9px] text-slate-500 mt-1">
                    {selectedNode.ports.available} porta{selectedNode.ports.available !== 1 ? 's' : ''} disponível{selectedNode.ports.available !== 1 ? 'is' : ''}
                  </p>
                </div>

                {/* Connected Devices List (Port Management) */}
                <div className="pt-3 mt-3 border-t border-white/5 space-y-2">
                  <span className="text-[10px] text-slate-500 font-semibold uppercase">Dispositivos Conectados</span>

                  {project.connections
                    .filter(c => c.sourceId === selectedNode.id || c.targetId === selectedNode.id)
                    .map((conn, idx) => {
                      const otherNodeId = conn.sourceId === selectedNode.id ? conn.targetId : conn.sourceId;
                      const otherNode = project.nodes.find(n => n.id === otherNodeId);

                      return (
                        <div key={conn.id} className="flex items-center justify-between bg-black/40 p-2 rounded border border-white/5 group">
                          <div className="flex flex-col overflow-hidden">
                            <span className="text-[11px] text-slate-300 font-medium truncate">{otherNode?.label || 'Dispositivo'}</span>
                            <span className="text-[9px] text-slate-600 font-mono truncate">{otherNode?.config?.ip || 'Sem IP'}</span>
                          </div>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onDeleteConnection) onDeleteConnection(conn.id);
                            }}
                            className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded transition-colors opacity-60 group-hover:opacity-100"
                            title="Desconectar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}

                  {project.connections.filter(c => c.sourceId === selectedNode.id || c.targetId === selectedNode.id).length === 0 && (
                    <div className="text-[10px] text-slate-600 italic py-2 text-center">
                      Nenhum dispositivo conectado
                    </div>
                  )}
                </div>
              </div>
            </PropertySection>
          )}

          <PropertySection title="Posicionamento" icon={Compass}>
            <div className="space-y-2">
              <label className="text-[10px] text-slate-500 font-semibold uppercase">Rotação (Graus)</label>
              <div className="flex items-center gap-3">
                <input type="range" min="0" max="360" step="15" value={selectedNode.rotation || 0} onChange={(e) => updateNode(selectedNode.id, { rotation: parseInt(e.target.value) })} className="w-full" />
                <StableNumberInput value={selectedNode.rotation || 0} onCommit={(v) => updateNode(selectedNode.id, { rotation: v })} />
              </div>
            </div>
          </PropertySection>
          {selectedNode.type.includes('CAMERA') && (
            <PropertySection title="Tipo de Câmera" icon={Cctv}>
              <div className="space-y-1.5">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">Converter para</label>
                <select
                  value={selectedNode.type}
                  onChange={(e) => {
                    const newType = e.target.value as DeviceType;
                    updateNode(selectedNode.id, { type: newType });
                    // Update all connections to recalculate cable type
                    const nodeConnections = project.connections.filter(c => c.sourceId === selectedNode.id || c.targetId === selectedNode.id);
                    nodeConnections.forEach(conn => {
                      const isAnalog = newType === DeviceType.CAMERA_ANALOG;
                      updateConnection(conn.id, {
                        cableType: isAnalog ? 'coax' : 'utp',
                        type: isAnalog ? 'coax' : 'ethernet'
                      });
                    });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono"
                >
                  <option value={DeviceType.CAMERA_BULLET}>Câmera IP (Bullet)</option>
                  <option value={DeviceType.CAMERA_DOME}>Câmera IP (Dome)</option>
                  <option value={DeviceType.CAMERA_PTZ}>Câmera Speed Dome (PTZ)</option>
                  <option value={DeviceType.CAMERA_ANALOG}>Câmera Analógica (CFTV)</option>
                </select>
                <p className="text-[9px] text-slate-500 mt-1 pl-1">
                  {selectedNode.type === DeviceType.CAMERA_ANALOG ? '⚡ Cabo Coaxial RG59' : '⚡ Cabo UTP Cat6 + PoE'}
                </p>
              </div>
            </PropertySection>
          )}
          {selectedNode.type.includes('CAMERA') && (
            <PropertySection title="Classificação funcional (Tipo CFTV)" icon={Layout}>
              <div className="space-y-1.5">
                <label className="text-[10px] text-slate-500 font-semibold pl-1 uppercase tracking-tighter">Tipo de CFTV</label>
                <p className="text-[9px] text-slate-500 pl-1 mb-2">Justifica o uso da câmera em relatórios e questionamentos.</p>
                <select
                  value={selectedNode.cameraConfig?.functionalType ?? ''}
                  onChange={(e) => {
                    const val = e.target.value as CameraFunctionalType | '';
                    updateNode(selectedNode.id, {
                      cameraConfig: { ...selectedNode.cameraConfig, functionalType: val || undefined }
                    });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-all font-mono"
                >
                  <option value="">— Não definido</option>
                  {(Object.entries(CAMERA_FUNCTIONAL_TYPE_LABELS) as [CameraFunctionalType, string][]).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>
            </PropertySection>
          )}
          {selectedNode.type.includes('CAMERA') && (
            <PropertySection title="Óptica & Cobertura" icon={Eye}>
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-500 font-semibold uppercase">Ângulo (FOV): {selectedNode.config.fov || 90}°</label>
                  <input type="range" min="15" max="180" step="5" value={selectedNode.config.fov || 90} onChange={(e) => updateNode(selectedNode.id, { config: { ...selectedNode.config, fov: parseInt(e.target.value) } })} className="w-full accent-emerald-500" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-500 font-semibold uppercase">Alcance Visual: {selectedNode.config.range || 150}m</label>
                  <input type="range" min="50" max="500" step="10" value={selectedNode.config.range || 150} onChange={(e) => updateNode(selectedNode.id, { config: { ...selectedNode.config, range: parseInt(e.target.value) } })} className="w-full accent-emerald-500" />
                </div>
              </div>
            </PropertySection>
          )}
          <button onClick={deleteSelection} className="w-full flex items-center justify-center gap-2 bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/20 py-3 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all">
            <Trash2 className="w-3.5 h-3.5" /> Remover
          </button>
        </div>
      </div>
    );
  }



  // Structure Selection
  if (selectedStructure) {
    const label = selectedStructure.type === 'DOOR' ? 'Porta' : selectedStructure.type === 'WINDOW' ? 'Janela' : 'Estrutura';
    return (
      <div className="w-80 glass-panel border-l border-slate-800/50 flex flex-col h-full text-slate-300 shadow-panel">
        <SelectionHeader title={label} sub="Estrutura" icon={selectedStructure.type === 'DOOR' ? DoorOpen : ImageIcon} color="slate" />
        <div className="p-6 space-y-6">
          <PropertySection title="Posicionamento" icon={Compass}>
            <div className="space-y-2">
              <label className="text-[10px] text-slate-500 font-semibold uppercase">Rotação (Graus)</label>
              <div className="flex items-center gap-3">
                <input type="range" min="0" max="360" step="15" value={selectedStructure.rotation || 0} onChange={(e) => updateStructure(selectedStructure.id, { rotation: parseInt(e.target.value) })} className="w-full" />
                <StableNumberInput value={selectedStructure.rotation || 0} onCommit={(v) => updateStructure(selectedStructure.id, { rotation: v })} />
              </div>
            </div>
          </PropertySection>
          <button onClick={deleteSelection} className="w-full flex items-center justify-center gap-2 bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/20 py-3 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all">
            <Trash2 className="w-3.5 h-3.5" /> Remover
          </button>
        </div>
      </div>
    );
  }

  // Infrastructure Selection
  if (selectedInfrastructure && updateInfrastructure) {
    const spec = INFRASTRUCTURE_SPECS[selectedInfrastructure.type];
    const lengthM = calculateInfrastructureLength(selectedInfrastructure);
    const unitLength = spec?.unitLength || 3.0;
    const unitLabel = spec?.unitLabel || 'unidades';
    const unitsNeeded = calculateUnitsNeeded(lengthM, unitLength);
    const utilization = infrastructureCapacityInfo?.utilizationPercent || 0;
    const isFull = infrastructureCapacityInfo?.isFull || false;
    const isNearCapacity = infrastructureCapacityInfo?.isNearCapacity || false;

    return (
      <div className="w-80 glass-panel border-l border-slate-800/50 flex flex-col h-full text-slate-300 shadow-panel">
        <SelectionHeader
          title={spec?.label || 'Infraestrutura'}
          sub={`${lengthM}m • ${selectedInfrastructure.type}`}
          icon={UtilityPole}
          color="amber"
        />
        <div className="p-6 space-y-6 flex-1 overflow-y-auto custom-scrollbar">
          {/* Capacity Status */}
          {infrastructureCapacityInfo && (
            <div className={`p-4 rounded-xl border ${isFull
              ? 'bg-red-500/10 border-red-500/30'
              : isNearCapacity
                ? 'bg-amber-500/10 border-amber-500/30'
                : 'bg-emerald-500/10 border-emerald-500/30'
              }`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  {isFull ? (
                    <AlertTriangle className="w-4 h-4 text-red-500" />
                  ) : isNearCapacity ? (
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  )}
                  <h4 className="text-xs font-bold text-slate-300 uppercase">Capacidade</h4>
                </div>
                <span className={`text-xs font-bold ${isFull ? 'text-red-400' : isNearCapacity ? 'text-amber-400' : 'text-emerald-400'
                  }`}>
                  {infrastructureCapacityInfo.usedCapacity}/{infrastructureCapacityInfo.totalCapacity}
                </span>
              </div>
              <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden">
                <div
                  className={`h-full transition-all ${isFull ? 'bg-red-500' : isNearCapacity ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  style={{ width: `${Math.min(utilization, 100)}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-2">
                {isFull
                  ? '⚠️ Capacidade esgotada - adicione mais infraestrutura'
                  : isNearCapacity
                    ? '⚠️ Próximo da capacidade máxima'
                    : '✓ Capacidade disponível'}
              </p>
            </div>
          )}

          <PropertySection title="Tipo e Dimensões" icon={Ruler}>
            <div className="space-y-3">
              <div>
                <label className="text-[10px] text-slate-500 font-semibold uppercase pl-1">Tipo de Infraestrutura</label>
                <select
                  value={selectedInfrastructure.type}
                  onChange={(e) => updateInfrastructure(selectedInfrastructure.id, {
                    type: e.target.value as InfrastructureType,
                    capacity: INFRASTRUCTURE_SPECS[e.target.value as InfrastructureType]?.defaultCapacity || selectedInfrastructure.capacity
                  })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 transition-all"
                >
                  {Object.entries(INFRASTRUCTURE_SPECS).map(([key, value]) => (
                    <option key={key} value={key}>{value.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase">Largura (cm)</label>
                  <StableNumberInput
                    value={selectedInfrastructure.width}
                    onCommit={(v) => updateInfrastructure(selectedInfrastructure.id, { width: v })}
                    min={5}
                    max={100}
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase">Capacidade (cabos)</label>
                  <StableNumberInput
                    value={selectedInfrastructure.capacity}
                    onCommit={(v) => updateInfrastructure(selectedInfrastructure.id, { capacity: v })}
                    min={1}
                    max={500}
                  />
                </div>
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-slate-500 font-semibold uppercase">Comprimento Total</span>
                  <span className="text-xs font-bold text-white">{lengthM.toFixed(2)}m</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-slate-500 font-semibold uppercase">Unidades Necessárias</span>
                  <span className="text-xs font-bold text-emerald-400">
                    {unitsNeeded}x {unitLabel}
                  </span>
                </div>
                <p className="text-[9px] text-slate-600 italic pt-1">
                  * Cada unidade tem {unitLength}m. Total: {lengthM.toFixed(2)}m ÷ {unitLength}m = {unitsNeeded} unidades
                </p>
              </div>
            </div>
          </PropertySection>

          <PropertySection title="Metadados" icon={Info}>
            <div className="space-y-3">
              <StableInput
                label="Rótulo/Identificação"
                value={selectedInfrastructure.metadata?.label || ''}
                onCommit={(v) => updateInfrastructure(selectedInfrastructure.id, {
                  metadata: { ...selectedInfrastructure.metadata, label: v }
                })}
                placeholder="ex: Eletroduto Principal"
              />
              <StableInput
                label="Material"
                value={selectedInfrastructure.metadata?.material || ''}
                onCommit={(v) => updateInfrastructure(selectedInfrastructure.id, {
                  metadata: { ...selectedInfrastructure.metadata, material: v }
                })}
                placeholder="ex: PVC, Galvanizado"
              />
            </div>
          </PropertySection>

          {infrastructureCapacityInfo && infrastructureCapacityInfo.cables.length > 0 && (
            <PropertySection title="Cabos Utilizando" icon={Cable}>
              <div className="space-y-2">
                <p className="text-xs text-slate-400">
                  {infrastructureCapacityInfo.cables.length} cabo(s) utilizando esta infraestrutura
                </p>
                <div className="max-h-32 overflow-y-auto custom-scrollbar space-y-1">
                  {infrastructureCapacityInfo.cables.map(cableId => {
                    const cable = project.connections.find(c => c.id === cableId);
                    if (!cable) return null;
                    const source = project.nodes.find(n => n.id === cable.sourceId);
                    const target = project.nodes.find(n => n.id === cable.targetId);
                    return (
                      <div key={cableId} className="text-[10px] text-slate-500 bg-slate-900/50 p-2 rounded">
                        {source?.label || 'N/A'} → {target?.label || 'N/A'}
                      </div>
                    );
                  })}
                </div>
              </div>
            </PropertySection>
          )}

          <button
            onClick={deleteSelection}
            className="w-full flex items-center justify-center gap-2 bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/20 py-3 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all mt-4"
          >
            <Trash2 className="w-3.5 h-3.5" /> Remover Infraestrutura
          </button>
        </div>
      </div>
    );
  }

  // Note Selection
  if (selectedNote) {
    const isZone = selectedNote.style === 'zone';
    return (
      <div className="w-80 glass-panel border-l border-slate-800/50 flex flex-col h-full text-slate-300 shadow-panel">
        <SelectionHeader
          title={isZone ? "Área Livre" : "Texto"}
          sub={isZone ? "Demarcação de Zona" : "Rótulo Simples"}
          icon={isZone ? SquareDashed : TypeIcon}
          color={isZone ? "emerald" : "blue"}
        />
        <div className="p-6 space-y-6">
          <PropertySection title="Conteúdo" icon={Type}>
            <StableInput value={selectedNote.text} onCommit={(v) => updateNote(selectedNote.id, { text: v })} placeholder="Nome da área" />
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => updateNote(selectedNote.id, { style: 'text' })}
                className={`flex-1 py-1.5 text-xs rounded border ${!isZone ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'}`}
              >Texto</button>
              <button
                onClick={() => updateNote(selectedNote.id, { style: 'zone', width: 200, height: 150 })}
                className={`flex-1 py-1.5 text-xs rounded border ${isZone ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'}`}
              >Zona</button>
            </div>
          </PropertySection>

          {isZone && (
            <PropertySection title="Dimensões da Zona" icon={Scaling}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase">Largura</label>
                  <StableNumberInput value={selectedNote.width || 200} onCommit={(v) => updateNote(selectedNote.id, { width: v })} className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white" />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold uppercase">Altura</label>
                  <StableNumberInput value={selectedNote.height || 150} onCommit={(v) => updateNote(selectedNote.id, { height: v })} className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white" />
                </div>
              </div>
            </PropertySection>
          )}

          <PropertySection title="Estilo" icon={Palette}>
            <div className="space-y-2">
              <label className="text-[10px] text-slate-500 font-semibold uppercase">Tamanho da Fonte (px)</label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="12"
                  max="200"
                  value={selectedNote.fontSize || 16}
                  onChange={(e) => updateNote(selectedNote.id, { fontSize: parseInt(e.target.value) })}
                  className="flex-1"
                />
                <StableNumberInput value={selectedNote.fontSize || 16} onCommit={(v) => updateNote(selectedNote.id, { fontSize: v })} />
              </div>
            </div>
            <div className="space-y-2 pt-2">
              <label className="text-[10px] text-slate-500 font-semibold uppercase">Rotação (Graus)</label>
              <div className="flex items-center gap-3">
                <input type="range" min="0" max="360" step="15" value={selectedNote.rotation || 0} onChange={(e) => updateNote(selectedNote.id, { rotation: parseInt(e.target.value) })} className="w-full" />
                <StableNumberInput value={selectedNote.rotation || 0} onCommit={(v) => updateNote(selectedNote.id, { rotation: v })} />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              {['#94a3b8', '#3b82f6', '#10b981', '#f59e0b', '#ef4444'].map(color => (
                <button key={color} onClick={() => updateNote(selectedNote.id, { color })} className={`w-6 h-6 rounded-full border-2 transition-all ${selectedNote.color === color ? 'border-white scale-110' : 'border-transparent'}`} style={{ backgroundColor: color }} />
              ))}
            </div>
          </PropertySection>
          <button onClick={deleteSelection} className="w-full flex items-center justify-center gap-2 bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/20 py-3 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all">
            <Trash2 className="w-3.5 h-3.5" /> Remover
          </button>
        </div>
      </div>
    );
  }

  // Room Properties
  const selectedRoom = project.rooms?.find(r => selectedIds?.includes(r.id));
  if (selectedRoom && updateRoom) {
    return (
      <div className="w-80 border-l border-slate-800 bg-slate-900/50 flex flex-col h-full animate-in slide-in-from-right-4">
        <SelectionHeader title="Ambiente" sub={selectedRoom.id.slice(0, 8)} icon={Box} color="emerald" />
        <div className="p-4 space-y-6 overflow-y-auto flex-1 custom-scrollbar">

          <PropertySection title="Identificação" icon={Type}>
            <div className="space-y-3">
              <StableInput
                label="Nome do Ambiente"
                value={selectedRoom.label}
                onCommit={(v) => updateRoom(selectedRoom.id, { label: v })}
                placeholder="Ex: Sala de Reunião"
              />
              <div>
                <label className="text-[10px] text-slate-500 font-semibold uppercase pl-1">Tipo de Ambiente</label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {[
                    { id: 'room', label: 'Sala/Quarto', color: '#10b981' },
                    { id: 'corridor', label: 'Corredor', color: '#3b82f6' },
                    { id: 'outdoor', label: 'Área Externa', color: '#f59e0b' },
                    { id: 'service', label: 'Serviço', color: '#64748b' }
                  ].map(type => (
                    <button
                      key={type.id}
                      onClick={() => updateRoom(selectedRoom.id, { type: type.id, color: type.color })} // Auto-update color
                      className={`
                        p-2 rounded-lg text-xs font-bold transition-all border
                        ${selectedRoom.type === type.id
                          ? `bg-[${type.color}]/20 border-[${type.color}] text-[${type.color}] shadow-[0_0_10px_${type.color}20]`
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-900 hover:text-slate-200'}
                      `}
                    >
                      {type.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </PropertySection>

          <PropertySection title="Dimensões e Ajuste" icon={Scaling}>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <StableInput
                  label="Largura (m)"
                  value={(selectedRoom.bounds.width / PIXELS_PER_METER).toFixed(2)}
                  onCommit={(v) => {
                    const w = parseFloat(v);
                    if (!isNaN(w) && w > 0) {
                      const widthPx = w * PIXELS_PER_METER;
                      updateRoom(selectedRoom.id, {
                        manual: true,
                        bounds: { ...selectedRoom.bounds, width: widthPx, maxX: selectedRoom.bounds.minX + widthPx },
                        area: (widthPx * selectedRoom.bounds.height) / (PIXELS_PER_METER * PIXELS_PER_METER)
                      });
                    }
                  }}
                />
                <StableInput
                  label="Altura (m)"
                  value={(selectedRoom.bounds.height / PIXELS_PER_METER).toFixed(2)}
                  onCommit={(v) => {
                    const h = parseFloat(v);
                    if (!isNaN(h) && h > 0) {
                      const heightPx = h * PIXELS_PER_METER;
                      updateRoom(selectedRoom.id, {
                        manual: true,
                        bounds: { ...selectedRoom.bounds, height: heightPx, maxY: selectedRoom.bounds.minY + heightPx },
                        area: (selectedRoom.bounds.width * heightPx) / (PIXELS_PER_METER * PIXELS_PER_METER)
                      });
                    }
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <StableInput
                  label="Posição X"
                  value={(selectedRoom.bounds.minX).toFixed(0)}
                  onCommit={(v) => {
                    const x = parseFloat(v);
                    if (!isNaN(x)) {
                      const width = selectedRoom.bounds.width;
                      updateRoom(selectedRoom.id, {
                        manual: true,
                        bounds: { ...selectedRoom.bounds, minX: x, maxX: x + width }
                      });
                    }
                  }}
                />
                <StableInput
                  label="Posição Y"
                  value={(selectedRoom.bounds.minY).toFixed(0)}
                  onCommit={(v) => {
                    const y = parseFloat(v);
                    if (!isNaN(y)) {
                      const height = selectedRoom.bounds.height;
                      updateRoom(selectedRoom.id, {
                        manual: true,
                        bounds: { ...selectedRoom.bounds, minY: y, maxY: y + height }
                      });
                    }
                  }}
                />
              </div>
              {selectedRoom.manual && (
                <div className="text-[10px] text-amber-500 font-bold bg-amber-500/10 p-2 rounded border border-amber-500/20 text-center">
                  ⚠️ Modo Manual Ativo
                </div>
              )}
            </div>
          </PropertySection>

          <PropertySection title="Aparência" icon={Palette}>
            <div className="flex gap-2">
              {['#10b981', '#3b82f6', '#f59e0b', '#64748b', '#ef4444', '#8b5cf6'].map(color => (
                <button
                  key={color}
                  onClick={() => updateRoom(selectedRoom.id, { color })}
                  className={`w-8 h-8 rounded-full border-2 transition-all ${selectedRoom.color === color ? 'border-white scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </PropertySection>

          <button
            onClick={() => {
              if (window.confirm(`Excluir "${selectedRoom.label}"?`)) {
                deleteSelection();
              }
            }}
            className="w-full flex items-center justify-center gap-2 bg-rose-500/5 hover:bg-rose-500/10 text-rose-500 border border-rose-500/20 py-3 rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all"
          >
            <Trash2 className="w-3.5 h-3.5" /> Excluir Ambiente
          </button>
        </div>
      </div>
    );
  }

  // No selection? Show Project Settings
  if (!activeId && !bulkEditMode) {
    return (
      <div className="h-full flex flex-col bg-slate-900 border-l border-white/5 overflow-y-auto w-80">
        <SelectionHeader
          title="Projeto"
          sub="Configurações Gerais"
          icon={Layout}
          color="blue"
        />

        <div className="p-4 space-y-4">
          {/* Background Settings */}
          <PropertySection title="Planta Baixa" icon={ImageIcon}>
            <div className="space-y-4">
              {project.backgroundImage ? (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Opacidade</span>
                    <span>{Math.round((project.backgroundImage.opacity || 0.5) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={project.backgroundImage.opacity || 0.5}
                    onChange={(e) => updateBackground({ opacity: parseFloat(e.target.value) })}
                    className="w-full accent-blue-500 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                  />
                  <div className="relative aspect-video rounded-lg overflow-hidden border border-slate-800 bg-slate-950/50">
                    <img
                      src={project.backgroundImage.url || project.backgroundImage.data || ''}
                      alt="Background"
                      className="w-full h-full object-contain opacity-75"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-center p-6 border border-dashed border-slate-800 rounded-lg text-slate-500 text-xs">
                  <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  Nenhuma planta carregada
                </div>
              )}
            </div>
          </PropertySection>

          {/* Validation Status */}
          {validationIssues.length > 0 && (
            <ValidationPanel
              issues={validationIssues}
              onClose={() => {}}
              onSelectIssue={(ids: string[]) => {
                if (onSelectIds && ids.length > 0) onSelectIds(ids);
              }}
              onFixIssue={handleFixValidationIssue}
            />
          )}

          {/* Room Detection */}
          <PropertySection title="Ambientes" icon={SquareDashed}>
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 mb-2">
                <div className="bg-slate-800/50 p-2 rounded">
                  <div className="font-bold text-slate-200">{project.rooms.length}</div>
                  <div>Detectados</div>
                </div>
                <div className="bg-slate-800/50 p-2 rounded">
                  <div className="font-bold text-slate-200">
                    {project.rooms.reduce((acc, r) => acc + (r.area || 0), 0).toFixed(1)}m²
                  </div>
                  <div>Área Total</div>
                </div>
              </div>
              <button
                onClick={onAutoDetectRooms}
                className="w-full flex items-center justify-center gap-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 border border-emerald-500/20 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all"
              >
                <Activity className="w-4 h-4" /> Detectar Salas
              </button>
            </div>
          </PropertySection>
        </div>
      </div>
    );
  }

  return null;
};

export default PropertiesPanel;
