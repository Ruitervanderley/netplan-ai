
import { DeviceType, DeviceDefinition, InfrastructureType, CameraFunctionalType } from './types';
import {
  Cctv,
  CircleDot,
  Disc,
  HardDrive,
  Network,
  Router,
  Server,
  Monitor,
  Wifi,
  Container,
  Pipette,
  UtilityPole,
  Columns,
  Video,
  Printer
} from 'lucide-react';
import React from 'react';

export const DEVICE_CATALOG: Record<DeviceType, DeviceDefinition> = {
  [DeviceType.CAMERA_BULLET]: {
    type: DeviceType.CAMERA_BULLET,
    label: 'Câmera IP (Bullet)',
    icon: 'Cctv',
    defaultPower: 7,
    defaultBandwidth: 4
  },
  [DeviceType.CAMERA_DOME]: {
    type: DeviceType.CAMERA_DOME,
    label: 'Câmera IP (Dome)',
    icon: 'CircleDot',
    defaultPower: 6,
    defaultBandwidth: 4
  },
  [DeviceType.CAMERA_PTZ]: {
    type: DeviceType.CAMERA_PTZ,
    label: 'Câmera Speed Dome (PTZ)',
    icon: 'Disc',
    defaultPower: 25,
    defaultBandwidth: 8
  },
  [DeviceType.CAMERA_ANALOG]: {
    type: DeviceType.CAMERA_ANALOG,
    label: 'Câmera Analógica (CFTV)',
    icon: 'Video',
    defaultPower: 3,
    defaultBandwidth: 0
  },
  [DeviceType.NVR]: {
    type: DeviceType.NVR,
    label: 'NVR / DVR',
    icon: 'HardDrive',
    defaultPower: 40,
    defaultBandwidth: 100,
    defaultPorts: 8
  },
  [DeviceType.SWITCH_POE]: {
    type: DeviceType.SWITCH_POE,
    label: 'Switch PoE',
    icon: 'Network',
    defaultPower: 15, // Base power without load
    defaultBandwidth: 1000,
    defaultPorts: 8
  },
  [DeviceType.ROUTER]: {
    type: DeviceType.ROUTER,
    label: 'Roteador / Gateway',
    icon: 'Router',
    defaultPower: 12,
    defaultBandwidth: 1000,
    defaultPorts: 4
  },
  [DeviceType.SERVER]: {
    type: DeviceType.SERVER,
    label: 'Servidor Rack',
    icon: 'Server',
    defaultPower: 300,
    defaultBandwidth: 1000
  },
  [DeviceType.WORKSTATION]: {
    type: DeviceType.WORKSTATION,
    label: 'Computador / PC',
    icon: 'Monitor',
    defaultPower: 150,
    defaultBandwidth: 100
  },
  [DeviceType.WIFI_AP]: {
    type: DeviceType.WIFI_AP,
    label: 'Ponto de Acesso Wi-Fi',
    icon: 'Wifi',
    defaultPower: 12,
    defaultBandwidth: 300
  },
  [DeviceType.PRINTER]: {
    type: DeviceType.PRINTER,
    label: 'Impressora de Rede',
    icon: 'Printer',
    defaultPower: 300,
    defaultBandwidth: 100
  },
  [DeviceType.DVR]: {
    type: DeviceType.DVR,
    label: 'DVR (Analógico)',
    icon: 'HardDrive',
    defaultPower: 30,
    defaultBandwidth: 0,
    defaultPorts: 16
  },
  [DeviceType.SWITCH]: {
    type: DeviceType.SWITCH,
    label: 'Switch (Padrão)',
    icon: 'Network',
    defaultPower: 10,
    defaultBandwidth: 1000, // 1Gbps
    defaultPorts: 8
  },
  [DeviceType.RACK]: {
    type: DeviceType.RACK,
    label: 'Rack 19"',
    icon: 'Server', // Using Server icon as placeholder for Rack
    defaultPower: 0,
    defaultBandwidth: 0,
    dimensions: { width: 600, height: 2000, depth: 800 } // Default 42U
  }
};

/** Labels para classificação funcional de câmeras (Tipo de CFTV) — planilhas e justificativa do projeto */
export const FUNCTIONAL_TYPE_LABELS: Record<CameraFunctionalType, string> = {
  sala_de_aula: 'SALA DE AULA',
  corredor: 'CORREDOR',
  acesso: 'ACESSO',
  area_comum_perimetro: 'ÁREA COMUM / PERÍMETRO'
};

export const INFRASTRUCTURE_SPECS = {
  [InfrastructureType.CONDUIT]: {
    label: 'Eletroduto',
    defaultCapacity: 8,
    defaultWidth: 12, // px
    cost: 0.5,
    color: '#fbbf24', // amber-400
    icon: 'UtilityPole',
    unitLength: 3.0, // metros por unidade (barras de 3m)
    unitLabel: 'barras de 3m'
  },
  [InfrastructureType.TRAY]: {
    label: 'Eletrocalha',
    defaultCapacity: 48,
    defaultWidth: 24, // px
    cost: 0.1,
    color: '#a3e635', // lime-400
    icon: 'Container',
    unitLength: 3.0, // metros por unidade (barras de 3m)
    unitLabel: 'barras de 3m'
  },
  [InfrastructureType.SHAFT]: {
    label: 'Shaft',
    defaultCapacity: 200,
    defaultWidth: 40,
    cost: 0.1,
    color: '#f472b6', // pink-400
    icon: 'Columns',
    unitLength: 3.0, // metros por unidade
    unitLabel: 'barras de 3m'
  },
  [InfrastructureType.UNDERFLOOR]: {
    label: 'Piso Elevado',
    defaultCapacity: 100,
    defaultWidth: 40,
    cost: 0.2,
    color: '#22d3ee', // cyan-400
    icon: 'Layers',
    unitLength: 0.6, // metros por unidade (placas de 60cm)
    unitLabel: 'placas de 60cm'
  }
};

export const getDeviceLabel = (type: string): string => {
  return DEVICE_CATALOG[type as DeviceType]?.label || type;
};

/** Rótulos para classificação funcional das câmeras (Tipo de CFTV) — blinda o projeto contra questionamento. */
export const CAMERA_FUNCTIONAL_TYPE_LABELS: Record<CameraFunctionalType, string> = {
  SALA_DE_AULA: 'Sala de Aula',
  CORREDOR: 'Corredor',
  ACESSO: 'Acesso',
  AREA_COMUM_PERIMETRO: 'Área Comum / Perímetro',
  ESTACIONAMENTO: 'Estacionamento',
  OUTRO: 'Outro'
};

export const getCameraFunctionalTypeLabel = (type: CameraFunctionalType | undefined): string => {
  return type ? CAMERA_FUNCTIONAL_TYPE_LABELS[type] || type : '—';
};

export const INFRASTRUCTURE_CATALOG: Record<string, string> = {
  'none': 'Nenhum / Aéreo / Embutido',
  'conduit_pvc_34': 'Eletroduto PVC 3/4"',
  'conduit_pvc_1': 'Eletroduto PVC 1"',
  'conduit_galv_34': 'Eletroduto Galv. 3/4"',
  'conduit_galv_1': 'Eletroduto Galv. 1"',
  'tray_50x50': 'Eletrocalha 50x50',
  'tray_100x50': 'Eletrocalha 100x50',
  'tray_200x50': 'Eletrocalha 200x50',
  'profile_38x38': 'Perfilado 38x38'
};

export const INFRA_TOOLS = [
  { id: 'conduit_pvc_34', label: 'Eletroduto PVC', sub: 'Instalação leve', icon: 'UtilityPole' },
  { id: 'conduit_galv_34', label: 'Eletroduto Galv.', sub: 'Industrial / Externo', icon: 'Pipette' },
  { id: 'tray_100x50', label: 'Eletrocalha', sub: 'Alta densidade', icon: 'Container' },
  { id: 'profile_38x38', label: 'Perfilado', sub: 'Suspenso', icon: 'Columns' }
];

export const GRID_SIZE = 20;
// Escala: 40 pixels = 1 metro (aprox 2 quadrados do grid)
export const PIXELS_PER_METER = 40;

// Helper to render icon dynamically based on string name from catalog
export const renderIcon = (iconName: string, className?: string) => {
  const props = { className: className || "w-6 h-6" };
  switch (iconName) {
    case 'Cctv': return <Cctv {...props} />;
    case 'CircleDot': return <CircleDot {...props} />;
    case 'Disc': return <Disc {...props} />;
    case 'HardDrive': return <HardDrive {...props} />;
    case 'Network': return <Network {...props} />;
    case 'Router': return <Router {...props} />;
    case 'Server': return <Server {...props} />;
    case 'Monitor': return <Monitor {...props} />;
    case 'Wifi': return <Wifi {...props} />;
    case 'Video': return <Video {...props} />;
    case 'Container': return <Container {...props} />;
    case 'Pipette': return <Pipette {...props} />;
    case 'UtilityPole': return <UtilityPole {...props} />;
    case 'Columns': return <Columns {...props} />;
    case 'Printer': return <Printer {...props} />;
    default: return <CircleDot {...props} />;
  }
};
