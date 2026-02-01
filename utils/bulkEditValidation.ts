/**
 * BULK EDIT VALIDATION
 * Sistema de validação para edição em massa de equipamentos
 */

import { Node, ValidationError, CameraConfig, SwitchConfig } from '../types';
import { validateBitrate, validatePoEPower } from './cameraSpecs';

export interface ValidationRule {
    id: string;
    name: string;
    description: string;
    check: (node: Node, changes: Partial<Node>) => boolean;
    getMessage: (node: Node, changes: Partial<Node>) => string;
    severity: 'error' | 'warning' | 'info';
    autoFix?: (node: Node, changes: Partial<Node>) => Partial<Node>;
}

/**
 * Regras de validação para câmeras
 */
export const CAMERA_VALIDATION_RULES: ValidationRule[] = [
    {
        id: 'analog-no-poe',
        name: 'Câmera Analógica sem PoE',
        description: 'Câmeras analógicas não suportam PoE',
        check: (node, changes) => {
            const cameraConfig = { ...node.cameraConfig, ...changes.cameraConfig };
            return !(cameraConfig?.cameraType === 'analog' && cameraConfig?.poeEnabled === true);
        },
        getMessage: (node) => `Câmera "${node.label}" é analógica e não pode usar PoE`,
        severity: 'error',
        autoFix: (node, changes) => ({
            cameraConfig: {
                ...node.cameraConfig,
                ...changes.cameraConfig,
                poeEnabled: false,
                poePower: 0
            } as CameraConfig
        })
    },

    {
        id: 'poe-power-limit',
        name: 'Limite de Potência PoE',
        description: 'Consumo PoE não deve exceder 60W (IEEE 802.3bt)',
        check: (node, changes) => {
            const cameraConfig = { ...node.cameraConfig, ...changes.cameraConfig };
            const power = cameraConfig?.poePower || 0;
            return power <= 60;
        },
        getMessage: (node, changes) => {
            const power = changes.cameraConfig?.poePower || node.cameraConfig?.poePower || 0;
            return `Câmera "${node.label}" consome ${power}W, excedendo limite de 60W`;
        },
        severity: 'error'
    },

    {
        id: 'poe-power-standard',
        name: 'Padrão PoE Recomendado',
        description: 'Consumo PoE deve estar dentro de padrões IEEE',
        check: (node, changes) => {
            const cameraConfig = { ...node.cameraConfig, ...changes.cameraConfig };
            const power = cameraConfig?.poePower || 0;
            if (!cameraConfig?.poeEnabled || power === 0) return true;

            const validation = validatePoEPower(power);
            return validation.valid;
        },
        getMessage: (node, changes) => {
            const power = changes.cameraConfig?.poePower || node.cameraConfig?.poePower || 0;
            return `Câmera "${node.label}": consumo ${power}W fora de padrões IEEE`;
        },
        severity: 'warning'
    },

    {
        id: 'bitrate-resolution',
        name: 'Bitrate vs Resolução',
        description: 'Bitrate deve ser adequado para a resolução',
        check: (node, changes) => {
            const cameraConfig = { ...node.cameraConfig, ...changes.cameraConfig };
            const resolution = cameraConfig?.resolution;
            const bitrate = cameraConfig?.bitrate;

            if (!resolution || !bitrate) return true;

            const validation = validateBitrate(resolution, bitrate);
            return validation.severity !== 'error';
        },
        getMessage: (node, changes) => {
            const cameraConfig = { ...node.cameraConfig, ...changes.cameraConfig };
            const resolution = cameraConfig?.resolution || '';
            const bitrate = cameraConfig?.bitrate || 0;
            const validation = validateBitrate(resolution, bitrate);
            return `Câmera "${node.label}": ${validation.message}`;
        },
        severity: 'warning'
    },

    {
        id: 'ip-camera-bitrate',
        name: 'Bitrate Mínimo para IP',
        description: 'Câmeras IP devem ter bitrate configurado',
        check: (node, changes) => {
            const cameraConfig = { ...node.cameraConfig, ...changes.cameraConfig };
            if (cameraConfig?.cameraType === 'ip') {
                return (cameraConfig?.bitrate || 0) > 0;
            }
            return true;
        },
        getMessage: (node) => `Câmera IP "${node.label}" deve ter bitrate configurado`,
        severity: 'warning',
        autoFix: (node, changes) => ({
            cameraConfig: {
                ...node.cameraConfig,
                ...changes.cameraConfig,
                bitrate: 4096  // Default 4Mbps
            } as CameraConfig
        })
    }
];

/**
 * Regras de validação para switches
 */
export const SWITCH_VALIDATION_RULES: ValidationRule[] = [
    {
        id: 'poe-budget-ports',
        name: 'Budget PoE vs Portas',
        description: 'Budget total deve ser suficiente para todas as portas',
        check: (node, changes) => {
            const switchConfig = { ...node.switchConfig, ...changes.switchConfig };
            const totalPorts = switchConfig?.totalPorts || 0;
            const poePerPort = switchConfig?.poePerPort || 0;
            const totalBudget = switchConfig?.totalPoeBudget || 0;

            if (poePerPort === 0 || totalBudget === 0) return true;

            return totalBudget >= (totalPorts * poePerPort * 0.7); // 70% é realista
        },
        getMessage: (node, changes) => {
            const switchConfig = { ...node.switchConfig, ...changes.switchConfig };
            const totalPorts = switchConfig?.totalPorts || 0;
            const poePerPort = switchConfig?.poePerPort || 0;
            const totalBudget = switchConfig?.totalPoeBudget || 0;
            const required = Math.ceil(totalPorts * poePerPort * 0.7);
            return `Switch "${node.label}": budget ${totalBudget}W insuficiente (recomendado: ${required}W)`;
        },
        severity: 'warning'
    },

    {
        id: 'port-speed-valid',
        name: 'Velocidade de Porta Válida',
        description: 'Velocidade deve ser 100, 1000 ou 10000 Mbps',
        check: (node, changes) => {
            const switchConfig = { ...node.switchConfig, ...changes.switchConfig };
            const speed = switchConfig?.portSpeed;
            if (!speed) return true;
            return ['100', '1000', '10000'].includes(speed);
        },
        getMessage: (node) => `Switch "${node.label}": velocidade de porta inválida`,
        severity: 'error'
    },

    {
        id: 'vlan-range',
        name: 'VLAN ID Válido',
        description: 'VLAN ID deve estar entre 1 e 4094',
        check: (node, changes) => {
            const switchConfig = { ...node.switchConfig, ...changes.switchConfig };
            const vlan = switchConfig?.defaultVlan;
            if (!vlan) return true;
            return vlan >= 1 && vlan <= 4094;
        },
        getMessage: (node, changes) => {
            const vlan = changes.switchConfig?.defaultVlan || node.switchConfig?.defaultVlan || 0;
            return `Switch "${node.label}": VLAN ${vlan} inválida (deve ser 1-4094)`;
        },
        severity: 'error'
    }
];

/**
 * Valida mudanças em massa
 */
export function validateBulkChanges(
    nodes: Node[],
    changes: Partial<Node>,
    deviceType: string
): ValidationError[] {
    const errors: ValidationError[] = [];

    // Selecionar regras baseadas no tipo de dispositivo
    let rules: ValidationRule[] = [];

    if (deviceType.includes('CAMERA')) {
        rules = CAMERA_VALIDATION_RULES;
    } else if (deviceType.includes('SWITCH')) {
        rules = SWITCH_VALIDATION_RULES;
    }

    // Validar cada nó
    nodes.forEach(node => {
        rules.forEach(rule => {
            if (!rule.check(node, changes)) {
                errors.push({
                    id: `${rule.id}-${node.id}`,
                    nodeId: node.id,
                    message: rule.getMessage(node, changes),
                    severity: rule.severity,
                    autoFixAvailable: !!rule.autoFix,
                    autoFix: rule.autoFix ? () => rule.autoFix!(node, changes) : undefined
                });
            }
        });
    });

    return errors;
}

/**
 * Aplica correções automáticas
 */
export function applyAutoFixes(
    nodes: Node[],
    changes: Partial<Node>,
    errors: ValidationError[]
): Map<string, Partial<Node>> {
    const fixes = new Map<string, Partial<Node>>();

    errors.forEach(error => {
        if (error.autoFixAvailable && error.autoFix) {
            const node = nodes.find(n => n.id === error.nodeId);
            if (node) {
                const fix = error.autoFix();
                fixes.set(error.nodeId, { ...changes, ...fix });
            }
        }
    });

    return fixes;
}

/**
 * Agrupa erros por severidade
 */
export function groupErrorsBySeverity(errors: ValidationError[]): {
    errors: ValidationError[];
    warnings: ValidationError[];
    infos: ValidationError[];
} {
    return {
        errors: errors.filter(e => e.severity === 'error'),
        warnings: errors.filter(e => e.severity === 'warning'),
        infos: errors.filter(e => e.severity === 'info')
    };
}

/**
 * Verifica se pode aplicar mudanças (sem erros críticos)
 */
export function canApplyChanges(errors: ValidationError[]): boolean {
    return !errors.some(e => e.severity === 'error');
}
