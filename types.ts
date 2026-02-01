
export type SystemType = 'DATA' | 'CCTV' | 'VOICE' | 'POWER';

export enum DeviceType {
  CAMERA_BULLET = 'CAMERA_BULLET',
  CAMERA_DOME = 'CAMERA_DOME',
  CAMERA_PTZ = 'CAMERA_PTZ',
  CAMERA_ANALOG = 'CAMERA_ANALOG',
  NVR = 'NVR',
  DVR = 'DVR', // NEW
  SWITCH_POE = 'SWITCH_POE',
  SWITCH = 'SWITCH', // NEW: Non-POE Switch
  ROUTER = 'ROUTER',
  SERVER = 'SERVER',
  RACK = 'RACK', // NEW: Rack Cabinet
  WORKSTATION = 'WORKSTATION',
  WIFI_AP = 'WIFI_AP',
  PRINTER = 'PRINTER'
}

export interface DeviceDefinition {
  type: DeviceType;
  label: string;
  shortLabel?: string; // Abbreviated label for compact display
  icon: string; // Lucide icon name
  defaultPower: number; // Watts
  defaultBandwidth: number; // Mbps
  defaultPorts?: number; // Number of available ports (for switches, DVRs, etc)
  dimensions?: { width: number; height: number; depth: number }; // mm
}

// ============================================================================
// BULK EDIT & TECHNICAL CONFIGURATIONS
// ============================================================================

/** Classificação funcional da câmera (Tipo de CFTV) — blinda o projeto contra questionamento ("por que tantas câmeras?"). */
export type CameraFunctionalType =
  | 'SALA_DE_AULA'
  | 'CORREDOR'
  | 'ACESSO'
  | 'AREA_COMUM_PERIMETRO'
  | 'ESTACIONAMENTO'
  | 'OUTRO';

// Configuração técnica de câmeras
export interface CameraConfig {
  cameraType: 'ip' | 'analog';
  /** Classificação funcional (Sala de Aula, Corredor, Acesso, etc.) para documentação e justificativa do projeto. */
  functionalType?: CameraFunctionalType;
  model?: string;
  resolution?: '2MP' | '4MP' | '5MP' | '8MP' | '12MP';
  lens?: '2.8mm' | '3.6mm' | '6mm' | '8mm' | '12mm';
  fov?: number;  // Calculado automaticamente
  poeEnabled?: boolean;
  poePower?: number;  // Watts
  bitrate?: number;   // kbps
  recordingProfile?: 'continuous' | 'motion' | 'scheduled';
  fps?: 15 | 20 | 25 | 30;
}

// Configuração técnica de switches
export interface SwitchConfig {
  totalPorts?: 8 | 16 | 24 | 48;
  portSpeed?: '100' | '1000' | '10000';  // Mbps
  poePerPort?: number;  // Watts
  totalPoeBudget?: number;  // Watts
  vlanSupport?: boolean;
  defaultVlan?: number;
  manageable?: boolean;
  model?: string;
}

// Configuração técnica de NVR
export interface NVRConfig {
  maxChannels?: 4 | 8 | 16 | 32 | 64;
  hddSlots?: 1 | 2 | 4 | 8;
  totalStorage?: number;  // TB
  bandwidth?: number;  // Mbps
  model?: string;
  resolution?: '4MP' | '5MP' | '8MP';
}

export interface RackConfig {
  totalU: number;     // e.g., 42U, 24U
  width: number;      // mm, e.g., 600, 800
  depth: number;      // mm, e.g., 600, 800, 1000
  type: 'FLOOR' | 'WALL';
}

// Erro de validação para bulk edit
export interface ValidationError {
  id: string;
  nodeId: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
  autoFixAvailable: boolean;
  autoFix?: () => Partial<Node>;
}

// ============================================================================
// WALL MOUNTING & PHYSICAL INSTALLATION
// ============================================================================

// Configuração de montagem em parede
export interface WallMountConfig {
  // Parede hospedeira
  hostWallId: string;

  // Posição ao longo da parede (0.0 a 1.0)
  // 0.0 = início da parede (x1, y1)
  // 1.0 = fim da parede (x2, y2)
  offsetAlongWall: number;

  // Distância perpendicular da parede (metros)
  // Positivo = lado externo, Negativo = lado interno
  distanceFromWall: number;

  // Lado de montagem
  mountingSide: 'internal' | 'external';

  // Altura de montagem (metros)
  mountingHeight: number;

  // Orientação relativa à parede (graus)
  // 0° = perpendicular à parede (olhando para fora)
  // +90° = paralelo à parede (direita)
  // -90° = paralelo à parede (esquerda)
  relativeOrientation: number;

  // Auto-snap habilitado
  autoSnap: boolean;
}

export interface Node {
  id: string;
  type: DeviceType;
  x: number;
  y: number;
  rotation: number; // Degrees (0-360)
  label: string;
  systemType?: SystemType; // Logical separation
  config: {
    ip?: string;
    model?: string;
    resolution?: string;
    fov?: number; // Field of view angle
    range?: number; // Viewing range (visual scale)
  };
  ports?: {
    total: number;      // Total ports available
    used: number;       // Currently used (calculated)
    available: number;  // total - used (calculated)
  };
  // Configurações técnicas expandidas
  cameraConfig?: CameraConfig;
  switchConfig?: SwitchConfig;
  nvrConfig?: NVRConfig;
  rackConfig?: RackConfig; // NEW: Rack Configuration
  // Montagem física em parede
  wallMount?: WallMountConfig;
  // Rack Association
  rackId?: string; // ID of the parent rack if mounted inside
  uPosition?: number; // Vertical position in U (1 = bottom)
}

export interface RouteDetailedStats {
  totalLength: number;
  // Detailed breakdown for execution BOQ
  breakdown: Array<{
    zone: string;
    infrastructureType: string;
    length: number;
    // Potentially add 'infraId' later for precise tracking
  }>;
}

export interface Connection {
  id: string;
  sourceId: string;
  targetId: string;
  type: 'ethernet' | 'fiber' | 'wireless' | 'coax';
  cableType?: 'utp' | 'coax' | 'fiber'; // Tipo físico do cabo
  infrastructureType?: string; // New: Type of conduit/tray
  label?: string; // Auto-generated label (e.g., "R1-PP1-01")
  systemType?: SystemType; // Inherited from devices
  metadata?: {
    length?: string;
    patchPanelPort?: string; // e.g. "01", "24"
    notes?: string; // Observações adicionais
  };
  routeStats?: RouteDetailedStats; // Detailed BOM stats
  textOffset?: {
    x: number;
    y: number;
  };
}

// Passagem técnica em parede (para cabos)
export interface WallPassage {
  id: string;
  wallId: string;

  // Posição ao longo da parede (0.0 a 1.0)
  position: number;

  // Tipo de passagem
  type: 'conduit' | 'cable-tray' | 'perforation' | 'door' | 'window' | 'opening' | 'box';

  // Diâmetro/largura (mm)
  size: number;

  // Propriedades detalhadas (Editor)
  width?: number; // Visual width (meters)
  height?: number; // Visual height (meters)

  // Custo de roteamento (multiplicador)
  routingCost: number;

  // Capacidade (número de cabos)
  capacity?: number;
  usedCapacity?: number; // Calculado em tempo de execução

  // Cabos atualmente passando
  cables: string[]; // Connection IDs
}

export interface Wall {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness?: number; // Wall thickness in pixels (default: 8px)
  material?: 'concrete' | 'brick' | 'wood' | 'glass' | 'metal'; // Wall material type
  isLoadBearing?: boolean; // Structural importance
  metadata?: {
    length?: string;
    label?: string;
    notes?: string;
  };
  // Sistema de passagens técnicas
  passages: WallPassage[];
  // Permite perfuração
  allowPerforation: boolean;
  // Custo de perfuração (multiplicador de roteamento)
  perforationCost: number;
}

export type StructureType = 'DOOR' | 'WINDOW' | 'STAIRS';

export interface Structure {
  id: string;
  type: StructureType;
  x: number;
  y: number;
  rotation: number;
  width?: number;
  height?: number;
  label?: string;
}

export interface Note {
  id: string;
  x: number;
  y: number;
  text: string;
  fontSize?: number;
  color?: string;
  rotation?: number;
  style?: 'text' | 'zone'; // New: Text only or defined Area
  width?: number; // For zones
  height?: number; // For zones
}

// ============================================================================
// ZONE DETECTION & CLASSIFICATION TYPES
// ============================================================================

// Classificação expandida de zonas
export type ZoneType =
  | 'room'           // Sala genérica
  | 'corridor'       // Corredor
  | 'technical'      // Área técnica (rack, quadro)
  | 'service'        // Serviço (banheiro, copa)
  | 'outdoor'        // Externa
  | 'restricted'     // Área restrita
  | 'subzone';       // Subzona dentro de outra

// Classificação de conectividade
export type ZoneConnectivity =
  | 'isolated'       // Sem acessos
  | 'single'         // 1 acesso
  | 'multiple'       // 2+ acessos
  | 'corridor';      // Corredor (3+ acessos)

// Status de confiabilidade da detecção
export type ZoneConfidence =
  | 'high'           // Detecção clara
  | 'medium'         // Ambiguidade menor
  | 'low'            // Ambiguidade alta
  | 'manual';        // Criada manualmente

// Tipo de ambiguidade detectada
export interface ZoneAmbiguity {
  type: 'gap' | 'diagonal-leak' | 'overlap' | 'thin-wall';
  severity: 'low' | 'medium' | 'high';
  location: { x: number; y: number };
  description: string;
}

// Metadados expandidos da zona
export interface ZoneMetadata {
  // Classificação automática
  autoClassification: {
    type: ZoneType;
    confidence: ZoneConfidence;
    connectivity: ZoneConnectivity;
    accessCount: number;
  };

  // Propriedades geométricas
  geometry: {
    area: number;              // m²
    perimeter: number;         // m
    aspectRatio: number;       // largura/altura
    compactness: number;       // 0-1 (círculo = 1)
  };

  // Hierarquia
  parentZoneId?: string;       // Zona pai (se for subzona)
  subZoneIds: string[];        // Subzonas contidas

  // Detecção
  detectionMethod: 'flood-fill' | 'ray-cast' | 'manual' | 'subdivision';
  gridSize: number;            // Grid usado na detecção

  // Ambiguidades detectadas
  ambiguities: ZoneAmbiguity[];

  // Roteamento (custos)
  routing?: {
    baseCost: number;          // Custo base para roteamento (1.0 = normal)
    cableTypeCosts?: {         // Custos específicos por tipo de cabo
      [cableType: string]: number;
    };
  };
}



// ============================================================================
// PHYSICAL INFRASTRUCTURE ENTITIES
// ============================================================================

export enum InfrastructureType {
  CONDUIT = 'CONDUIT',       // Eletroduto (Closed pipe)
  TRAY = 'TRAY',             // Eletrocalha (Open/Mesh tray)
  SHAFT = 'SHAFT',           // Shaft/Prumada (Vertical)
  UNDERFLOOR = 'UNDERFLOOR'  // Piso Elevado
}

export interface InfrastructureSegment {
  id: string;
  type: InfrastructureType;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number; // width in mm (or cm, handled by UI)
  height?: number; // height in mm
  hasDivider?: boolean; // has divider
  capacity: number; // max cables
  usedCapacity?: number; // runtime calculated
  costMultiplier: number; // Pathfinding cost (e.g., 0.1 = super cheap highway)
  diameter?: string; // Diameter in inches (e.g., "1/2", "3/4", "1", "1 1/4", "2", "3", "4")
  material?: 'PVC' | 'GALVANIZADO' | 'AÇO' | 'ALUMÍNIO'; // Material type for conduits
  metadata?: {
    label?: string;
    material?: string; // Legacy field, kept for compatibility
  };
}

export interface Room {
  id: string;
  label: string;
  type: ZoneType;
  polygon?: { x: number; y: number }[]; // Precise wall-following polygon
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
  area: number;
  color: string;
  centerX: number;
  centerY: number;
  manual?: boolean;
  metadata?: ZoneMetadata;     // Metadados expandidos (opcional para compatibilidade)
}

export interface LayerVisibility {
  nodes: boolean;
  connections: boolean;
  structures: boolean;
  walls: boolean;
  rooms: boolean;
  notes: boolean;
  infrastructure: boolean; // Layer for infra
}

export interface ProjectState {
  nodes: Node[];
  connections: Connection[];
  walls: Wall[];
  structures: Structure[];
  notes: Note[];
  rooms: Room[];
  infrastructure: InfrastructureSegment[]; // Start with empty array
  grid: {
    size: number;
    enabled: boolean;
    snap: boolean;
  };
  backgroundImage: {
    url: string | null;
    data?: string; // Legacy/Base64 support
    scale: number;
    opacity: number;
    x: number;
    y: number;
    width?: number;
    height?: number;
  };
  layerVisibility: LayerVisibility;
  selectedIds: string[];
  mode: 'SELECT' | 'CONNECT' | 'ADD' | 'DRAW_WALL' | 'ADD_NOTE' | 'ADD_STRUCTURE' | 'ASSIGN_INFRA' | 'DETECT_ROOM' | 'DRAW_INFRA' | 'ADD_PASSAGE';
  addingType: DeviceType | null;
  addingStructureType: StructureType | null;
  addingInfraType: InfrastructureType | null; // For DRAW_INFRA
  assigningInfraType: string | null; // Tracks which connection infra type is selected for painting
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
}

export interface ExportConfig {
  format: 'pdf' | 'png' | 'jpg';
  scale: 'fit' | '1:50' | '1:75' | '1:100' | '1:200';
  orientation: 'portrait' | 'landscape';
  paperSize: 'a4' | 'a3';
  title: string;
  description?: string; // Additional notes
  client?: string;
  author: string;
  showTitleBlock: boolean;
  showLegends: boolean;
  layers: LayerVisibility;
}

export interface ValidationIssue {
  id: string;
  type: 'error' | 'warning' | 'info';
  severity: 'low' | 'medium' | 'high';
  message: string;
  description?: string;
  affectedIds: string[];
  fixType?: 'DELETE_NODE' | 'CONNECT_DEVICE' | 'UPGRADE_INFRA_MM' | 'FIX_CABLE_TYPE';
}

