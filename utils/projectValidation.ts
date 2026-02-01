import { ProjectState, Node, Connection, DeviceType } from '../types';

/**
 * SMART VALIDATION SYSTEM - SIMPLIFIED
 * Detects errors, warnings, and suggestions in network projects
 */

export interface ValidationIssue {
    id: string;
    type: 'error' | 'warning' | 'suggestion';
    severity: 'high' | 'medium' | 'low';
    message: string;
    description?: string;
    affectedIds: string[];
    fixType?: 'DELETE_NODE' | 'AUTO_CONNECT' | 'UPGRADE_INFRA_MM' | 'FIX_CABLE_TYPE'; // Actionable fix type
    fix?: {
        label: string;
        action: () => void;
    };
}

const MAX_ETHERNET_LENGTH = 90; // meters (norma Ethernet)
const POE_VOLTAGE_DROP_THRESHOLD_M = 85; // meters (queda de tensão PoE)
const CONDUIT_FILL_THRESHOLD_PERCENT = 40; // ocupação máxima recomendada

/**
 * Main validation function
 */
export function validateProject(project: ProjectState): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    // Run all validation rules
    issues.push(...validateDisconnectedDevices(project));
    issues.push(...validateSwitchPoE(project));
    issues.push(...validatePortOverload(project));
    issues.push(...validateCableLength(project));
    issues.push(...validateNVRWithoutCameras(project));
    issues.push(...validateLegacyInfrastructure(project));
    issues.push(...validateMistypedConnections(project));
    issues.push(...validatePoEVoltageDrop(project));
    issues.push(...validateConduitFill(project));

    return issues;
}

/**
 * 1. CRITICAL: Disconnected devices
 */
function validateDisconnectedDevices(project: ProjectState): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const connectedNodeIds = new Set<string>();

    // Get all connected nodes
    project.connections.forEach(conn => {
        connectedNodeIds.add(conn.sourceId);
        connectedNodeIds.add(conn.targetId);
    });

    // Find disconnected cameras and workstations
    project.nodes.forEach(node => {
        const shouldBeConnected = [
            DeviceType.CAMERA_BULLET,
            DeviceType.CAMERA_DOME,
            DeviceType.CAMERA_PTZ,
            DeviceType.CAMERA_ANALOG,
            DeviceType.WORKSTATION,
            DeviceType.PRINTER
        ].includes(node.type);

        if (shouldBeConnected && !connectedNodeIds.has(node.id)) {
            issues.push({
                id: `disconnected-${node.id}`,
                type: 'error',
                severity: 'high',
                message: `${node.label} não está conectado`,
                description: 'Dispositivo sem conexão de rede',
                affectedIds: [node.id],
                fixType: 'DELETE_NODE'
            });
        }
    });

    return issues;
}

/**
 * 2. CRITICAL: Switch without PoE feeding IP cameras
 */
function validateSwitchPoE(project: ProjectState): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    // Find all switches
    const switches = project.nodes.filter(n =>
        n.type === DeviceType.SWITCH_POE || n.type === DeviceType.SWITCH
    );

    switches.forEach(switchNode => {
        const isPoeSwitch = switchNode.type === DeviceType.SWITCH_POE;

        // Find IP cameras connected to this switch
        const connectedCameras = project.connections
            .filter(conn => conn.sourceId === switchNode.id || conn.targetId === switchNode.id)
            .map(conn => {
                const otherId = conn.sourceId === switchNode.id ? conn.targetId : conn.sourceId;
                return project.nodes.find(n => n.id === otherId);
            })
            .filter(node => node && [
                DeviceType.CAMERA_BULLET,
                DeviceType.CAMERA_DOME,
                DeviceType.CAMERA_PTZ
            ].includes(node.type));

        if (!isPoeSwitch && connectedCameras.length > 0) {
            issues.push({
                id: `no-poe-${switchNode.id}`,
                type: 'error',
                severity: 'high',
                message: `${switchNode.label} não tem PoE mas alimenta ${connectedCameras.length} câmera(s) IP`,
                description: 'Câmeras IP precisam de switch PoE ou fonte externa',
                affectedIds: [switchNode.id, ...connectedCameras.map(c => c!.id)]
            });
        }
    });

    return issues;
}

/**
 * 3. CRITICAL: Port overload
 */
function validatePortOverload(project: ProjectState): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    project.nodes.forEach(node => {
        if (node.ports) {
            const { total, used } = node.ports;

            if (used > total) {
                issues.push({
                    id: `port-overload-${node.id}`,
                    type: 'error',
                    severity: 'high',
                    message: `${node.label} excedeu portas (${used}/${total})`,
                    description: 'Número de conexões maior que portas disponíveis',
                    affectedIds: [node.id]
                });
            }
        }
    });

    return issues;
}

/**
 * 4. WARNING: Cable too long
 */
function validateCableLength(project: ProjectState): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    project.connections.forEach(conn => {
        if (conn.type === 'ethernet' && conn.metadata?.length) {
            const lengthMeters = typeof conn.metadata.length === 'number'
                ? conn.metadata.length
                : parseFloat(String(conn.metadata.length));

            if (!isNaN(lengthMeters) && lengthMeters > MAX_ETHERNET_LENGTH) {
                const source = project.nodes.find(n => n.id === conn.sourceId);
                const target = project.nodes.find(n => n.id === conn.targetId);

                issues.push({
                    id: `cable-long-${conn.id}`,
                    type: 'warning',
                    severity: 'medium',
                    message: `Cabo muito longo: ${lengthMeters.toFixed(1)}m (máx ${MAX_ETHERNET_LENGTH}m)`,
                    description: `Entre ${source?.label} e ${target?.label}`,
                    affectedIds: [conn.sourceId, conn.targetId]
                });
            }
        }
    });

    return issues;
}

/**
 * 5. WARNING: NVR/DVR without cameras
 */
function validateNVRWithoutCameras(project: ProjectState): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const recorders = project.nodes.filter(n => n.type === DeviceType.NVR || n.type === DeviceType.DVR);

    recorders.forEach(recorder => {
        const isAnalogue = recorder.type === DeviceType.DVR;
        const validCameraTypes = isAnalogue
            ? [DeviceType.CAMERA_ANALOG]
            : [DeviceType.CAMERA_BULLET, DeviceType.CAMERA_DOME, DeviceType.CAMERA_PTZ];

        const connectedCameras = project.connections
            .filter(conn => conn.sourceId === recorder.id || conn.targetId === recorder.id)
            .map(conn => {
                const otherId = conn.sourceId === recorder.id ? conn.targetId : conn.sourceId;
                return project.nodes.find(n => n.id === otherId);
            })
            .filter(node => node && validCameraTypes.includes(node.type));

        if (connectedCameras.length === 0) {
            issues.push({
                id: `recorder-no-cameras-${recorder.id}`,
                type: 'warning',
                severity: 'medium',
                message: `${recorder.label} não tem câmeras compatíveis`,
                description: isAnalogue ? 'DVR requer câmeras analógicas' : 'NVR requer câmeras IP',
                affectedIds: [recorder.id]
            });
        }
    });

    return issues;
}

/**
 * 7. WARNING: Mistyped Connections (Legacy Migration)
 * Detects Analog cameras connected via Ethernet (old projects)
 */
function validateMistypedConnections(project: ProjectState): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const wrongEthernetIds: string[] = [];

    project.connections.forEach(conn => {
        // If it's already coax or fiber, skip
        if (conn.type !== 'ethernet') return;

        const source = project.nodes.find(n => n.id === conn.sourceId);
        const target = project.nodes.find(n => n.id === conn.targetId);

        if (source && target) {
            const isAnalog = source.type === DeviceType.CAMERA_ANALOG || target.type === DeviceType.CAMERA_ANALOG ||
                source.type === DeviceType.DVR || target.type === DeviceType.DVR;

            if (isAnalog) {
                wrongEthernetIds.push(conn.id);
            }
        }
    });

    if (wrongEthernetIds.length > 0) {
        issues.push({
            id: 'mistyped-analog-cables',
            type: 'warning',
            severity: 'medium',
            message: `Cabos incorretos detectados (${wrongEthernetIds.length})`,
            description: 'Câmeras analógicas usando cabos de rede. Converter para Coaxial?',
            affectedIds: wrongEthernetIds,
            fixType: 'FIX_CABLE_TYPE' // New fix type
        });
    }

    return issues;
}

/**
 * 6. SUGGESTION: Legacy Infrastructure (Pixels -> MM migration)
 */
function validateLegacyInfrastructure(project: ProjectState): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const legacySegments: string[] = [];

    project.infrastructure?.forEach(seg => {
        // Heuristic: If Tray < 50mm (was likely 24px) or Conduit < 15mm (was likely 12px)
        const isLegacyTray = seg.type === 'TRAY' && (seg.width || 0) < 40;
        const isLegacyConduit = seg.type === 'CONDUIT' && (seg.width || 0) < 15;

        if (isLegacyTray || isLegacyConduit) {
            legacySegments.push(seg.id);
        }
    });

    if (legacySegments.length > 0) {
        issues.push({
            id: 'legacy-infra-dimensions',
            type: 'warning',
            severity: 'medium',
            message: `Infraestrutura com medidas antigas (${legacySegments.length} itens)`,
            description: 'Medidas em pixels detectadas. Atualizar para milímetros reais?',
            affectedIds: legacySegments,
            fixType: 'UPGRADE_INFRA_MM' // New fix type
        });
    }

    return issues;
}

/**
 * 8. WARNING: PoE voltage drop (cabo longo para câmera IP / AP)
 */
function validatePoEVoltageDrop(project: ProjectState): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    project.connections.forEach(conn => {
        if (conn.type !== 'ethernet') return;

        const lengthMeters = typeof conn.metadata?.length === 'number'
            ? conn.metadata.length
            : parseFloat(String(conn.metadata?.length || '0'));
        if (isNaN(lengthMeters) || lengthMeters <= POE_VOLTAGE_DROP_THRESHOLD_M) return;

        const source = project.nodes.find(n => n.id === conn.sourceId);
        const target = project.nodes.find(n => n.id === conn.targetId);
        const isPoEDevice = (n: Node) =>
            [DeviceType.CAMERA_BULLET, DeviceType.CAMERA_DOME, DeviceType.CAMERA_PTZ, DeviceType.WIFI_AP].includes(n.type);

        if (source && target && (isPoEDevice(source) || isPoEDevice(target))) {
            issues.push({
                id: `poe-drop-${conn.id}`,
                type: 'warning',
                severity: 'medium',
                message: `Possível queda de tensão PoE: cabo ${lengthMeters.toFixed(1)}m (recomendado ≤ ${POE_VOLTAGE_DROP_THRESHOLD_M}m)`,
                description: `Entre ${source.label} e ${target.label}. Considere fonte remota ou repetidor.`,
                affectedIds: [conn.sourceId, conn.targetId]
            });
        }
    });

    return issues;
}

/**
 * 9. WARNING: Conduíte com ocupação > 40%
 */
function validateConduitFill(project: ProjectState): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const infra = project.infrastructure || [];
    const conduits = infra.filter(s => s.type === 'CONDUIT');
    if (conduits.length === 0) return issues;

    const connectionsUsingInfra = project.connections.filter(c => c.infrastructureType && c.infrastructureType !== 'none');
    if (connectionsUsingInfra.length === 0) return issues;

    const totalCapacity = conduits.reduce((sum, s) => sum + (s.capacity || 0), 0);
    if (totalCapacity <= 0) return issues;

    const fillPercent = (connectionsUsingInfra.length / totalCapacity) * 100;
    if (fillPercent > CONDUIT_FILL_THRESHOLD_PERCENT) {
        issues.push({
            id: 'conduit-fill-high',
            type: 'warning',
            severity: 'medium',
            message: `Ocupação estimada dos eletrodutos: ${Math.round(fillPercent)}% (recomendado ≤ ${CONDUIT_FILL_THRESHOLD_PERCENT}%)`,
            description: `${connectionsUsingInfra.length} cabo(s) em ${conduits.length} trecho(s). Aumente a infraestrutura ou distribua os cabos.`,
            affectedIds: conduits.map(s => s.id)
        });
    }

    return issues;
}

/**
 * Get validation summary
 */
export function getValidationSummary(issues: ValidationIssue[]) {
    return {
        total: issues.length,
        errors: issues.filter(i => i.type === 'error').length,
        warnings: issues.filter(i => i.type === 'warning').length,
        suggestions: issues.filter(i => i.type === 'suggestion').length,
        critical: issues.filter(i => i.severity === 'high').length
    };
}
