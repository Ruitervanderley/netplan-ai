import { useMemo } from 'react';
import { Node, Connection, InfrastructureSegment, DeviceType, InfrastructureType } from '../types';
import { DEVICE_CATALOG } from '../constants';

// Defining return types clearly
export interface CableStats {
    type: string;
    count: number;
    totalLengthMeters: number;
    avgLengthMeters: number;
}

export interface DeviceStats {
    type: DeviceType;
    label: string;
    count: number;
    models: Map<string, number>; // model name -> count
    totalPower: number; // Watts
}

export interface InfraStats {
    type: InfrastructureType;
    count: number;
    totalLengthMeters: number;
    // Detailed breakdown by specifications (for conduits)
    bySpecs?: Map<string, { // Key: "diameter|material"
        diameter?: string;
        material?: string;
        count: number;
        length: number;
    }>;
}

export interface AccessoryStats {
    type: string;
    count: number;
    unit: string;
}

export interface ProjectMaterials {
    cables: Map<string, CableStats>;
    detailedCables: Array<{ category: string; zone: string; infraType: string; length: number }>;
    devices: Map<DeviceType, DeviceStats>;

    infrastructure: Map<InfrastructureType, InfraStats>;
    accessories: Map<string, AccessoryStats>;
    summary: {
        totalDevices: number;
        totalCables: number;
        totalCableLength: number;
        totalPowerBudget: number;
    };
}

export const useMaterialStats = (
    nodes: Node[],
    connections: Connection[],
    infrastructure: InfrastructureSegment[],
    pixelsPerMeter: number = 50,
    verticalDrop: number = 0 // Extra length per connection (up/down)
): ProjectMaterials => {

    return useMemo(() => {
        const cableMap = new Map<string, CableStats>();
        const deviceMap = new Map<DeviceType, DeviceStats>();
        const infraMap = new Map<InfrastructureType, InfraStats>();
        const accessoryMap = new Map<string, AccessoryStats>();

        const safeNodes = nodes || [];
        const safeConnections = connections || [];
        const safeInfrastructure = infrastructure || [];

        let totalDevices = 0;
        let totalCables = 0;
        let totalCableLength = 0;
        let totalPowerBudget = 0;

        // Helper to add accessory
        const addAccessory = (name: string, quantity: number, unit: string = 'un') => {
            if (!accessoryMap.has(name)) {
                accessoryMap.set(name, { type: name, count: 0, unit });
            }
            const acc = accessoryMap.get(name)!;
            acc.count += quantity;
        };

        // Initialize detailed stats map
        // Key: CableCategory|Zone|Infra
        const detailedMap = new Map<string, number>();

        // 1. Calculate Cables & Associated Accessories
        safeConnections.forEach(conn => {
            // Determine cable category
            let category = 'Desconhecido';
            let isUtp = false;
            let isFiber = false;
            let isCoax = false;

            if (conn.type === 'ethernet') {
                category = 'Cabo de Rede (CAT6)';
                isUtp = true;
            } else if (conn.type === 'fiber') {
                category = 'Fibra Óptica';
                isFiber = true;
            } else if (conn.type === 'coax' || conn.cableType === 'coax') {
                category = 'Cabo Coaxial';
                isCoax = true;
            } else if (conn.type === 'wireless') {
                return; // Skip
            }

            // Accessories Logic per Cable
            if (isUtp) {
                addAccessory('Conector RJ45 (Macho)', 2);
                addAccessory('Capa Protetora (Boot)', 2);
            } else if (isCoax) {
                addAccessory('Conector BNC', 2);
            } else if (isFiber) {
                addAccessory('Conector Óptico', 2);
            }

            // Calculate length
            let length = 0;
            if (conn.metadata?.length) {
                length = parseFloat(conn.metadata.length);
            } else {
                length = 0;
            }

            // Service Loop / Slack Logic
            const sourceNode = safeNodes.find(n => n.id === conn.sourceId);
            const targetNode = safeNodes.find(n => n.id === conn.targetId);
            let slack = 0;

            if (sourceNode && targetNode) {
                if (['SWITCH', 'SWITCH_POE', 'NVR', 'DVR', 'SERVER'].includes(sourceNode.type)) {
                    slack += 2.0;
                } else {
                    slack += 0.5;
                }
                if (['SWITCH', 'SWITCH_POE', 'NVR', 'DVR', 'SERVER'].includes(targetNode.type)) {
                    slack += 2.0;
                } else {
                    slack += 0.5;
                }
            } else {
                slack = 1.0;
            }
            // Apply global vertical drop (e.g. ceiling height adjustment)
            slack += verticalDrop;

            length += slack;

            // --- DETAILED STATS POPULATION ---
            if (conn.routeStats && conn.routeStats.breakdown && conn.routeStats.breakdown.length > 0) {
                // Distribute slack proportionally or add to "Rack Zone"?
                // Simplified: Add slack to "Geral/Livre" or the first zone found.
                // Better: Add slack to "Rack Zone" if we knew it.
                // For now, add slack to 'LIVRE' in 'Geral' or spread roughly.
                // We will add slack as a separate "Service Loop" entry or just add to the largest segment.

                // Process segments
                conn.routeStats.breakdown.forEach(seg => {
                    const key = `${category}##${seg.zone}##${seg.infrastructureType}`;
                    detailedMap.set(key, (detailedMap.get(key) || 0) + seg.length);
                });

                // Add slack to "Margem Técnica" (Free)
                const slackKey = `${category}##Técnico##Sobras/Vertical/Margem`;
                detailedMap.set(slackKey, (detailedMap.get(slackKey) || 0) + slack);

            } else {
                // Fallback
                const key = `${category}##Geral##N/A (Cálculo Pendente)`;
                detailedMap.set(key, (detailedMap.get(key) || 0) + length);
            }
            // -------------------------------

            if (!cableMap.has(category)) {
                cableMap.set(category, { type: category, count: 0, totalLengthMeters: 0, avgLengthMeters: 0 });
            }

            const stats = cableMap.get(category)!;
            stats.count++;
            stats.totalLengthMeters += length;

            totalCables++;
            totalCableLength += length;
        });

        // Finalize cable stats
        cableMap.forEach(stats => {
            if (stats.count > 0) {
                stats.avgLengthMeters = stats.totalLengthMeters / stats.count;
            }
        });

        // Convert detailed map to array
        const detailedCables: Array<{ category: string; zone: string; infraType: string; length: number }> = [];
        detailedMap.forEach((len, key) => {
            const [cat, zone, infra] = key.split('##');
            detailedCables.push({ category: cat, zone, infraType: infra, length: len });
        });

        // 2. Calculate Devices & Installation Accessories
        safeNodes.forEach(node => {
            const def = DEVICE_CATALOG[node.type];
            if (!def) return;

            // Installation Materials
            if (node.type.includes('CAMERA')) {
                addAccessory('Caixa de Passagem VDI', 1);
                addAccessory('Kit Fixação (Bucha/Pafuso)', 1, 'kit');
                addAccessory('Keystone RJ45 (Fêmea)', 1); // Point Logic
                addAccessory('Espelho de Parede 4x2', 1);
            } else if (node.type === 'WIFI_AP') {
                addAccessory('Keystone RJ45 (Fêmea)', 1);
                addAccessory('Kit Fixação (Teto)', 1, 'kit');
            }

            if (!deviceMap.has(node.type)) {
                deviceMap.set(node.type, {
                    type: node.type,
                    label: def.label,
                    count: 0,
                    models: new Map(),
                    totalPower: 0
                });
            }

            const stats = deviceMap.get(node.type)!;
            stats.count++;
            totalDevices++;

            const modelName = node.config?.model || node.label || 'Genérico';
            const currentModelCount = stats.models.get(modelName) || 0;
            stats.models.set(modelName, currentModelCount + 1);

            let power = def.defaultPower;
            if (node.cameraConfig?.poePower) power = node.cameraConfig.poePower;
            if (node.type === 'SWITCH_POE' && node.switchConfig?.totalPoeBudget) power += node.switchConfig.totalPoeBudget;

            stats.totalPower += power;
            totalPowerBudget += power;
        });

        // 3. Calculate Infrastructure & Fittings
        safeInfrastructure.forEach(infra => {
            addAccessory('Abraçadeira / Fixador', Math.ceil(infra.width * 2), 'un'); // Dummy logic, usually per meter

            if (!infraMap.has(infra.type)) {
                infraMap.set(infra.type, {
                    type: infra.type,
                    count: 0,
                    totalLengthMeters: 0,
                    bySpecs: new Map()
                });
            }

            const stats = infraMap.get(infra.type)!;
            stats.count++;

            const dx = infra.x2 - infra.x1;
            const dy = infra.y2 - infra.y1;
            const distPx = Math.sqrt(dx * dx + dy * dy);
            const distMeters = distPx / pixelsPerMeter;

            stats.totalLengthMeters += distMeters;

            // Track by specifications (diameter + material) for conduits
            if (infra.type === 'CONDUIT' && (infra.diameter || infra.material)) {
                const diameter = infra.diameter || '3/4';
                const material = infra.material || 'PVC';
                const specKey = `${diameter}|${material}`;

                if (!stats.bySpecs!.has(specKey)) {
                    stats.bySpecs!.set(specKey, {
                        diameter,
                        material,
                        count: 0,
                        length: 0
                    });
                }

                const spec = stats.bySpecs!.get(specKey)!;
                spec.count++;
                spec.length += distMeters;
            }

            // Fittings estimation (very rough)
            // 1 Joint per 3 meters
            const joints = Math.ceil(distMeters / 3);
            if (infra.type === 'CONDUIT') {
                const material = infra.material || 'PVC';
                const diameter = infra.diameter || '3/4';
                addAccessory(`Luva Eletroduto ${diameter}" ${material}`, joints);
            }
            if (infra.type === 'TRAY') addAccessory('Tala de Junção', joints * 2);
        });

        return {
            cables: cableMap,
            detailedCables, // NEW
            devices: deviceMap,
            infrastructure: infraMap,
            accessories: accessoryMap,
            summary: {
                totalDevices,
                totalCables,
                totalCableLength,
                totalPowerBudget
            }
        };

    }, [nodes, connections, infrastructure, pixelsPerMeter, verticalDrop]);
};
