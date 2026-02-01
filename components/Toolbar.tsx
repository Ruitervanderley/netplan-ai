
import React, { useRef, useState } from 'react';
import { DEVICE_CATALOG, renderIcon, INFRA_TOOLS, INFRASTRUCTURE_SPECS } from '../constants';
import { ENVIRONMENT_TEMPLATES } from '../constants/environmentTemplates';
import { DeviceType, StructureType, InfrastructureType } from '../types';
import {
  MousePointer2, Cable, ImagePlus, BrickWall, DoorOpen, Square,
  Download, Upload, Camera, ChevronDown, ChevronRight, Settings2,
  LayoutGrid, Cpu, ShieldCheck, Wand2, BoxSelect, FileText,
  Undo2, Redo2, FolderOpen, Save, Layers, HardHat, Scan, Trash2,
  Maximize2, Presentation, Building2, Server as ServerIcon, Store, Home,
  Eye, EyeOff, LayoutTemplate, HelpCircle
} from 'lucide-react';


interface ToolbarProps {
  onSelectType: (type: DeviceType) => void;
  activeType: DeviceType | null;
  mode: 'SELECT' | 'CONNECT' | 'ADD' | 'DRAW_WALL' | 'ADD_NOTE' | 'ADD_STRUCTURE' | 'ASSIGN_INFRA' | 'DETECT_ROOM' | 'DRAW_INFRA' | 'ADD_PASSAGE';
  setMode: (mode: 'SELECT' | 'CONNECT' | 'ADD' | 'DRAW_WALL' | 'ADD_NOTE' | 'ADD_STRUCTURE' | 'ASSIGN_INFRA' | 'DETECT_ROOM' | 'DRAW_INFRA' | 'ADD_PASSAGE') => void;
  onSelectStructureType: (type: StructureType) => void;
  activeStructureType: StructureType | null;
  onSelectDrawInfra: (type: InfrastructureType) => void; // NEW
  activeDrawInfraType?: InfrastructureType | null; // NEW
  onSelectInfraType: (type: string) => void;
  activeInfraType: string | null;
  onClear: () => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDownloadJSON: () => void;
  onLoadJSON: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenExport: () => void;
  onQuickExportPNG: () => void;
  onExportPDF: () => void;
  onAutoLayout: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  backgroundImageOpacity?: number;
  onUpdateBackgroundOpacity: (opacity: number) => void;
  onDetectRooms?: () => void;
  onRecalculateWallMounts?: () => void;
  viewMode?: 'normal' | 'compact' | 'micro';
  onToggleViewMode?: () => void;
  onInsertTemplate?: (templateId: string) => void;
  onValidate?: () => void;
  validationCount?: number;
  onExportBOMText?: () => void;
  onExportBOMCSV?: () => void;
  onExportListaCompraCSV?: () => void;
  onOpenMaterialsReport?: () => void;
  onOpenPointsSchedule?: () => void;
  onOpenTechnicalMemorial?: () => void; // NEW
  onShowHelp?: () => void;
  layerVisibility?: {
    nodes: boolean;
    connections: boolean;
    structures: boolean;
    walls: boolean;
    rooms: boolean;
    notes: boolean;
    infrastructure: boolean;
  };
  onToggleLayer?: (layer: 'nodes' | 'connections' | 'structures' | 'walls' | 'rooms' | 'notes' | 'infrastructure') => void;
}

// --- Internal Components for Consistency ---

const ToolbarSection: React.FC<{
  id: string;
  label: string;
  icon?: React.ElementType;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ id, label, icon: Icon, expanded, onToggle, children }) => (
  <div className="border-b border-white/5 last:border-0">
    <button
      onClick={onToggle}
      className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-all group"
    >
      <div className="flex items-center gap-2">
        {Icon && <Icon className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-400 transition-colors" />}
        <span className="text-[10px] font-bold text-slate-400 group-hover:text-slate-200 uppercase tracking-widest font-sans">{label}</span>
      </div>
      {expanded ? <ChevronDown className="w-3 h-3 text-slate-600 group-hover:text-slate-400" /> : <ChevronRight className="w-3 h-3 text-slate-600 group-hover:text-slate-400" />}
    </button>
    {expanded && <div className="px-3 pb-3 space-y-1 bg-black/20 animate-in slide-in-from-top-1 duration-200 shadow-inner">{children}</div>}
  </div>
);

const ToolbarItem: React.FC<{
  active?: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  subLabel?: string;
  disabled?: boolean;
  color?: string;
  title?: string;
}> = ({ active, onClick, icon, label, subLabel, disabled, color = 'blue', title }) => {
  const activeClass = `bg-gradient-to-r from-${color}-500/20 to-${color}-600/10 text-white border-${color}-500/50 shadow-[0_0_15px_-3px_rgba(59,130,246,0.15)] backdrop-blur-sm`;
  const inactiveClass = `bg-transparent text-slate-400 border-transparent hover:bg-white/5 hover:text-slate-200 hover:border-white/10`;

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all text-xs group select-none ${active ? activeClass : inactiveClass
        } ${disabled ? 'opacity-30 cursor-not-allowed grayscale' : 'cursor-pointer'}`}
    >
      <div className={`${active ? 'text-white drop-shadow-glow' : 'text-slate-500 group-hover:text-white'} transition-colors scale-90`}>
        {icon}
      </div>
      <div className="flex-1 text-left min-w-0">
        <div className="font-semibold truncate tracking-tight text-xs leading-none mb-0.5">{label}</div>
        {subLabel && (
          <div className={`text-[9px] truncate ${active ? 'text-white/60' : 'text-slate-600 group-hover:text-slate-500'}`}>{subLabel}</div>
        )}
      </div>
    </button>
  );
};

const Toolbar: React.FC<ToolbarProps> = ({
  onSelectType, activeType, mode, setMode,
  onImageUpload, onSelectStructureType, activeStructureType, onSelectInfraType, activeInfraType,
  onSelectDrawInfra, activeDrawInfraType,
  onDownloadJSON, onLoadJSON, onOpenExport, onQuickExportPNG, onExportPDF, onAutoLayout,
  onUndo, onRedo, canUndo, canRedo, backgroundImageOpacity, onUpdateBackgroundOpacity,
  onDetectRooms, onRecalculateWallMounts, onClear,
  viewMode, onToggleViewMode, onInsertTemplate, onValidate, validationCount = 0,
  onExportBOMText, onExportBOMCSV, onExportListaCompraCSV, onOpenMaterialsReport,
  onOpenPointsSchedule, onOpenTechnicalMemorial,
  onShowHelp, layerVisibility, onToggleLayer
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    project: true,
    tools: true,
    templates: false, // NEW
    infra_layer: true,
    architecture: true,
    cameras: false,
    network: false,
    infrastructure: true,
    civil_infra: true, // NEW
    layers: true, // NEW
    reports: true, // NEW
  });

  const toggleSection = (id: string) => {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const DEVICE_GROUPS = [
    { id: 'cameras', title: 'Monitoramento', icon: ShieldCheck, types: [DeviceType.CAMERA_BULLET, DeviceType.CAMERA_DOME, DeviceType.CAMERA_PTZ, DeviceType.CAMERA_ANALOG] },
    { id: 'network', title: 'Infra de Rede', icon: LayoutGrid, types: [DeviceType.SWITCH_POE, DeviceType.ROUTER, DeviceType.WIFI_AP] },
    { id: 'infrastructure', title: 'Core & Storage', icon: Cpu, types: [DeviceType.RACK, DeviceType.NVR, DeviceType.SERVER, DeviceType.WORKSTATION, DeviceType.PRINTER] }
  ];

  return (
    // Add to props in ToolbarProps interface if not exists (checked separately) or just use standard React.FC props if defined there
    // But best to check ToolbarProps first. Assuming I need to add it or just wrap.
    // Let's modify the div to accept a className or just change to w-full and control in parent.
    // Strategy: Change 'w-72' to 'w-full' and let parent control width.
    // Floating Dock Style
    <div className="w-72 h-[calc(100vh-2rem)] m-4 flex flex-col overflow-hidden select-none z-10 relative shadow-2xl rounded-2xl border border-white/5 bg-slate-950/80 backdrop-blur-xl transition-all duration-300">
      <div className="absolute inset-0 bg-gradient-to-b from-slate-800/20 to-transparent pointer-events-none"></div>

      {/* Brand Header */}
      <div className="p-5 border-b border-white/5 bg-gradient-to-r from-blue-500/10 to-transparent shrink-0">
        <h2 className="text-xl font-bold text-white flex items-center gap-3 tracking-tight">
          <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400 shadow-[0_0_15px_-3px_rgba(59,130,246,0.3)]">
            <Settings2 className="w-4 h-4" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-white font-bold tracking-tight">NetPlan<span className="text-blue-400">AI</span></span>
            <span className="text-[8px] text-slate-500 mt-1 font-mono uppercase tracking-widest">Architect View</span>
          </div>
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">

        {/* Section: Project / Arquivo */}
        <ToolbarSection id="project" label="Projeto" icon={FolderOpen} expanded={expanded.project} onToggle={() => toggleSection('project')}>
          <div className="grid grid-cols-2 gap-1 mb-1">
            <ToolbarItem onClick={onUndo} disabled={!canUndo} icon={<Undo2 className="w-4 h-4" />} label="Desfazer" title="Desfazer última ação (Ctrl+Z)" />
            <ToolbarItem onClick={onRedo} disabled={!canRedo} icon={<Redo2 className="w-4 h-4" />} label="Refazer" title="Refazer ação (Ctrl+Y)" />
          </div>
          <ToolbarItem onClick={onDownloadJSON} icon={<Save className="w-4 h-4" />} label="Salvar Projeto" subLabel=".json" />
          <ToolbarItem onClick={() => jsonInputRef.current?.click()} icon={<FolderOpen className="w-4 h-4" />} label="Abrir Projeto" subLabel=".json" />
          <input type="file" ref={jsonInputRef} onChange={onLoadJSON} accept=".json" className="hidden" />

          <ToolbarItem onClick={() => jsonInputRef.current?.click()} icon={<FolderOpen className="w-4 h-4" />} label="Carregar" subLabel="Abrir projeto" color="blue" />
          <ToolbarItem onClick={onOpenExport} icon={<Download className="w-4 h-4" />} label="Exportar" subLabel="PNG/PDF" color="green" />
          {onOpenMaterialsReport && (
            <ToolbarItem
              onClick={onOpenMaterialsReport}
              icon={<FileText className="w-4 h-4" />}
              label="B.O.M / Materiais"
              subLabel="Relatório Quantitativo"
              color="amber"
            />
          )}
          {onOpenPointsSchedule && (
            <ToolbarItem
              onClick={onOpenPointsSchedule}
              icon={<LayoutTemplate className="w-4 h-4" />}
              label="Quadro de Pontos"
              subLabel="Schedule Connection"
              color="cyan"
            />
          )}
          {onOpenTechnicalMemorial && (
            <ToolbarItem
              onClick={onOpenTechnicalMemorial}
              icon={<FileText className="w-4 h-4" />}
              label="Memorial Descritivo"
              subLabel="Texto Técnico"
              color="purple"
            />
          )}
          <ToolbarItem onClick={onQuickExportPNG} icon={<ImagePlus className="w-4 h-4" />} label="Baixar Imagem" subLabel="PNG Alta Resolução" color="emerald" />

          <div className="border-t border-white/5 my-2" />
          <ToolbarItem onClick={onClear} icon={<Trash2 className="w-4 h-4" />} label="Limpar Projeto" subLabel="Resetar tudo" color="red" title="Limpar projeto salvo e reiniciar" />
        </ToolbarSection>

        {/* Section: Ferramentas */}
        <ToolbarSection id="tools" label="Ferramentas" icon={Settings2} expanded={expanded.tools} onToggle={() => toggleSection('tools')}>
          <ToolbarItem
            active={mode === 'SELECT'}
            onClick={() => setMode('SELECT')}
            icon={<MousePointer2 className="w-4 h-4" />}
            label="Navegar & Editar"
          />
          <ToolbarItem
            active={mode === 'CONNECT'}
            onClick={() => setMode('CONNECT')}
            icon={<Cable className="w-4 h-4" />}
            label="Conectar Cabos"
            subLabel="Ethernet / Fibra"
          />
          <ToolbarItem
            onClick={onAutoLayout}
            icon={<Wand2 className="w-4 h-4" />}
            label="Layout Automático"
            subLabel="Organizar nós"
          />
          <ToolbarItem
            active={mode === 'DETECT_ROOM'}
            onClick={() => setMode('DETECT_ROOM')}
            icon={<BoxSelect className="w-4 h-4" />}
            label="Detectar Área (Manual)"
            subLabel="Clique em um ponto fechado"
          />
          <ToolbarItem
            onClick={onDetectRooms || (() => { })}
            icon={<Scan className="w-4 h-4" />}
            label="Auto-Detectar Áreas"
            subLabel="Identificar todas as salas"
            color="indigo"
          />
          <ToolbarItem
            onClick={onRecalculateWallMounts || (() => { })}
            icon={<HardHat className="w-4 h-4" />}
            label="Recalcular Câmeras"
            subLabel="Atualizar paredes"
            color="amber"
          />
          <ToolbarItem
            onClick={onToggleViewMode || (() => { })}
            icon={<Maximize2 className="w-4 h-4" />}
            label={`Densidade: ${viewMode === 'normal' ? 'Normal' : viewMode === 'compact' ? 'Compacto' : 'Micro'}`}
            subLabel="Ajustar tamanho dos ícones"
            color="purple"
          />
          <ToolbarItem
            onClick={onValidate || (() => { })}
            icon={
              <div className="relative">
                <Scan className="w-4 h-4" />
                {validationCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full text-[8px] flex items-center justify-center text-white font-bold">
                    {validationCount}
                  </span>
                )}
              </div>
            }
            label="Validar Projeto"
            subLabel={validationCount > 0 ? `${validationCount} problema(s)` : "Verificar erros"}
            color="green"
          />
          {onShowHelp && (
            <ToolbarItem
              onClick={onShowHelp}
              icon={<HelpCircle className="w-4 h-4" />}
              label="Ajuda"
              subLabel="Atalhos (F1)"
              title="Atalhos de teclado (F1 ou ?)"
            />
          )}
        </ToolbarSection>

        {/* Section: Templates */}
        <ToolbarSection id="templates" label="Templates" icon={Layers} expanded={expanded.templates} onToggle={() => toggleSection('templates')}>
          <div className="space-y-1">
            {ENVIRONMENT_TEMPLATES.map(template => {
              const IconComponent = template.icon === 'Presentation' ? Presentation :
                template.icon === 'Building2' ? Building2 :
                  template.icon === 'Server' ? ServerIcon :
                    template.icon === 'Store' ? Store :
                      template.icon === 'Home' ? Home : Layers;

              return (
                <ToolbarItem
                  key={template.id}
                  onClick={() => {
                    if (onInsertTemplate) {
                      onInsertTemplate(template.id);
                      setMode('SELECT'); // Switch to select mode for placement
                    }
                  }}
                  icon={<IconComponent className="w-4 h-4" />}
                  label={template.name}
                  subLabel={template.description}
                  color="emerald"
                />
              );
            })}
          </div>
        </ToolbarSection>

        <ToolbarSection id="reports" label="Documentação" icon={FileText} expanded={expanded.reports} onToggle={() => toggleSection('reports')}>
          <ToolbarItem
            onClick={onOpenPointsSchedule || (() => { })}
            icon={<LayoutGrid className="w-4 h-4" />}
            label="Quadro de Pontos"
            subLabel="Lista de conexões"
            color="blue"
          />
          <ToolbarItem
            onClick={onOpenTechnicalMemorial || (() => { })}
            icon={<FileText className="w-4 h-4" />}
            label="Memorial Técnico"
            subLabel="Descritivo do projeto"
            color="purple"
          />
          {onExportBOMCSV && (
            <ToolbarItem
              onClick={onExportBOMCSV}
              icon={<Download className="w-4 h-4" />}
              label="Exportar BOM (CSV)"
              subLabel="Lista de materiais para Excel"
              color="emerald"
            />
          )}
          {onExportListaCompraCSV && (
            <ToolbarItem
              onClick={onExportListaCompraCSV}
              icon={<Download className="w-4 h-4" />}
              label="Lista para compra (CSV)"
              subLabel="Cabos rede, CFTV, RJ45, BNC"
              color="amber"
            />
          )}
        </ToolbarSection>

        {/* Section: Visualização (Camadas) */}
        <ToolbarSection id="layers" label="Camadas" icon={Layers} expanded={expanded.layers} onToggle={() => toggleSection('layers')}>
          {layerVisibility && onToggleLayer ? (
            <>
              <ToolbarItem
                onClick={() => onToggleLayer('connections')}
                icon={layerVisibility.connections ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                label="Cabos"
                subLabel={layerVisibility.connections ? "Visível" : "Oculto"}
                color={layerVisibility.connections ? "blue" : "slate"}
                active={layerVisibility.connections}
              />
              <ToolbarItem
                onClick={() => onToggleLayer('nodes')}
                icon={layerVisibility.nodes ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                label="Dispositivos"
                subLabel={layerVisibility.nodes ? "Visível" : "Oculto"}
                color={layerVisibility.nodes ? "green" : "slate"}
                active={layerVisibility.nodes}
              />
              <ToolbarItem
                onClick={() => onToggleLayer('infrastructure')}
                icon={layerVisibility.infrastructure ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                label="Infraestrutura"
                subLabel={layerVisibility.infrastructure ? "Visível" : "Oculto"}
                color={layerVisibility.infrastructure ? "amber" : "slate"}
                active={layerVisibility.infrastructure}
              />
              <ToolbarItem
                onClick={() => onToggleLayer('rooms')}
                icon={layerVisibility.rooms ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                label="Áreas / Salas"
                subLabel={layerVisibility.rooms ? "Visível" : "Oculto"}
                color={layerVisibility.rooms ? "indigo" : "slate"}
                active={layerVisibility.rooms}
              />
              <ToolbarItem
                onClick={() => onToggleLayer('notes')}
                icon={layerVisibility.notes ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                label="Anotações"
                subLabel={layerVisibility.notes ? "Visível" : "Oculto"}
                color={layerVisibility.notes ? "purple" : "slate"}
                active={layerVisibility.notes}
              />
            </>
          ) : (
            <div className="text-xs text-slate-500 p-2">Controles indisponíveis</div>
          )}
        </ToolbarSection>

        {/* REMOVED: Legacy "Ferramentas de Infra" section that used ASSIGN_INFRA mode */}
        {/* Users should use "Infraestrutura Civil" section below for drawing infrastructure */}

        {/* Section: Infraestrutura Civil (Drawing) */}
        <ToolbarSection id="civil_infra" label="Infraestrutura Civil" icon={HardHat} expanded={expanded.civil_infra} onToggle={() => toggleSection('civil_infra')}>
          {Object.entries(INFRASTRUCTURE_SPECS).map(([type, spec]) => (
            <ToolbarItem
              key={type}
              active={mode === 'DRAW_INFRA' && activeDrawInfraType === type}
              onClick={() => {
                console.log('[Toolbar] Infrastructure clicked:', type, 'Current mode:', mode);
                onSelectDrawInfra(type as InfrastructureType);
              }}
              icon={renderIcon(spec.icon, "w-4 h-4")}
              label={spec.label}
              subLabel={`Largura: ${spec.defaultWidth}px`}
              color="orange"
            />
          ))}
        </ToolbarSection>

        {/* Section: Arquitetura */}
        <ToolbarSection id="architecture" label="Arquitetura" icon={BrickWall} expanded={expanded.architecture} onToggle={() => toggleSection('architecture')}>
          <ToolbarItem
            onClick={() => fileInputRef.current?.click()}
            icon={<ImagePlus className="w-4 h-4" />}
            label="Planta Baixa"
            subLabel="Carregar imagem de fundo"
          />
          <input type="file" ref={fileInputRef} onChange={onImageUpload} accept="image/*" className="hidden" />

          {/* Opacity Slider - Only visible if image exists */}
          {backgroundImageOpacity !== undefined && (
            <div className="px-3 py-2 animate-in slide-in-from-top-2 border border-blue-500/20 bg-blue-500/5 rounded-lg mb-1 mx-1">
              <div className="flex justify-between items-center mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Layers className="w-3 h-3 text-blue-400" />
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Opacidade</span>
                </div>
                <span className="text-[9px] font-mono font-bold text-blue-400">{Math.round(backgroundImageOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={backgroundImageOpacity}
                onChange={(e) => onUpdateBackgroundOpacity(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-slate-800 rounded-full appearance-none cursor-pointer accent-blue-500"
              />
            </div>
          )}

          <ToolbarItem
            active={mode === 'DRAW_WALL'}
            onClick={() => setMode('DRAW_WALL')}
            icon={<BrickWall className="w-4 h-4" />}
            label="Desenhar Parede"
            subLabel="Barreira física"
          />

          <ToolbarItem
            active={mode === 'ADD_STRUCTURE' && activeStructureType === 'DOOR'}
            onClick={() => onSelectStructureType('DOOR')}
            icon={<DoorOpen className="w-4 h-4" />}
            label="Adicionar Porta"
          />

          <ToolbarItem
            active={mode === 'ADD_STRUCTURE' && activeStructureType === 'WINDOW'}
            onClick={() => onSelectStructureType('WINDOW')}
            icon={<Square className="w-4 h-4" />}
            label="Adicionar Janela"
          />

          <ToolbarItem
            active={mode === 'ADD_PASSAGE'}
            onClick={() => setMode('ADD_PASSAGE')}
            icon={<Scan className="w-4 h-4" />}
            label="Adicionar Passagem"
            subLabel="Furo / Eletroduto na Parede"
          />

          <ToolbarItem
            active={mode === 'ADD_NOTE'}
            onClick={() => setMode('ADD_NOTE')}
            icon={<BoxSelect className="w-4 h-4" />}
            label="Zona / Anotação"
            subLabel="Áreas livres ou texto"
          />
        </ToolbarSection>

        {/* Sections: Devices */}
        {DEVICE_GROUPS.map((group) => (
          <ToolbarSection key={group.id} id={group.id} label={group.title} icon={group.icon} expanded={expanded[group.id]} onToggle={() => toggleSection(group.id)}>
            {group.types.map((type) => {
              const device = DEVICE_CATALOG[type];
              if (!device) return null;
              return (
                <ToolbarItem
                  key={device.type}
                  active={mode === 'ADD' && activeType === device.type}
                  onClick={() => { setMode('ADD'); onSelectType(device.type); }}
                  icon={renderIcon(device.icon, "w-4 h-4")}
                  label={device.label}
                  subLabel={`${device.defaultBandwidth}Mbps • ${device.defaultPower}W`}
                />
              );
            })}
          </ToolbarSection>
        ))}

      </div>

      {/* Minimal Footer */}
      <div className="p-3 border-t border-white/5 bg-[#080c17] text-[10px] text-slate-600 text-center font-mono">
        v1.2.1 • NetPlan AI Professional
      </div>
    </div>
  );
};

export default Toolbar;
