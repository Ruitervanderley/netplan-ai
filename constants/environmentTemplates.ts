import { DeviceType } from '../types';

export interface EnvironmentTemplate {
    id: string;
    name: string;
    description: string;
    icon: string; // Lucide icon name
    category: 'commercial' | 'residential' | 'industrial';
    dimensions: { width: number; height: number }; // em pixels
    nodes: Array<{
        type: DeviceType;
        relativeX: number; // 0-1 (percentual da largura)
        relativeY: number; // 0-1 (percentual da altura)
        label?: string;
    }>;
    connections: Array<{
        sourceIndex: number; // índice no array nodes
        targetIndex: number;
        type: 'ethernet' | 'fiber' | 'wireless' | 'coax';
    }>;
    walls?: Array<{
        relativeX1: number;
        relativeY1: number;
        relativeX2: number;
        relativeY2: number;
    }>;
}

export const ENVIRONMENT_TEMPLATES: EnvironmentTemplate[] = [
    // 1. Sala de Reunião Pequena
    {
        id: 'meeting-room-small',
        name: 'Sala de Reunião Pequena',
        description: '1 câmera, 1 AP Wi-Fi, 1 switch PoE',
        icon: 'Presentation',
        category: 'commercial',
        dimensions: { width: 160, height: 120 }, // 4m x 3m
        nodes: [
            { type: DeviceType.CAMERA_BULLET, relativeX: 0.15, relativeY: 0.15, label: 'Câmera Reunião' },
            { type: DeviceType.WIFI_AP, relativeX: 0.5, relativeY: 0.3, label: 'AP Reunião' },
            { type: DeviceType.SWITCH_POE, relativeX: 0.85, relativeY: 0.85, label: 'Switch Sala' }
        ],
        connections: [
            { sourceIndex: 0, targetIndex: 2, type: 'ethernet' },
            { sourceIndex: 1, targetIndex: 2, type: 'ethernet' }
        ],
        walls: [
            { relativeX1: 0, relativeY1: 0, relativeX2: 1, relativeY2: 0 }, // Top
            { relativeX1: 1, relativeY1: 0, relativeX2: 1, relativeY2: 1 }, // Right
            { relativeX1: 1, relativeY1: 1, relativeX2: 0, relativeY2: 1 }, // Bottom
            { relativeX1: 0, relativeY1: 1, relativeX2: 0, relativeY2: 0 }  // Left
        ]
    },

    // 2. Escritório 10 Pessoas
    {
        id: 'office-10-people',
        name: 'Escritório 10 Pessoas',
        description: '10 PCs, 2 câmeras, switch 24p, impressora',
        icon: 'Building2',
        category: 'commercial',
        dimensions: { width: 320, height: 240 }, // 8m x 6m
        nodes: [
            // PCs em grid 5x2
            { type: DeviceType.WORKSTATION, relativeX: 0.15, relativeY: 0.25, label: 'PC 1' },
            { type: DeviceType.WORKSTATION, relativeX: 0.30, relativeY: 0.25, label: 'PC 2' },
            { type: DeviceType.WORKSTATION, relativeX: 0.45, relativeY: 0.25, label: 'PC 3' },
            { type: DeviceType.WORKSTATION, relativeX: 0.60, relativeY: 0.25, label: 'PC 4' },
            { type: DeviceType.WORKSTATION, relativeX: 0.75, relativeY: 0.25, label: 'PC 5' },
            { type: DeviceType.WORKSTATION, relativeX: 0.15, relativeY: 0.65, label: 'PC 6' },
            { type: DeviceType.WORKSTATION, relativeX: 0.30, relativeY: 0.65, label: 'PC 7' },
            { type: DeviceType.WORKSTATION, relativeX: 0.45, relativeY: 0.65, label: 'PC 8' },
            { type: DeviceType.WORKSTATION, relativeX: 0.60, relativeY: 0.65, label: 'PC 9' },
            { type: DeviceType.WORKSTATION, relativeX: 0.75, relativeY: 0.65, label: 'PC 10' },
            // Câmeras
            { type: DeviceType.CAMERA_DOME, relativeX: 0.1, relativeY: 0.1, label: 'Câmera 1' },
            { type: DeviceType.CAMERA_DOME, relativeX: 0.9, relativeY: 0.9, label: 'Câmera 2' },
            // Infraestrutura
            { type: DeviceType.SWITCH_POE, relativeX: 0.9, relativeY: 0.5, label: 'Switch Principal' },
            { type: DeviceType.PRINTER, relativeX: 0.5, relativeY: 0.9, label: 'Impressora' }
        ],
        connections: [
            // PCs -> Switch
            { sourceIndex: 0, targetIndex: 12, type: 'ethernet' },
            { sourceIndex: 1, targetIndex: 12, type: 'ethernet' },
            { sourceIndex: 2, targetIndex: 12, type: 'ethernet' },
            { sourceIndex: 3, targetIndex: 12, type: 'ethernet' },
            { sourceIndex: 4, targetIndex: 12, type: 'ethernet' },
            { sourceIndex: 5, targetIndex: 12, type: 'ethernet' },
            { sourceIndex: 6, targetIndex: 12, type: 'ethernet' },
            { sourceIndex: 7, targetIndex: 12, type: 'ethernet' },
            { sourceIndex: 8, targetIndex: 12, type: 'ethernet' },
            { sourceIndex: 9, targetIndex: 12, type: 'ethernet' },
            // Câmeras -> Switch
            { sourceIndex: 10, targetIndex: 12, type: 'ethernet' },
            { sourceIndex: 11, targetIndex: 12, type: 'ethernet' },
            // Impressora -> Switch
            { sourceIndex: 13, targetIndex: 12, type: 'ethernet' }
        ]
    },

    // 3. Data Center Pequeno
    {
        id: 'datacenter-small',
        name: 'Data Center Pequeno',
        description: 'Servidor, NVR, 2 switches, roteador',
        icon: 'Server',
        category: 'industrial',
        dimensions: { width: 120, height: 120 }, // 3m x 3m
        nodes: [
            { type: DeviceType.ROUTER, relativeX: 0.5, relativeY: 0.2, label: 'Gateway' },
            { type: DeviceType.SWITCH_POE, relativeX: 0.3, relativeY: 0.5, label: 'Switch PoE' },
            { type: DeviceType.SWITCH_POE, relativeX: 0.7, relativeY: 0.5, label: 'Switch Core' },
            { type: DeviceType.SERVER, relativeX: 0.3, relativeY: 0.8, label: 'Servidor' },
            { type: DeviceType.NVR, relativeX: 0.7, relativeY: 0.8, label: 'NVR' }
        ],
        connections: [
            { sourceIndex: 0, targetIndex: 1, type: 'ethernet' }, // Router -> Switch PoE
            { sourceIndex: 0, targetIndex: 2, type: 'ethernet' }, // Router -> Switch Core
            { sourceIndex: 1, targetIndex: 3, type: 'ethernet' }, // Switch PoE -> Server
            { sourceIndex: 2, targetIndex: 4, type: 'ethernet' }  // Switch Core -> NVR
        ]
    },

    // 4. Loja / Varejo
    {
        id: 'retail-store',
        name: 'Loja / Varejo',
        description: '4 câmeras, DVR, switch, AP Wi-Fi',
        icon: 'Store',
        category: 'commercial',
        dimensions: { width: 400, height: 320 }, // 10m x 8m
        nodes: [
            // Câmeras nos cantos
            { type: DeviceType.CAMERA_BULLET, relativeX: 0.1, relativeY: 0.1, label: 'Câmera Entrada' },
            { type: DeviceType.CAMERA_BULLET, relativeX: 0.9, relativeY: 0.1, label: 'Câmera Caixa' },
            { type: DeviceType.CAMERA_BULLET, relativeX: 0.1, relativeY: 0.9, label: 'Câmera Estoque' },
            { type: DeviceType.CAMERA_BULLET, relativeX: 0.9, relativeY: 0.9, label: 'Câmera Fundos' },
            // Infraestrutura central
            { type: DeviceType.NVR, relativeX: 0.5, relativeY: 0.5, label: 'NVR Loja' },
            { type: DeviceType.SWITCH_POE, relativeX: 0.5, relativeY: 0.6, label: 'Switch' },
            { type: DeviceType.WIFI_AP, relativeX: 0.5, relativeY: 0.3, label: 'AP Loja' }
        ],
        connections: [
            { sourceIndex: 0, targetIndex: 5, type: 'ethernet' },
            { sourceIndex: 1, targetIndex: 5, type: 'ethernet' },
            { sourceIndex: 2, targetIndex: 5, type: 'ethernet' },
            { sourceIndex: 3, targetIndex: 5, type: 'ethernet' },
            { sourceIndex: 4, targetIndex: 5, type: 'ethernet' },
            { sourceIndex: 6, targetIndex: 5, type: 'ethernet' }
        ]
    },

    // 5. Residência Pequena
    {
        id: 'residential-small',
        name: 'Residência Pequena',
        description: '3 câmeras, NVR, roteador, 2 APs',
        icon: 'Home',
        category: 'residential',
        dimensions: { width: 480, height: 400 }, // 12m x 10m
        nodes: [
            // Câmeras externas
            { type: DeviceType.CAMERA_BULLET, relativeX: 0.2, relativeY: 0.1, label: 'Câmera Entrada' },
            { type: DeviceType.CAMERA_BULLET, relativeX: 0.8, relativeY: 0.1, label: 'Câmera Garagem' },
            { type: DeviceType.CAMERA_BULLET, relativeX: 0.5, relativeY: 0.9, label: 'Câmera Quintal' },
            // Infraestrutura
            { type: DeviceType.ROUTER, relativeX: 0.5, relativeY: 0.4, label: 'Roteador' },
            { type: DeviceType.NVR, relativeX: 0.5, relativeY: 0.5, label: 'NVR Casa' },
            { type: DeviceType.WIFI_AP, relativeX: 0.3, relativeY: 0.5, label: 'AP Sala' },
            { type: DeviceType.WIFI_AP, relativeX: 0.7, relativeY: 0.5, label: 'AP Quartos' }
        ],
        connections: [
            { sourceIndex: 0, targetIndex: 4, type: 'ethernet' },
            { sourceIndex: 1, targetIndex: 4, type: 'ethernet' },
            { sourceIndex: 2, targetIndex: 4, type: 'ethernet' },
            { sourceIndex: 4, targetIndex: 3, type: 'ethernet' },
            { sourceIndex: 5, targetIndex: 3, type: 'ethernet' },
            { sourceIndex: 6, targetIndex: 3, type: 'ethernet' }
        ]
    }
];
