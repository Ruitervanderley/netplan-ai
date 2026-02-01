
import { useCallback, useState, useEffect } from 'react';
import { ProjectState, DeviceType, StructureType, Node, Connection, Wall, Note, Structure, Room, InfrastructureType, InfrastructureSegment, LayerVisibility } from '../types';
import { DEVICE_CATALOG } from '../constants';
import { updateNodePorts, hasAvailablePorts } from '../utils/portManagement';
import { detectRooms, detectRoomAtPoint } from '../utils/roomDetection';
import { updateMountedNodes, attachNodeToWall } from '../utils/wallMounting';
import { ENVIRONMENT_TEMPLATES, EnvironmentTemplate } from '../constants/environmentTemplates';
import { generateLabels } from '../utils/autoLabel';

export function useProjectActions(
    project: ProjectState,
    setProject: (value: ProjectState | ((prev: ProjectState) => ProjectState), commitToHistory?: boolean) => void
) {
    const [clipboard, setClipboard] = useState<{
        nodes: Node[],
        walls: Wall[],
        structures: Structure[],
        notes: Note[],
        connections: Connection[]
    } | null>(null);

    // Helper to generate UUIDs (replicated here to be self-contained or import if utils existed)
    const generateUUID = () => {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
        return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    };

    const handleAutoDetectRooms = useCallback(() => {
        if (project.walls.length < 3) {
            if (project.rooms.some(r => !r.manual)) {
                setProject(prev => ({ ...prev, rooms: prev.rooms.filter(r => r.manual) }), true);
            }
            return 0;
        }

        const detectedRooms = detectRooms(project.walls);
        setProject(prev => {
            const manualRooms = prev.rooms?.filter(r => r.manual) || [];

            // Filter detected rooms that overlap significantly with manual ones
            const newAutoRooms = detectedRooms.filter(dr =>
                !manualRooms.some(mr =>
                    Math.abs(mr.area - dr.area) < 0.5 &&
                    Math.abs(mr.centerX - dr.centerX) < 20 &&
                    Math.abs(mr.centerY - dr.centerY) < 20
                )
            );

            const currentAutoRooms = prev.rooms.filter(r => !r.manual);

            // Check if actual content changed (not just count)
            const contentChanged = newAutoRooms.length !== currentAutoRooms.length ||
                newAutoRooms.some((nr, i) => {
                    const cr = currentAutoRooms[i];
                    return !cr || Math.abs(cr.area - nr.area) > 0.1 ||
                        Math.abs(cr.centerX - nr.centerX) > 5;
                });

            if (!contentChanged) return prev;

            return {
                ...prev,
                rooms: [...manualRooms, ...newAutoRooms]
            };
        }, true);
        return detectedRooms.length;
    }, [project.walls, project.rooms, setProject]);

    const handleUpdateRoom = useCallback((id: string, updates: Partial<Room>) => {
        setProject(prev => ({
            ...prev,
            rooms: prev.rooms.map(room => room.id === id ? { ...room, ...updates } : room)
        }), true);
    }, [setProject]);

    const handleDetectRoomAtPoint = useCallback((x: number, y: number) => {
        const room = detectRoomAtPoint(x, y, project.walls);
        if (room) {
            setProject(prev => ({
                ...prev,
                rooms: [...prev.rooms, room],
                selectedIds: [room.id],
                mode: 'SELECT' // Switch back to select mode
            }), true);
            return room;
        }
        return null;
    }, [project.walls, setProject]);

    const handleNodeAdd = useCallback((newNode: Node) => {
        // SMART LABELING SYSTEM
        // Find existing nodes of same type to determine next number
        const existingNodes = project.nodes.filter(n => n.type === newNode.type);
        let nextNumber = 1;

        // Extract numbers from existing labels (e.g., "Câmera 05" -> 5)
        const usedNumbers = new Set<number>();
        existingNodes.forEach(n => {
            const match = n.label.match(/(\d+)$/);
            if (match) usedNumbers.add(parseInt(match[1], 10));
        });

        // Find first available number
        while (usedNumbers.has(nextNumber)) {
            nextNumber++;
        }

        const deviceDef = DEVICE_CATALOG[newNode.type];
        const baseLabel = deviceDef.label; // e.g. "Câmera Bullet"

        // Smart Short Labeling
        // "Câmera Bullet 01" is too long. Let's use prefix if available or simplify.
        let finalLabel = `${baseLabel} ${nextNumber.toString().padStart(2, '0')}`;

        if (newNode.type.includes('CAMERA')) {
            finalLabel = `CAM-${nextNumber.toString().padStart(2, '0')}`;
        } else if (newNode.type === DeviceType.SWITCH_POE || newNode.type === DeviceType.SWITCH) {
            finalLabel = `SW-${nextNumber.toString().padStart(2, '0')}`;
        } else if (newNode.type === DeviceType.NVR || newNode.type === DeviceType.DVR) {
            finalLabel = `${newNode.type}-${nextNumber.toString().padStart(2, '0')}`;
        } else if (newNode.type === DeviceType.RACK) {
            finalLabel = `R${nextNumber.toString().padStart(2, '0')}`;
        } else if (newNode.type === DeviceType.ROUTER) {
            finalLabel = `RTR-${nextNumber.toString().padStart(2, '0')}`;
        } else if (newNode.type === DeviceType.WORKSTATION) {
            finalLabel = `PC-${nextNumber.toString().padStart(2, '0')}`;
        } else if (newNode.type === DeviceType.WIFI_AP) {
            finalLabel = `AP-${nextNumber.toString().padStart(2, '0')}`;
        } else if (newNode.type === DeviceType.PRINTER) {
            finalLabel = `PRT-${nextNumber.toString().padStart(2, '0')}`;
        } else if (newNode.type === DeviceType.SERVER) {
            finalLabel = `SRV-${nextNumber.toString().padStart(2, '0')}`;
        }

        // Initialize ports if device has defaultPorts
        const nodeWithPorts = deviceDef.defaultPorts ? {
            ...newNode,
            label: finalLabel, // Apply smart label
            ports: {
                total: deviceDef.defaultPorts,
                used: 0,
                available: deviceDef.defaultPorts
            }
        } : { ...newNode, label: finalLabel };

        // Try to attach camera nodes to walls automatically
        let finalNode = nodeWithPorts;
        if (nodeWithPorts.type.includes('CAMERA')) {
            console.log('[DEBUG] Attaching camera to wall...', { position: { x: nodeWithPorts.x, y: nodeWithPorts.y }, wallCount: project.walls.length });
            finalNode = attachNodeToWall(nodeWithPorts, project.walls);
            console.log('[DEBUG] After attachment:', { hasWallMount: !!finalNode.wallMount, wallMountId: finalNode.wallMount?.hostWallId });
        }

        setProject(prev => ({
            ...prev,
            nodes: [...prev.nodes, finalNode],
            mode: 'SELECT',
            addingType: null,
            selectedIds: [finalNode.id]
        }), true);
    }, [setProject, project.walls]);

    const handleRecalculateWallMounts = useCallback(() => {
        setProject(prev => {
            const updatedNodes = prev.nodes.map(node => {
                // Only recalculate for cameras
                if (!node.type.includes('CAMERA')) {
                    return node;
                }

                // Remove old wall mount and recalculate
                const nodeWithoutMount = { ...node, wallMount: undefined };
                return attachNodeToWall(nodeWithoutMount, prev.walls);
            });

            return {
                ...prev,
                nodes: updatedNodes
            };
        }, false);
    }, [setProject]);

    const handleAddWall = useCallback((wall: Wall) => {
        setProject(prev => ({
            ...prev,
            walls: [...prev.walls, wall],
            selectedIds: [wall.id]
        }), true);
    }, [setProject]);

    const handleAddStructure = useCallback((structure: Structure) => {
        setProject(prev => ({
            ...prev,
            structures: [...prev.structures, structure],
            mode: 'SELECT',
            addingStructureType: null,
            selectedIds: [structure.id]
        }), true);
    }, [setProject]);

    const handleAddNote = useCallback((note: Note) => {
        setProject(prev => ({
            ...prev,
            notes: [...prev.notes, note],
            mode: 'SELECT',
            selectedIds: [note.id]
        }), true);
    }, [setProject]);

    const handleBatchMove = useCallback((updates: { id: string, x: number, y: number }[]) => {
        setProject(prev => {
            const updateMap = new Map(updates.map(u => [u.id, u]));
            return {
                ...prev,
                nodes: prev.nodes.map(n => {
                    if (!updateMap.has(n.id)) return n;

                    const update = updateMap.get(n.id)!;
                    const updatedNode = { ...n, x: update.x, y: update.y };

                    // Specific logic for Cameras: Re-evaluate wall mount
                    if (n.type.includes('CAMERA')) {
                        // Remove old mount to force re-evaluation
                        const nodeClean = { ...updatedNode, wallMount: undefined };
                        // Try to attach to nearby wall (now using 50px threshold)
                        return attachNodeToWall(nodeClean, prev.walls);
                    }

                    return updatedNode;
                }),
                structures: prev.structures.map(s => updateMap.has(s.id) ? { ...s, x: updateMap.get(s.id)!.x, y: updateMap.get(s.id)!.y } : s),
                notes: prev.notes.map(n => updateMap.has(n.id) ? { ...n, x: updateMap.get(n.id)!.x, y: updateMap.get(n.id)!.y } : n)
            };
        }, false);
    }, [setProject]);

    const handleNodeMove = useCallback((id: string, x: number, y: number) => {
        handleBatchMove([{ id, x, y }]);
    }, [handleBatchMove]);

    const handleWallMove = useCallback((id: string, x1: number, y1: number, x2: number, y2: number) => {
        setProject(prev => {
            // Update wall
            const updatedWalls = prev.walls.map(w => w.id === id ? { ...w, x1, y1, x2, y2 } : w);
            const newWall = updatedWalls.find(w => w.id === id);

            if (!newWall) return prev;

            // Update mounted nodes using wallMounting utility
            const updatedNodes = updateMountedNodes(id, newWall, prev.nodes);

            return {
                ...prev,
                walls: updatedWalls,
                nodes: updatedNodes
            };
        }, false);
    }, [setProject]);

    const handleUpdateConnection = useCallback((id: string, updates: Partial<Connection>) => {
        setProject(prev => ({ ...prev, connections: prev.connections.map(c => c.id === id ? { ...c, ...updates } : c) }), true);
    }, [setProject]);

    const handleDeleteConnection = useCallback((id: string) => {
        setProject(prev => {
            // Remove the connection
            const connection = prev.connections.find(c => c.id === id);
            if (!connection) return prev;

            // Update port counts for affected nodes
            const sourceNode = prev.nodes.find(n => n.id === connection.sourceId);
            const targetNode = prev.nodes.find(n => n.id === connection.targetId);

            let updatedNodes = prev.nodes;
            if (sourceNode?.ports) {
                updatedNodes = updatedNodes.map(n => n.id === sourceNode.id ? {
                    ...n,
                    ports: {
                        ...n.ports!,
                        used: Math.max(0, n.ports!.used - 1),
                        available: n.ports!.available + 1
                    }
                } : n);
            }
            if (targetNode?.ports) {
                updatedNodes = updatedNodes.map(n => n.id === targetNode.id ? {
                    ...n,
                    ports: {
                        ...n.ports!,
                        used: Math.max(0, n.ports!.used - 1),
                        available: n.ports!.available + 1
                    }
                } : n);
            }

            return {
                ...prev,
                connections: prev.connections.filter(c => c.id !== id),
                nodes: updatedNodes,
                selectedIds: [] // Deselect after deletion
            };
        }, true);
    }, [setProject]);

    const handleSelect = useCallback((ids: string[]) => {
        setProject(prev => {
            if (prev.mode === 'ASSIGN_INFRA' && prev.assigningInfraType && ids.length === 1) {
                const connection = prev.connections.find(c => c.id === ids[0]);
                if (connection) {
                    return {
                        ...prev,
                        connections: prev.connections.map(c => c.id === ids[0] ? { ...c, infrastructureType: prev.assigningInfraType! } : c),
                    };
                }
            }
            return { ...prev, selectedIds: ids };
        }, false);
    }, [setProject]);

    const handleUpdateNode = useCallback((id: string, updates: Partial<Node>) => {
        setProject(prev => ({ ...prev, nodes: prev.nodes.map(n => n.id === id ? { ...n, ...updates } : n) }), true);
    }, [setProject]);

    const handleUpdateStructure = useCallback((id: string, updates: Partial<Structure>) => {
        setProject(prev => ({ ...prev, structures: prev.structures.map(s => s.id === id ? { ...s, ...updates } : s) }), true);
    }, [setProject]);

    const handleUpdateWall = useCallback((id: string, updates: Partial<Wall>) => {
        setProject(prev => ({ ...prev, walls: prev.walls.map(w => w.id === id ? { ...w, ...updates } : w) }), true);
    }, [setProject]);

    const handleUpdateNote = useCallback((id: string, updates: Partial<Note>) => {
        setProject(prev => ({ ...prev, notes: prev.notes.map(n => n.id === id ? { ...n, ...updates } : n) }), true);
    }, [setProject]);

    const handleDeleteRoom = useCallback((roomId: string) => {
        setProject(prev => ({
            ...prev,
            rooms: prev.rooms.filter(r => r.id !== roomId),
            selectedIds: prev.selectedIds.filter(id => id !== roomId)
        }), true);
    }, [setProject]);

    const handleDeleteSelection = useCallback(() => {
        setProject(prev => {
            if (prev.selectedIds.length === 0) return prev;
            return {
                ...prev,
                nodes: prev.nodes.filter(n => !prev.selectedIds.includes(n.id)),
                connections: prev.connections.filter(c =>
                    !prev.selectedIds.includes(c.id) &&
                    !prev.selectedIds.includes(c.sourceId) &&
                    !prev.selectedIds.includes(c.targetId)
                ),
                walls: prev.walls.filter(w => !prev.selectedIds.includes(w.id)),
                structures: prev.structures.filter(s => !prev.selectedIds.includes(s.id)),
                notes: prev.notes.filter(n => !prev.selectedIds.includes(n.id)),
                rooms: prev.rooms.filter(r => !prev.selectedIds.includes(r.id)),
                infrastructure: (prev.infrastructure || []).filter(i => !prev.selectedIds.includes(i.id)),
                selectedIds: []
            };
        }, true);
    }, [setProject]);

    // New explicit delete for Validation Panel
    const handleDeleteNodes = useCallback((ids: string[]) => {
        setProject(prev => ({
            ...prev,
            nodes: prev.nodes.filter(n => !ids.includes(n.id)),
            connections: prev.connections.filter(c =>
                !ids.includes(c.sourceId) &&
                !ids.includes(c.targetId)
            ),
            selectedIds: prev.selectedIds.filter(id => !ids.includes(id))
        }), true);
    }, [setProject]);

    const handleUpdateRotation = useCallback((id: string, newRotation: number) => {
        setProject(prev => {
            const targetIds = prev.selectedIds.includes(id) ? prev.selectedIds : [id];
            let newState = { ...prev };
            targetIds.forEach(targetId => {
                if (newState.nodes.some(n => n.id === targetId)) {
                    newState.nodes = newState.nodes.map(n => n.id === targetId ? { ...n, rotation: newRotation % 360 } : n);
                }
                else if (newState.structures.some(s => s.id === targetId)) {
                    newState.structures = newState.structures.map(s => s.id === targetId ? { ...s, rotation: newRotation % 360 } : s);
                }
                else if (newState.notes.some(n => n.id === targetId)) {
                    newState.notes = newState.notes.map(n => n.id === targetId ? { ...n, rotation: newRotation % 360 } : n);
                }
            });
            return newState;
        }, true);
    }, [setProject]);

    const handleRotateStep = useCallback((id: string | null, angleToAdd: number) => {
        setProject(prev => {
            const idsToRotate = prev.selectedIds.length > 0 ? prev.selectedIds : (id ? [id] : []);
            if (idsToRotate.length === 0) return prev;
            let newState = { ...prev };
            idsToRotate.forEach(targetId => {
                if (newState.nodes.some(n => n.id === targetId)) {
                    newState.nodes = newState.nodes.map(n => n.id === targetId ? { ...n, rotation: (n.rotation + angleToAdd) % 360 } : n);
                } else if (newState.structures.some(s => s.id === targetId)) {
                    newState.structures = newState.structures.map(s => s.id === targetId ? { ...s, rotation: (s.rotation + angleToAdd) % 360 } : s);
                } else if (newState.notes.some(n => n.id === targetId)) {
                    newState.notes = newState.notes.map(n => n.id === targetId ? { ...n, rotation: ((n.rotation || 0) + angleToAdd) % 360 } : n);
                }
            });
            return newState;
        }, true);
    }, [setProject]);

    // OPTIMIZATION: Atomic batch update for generic properties (Rotation, etc)
    const handleBatchUpdate = useCallback((ids: string[], updates: Partial<Node> | Partial<Structure> | Partial<Note> | Partial<Connection>) => {
        setProject(prev => {
            let newState = { ...prev };
            // Optimization: Create a Set for fast lookup
            const targetSet = new Set(ids);

            // Use simple casting to avoid complex union type issues for now, relying on runtime behavior
            newState.nodes = newState.nodes.map(n => targetSet.has(n.id) ? { ...n, ...updates } as Node : n);
            newState.structures = newState.structures.map(s => targetSet.has(s.id) ? { ...s, ...updates } as Structure : s);
            newState.notes = newState.notes.map(n => targetSet.has(n.id) ? { ...n, ...updates } as Note : n);
            newState.connections = newState.connections.map(c => targetSet.has(c.id) ? { ...c, ...updates } as Connection : c);

            return newState;
        }, true);
    }, [setProject]);

    const toggleLayer = useCallback((layer: keyof ProjectState['layerVisibility']) => {
        const defaults = { nodes: true, connections: true, structures: true, walls: true, notes: true, rooms: true, infrastructure: true };
        setProject(prev => {
            const current = { ...defaults, ...(prev.layerVisibility || {}) };
            return {
                ...prev,
                layerVisibility: { ...current, [layer]: !current[layer] }
            };
        }, false); // No history for visibility toggle
    }, [setProject]);

    const handleConnect = useCallback((sourceId: string, targetId: string) => {
        setProject(prev => {
            const exists = prev.connections.some(
                c => (c.sourceId === sourceId && c.targetId === targetId) || (c.sourceId === targetId && c.targetId === sourceId)
            );
            if (exists) return { ...prev, mode: 'SELECT' };

            // Check port availability
            const source = prev.nodes.find(n => n.id === sourceId);
            const target = prev.nodes.find(n => n.id === targetId);

            if (source && !hasAvailablePorts(source, prev.connections)) {
                // Warning only
                console.warn(`${source.label} over port limit.`);
            }

            if (target && !hasAvailablePorts(target, prev.connections)) {
                // Warning only
                console.warn(`${target.label} over port limit.`);
            }

            // Auto-detect cable type based on devices
            let cableType: 'utp' | 'coax' | 'fiber' = 'utp'; // default
            let connectionType: 'ethernet' | 'fiber' | 'wireless' | 'coax' = 'ethernet';

            // Compatibility Check Matrix
            if (source && target) {
                // 1. Check Recorders (DVR/NVR)
                const isDVR = source.type === DeviceType.DVR || target.type === DeviceType.DVR;
                const isNVR = source.type === DeviceType.NVR || target.type === DeviceType.NVR;
                const recorder = isDVR ? (source.type === DeviceType.DVR ? source : target) : (isNVR ? (source.type === DeviceType.NVR ? source : target) : null);
                const otherDevice = recorder?.id === source.id ? target : source;

                if (recorder) {
                    // Soft Validation: Log/Warn but ALLOW connection
                    const isCamera = otherDevice.type.includes('CAMERA');
                    if (!isCamera) {
                        console.warn(`[Validation] Non-Camera linked to Recorder. Allow but flag.`);
                    }

                    // Strict Camera Type Check (Softened)
                    if (isDVR && otherDevice.type !== DeviceType.CAMERA_ANALOG) {
                        console.warn(`[Validation] Protocol mismatch (DVR needs Analog).`);
                    }
                    if (isNVR && otherDevice.type === DeviceType.CAMERA_ANALOG) {
                        console.warn(`[Validation] Protocol mismatch (NVR needs IP).`);
                    }
                }

                // 2. Determine Cable Type (Auto-Config)
                const isAnalog = source.type === DeviceType.CAMERA_ANALOG || target.type === DeviceType.CAMERA_ANALOG || source.type === DeviceType.DVR || target.type === DeviceType.DVR;
                // Cast to string to avoid Enum check error, as SWITCH_FIBER might be added later
                const isFiber = (source.type as string) === 'SWITCH_FIBER' || (target.type as string) === 'SWITCH_FIBER' || source.type === 'SERVER' || target.type === 'SERVER';

                if (isAnalog) {
                    cableType = 'coax';
                    connectionType = 'coax';
                } else if (isFiber) {
                    cableType = 'fiber';
                    connectionType = 'fiber';
                } else {
                    cableType = 'utp';
                    connectionType = 'ethernet';
                }
            }

            const newConnection: Connection = {
                id: generateUUID(),
                sourceId,
                targetId,
                type: connectionType,
                cableType,
                label: source && target ? `${source.label} ↔ ${target.label}` : undefined,
                metadata: {}
            };

            // Update ports for affected nodes
            const updatedNodes = prev.nodes.map(node => {
                if (node.id === sourceId || node.id === targetId) {
                    return updateNodePorts(node, [...prev.connections, newConnection]);
                }
                return node;
            });

            return {
                ...prev,
                nodes: updatedNodes,
                connections: [...prev.connections, newConnection],
                mode: 'SELECT' // Reset mode after connect
            };
        }, true);
    }, [setProject, generateUUID]);



    const handleSelectType = useCallback((type: DeviceType) => {
        setProject(prev => ({ ...prev, mode: 'ADD', addingType: type, selectedIds: [], assigningInfraType: null }), false);
    }, [setProject]);

    const handleSelectStructureType = useCallback((type: StructureType) => {
        setProject(prev => ({ ...prev, mode: 'ADD_STRUCTURE', addingStructureType: type, selectedIds: [], assigningInfraType: null }), false);
    }, [setProject]);

    const handleSelectInfraType = useCallback((type: string) => {
        setProject(prev => ({ ...prev, mode: 'ASSIGN_INFRA', assigningInfraType: type, selectedIds: [], addingType: null, addingStructureType: null }), false);
    }, [setProject]);

    const setMode = useCallback((mode: ProjectState['mode']) => {
        setProject(prev => ({ ...prev, mode, assigningInfraType: mode === 'ASSIGN_INFRA' ? prev.assigningInfraType : null }), false);
    }, [setProject]);

    const handleUpdateBackground = useCallback((updates: Partial<ProjectState['backgroundImage']>) => {
        setProject(prev => prev.backgroundImage ? { ...prev, backgroundImage: { ...prev.backgroundImage, ...updates } } : prev, true);
    }, [setProject]);

    // INFRASTRUCTURE ACTIONS
    const handleSelectDrawInfra = useCallback((type: InfrastructureType) => {
        setProject(prev => ({
            ...prev,
            mode: 'DRAW_INFRA',
            addingInfraType: type,
            selectedIds: [],
            addingType: null,
            addingStructureType: null,
            assigningInfraType: null
        }), false);
    }, [setProject]);

    const handleAddInfra = useCallback((segment: InfrastructureSegment) => {
        setProject(prev => ({
            ...prev,
            infrastructure: [...(prev.infrastructure || []), segment],
            // Stay in DRAW_INFRA mode
        }), true);

        // Visual feedback: Infrastructure added successfully
        console.log(`[Infrastructure] Added ${segment.type} - Cables will auto-route through it`);
    }, [setProject]);

    const handleUpdateInfra = useCallback((id: string, updates: Partial<InfrastructureSegment>) => {
        setProject(prev => ({
            ...prev,
            infrastructure: (prev.infrastructure || []).map(inf => inf.id === id ? { ...inf, ...updates } : inf)
        }), true);
    }, [setProject]);



    const handleCopy = useCallback(() => {
        if (project.selectedIds.length > 0) {
            const selectedNodes = project.nodes.filter(n => project.selectedIds.includes(n.id));
            const selectedWalls = project.walls.filter(w => project.selectedIds.includes(w.id));
            const selectedStructures = project.structures.filter(s => project.selectedIds.includes(s.id));
            const selectedNotes = project.notes.filter(n => project.selectedIds.includes(n.id));

            // Copy connections ONLY if both endpoints are selected
            const selectedConnections = project.connections.filter(c =>
                project.selectedIds.includes(c.id) ||
                (project.selectedIds.includes(c.sourceId) && project.selectedIds.includes(c.targetId))
            );

            setClipboard({
                nodes: selectedNodes,
                walls: selectedWalls,
                structures: selectedStructures,
                notes: selectedNotes,
                connections: selectedConnections
            });
        }
    }, [project.selectedIds, project.nodes, project.walls, project.structures, project.notes, project.connections]);

    const handlePaste = useCallback(() => {
        if (!clipboard) return;
        const offset = 40;
        const newIds: string[] = [];
        const idMap = new Map<string, string>();

        setProject(prev => {
            const newState = { ...prev };

            const pastedNodes = clipboard.nodes.map((n: Node) => {
                const id = generateUUID();
                idMap.set(n.id, id);
                newIds.push(id);
                return { ...n, id, x: n.x + offset, y: n.y + offset };
            });

            const pastedWalls = clipboard.walls.map((w: Wall) => {
                const id = generateUUID();
                idMap.set(w.id, id);
                newIds.push(id);
                return { ...w, id, x1: w.x1 + offset, y1: w.y1 + offset, x2: w.x2 + offset, y2: w.y2 + offset };
            });

            const pastedStructures = clipboard.structures.map((s: Structure) => {
                const id = generateUUID();
                idMap.set(s.id, id);
                newIds.push(id);
                return { ...s, id, x: s.x + offset, y: s.y + offset };
            });

            const pastedNotes = clipboard.notes.map((n: Note) => {
                const id = generateUUID();
                idMap.set(n.id, id);
                newIds.push(id);
                return { ...n, id, x: n.x + offset, y: n.y + offset };
            });

            const pastedConnections = clipboard.connections.map((c: Connection) => {
                const id = generateUUID();
                // If it's a node-to-node connection, use the new node IDs
                const sourceId = idMap.get(c.sourceId) || c.sourceId;
                const targetId = idMap.get(c.targetId) || c.targetId;
                newIds.push(id);
                return { ...c, id, sourceId, targetId };
            });

            newState.nodes = [...prev.nodes, ...pastedNodes];
            newState.walls = [...prev.walls, ...pastedWalls];
            newState.structures = [...prev.structures, ...pastedStructures];
            newState.notes = [...prev.notes, ...pastedNotes];
            newState.connections = [...prev.connections, ...pastedConnections];

            return { ...newState, selectedIds: newIds };
        }, true);
    }, [clipboard, setProject]);

    const handleBatchConnect = useCallback((targetId: string, sourceIds: string[]) => {
        setProject(prev => {
            const targetNode = prev.nodes.find(n => n.id === targetId);
            if (!targetNode) return prev;

            let currentConnections = [...prev.connections];
            let currentNodes = [...prev.nodes];
            let currentTarget = { ...targetNode };
            let connectedCount = 0;

            sourceIds.forEach(sourceId => {
                if (sourceId === targetId) return;

                // Check if source is a leaf device (can only have 1 connection)
                const sourceNode = currentNodes.find(n => n.id === sourceId);
                if (!sourceNode) return;

                const LEAF_TYPES = ['CAMERA_BULLET', 'CAMERA_DOME', 'CAMERA_PTZ', 'CAMERA_ANALOG', 'WORKSTATION', 'PRINTER'];
                if (LEAF_TYPES.includes(sourceNode.type)) {
                    const existingConn = currentConnections.find(c => c.sourceId === sourceId || c.targetId === sourceId);
                    if (existingConn) return; // Skip - leaf device already connected
                }

                // Check if already connected to this specific target
                const alreadyConnected = currentConnections.some(
                    c => (c.sourceId === sourceId && c.targetId === targetId) ||
                        (c.sourceId === targetId && c.targetId === sourceId)
                );
                if (alreadyConnected) return;

                // Check availability (pass current connections to verify against accumulating count)
                if (!hasAvailablePorts(currentTarget, currentConnections)) return;

                // Determine Cable Type (Smart Detect)
                let connectionType: 'ethernet' | 'fiber' | 'coax' = 'ethernet';
                let cableType: 'utp' | 'coax' | 'fiber' = 'utp';

                const isAnalog = sourceNode.type === DeviceType.CAMERA_ANALOG || sourceNode.type === DeviceType.DVR ||
                    currentTarget.type === DeviceType.CAMERA_ANALOG || currentTarget.type === DeviceType.DVR;

                if (isAnalog) {
                    connectionType = 'coax';
                    cableType = 'coax';
                }

                // Create Connection
                const newConnection: Connection = {
                    id: crypto.randomUUID(),
                    sourceId: sourceId,
                    targetId: targetId,
                    type: connectionType,
                    cableType,
                    metadata: {}
                };
                currentConnections.push(newConnection);

                // Update Ports with connection list
                currentTarget = updateNodePorts(currentTarget, currentConnections);

                const sourceIndex = currentNodes.findIndex(n => n.id === sourceId);
                if (sourceIndex >= 0) {
                    currentNodes[sourceIndex] = updateNodePorts(currentNodes[sourceIndex], currentConnections);
                }

                connectedCount++;
            });

            if (connectedCount === 0) return prev;

            currentNodes = currentNodes.map(n => n.id === targetId ? currentTarget : n);

            return {
                ...prev,
                nodes: currentNodes,
                connections: currentConnections
            };
        }, true);
    }, [setProject]);

    // INSERT ENVIRONMENT TEMPLATE
    const handleInsertTemplate = useCallback((templateId: string, insertX: number, insertY: number) => {
        const template = ENVIRONMENT_TEMPLATES.find(t => t.id === templateId);
        if (!template) return;

        const newNodes: Node[] = [];
        const nodeIdMap = new Map<number, string>();

        // Create nodes
        template.nodes.forEach((nodeTemplate, index) => {
            const nodeId = generateUUID();
            nodeIdMap.set(index, nodeId);

            const deviceDef = DEVICE_CATALOG[nodeTemplate.type];
            newNodes.push({
                id: nodeId,
                type: nodeTemplate.type,
                x: insertX + (nodeTemplate.relativeX * template.dimensions.width),
                y: insertY + (nodeTemplate.relativeY * template.dimensions.height),
                rotation: 0,
                label: nodeTemplate.label || deviceDef.label,
                config: {},
                ports: deviceDef.defaultPorts ? {
                    total: deviceDef.defaultPorts,
                    used: 0,
                    available: deviceDef.defaultPorts
                } : undefined
            });
        });

        // Create connections
        const newConnections: Connection[] = template.connections.map(conn => ({
            id: generateUUID(),
            sourceId: nodeIdMap.get(conn.sourceIndex)!,
            targetId: nodeIdMap.get(conn.targetIndex)!,
            type: conn.type,
            metadata: {}
        }));

        // Create walls
        const newWalls: Wall[] = template.walls ? template.walls.map(w => ({
            id: generateUUID(),
            x1: insertX + (w.relativeX1 * template.dimensions.width),
            y1: insertY + (w.relativeY1 * template.dimensions.height),
            x2: insertX + (w.relativeX2 * template.dimensions.width),
            y2: insertY + (w.relativeY2 * template.dimensions.height),
            thickness: 20,
            passages: [],
            allowPerforation: true,
            perforationCost: 50,
            metadata: {}
        })) : [];

        // Update ports
        const allNodes = [...project.nodes, ...newNodes];
        const allConnections = [...project.connections, ...newConnections];

        const updatedNodes = allNodes.map(node => updateNodePorts(node, allConnections));

        setProject(prev => ({
            ...prev,
            nodes: updatedNodes,
            connections: allConnections,
            walls: [...prev.walls, ...newWalls],
            selectedIds: newNodes.map(n => n.id)
        }), true);
    }, [project, setProject, generateUUID]);

    const handleUpgradeInfrastructure = useCallback((ids: string[]) => {
        setProject(prev => {
            const newInfra = (prev.infrastructure || []).map(seg => {
                if (!ids.includes(seg.id)) return seg;

                // Upgrade Logic: Map old pixel defaults to new MM defaults
                let newWidth = seg.width;
                if (seg.type === 'TRAY' && (!seg.width || seg.width < 50)) newWidth = 100; // 100mm default
                if (seg.type === 'CONDUIT' && (!seg.width || seg.width < 15)) newWidth = 25; // 25mm default
                if (seg.type === 'SHAFT' && (!seg.width || seg.width < 100)) newWidth = 400;
                if (seg.type === 'UNDERFLOOR' && (!seg.width || seg.width < 100)) newWidth = 600;

                return { ...seg, width: newWidth };
            });
            return { ...prev, infrastructure: newInfra };
        }, true);
    }, [setProject]);

    const handleBulkConnectionUpdate = useCallback((updates: { id: string, changes: Partial<Connection> }[]) => {
        setProject(prev => {
            const updateMap = new Map(updates.map(u => [u.id, u.changes]));
            return {
                ...prev,
                connections: prev.connections.map(c =>
                    updateMap.has(c.id) ? { ...c, ...updateMap.get(c.id)! } : c
                )
            };
        }, true);
    }, [setProject]);

    const handleAutoLabel = useCallback(() => {
        setProject(prev => generateLabels(prev), true);
    }, [setProject]);

    return {
        handleNodeAdd,
        handleAddWall,
        handleAddStructure,
        handleAddNote,
        handleBatchMove,
        handleNodeMove,
        handleWallMove,
        handleUpdateConnection,
        handleDeleteConnection,
        handleSelect,
        handleUpdateNode,
        handleUpdateStructure,
        handleUpdateWall,
        handleUpdateNote,

        handleDeleteSelection,
        handleDeleteNodes,
        handleUpdateRotation,
        handleRotateStep,
        handleConnect,
        handleSelectType,
        handleSelectStructureType,
        handleSelectInfraType,
        setMode,
        handleUpdateBackground,
        handleCopy,
        handlePaste,
        clipboard,
        setClipboard,
        handleAutoDetectRooms,
        handleUpdateRoom,
        handleDetectRoomAtPoint,
        handleDeleteRoom,
        handleBatchUpdate,
        handleBatchConnect,
        toggleLayer,
        handleUpgradeInfrastructure, // Export new action
        // INFRA EXPORTS
        handleSelectDrawInfra,
        handleAddInfra,
        handleUpdateInfra,
        // WALL MOUNT
        handleRecalculateWallMounts,
        // TEMPLATES
        handleInsertTemplate,
        handleAutoLabel,
        handleBulkConnectionUpdate
    };
}
