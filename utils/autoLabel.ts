import { ProjectState, DeviceType, Connection, SystemType, Node } from '../types';

const isRackSwitchRouter = (n: Node) =>
    n.type === DeviceType.RACK || n.type === DeviceType.SWITCH || n.type === DeviceType.SWITCH_POE || n.type === DeviceType.ROUTER;
const isNvrDvr = (n: Node) => n.type === DeviceType.NVR || n.type === DeviceType.DVR;
const isCamera = (n: Node) => n.type.includes('CAMERA');
const isEndpointDevice = (n: Node) =>
    isCamera(n) || n.type === DeviceType.WORKSTATION || n.type === DeviceType.PRINTER || n.type === DeviceType.WIFI_AP;

export const generateLabels = (project: ProjectState): ProjectState => {
    const newProject = { ...project };
    const { nodes, connections } = newProject;

    // 1. Identify Racks and assign IDs if missing or just sort them
    const racks = nodes.filter(n => n.type === DeviceType.RACK);
    // Sort racks spatially (e.g., by X then Y) to have consistent numbering R01, R02...
    racks.sort((a, b) => a.x - b.x || a.y - b.y);

    const rackMap = new Map<string, string>();
    racks.forEach((rack, index) => {
        const label = `R${String(index + 1).padStart(2, '0')}`;
        rackMap.set(rack.id, label);
        // Update Rack Node Label if generic
        if (rack.label === 'Rack 19"' || rack.label.startsWith('Rack')) {
            rack.label = label;
        }
    });

    const switches = nodes.filter(n => n.type === DeviceType.SWITCH || n.type === DeviceType.SWITCH_POE || n.type === DeviceType.ROUTER);
    switches.sort((a, b) => a.x - b.x || a.y - b.y);

    const nvrDvrs = nodes.filter(n => isNvrDvr(n));
    nvrDvrs.sort((a, b) => a.x - b.x || a.y - b.y);
    const nvrIdMap = new Map<string, string>();
    let nvrIndex = 0;
    let dvrIndex = 0;
    nvrDvrs.forEach(n => {
        if (n.type === DeviceType.NVR) {
            nvrIndex += 1;
            nvrIdMap.set(n.id, `NVR${String(nvrIndex).padStart(2, '0')}`);
        } else {
            dvrIndex += 1;
            nvrIdMap.set(n.id, `DVR${String(dvrIndex).padStart(2, '0')}`);
        }
    });

    const switchPortCounters = new Map<string, number>();
    const nodeUpdates = new Map<string, Partial<any>>();

    const sortedConnections = [...connections].sort((a, b) => {
        const keyA = `${a.sourceId}-${a.targetId}`;
        const keyB = `${b.sourceId}-${b.targetId}`;
        return keyA.localeCompare(keyB);
    });

    const newConnections = sortedConnections.map(conn => {
        const sourceNode = nodes.find(n => n.id === conn.sourceId);
        const targetNode = nodes.find(n => n.id === conn.targetId);

        if (!sourceNode || !targetNode) return conn;

        let switchNode: Node | null = null;
        let endpointNode: Node | null = null;

        if (isRackSwitchRouter(sourceNode)) {
            switchNode = sourceNode;
            endpointNode = targetNode;
        } else if (isRackSwitchRouter(targetNode)) {
            switchNode = targetNode;
            endpointNode = sourceNode;
        } else if (isNvrDvr(sourceNode) && isCamera(targetNode)) {
            switchNode = sourceNode;
            endpointNode = targetNode;
        } else if (isNvrDvr(targetNode) && isCamera(sourceNode)) {
            switchNode = targetNode;
            endpointNode = sourceNode;
        } else {
            return conn;
        }

        const currentCount = (switchPortCounters.get(switchNode.id) || 0) + 1;
        switchPortCounters.set(switchNode.id, currentCount);

        let systemPrefix = 'REDE';
        if (endpointNode && (isCamera(endpointNode) || isNvrDvr(endpointNode))) {
            systemPrefix = 'CFTV';
        }

        let switchIdLabel = 'S00';
        const switchLabelMatch = switchNode.label.match(/([RS]\d+)$/);
        const nvrDvrLabelMatch = switchNode.label.match(/((?:NVR|DVR)\d+)$/i);
        if (switchLabelMatch) {
            switchIdLabel = switchLabelMatch[1];
        } else if (nvrDvrLabelMatch) {
            switchIdLabel = nvrDvrLabelMatch[1].toUpperCase();
        } else if (switchNode.rackId && rackMap.has(switchNode.rackId)) {
            switchIdLabel = rackMap.get(switchNode.rackId)!;
        } else if (switchNode.type === DeviceType.RACK && rackMap.has(switchNode.id)) {
            switchIdLabel = rackMap.get(switchNode.id)!;
        } else if (isNvrDvr(switchNode) && nvrIdMap.has(switchNode.id)) {
            switchIdLabel = nvrIdMap.get(switchNode.id)!;
        } else {
            const numMatch = switchNode.label.match(/(\d+)$/);
            if (numMatch) {
                switchIdLabel = `S${numMatch[1].padStart(2, '0')}`;
            } else {
                const switchIndex = switches.findIndex(s => s.id === switchNode!.id) + 1;
                switchIdLabel = `S${String(switchIndex).padStart(2, '0')}`;
            }
        }

        // Port ID
        const portPrefix = systemPrefix === 'CFTV' ? 'C' : 'P';
        const portLabel = `${portPrefix}${String(currentCount).padStart(2, '0')}`;

        // Final Label
        const finalLabel = `${systemPrefix}-${switchIdLabel}-${portLabel}`;

        // Map SystemType
        const newSystemType: SystemType = systemPrefix === 'CFTV' ? 'CCTV' : 'DATA';

        if (endpointNode && isEndpointDevice(endpointNode)) {
            const existing = endpointNode.label || '';
            const alreadyLabeled = /^(REDE|CFTV)-[A-Z0-9]+-[PC]\d+$/.test(existing.trim());
            if (!alreadyLabeled) {
                nodeUpdates.set(endpointNode.id, { label: finalLabel, systemType: newSystemType });
            }
        }

        return {
            ...conn,
            label: finalLabel,
            systemType: newSystemType,
            metadata: {
                ...conn.metadata,
                patchPanelPort: String(currentCount).padStart(2, '0')
            }
        };
    });

    // Apply Node Updates
    const newNodes = nodes.map(n => {
        if (nodeUpdates.has(n.id)) {
            return { ...n, ...nodeUpdates.get(n.id) };
        }
        return n;
    });

    return {
        ...newProject,
        nodes: newNodes,
        connections: newConnections
    };
};
