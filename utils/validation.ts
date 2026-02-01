import { Connection, Node } from '../types';
import { PIXELS_PER_METER } from '../constants';

export interface ValidationWarning {
    id: string;
    type: 'warning' | 'error';
    message: string;
    affectedIds: string[];
}

/**
 * Validate cable distances and return warnings
 */
export function validateCableDistances(connections: Connection[], nodes: Node[]): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];

    connections.forEach(conn => {
        const source = nodes.find(n => n.id === conn.sourceId);
        const target = nodes.find(n => n.id === conn.targetId);

        if (!source || !target) return;

        // Calculate distance
        let distance = 0;
        if (conn.metadata?.length) {
            distance = parseFloat(conn.metadata.length);
        } else {
            const pixelDistance = Math.hypot(target.x - source.x, target.y - source.y);
            distance = (pixelDistance / PIXELS_PER_METER) * 1.2; // 20% overhead
        }

        // Validate based on cable type
        const cableType = conn.cableType || 'utp';

        if (cableType === 'utp' && distance > 100) {
            warnings.push({
                id: `dist_${conn.id}`,
                type: 'warning',
                message: `Cabo UTP muito longo (${distance.toFixed(0)}m). Limite PoE: 100m`,
                affectedIds: [conn.id, source.id, target.id]
            });
        }

        if (cableType === 'coax' && distance > 300) {
            warnings.push({
                id: `dist_${conn.id}`,
                type: 'warning',
                message: `Cabo Coaxial muito longo (${distance.toFixed(0)}m). Limite recomendado: 300m`,
                affectedIds: [conn.id, source.id, target.id]
            });
        }
    });

    return warnings;
}

/**
 * Validate port overload
 */
export function validatePortOverload(nodes: Node[]): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];

    nodes.forEach(node => {
        if (!node.ports) return;

        const utilization = (node.ports.used / node.ports.total) * 100;

        if (utilization >= 100) {
            warnings.push({
                id: `port_${node.id}`,
                type: 'error',
                message: `${node.label}: Sem portas disponíveis (${node.ports.used}/${node.ports.total})`,
                affectedIds: [node.id]
            });
        } else if (utilization >= 90) {
            warnings.push({
                id: `port_${node.id}`,
                type: 'warning',
                message: `${node.label}: Quase sem portas (${node.ports.used}/${node.ports.total})`,
                affectedIds: [node.id]
            });
        }
    });

    return warnings;
}

/**
 * Validate device compatibility (Smart Validation)
 * Checks for IP cameras on DVRs, Analog on NVRs, etc.
 */
export function validateDeviceCompatibility(connections: Connection[], nodes: Node[]): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];

    connections.forEach(conn => {
        const source = nodes.find(n => n.id === conn.sourceId);
        const target = nodes.find(n => n.id === conn.targetId);

        if (!source || !target) return;

        // Check for Recorders
        const isDVR = source.type === 'DVR' || target.type === 'DVR';
        const isNVR = source.type === 'NVR' || target.type === 'NVR';

        // Helper to get roles
        const recorder = isDVR ? (source.type === 'DVR' ? source : target) : (isNVR ? (source.type === 'NVR' ? source : target) : null);
        const otherDevice = recorder?.id === source.id ? target : source;

        if (recorder && otherDevice) {
            const isCamera = otherDevice.type.includes('CAMERA');

            // Rule 1: Only Cameras on Recorders (No Printers, PCs, Access Points)
            if (!isCamera) {
                // Exception: Switch connection (Uplink) is allowed
                const isSwitch = otherDevice.type.includes('SWITCH') || otherDevice.type === 'ROUTER';
                if (!isSwitch) {
                    warnings.push({
                        id: `compat_dev_${conn.id}`,
                        type: 'error',
                        message: `Incompatibilidade: ${otherDevice.label} não deve ligar direto no ${recorder.type}. Use um Switch.`,
                        affectedIds: [conn.id, otherDevice.id]
                    });
                }
            }

            // Rule 2: Protocol Mismatch (IP vs Analog)
            if (isDVR && isCamera && otherDevice.type !== 'CAMERA_ANALOG') {
                warnings.push({
                    id: `compat_proto_${conn.id}`,
                    type: 'error',
                    message: `Erro de Protocolo: DVR aceita apenas Câmeras Analógicas.`,
                    affectedIds: [conn.id, otherDevice.id]
                });
            }

            if (isNVR && isCamera && otherDevice.type === 'CAMERA_ANALOG') {
                warnings.push({
                    id: `compat_proto_${conn.id}`,
                    type: 'error',
                    message: `Erro de Protocolo: NVR aceita apenas Câmeras IP.`,
                    affectedIds: [conn.id, otherDevice.id]
                });
            }
        }
    });

    return warnings;
}

/**
 * Validate PoE Budget (Switch Power vs Device Consumption)
 */
export function validatePoEBudget(nodes: Node[], connections: Connection[]): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];

    // Find all switches
    const switches = nodes.filter(n => n.type === 'SWITCH_POE' || (n.switchConfig?.poePerPort));

    switches.forEach(sw => {
        // Calculate Total Power Draw from connected devices
        let totalDraw = 0;
        const connectedIds: string[] = [];

        // Find connections where this switch is SOURCE or TARGET
        const switchConns = connections.filter(c => c.sourceId === sw.id || c.targetId === sw.id);

        switchConns.forEach(conn => {
            const otherId = conn.sourceId === sw.id ? conn.targetId : conn.sourceId;
            const device = nodes.find(n => n.id === otherId);
            if (device && device.cameraConfig?.poeEnabled) {
                // Use configured power or default (approx 15W for typical IP Cam)
                const power = device.cameraConfig.poePower || 15.4;
                totalDraw += power;
                connectedIds.push(device.id);
            }
        });

        // Check Budget
        const budget = sw.switchConfig?.totalPoeBudget || (sw.ports?.total || 8) * 15.4; // Default budget estimation if missing

        if (totalDraw > budget) {
            warnings.push({
                id: `poe_budget_${sw.id}`,
                type: 'error',
                message: `Sobrecarga PoE no ${sw.label}: ${totalDraw.toFixed(1)}W consumidos / ${budget}W disponíveis.`,
                affectedIds: [sw.id, ...connectedIds]
            });
        } else if (totalDraw > budget * 0.9) {
            warnings.push({
                id: `poe_budget_${sw.id}`,
                type: 'warning',
                message: `Switch ${sw.label} próximo do limite PoE de ${budget}W.`,
                affectedIds: [sw.id]
            });
        }
    });

    return warnings;
}

/**
 * Validate Bandwidth (NVR Income vs Camera Bitrate)
 */
export function validateBandwidth(nodes: Node[], connections: Connection[]): ValidationWarning[] {
    const warnings: ValidationWarning[] = [];

    // Find NVRs
    const recorders = nodes.filter(n => n.type === 'NVR' || n.type === 'DVR');

    recorders.forEach(rec => {
        let totalBitrate = 0; // kbps
        const connectedIds: string[] = [];

        const recConns = connections.filter(c => c.sourceId === rec.id || c.targetId === rec.id);

        recConns.forEach(conn => {
            const otherId = conn.sourceId === rec.id ? conn.targetId : conn.sourceId;
            const device = nodes.find(n => n.id === otherId);
            if (device && device.type.includes('CAMERA')) {
                // Default 4000kbps (4Mbps) for 2MP H.265
                const bitrate = device.cameraConfig?.bitrate || 4096;
                totalBitrate += bitrate;
                connectedIds.push(device.id);
            }
        });

        // Check NVR Limit (Mbps)
        // Default 80Mbps for 8ch, 160Mbps for 16ch...
        const limitMbps = rec.nvrConfig?.bandwidth || (rec.ports?.total || 8) * 10; // Rough heuristic
        const totalMbps = totalBitrate / 1024;

        if (totalMbps > limitMbps) {
            warnings.push({
                id: `bw_${rec.id}`,
                type: 'error',
                message: `Gargalo de Banda no ${rec.label}: ${totalMbps.toFixed(1)}Mbps / ${limitMbps}Mbps suportados.`,
                affectedIds: [rec.id, ...connectedIds]
            });
        }
    });

    return warnings;
}

export function getAllValidationWarnings(connections: Connection[], nodes: Node[]): ValidationWarning[] {
    return [
        ...validateCableDistances(connections, nodes),
        ...validatePortOverload(nodes),
        ...validateDeviceCompatibility(connections, nodes),
        ...validatePoEBudget(nodes, connections),
        ...validateBandwidth(nodes, connections)
    ];
}
