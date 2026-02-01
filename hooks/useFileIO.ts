
import React, { useCallback } from 'react';
import { ProjectState, Wall, Node, Connection, Structure, Note, Room, DeviceType } from '../types';
import { DEVICE_CATALOG, PIXELS_PER_METER, INFRASTRUCTURE_CATALOG, INFRASTRUCTURE_SPECS } from '../constants';
import { WALL_PASSAGE_TYPES } from '../utils/wallPassages';
import { useToast } from '../components/Toast';
import { validateProject, sanitizeProject } from '../utils/dataValidation';
import { updateNodePorts } from '../utils/portManagement';
import { generateInfrastructureBOM, calculateInfrastructureCost } from '../utils/infrastructureBOM';
import { generateBOM, generateListaCompra } from '../utils/bomGenerator';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

// ============================================================================
// DATA MIGRATION: Ensure old projects get new properties automatically
// ============================================================================

// Migrate walls to include new properties
const migrateWalls = (walls: any[]): Wall[] => {
    return walls.map(wall => ({
        id: wall.id,
        x1: wall.x1,
        y1: wall.y1,
        x2: wall.x2,
        y2: wall.y2,
        thickness: wall.thickness ?? 8,
        material: wall.material ?? 'concrete',
        isLoadBearing: wall.isLoadBearing ?? true,
        metadata: wall.metadata || {},
        // Wall Mounting System
        passages: wall.passages || [],
        allowPerforation: wall.allowPerforation ?? true,
        perforationCost: wall.perforationCost ?? 2.0
    }));
};

// Migrate nodes to include new properties
const migrateNodes = (nodes: any[]): Node[] => {
    return nodes.map(node => {
        // Determine camera type based on DeviceType
        let cameraConfig = node.cameraConfig;
        if (!cameraConfig && node.type?.includes('CAMERA')) {
            const isAnalog = node.type === 'CAMERA_ANALOG';
            cameraConfig = {
                cameraType: isAnalog ? 'analog' : 'ip',
                model: node.config?.model || '',
                resolution: node.config?.resolution || '2MP',
                lens: '2.8mm',
                fov: node.config?.fov || 103,
                poeEnabled: !isAnalog,
                poePower: isAnalog ? 0 : 7,
                bitrate: 4096,
                recordingProfile: 'continuous',
                fps: 25
            };
        }

        // Determine switch config
        let switchConfig = node.switchConfig;
        if (!switchConfig && node.type === 'SWITCH_POE') {
            switchConfig = {
                totalPorts: node.ports?.total || 8,
                portSpeed: '1000',
                poePerPort: 30,
                totalPoeBudget: 120,
                vlanSupport: false
            };
        }

        // Determine NVR config
        let nvrConfig = node.nvrConfig;
        if (!nvrConfig && node.type === 'NVR') {
            nvrConfig = {
                channels: node.ports?.total || 8,
                storageCapacity: 2000,
                recordingMode: 'continuous',
                compressionFormat: 'H.265'
            };
        }

        return {
            id: node.id,
            type: node.type,
            x: node.x,
            y: node.y,
            rotation: node.rotation ?? 0,
            label: node.label ?? '',
            config: {
                ip: node.config?.ip ?? '',
                model: node.config?.model ?? '',
                resolution: node.config?.resolution ?? '',
                fov: node.config?.fov ?? 90,
                range: node.config?.range ?? 10
            },
            ports: node.ports || {
                total: 1,
                used: 0,
                available: 1
            },
            cameraConfig,
            switchConfig,
            nvrConfig
        };
    });
};

/** Sugere nome para equipamento por tipo (ex.: CAM-01, SW-02, R01). */
function getSuggestedLabelPrefix(type: DeviceType): string {
    if (type.includes('CAMERA')) return 'CAM-';
    if (type === DeviceType.SWITCH_POE || type === DeviceType.SWITCH) return 'SW-';
    if (type === DeviceType.NVR) return 'NVR';
    if (type === DeviceType.DVR) return 'DVR';
    if (type === DeviceType.RACK) return 'R';
    if (type === DeviceType.ROUTER) return 'RTR-';
    if (type === DeviceType.WORKSTATION) return 'PC-';
    if (type === DeviceType.WIFI_AP) return 'AP-';
    if (type === DeviceType.PRINTER) return 'PRT-';
    if (type === DeviceType.SERVER) return 'SRV-';
    return 'EQ-';
}

/** Aplica sugestão de nome em nós importados com rótulo genérico ou vazio. */
function suggestLabelsForImportedNodes(nodes: Node[]): Node[] {
    const byType = new Map<DeviceType, Node[]>();
    nodes.forEach((n) => {
        const list = byType.get(n.type) || [];
        list.push(n);
        byType.set(n.type, list);
    });
    byType.forEach((list) => list.sort((a, b) => a.id.localeCompare(b.id)));

    return nodes.map((node) => {
        const label = (node.label || '').trim();
        const catalogLabel = DEVICE_CATALOG[node.type]?.label || '';
        const isGeneric =
            !label ||
            label === catalogLabel ||
            (node.type === DeviceType.RACK && (label.startsWith('Rack') || label === 'Rack 19"'));
        if (!isGeneric) return node;

        const sameType = byType.get(node.type) || [];
        const index = sameType.findIndex((n) => n.id === node.id);
        const num = (index >= 0 ? index : 0) + 1;
        const prefix = getSuggestedLabelPrefix(node.type);
        const suggested =
            prefix === 'NVR' || prefix === 'DVR'
                ? `${prefix}${String(num).padStart(2, '0')}`
                : `${prefix}${String(num).padStart(2, '0')}`;
        return { ...node, label: suggested };
    });
}

// Migrate connections to include new properties
const migrateConnections = (connections: any[]): Connection[] => {
    return connections.map(conn => ({
        id: conn.id,
        sourceId: conn.sourceId,
        targetId: conn.targetId,
        type: conn.type ?? 'ethernet',
        cableType: conn.cableType ?? 'utp',
        infrastructureType: conn.infrastructureType ?? undefined,
        label: conn.label ?? undefined,
        metadata: conn.metadata || {},
        textOffset: conn.textOffset || { x: 0, y: 0 }
    }));
};

// Migrate structures to include new properties
const migrateStructures = (structures: any[]): Structure[] => {
    return structures.map(struct => ({
        id: struct.id,
        type: struct.type,
        x: struct.x,
        y: struct.y,
        rotation: struct.rotation ?? 0
    }));
};

// Migrate notes to include new properties
const migrateNotes = (notes: any[]): Note[] => {
    return notes.map(note => ({
        id: note.id,
        x: note.x,
        y: note.y,
        text: note.text,
        fontSize: note.fontSize ?? 14,
        color: note.color ?? '#3b82f6',
        rotation: note.rotation ?? 0,
        style: note.style ?? 'text',
        width: note.width ?? 150,
        height: note.height ?? 80
    }));
};

// Migrate rooms to include new properties
const migrateRooms = (rooms: any[]): Room[] => {
    return rooms.map(room => ({
        id: room.id,
        label: room.label ?? 'Room',
        type: room.type ?? 'room',
        polygon: room.polygon || [],
        bounds: room.bounds || {
            minX: 0,
            minY: 0,
            maxX: 100,
            maxY: 100,
            width: 100,
            height: 100
        },
        area: room.area ?? 0,
        color: room.color ?? '#3b82f6',
        centerX: room.centerX ?? 0,
        centerY: room.centerY ?? 0,
        manual: room.manual ?? false
    }));
};

export function useFileIO(
    project: ProjectState,
    setProject: (value: ProjectState | ((prev: ProjectState) => ProjectState), commitToHistory?: boolean) => void
) {
    const { toast, success, error: toastError } = useToast();

    const handleDownloadJSON = useCallback(() => {
        try {
            // Validação básica
            if (!project || (!project.nodes.length && !project.walls.length)) {
                toastError('Não há conteúdo para salvar. Adicione elementos ao projeto primeiro.');
                return;
            }

            const jsonString = JSON.stringify(project, null, 2);
            
            // Verificar tamanho do arquivo (limite de ~10MB)
            const sizeInMB = new Blob([jsonString]).size / (1024 * 1024);
            if (sizeInMB > 10) {
                toastError('Projeto muito grande para salvar. Tente remover elementos desnecessários.');
                return;
            }

            const blob = new Blob([jsonString], { type: "application/json" });
            const url = URL.createObjectURL(blob);

            const link = document.createElement('a');
            link.href = url;
            const dateStr = new Date().toISOString().split('T')[0];
            link.download = `netplan_projeto_${dateStr}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
            success('Projeto salvo com sucesso!');
        } catch (e) {
            console.error("Erro ao exportar projeto:", e);
            const errorMessage = e instanceof Error ? e.message : 'Erro desconhecido';
            toastError(`Erro ao salvar arquivo: ${errorMessage}`);
        }
    }, [project, toast, success, toastError]);

    const handleLoadJSON = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validação de tipo de arquivo
        if (!file.name.endsWith('.json')) {
            toastError('Por favor, selecione um arquivo JSON válido.');
            e.target.value = '';
            return;
        }

        // Validação de tamanho (limite de 10MB)
        if (file.size > 10 * 1024 * 1024) {
            toastError('Arquivo muito grande. Limite: 10MB.');
            e.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const json = JSON.parse(event.target?.result as string);

                // Validação básica da estrutura do JSON
                if (typeof json !== 'object' || json === null) {
                    throw new Error('Formato de arquivo inválido.');
                }

                // Validate project data
                const validation = validateProject(json);
                if (!validation.isValid) {
                    console.warn('Projeto com erros de validação:', validation.errors);
                    toast(`Projeto carregado com ${validation.errors.length} erro(s) encontrado(s).`, 'warning', 5000);
                } else if (validation.warnings.length > 0) {
                    console.info('Avisos de validação:', validation.warnings);
                }

                // Sanitize and fix common issues
                const sanitized = sanitizeProject(json);

                // MIGRATE ALL DATA: Apply default values for new properties on all objects
                const migratedWalls = json.walls ? migrateWalls(json.walls) : [];
                const migratedNodes = json.nodes ? migrateNodes(json.nodes) : [];
                const migratedConnections = json.connections ? migrateConnections(json.connections) : [];
                const migratedStructures = json.structures ? migrateStructures(json.structures) : [];
                const migratedNotes = json.notes ? migrateNotes(json.notes) : [];
                const migratedRooms = json.rooms ? migrateRooms(json.rooms) : [];

                // Recalcular portas a partir das conexões (evita "todas as portas conectadas" ao importar)
                const nodesWithRecalculatedPorts = migratedNodes.map((n) =>
                    n.ports ? updateNodePorts(n, migratedConnections) : n
                );

                // Sugestão de nome para equipamentos importados com rótulo genérico ou vazio
                const nodesWithSuggestedLabels = suggestLabelsForImportedNodes(nodesWithRecalculatedPorts);

                const newState = {
                    ...sanitized,
                    nodes: nodesWithSuggestedLabels,
                    connections: migratedConnections,
                    walls: migratedWalls,
                    structures: migratedStructures,
                    notes: migratedNotes,
                    rooms: migratedRooms,
                    backgroundImage: sanitized.backgroundImage || json.backgroundImage || null,
                    selectedIds: sanitized.selectedIds || json.selectedIds || (json.selectedId ? [json.selectedId] : []),
                    mode: 'SELECT' as const,
                    assigningInfraType: null,
                    infrastructure: sanitized.infrastructure || json.infrastructure || []
                };
                setProject(newState, true);
                success(`Projeto carregado: ${migratedNodes.length} equipamentos, ${migratedWalls.length} paredes`);
            } catch (err) {
                console.error('Erro ao carregar JSON:', err);
                const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido';
                toastError(`Erro ao ler arquivo: ${errorMessage}`);
            }
        };
        reader.onerror = () => {
            toastError('Erro ao ler o arquivo. Tente novamente.');
        };
        reader.readAsText(file);
        e.target.value = '';
    }, [project, setProject, success, toastError]);

    const handleExportProfessional = useCallback(async (config: any) => {
        const svgElement = document.getElementById('project-canvas') as unknown as SVGSVGElement | null;
        if (!svgElement) {
            alert("Erro interno: Canvas não encontrado.");
            return;
        }

        // ============================================================================
        // STEP 1: CALCULATE ACCURATE BOUNDING BOX OF ALL VISIBLE CONTENT
        // ============================================================================
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        let hasContent = false;
        let hasWalls = false;

        const checkPoint = (x: number, y: number) => {
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
            hasContent = true;
        };

        // PRIORITY 1: Always capture walls first - they define the structure
        if (project.walls && project.walls.length > 0) {
            project.walls.forEach(w => {
                checkPoint(w.x1, w.y1);
                checkPoint(w.x2, w.y2);
            });
            hasWalls = true;
        }

        // PRIORITY 2: Always include structures (doors, windows)
        if (project.structures && project.structures.length > 0) {
            project.structures.forEach(s => {
                checkPoint(s.x - (s.width || 50) / 2, s.y - (s.height || 50) / 2);
                checkPoint(s.x + (s.width || 50) / 2, s.y + (s.height || 50) / 2);
            });
        }

        // PRIORITY 3: Always include nodes/equipment
        if (project.nodes && project.nodes.length > 0) {
            project.nodes.forEach(n => {
                checkPoint(n.x - 20, n.y - 20);
                checkPoint(n.x + 20, n.y + 20);
            });
        }

        // PRIORITY 4: Include rooms ONLY if they're properly defined and within walls
        // Skip rooms with invalid bounds to avoid expanding the bounding box unnecessarily
        if (project.rooms && project.rooms.length > 0 && hasWalls) {
            project.rooms.forEach(r => {
                // Validate room bounds before including
                if (r.bounds && r.bounds.minX < r.bounds.maxX && r.bounds.minY < r.bounds.maxY) {
                    checkPoint(r.bounds.minX, r.bounds.minY);
                    checkPoint(r.bounds.maxX, r.bounds.maxY);
                }
            });
        }

        // PRIORITY 5: Include notes
        if (project.notes && project.notes.length > 0) {
            project.notes.forEach(n => {
                checkPoint(n.x, n.y);
                checkPoint(n.x + (n.width || 150), n.y + (n.height || 80));
            });
        }

        if (!hasContent) {
            alert("❌ Não há conteúdo visível para exportar. Verifique quais camadas estão ativas.");
            return;
        }

        // Calculate content dimensions and smart padding
        const contentW_raw = maxX - minX;
        const contentH_raw = maxY - minY;
        const diagonalMeters = Math.sqrt(Math.pow(contentW_raw / PIXELS_PER_METER, 2) + Math.pow(contentH_raw / PIXELS_PER_METER, 2));

        // STABLE PADDING: Minimal padding for technical layout
        let paddingPercent = 0.03; // 3% padding for maximum usage
        if (contentW_raw < 500 || contentH_raw < 500) {
            paddingPercent = 0.05; // 5% for tiny content
        }

        const paddingX = Math.max(contentW_raw * paddingPercent, 10);
        const paddingY = Math.max(contentH_raw * paddingPercent, 10);

        minX -= paddingX;
        minY -= paddingY;
        maxX += paddingX;
        maxY += paddingY;

        const contentW = maxX - minX;
        const contentH = maxY - minY;

        console.log(`[EXPORT DEBUG] Content: ${contentW.toFixed(0)}×${contentH.toFixed(0)}px | Diagonal: ${diagonalMeters.toFixed(1)}m`);

        // ============================================================================
        // STEP 2: PAPER CONFIGURATION & MARGINS
        // ============================================================================
        const isLandscape = config.orientation === 'landscape';
        const paperW_mm = config.paperSize === 'a3' ? (isLandscape ? 420 : 297) : (isLandscape ? 297 : 210);
        const paperH_mm = config.paperSize === 'a3' ? (isLandscape ? 297 : 420) : (isLandscape ? 210 : 297);

        const margin_mm = 6; // Thinner margins for professional look
        // FOR 2-PAGE LAYOUT: Page 1 has ONLY the plant, no title block or footer
        // So we use ALL available space on page 1 for maximum content size
        const availableW_mm = paperW_mm - (margin_mm * 2);
        const availableH_mm = paperH_mm - (margin_mm * 2);

        // ============================================================================
        // STEP 3: AUTOMATIC FIT-TO-PAGE SCALE CALCULATION
        // ============================================================================
        const contentW_m = contentW / PIXELS_PER_METER;
        const contentH_m = contentH / PIXELS_PER_METER;

        // Define technical scales (in order from largest to smallest)
        const TECHNICAL_SCALES = [
            { ratio: 1 / 10, label: '1:10' },
            { ratio: 1 / 20, label: '1:20' },
            { ratio: 1 / 25, label: '1:25' },
            { ratio: 1 / 50, label: '1:50' },
            { ratio: 1 / 75, label: '1:75' },
            { ratio: 1 / 100, label: '1:100' },
            { ratio: 1 / 125, label: '1:125' },
            { ratio: 1 / 150, label: '1:150' },
            { ratio: 1 / 200, label: '1:200' },
            { ratio: 1 / 250, label: '1:250' },
            { ratio: 1 / 500, label: '1:500' },
            { ratio: 1 / 750, label: '1:750' },
            { ratio: 1 / 1000, label: '1:1000' }
        ];

        let scaleRatio: number;
        let selectedScaleLabel: string;

        if (config.scale === 'fit' || !config.scale) {
            // FIT-TO-PAGE MODE: INTELLIGENT PRINT-COMPATIBLE SCALING
            // Automatically selects the best technical scale for the project size
            const scaleW = (availableW_mm / 1000) / contentW_m;
            const scaleH = (availableH_mm / 1000) / contentH_m;
            const maxPossibleScale = Math.min(scaleW, scaleH);

            // INCREASED OCCUPANCY: Aim for 92-95% of available area
            const targetScale = maxPossibleScale * 0.95;

            // Find largest technical scale that is LESS than or equal to targetScale
            let chosenScale = TECHNICAL_SCALES[TECHNICAL_SCALES.length - 1];
            for (const scale of TECHNICAL_SCALES) {
                if (scale.ratio <= targetScale) {
                    chosenScale = scale;
                    break;
                }
            }

            scaleRatio = chosenScale.ratio;
            selectedScaleLabel = chosenScale.label;
            console.log(`[EXPORT PRINT] Project: ${diagonalMeters.toFixed(1)}m | Paper: ${paperW_mm}×${paperH_mm}mm | Scale: ${selectedScaleLabel}`);
        } else {
            // MANUAL SCALE: Parse user-selected scale
            const scaleParts = config.scale.split(':');
            const scaleDenominator = scaleParts.length > 1 ? parseInt(scaleParts[1]) : 100;
            scaleRatio = 1 / (scaleDenominator || 100);
            selectedScaleLabel = config.scale;
        }

        // ============================================================================
        // STEP 4: VALIDATE CONTENT OCCUPANCY & LEGIBILITY
        // ============================================================================
        const renderW_mm = contentW_m * scaleRatio * 1000;
        const renderH_mm = contentH_m * scaleRatio * 1000;
        const occupancy = (renderW_mm * renderH_mm) / (availableW_mm * availableH_mm);

        console.log(`[EXPORT] Scale: ${selectedScaleLabel} | Occupancy: ${(occupancy * 100).toFixed(1)}% | Render: ${renderW_mm.toFixed(0)}×${renderH_mm.toFixed(0)}mm | Content: ${contentW_m.toFixed(1)}×${contentH_m.toFixed(1)}m`);

        // Validação simplificada: em modo FIT, sempre permite (o algoritmo garante bom tamanho)
        if (config.scale !== 'fit' && occupancy < 0.40) {
            // Escala manual muito pequena
            const proceed = confirm(
                `⚠️ AVISO: Conteúdo pequeno na escala selecionada!\n\n` +
                `Ocupação: ${(occupancy * 100).toFixed(0)}% da folha\n` +
                `Escala: ${selectedScaleLabel}\n\n` +
                `Sugestão: Use escala 'Ajustar à Página' para melhor resultado.\n\n` +
                `Deseja continuar mesmo assim?`
            );
            if (!proceed) return;
        }

        if (renderW_mm > availableW_mm * 1.15 || renderH_mm > availableH_mm * 1.15) {
            // Excede muito - precisa de ajuste
            const proceed = confirm(
                `⚠️ AVISO: Conteúdo excede a área da folha!\n\n` +
                `Dimensões: ${renderW_mm.toFixed(0)}×${renderH_mm.toFixed(0)}mm\n` +
                `Disponível: ${availableW_mm.toFixed(0)}×${availableH_mm.toFixed(0)}mm\n` +
                `Escala: ${selectedScaleLabel}\n\n` +
                `Use uma escala maior (ex: 1:50 → 1:100).\n\n` +
                `Deseja continuar?`
            );
            if (!proceed) return;
        }

        // ============================================================================
        // STEP 5: HIGH RESOLUTION RENDERING (300 DPI FOR PROFESSIONAL PRINT)
        // ============================================================================
        const DPI = 300;
        const mmToPx = DPI / 25.4;
        const canvasW = Math.round(paperW_mm * mmToPx);
        const canvasH = Math.round(paperH_mm * mmToPx);

        const svgRenderW = contentW_m * scaleRatio * 1000 * mmToPx;
        const svgRenderH = contentH_m * scaleRatio * 1000 * mmToPx;

        // TECHNICAL STROKE WEIGHTS (for CAD-like appearance)
        const isFieldMode = config.fieldMode === true;
        const sw_wall = 1.1;           // Main walls - thick for hierarchy
        const sw_cable = 0.35;         // Cables - medium
        const sw_structure = 0.6;      // Structural elements
        const sw_thin = 0.25;          // Doors, windows - thin
        const sw_room = 0.2;           // Room outlines - discrete

        const toSvgPx = contentW / svgRenderW;
        const getSvgSw = (mm: number) => mm * mmToPx * toSvgPx;

        // Smart font sizes based on field mode
        const fs_node = isFieldMode ? 4.8 : 3.2;
        const fs_room = isFieldMode ? 5.2 : 3.8;
        const fs_note = isFieldMode ? 3.5 : 2.5;

        // ============================================================================
        // STEP 6: SVG CLONING & STYLING FOR TECHNICAL DRAWING
        // ============================================================================
        const clone = svgElement.cloneNode(true) as SVGSVGElement;
        const style = document.createElement('style');

        // Professional technical drawing styles - BLACK ON WHITE
        style.textContent = `
            * { box-sizing: border-box; }
            text { font-family: 'Arial', 'Helvetica', sans-serif; letter-spacing: 0.3px; }
            #bg-rect { display: none !important; }
            
            /* WALLS: Heavy black lines for primary hierarchy */
            .print-wall-base { 
                stroke: #000000 !important; 
                stroke-width: ${getSvgSw(sw_wall)}px !important;
                fill: none !important;
                stroke-linecap: square !important;
                stroke-linejoin: miter !important;
            }
            
            /* NODES: High visibility circles */
            .print-node-circle { 
                stroke: #000000 !important; 
                stroke-width: ${getSvgSw(0.4)}px !important; 
                fill: #ffffff !important;
            }
            
            /* NODE LABELS: Large bold text for field identification */
            .print-node-label { 
                fill: #000000 !important; 
                font-weight: 900; 
                font-size: ${getSvgSw(fs_node)}px !important;
                text-anchor: middle !important;
            }
            
            /* CONNECTIONS: Technical thin lines */
            .print-connection { 
                stroke: #000000 !important; 
                stroke-width: ${getSvgSw(sw_cable)}px !important;
                fill: none !important;
            }
            
            /* STRUCTURES: Main architectural elements */
            .print-structure-rect { 
                fill: #ffffff !important; 
                stroke: #000000 !important; 
                stroke-width: ${getSvgSw(sw_structure)}px !important;
            }
            
            /* DOORS/WINDOWS: Fine technical details */
            .print-door-arc { 
                stroke: #000000 !important; 
                stroke-width: ${getSvgSw(sw_thin)}px !important; 
                fill: none !important;
                stroke-dasharray: ${getSvgSw(1.5)},${getSvgSw(1.5)} !important; 
            }
            
            .print-window-glass { 
                fill: #ffffff !important; 
                stroke: #000000 !important; 
                stroke-width: ${getSvgSw(sw_thin)}px !important;
            }
            
            /* ROOMS: Very discrete zones */
            .print-room-polygon { 
                fill: none !important; 
                stroke: #555555 !important; 
                stroke-width: ${getSvgSw(sw_room)}px !important;
                stroke-dasharray: ${getSvgSw(2)},${getSvgSw(2)} !important;
            }
            
            .print-room-text { 
                fill: #000000 !important; 
                font-weight: bold; 
                font-size: ${getSvgSw(fs_room)}px !important;
                text-anchor: middle !important;
                text-transform: uppercase !important;
            }
            
            /* NOTES & ANNOTATIONS */
            .print-label { 
                fill: #000000 !important; 
                font-size: ${getSvgSw(fs_note)}px !important;
                font-weight: normal !important;
            }
            
            /* ICON SIMPLIFICATION for Field Mode */
            ${isFieldMode ? `
                .device-icon-path { display: none !important; }
                .device-simple-box { display: block !important; stroke-width: 1px !important; }
            ` : ''}

            /* LAYER VISIBILITY */
            ${!config.layers.nodes ? '.layer-nodes { display: none !important; }' : ''}
            ${!config.layers.walls ? '.layer-walls { display: none !important; }' : ''}
            ${!config.layers.structures ? '.layer-structures { display: none !important; }' : ''}
            ${!config.layers.connections ? '.layer-connections { display: none !important; }' : ''}
            ${!config.layers.rooms ? '.room-overlay { display: none !important; }' : ''}
            ${!config.layers.notes ? '.layer-notes { display: none !important; }' : ''}
        `;
        clone.prepend(style);
        clone.setAttribute('width', svgRenderW.toString());
        clone.setAttribute('height', svgRenderH.toString());
        clone.setAttribute('viewBox', `${minX} ${minY} ${contentW} ${contentH}`);

        const serializer = new XMLSerializer();
        const svgStr = serializer.serializeToString(clone);
        const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(svgBlob);

        return new Promise<void>((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
                try {
                    const canvas = document.createElement("canvas");
                    canvas.width = canvasW;
                    canvas.height = canvasH;
                    const ctx = canvas.getContext("2d");
                    if (!ctx) {
                        reject(new Error("Não foi possível obter contexto do canvas 2D"));
                        return;
                    }

                    // WHITE BACKGROUND for professional print
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(0, 0, canvasW, canvasH);

                    // CENTER CONTENT on page
                    const drawX = (margin_mm * mmToPx) + (availableW_mm * mmToPx - svgRenderW) / 2;
                    const drawY = (margin_mm * mmToPx) + (availableH_mm * mmToPx - svgRenderH) / 2;
                    ctx.drawImage(img, drawX, drawY, svgRenderW, svgRenderH);

                    // ========================================================================
                    // PAGE 1 - PLANT ONLY (NO TITLE BLOCK FOR 2-PAGE LAYOUT)
                    // Since we're using 2-page layout (plant + technical sheet),
                    // render ONLY the plant content without footer/scale bar/title block
                    // ========================================================================
                    ctx.strokeStyle = "#000000";
                    ctx.lineWidth = 1.5 * mmToPx;
                    ctx.strokeRect(margin_mm * mmToPx, margin_mm * mmToPx, availableW_mm * mmToPx, availableH_mm * mmToPx);

                    // Export format handling
                    if (config.format === 'pdf') {
                        const imgData = canvas.toDataURL("image/jpeg", 1.0);
                        const doc = new jsPDF({
                            orientation: config.orientation,
                            unit: 'mm',
                            format: config.paperSize
                        });

                        // PAGE 1: Full-bleed plant drawing (maximize content)
                        doc.addImage(imgData, 'JPEG', 0, 0, paperW_mm, paperH_mm);

                        // PAGE 2: Technical information sheet
                        doc.addPage();
                        const margin = 10;
                        const pageW = doc.internal.pageSize.getWidth();
                        const pageH = doc.internal.pageSize.getHeight();
                        let yPos = margin;

                        // Title
                        doc.setFontSize(16);
                        doc.setTextColor(0, 0, 0);
                        doc.text("FOLHA TÉCNICA", pageW / 2, yPos, { align: 'center' });
                        yPos += 8;

                        // Divider line
                        doc.setDrawColor(0);
                        doc.line(margin, yPos, pageW - margin, yPos);
                        yPos += 6;

                        // Project info
                        doc.setFontSize(10);
                        doc.setFont(undefined, 'bold');
                        doc.text("PROJETO", margin, yPos);
                        doc.setFont(undefined, 'normal');
                        doc.text(config.title || "Sem título", margin + 40, yPos);
                        yPos += 8;

                        doc.setFont(undefined, 'bold');
                        doc.text("ESCALA", margin, yPos);
                        doc.setFont(undefined, 'normal');
                        doc.text(selectedScaleLabel, margin + 40, yPos);
                        yPos += 8;

                        doc.setFont(undefined, 'bold');
                        doc.text("CLIENTE", margin, yPos);
                        doc.setFont(undefined, 'normal');
                        doc.text(config.client || "—", margin + 40, yPos);
                        yPos += 8;

                        doc.setFont(undefined, 'bold');
                        doc.text("DATA", margin, yPos);
                        doc.setFont(undefined, 'normal');
                        doc.text(new Date().toLocaleDateString('pt-BR'), margin + 40, yPos);
                        yPos += 8;

                        doc.setFont(undefined, 'bold');
                        doc.text("AUTOR", margin, yPos);
                        doc.setFont(undefined, 'normal');
                        doc.text(config.author || "NetPlan AI", margin + 40, yPos);
                        yPos += 12;

                        // Divider line
                        doc.line(margin, yPos, pageW - margin, yPos);
                        yPos += 6;

                        // Content summary
                        doc.setFontSize(10);
                        doc.setFont(undefined, 'bold');
                        doc.text("INFORMAÇÕES DA PLANTA", margin, yPos);
                        yPos += 7;

                        doc.setFontSize(9);
                        doc.setFont(undefined, 'normal');

                        const contentW_m = contentW / PIXELS_PER_METER;
                        const contentH_m = contentH / PIXELS_PER_METER;
                        const renderW_mm = contentW_m * scaleRatio * 1000;
                        const renderH_mm = contentH_m * scaleRatio * 1000;

                        doc.text(`Dimensões do projeto: ${contentW_m.toFixed(1)}m × ${contentH_m.toFixed(1)}m`, margin, yPos);
                        yPos += 6;
                        doc.text(`Dimensões renderizadas: ${renderW_mm.toFixed(0)}mm × ${renderH_mm.toFixed(0)}mm`, margin, yPos);
                        yPos += 6;
                        doc.text(`Total de equipamentos: ${project.nodes?.length || 0}`, margin, yPos);
                        yPos += 6;
                        doc.text(`Total de conexões: ${project.connections?.length || 0}`, margin, yPos);
                        yPos += 6;
                        doc.text(`Salas/ambientes: ${project.rooms?.length || 0}`, margin, yPos);
                        yPos += 12;

                        // Divider line
                        doc.line(margin, yPos, pageW - margin, yPos);
                        yPos += 6;

                        // Footer
                        doc.setFontSize(8);
                        doc.setTextColor(120, 120, 120);
                        doc.text(`Gerado por NetPlan AI - ${new Date().toLocaleString('pt-BR')}`, pageW / 2, pageH - 8, { align: 'center' });

                        doc.save(`PLANTA_${(config.title || "projeto").replace(/\s+/g, '_')}.pdf`);
                    } else {
                        // Create 2-page image layout (plant + technical sheet)
                        const totalCanvasH = canvasH * 2;
                        const imageCanvas = document.createElement("canvas");
                        imageCanvas.width = canvasW;
                        imageCanvas.height = totalCanvasH;
                        const imgCtx = imageCanvas.getContext("2d");
                        if (!imgCtx) {
                            alert("Erro ao criar canvas para exportação de imagem");
                            return;
                        }

                        // PAGE 1: Plant drawing (copy from original canvas)
                        imgCtx.fillStyle = "#ffffff";
                        imgCtx.fillRect(0, 0, canvasW, totalCanvasH);
                        imgCtx.drawImage(canvas, 0, 0);

                        // PAGE 2: Technical information sheet
                        const page2Y = canvasH;
                        const margin_px = margin_mm * mmToPx;
                        const titleFontSize = Math.round(16 * mmToPx);
                        const headerFontSize = Math.round(10 * mmToPx);
                        const bodyFontSize = Math.round(9 * mmToPx);
                        const lineHeight = Math.round(6 * mmToPx);

                        // White background for page 2
                        imgCtx.fillStyle = "#ffffff";
                        imgCtx.fillRect(0, page2Y, canvasW, canvasH);

                        // Border
                        imgCtx.strokeStyle = "#000000";
                        imgCtx.lineWidth = 1.5 * mmToPx;
                        imgCtx.strokeRect(margin_px, page2Y + margin_px, canvasW - margin_px * 2, canvasH - margin_px * 2);

                        // Title
                        imgCtx.font = `bold ${titleFontSize}px Arial`;
                        imgCtx.fillStyle = "#000000";
                        imgCtx.textAlign = "center";
                        let yOffset = page2Y + margin_px + titleFontSize + 5 * mmToPx;
                        imgCtx.fillText("FOLHA TÉCNICA", canvasW / 2, yOffset);

                        // Divider line
                        yOffset += 6 * mmToPx;
                        imgCtx.strokeStyle = "#000000";
                        imgCtx.lineWidth = 0.5 * mmToPx;
                        imgCtx.beginPath();
                        imgCtx.moveTo(margin_px, yOffset);
                        imgCtx.lineTo(canvasW - margin_px, yOffset);
                        imgCtx.stroke();

                        // Project info
                        imgCtx.font = `bold ${headerFontSize}px Arial`;
                        imgCtx.textAlign = "left";
                        yOffset += 6 * mmToPx;

                        const labelX = margin_px + 5 * mmToPx;
                        const valueX = margin_px + 40 * mmToPx;

                        // Project
                        imgCtx.fillText("PROJETO", labelX, yOffset);
                        imgCtx.font = `${bodyFontSize}px Arial`;
                        imgCtx.fillText(config.title || "Sem título", valueX, yOffset);
                        yOffset += 8 * mmToPx;

                        // Client
                        imgCtx.font = `bold ${headerFontSize}px Arial`;
                        imgCtx.fillText("CLIENTE", labelX, yOffset);
                        imgCtx.font = `${bodyFontSize}px Arial`;
                        imgCtx.fillText(config.client || "—", valueX, yOffset);
                        yOffset += 8 * mmToPx;

                        // Scale
                        imgCtx.font = `bold ${headerFontSize}px Arial`;
                        imgCtx.fillText("ESCALA", labelX, yOffset);
                        imgCtx.font = `${bodyFontSize}px Arial`;
                        imgCtx.fillText(selectedScaleLabel, valueX, yOffset);
                        yOffset += 8 * mmToPx;

                        // Date
                        imgCtx.font = `bold ${headerFontSize}px Arial`;
                        imgCtx.fillText("DATA", labelX, yOffset);
                        imgCtx.font = `${bodyFontSize}px Arial`;
                        imgCtx.fillText(new Date().toLocaleDateString('pt-BR'), valueX, yOffset);
                        yOffset += 8 * mmToPx;

                        // Author
                        imgCtx.font = `bold ${headerFontSize}px Arial`;
                        imgCtx.fillText("AUTOR", labelX, yOffset);
                        imgCtx.font = `${bodyFontSize}px Arial`;
                        imgCtx.fillText(config.author || "NetPlan AI", valueX, yOffset);
                        yOffset += 12 * mmToPx;

                        // Divider line
                        imgCtx.strokeStyle = "#000000";
                        imgCtx.lineWidth = 0.5 * mmToPx;
                        imgCtx.beginPath();
                        imgCtx.moveTo(margin_px, yOffset);
                        imgCtx.lineTo(canvasW - margin_px, yOffset);
                        imgCtx.stroke();

                        // Content info title
                        yOffset += 6 * mmToPx;
                        imgCtx.font = `bold ${headerFontSize}px Arial`;
                        imgCtx.fillText("INFORMAÇÕES DA PLANTA", labelX, yOffset);
                        yOffset += 7 * mmToPx;

                        // Content details
                        const contentW_m = contentW / PIXELS_PER_METER;
                        const contentH_m = contentH / PIXELS_PER_METER;
                        const renderW_mm = contentW_m * scaleRatio * 1000;
                        const renderH_mm = contentH_m * scaleRatio * 1000;

                        imgCtx.font = `${bodyFontSize}px Arial`;
                        imgCtx.fillText(`Dimensões do projeto: ${contentW_m.toFixed(1)}m × ${contentH_m.toFixed(1)}m`, labelX, yOffset);
                        yOffset += 6 * mmToPx;
                        imgCtx.fillText(`Dimensões renderizadas: ${renderW_mm.toFixed(0)}mm × ${renderH_mm.toFixed(0)}mm`, labelX, yOffset);
                        yOffset += 6 * mmToPx;
                        imgCtx.fillText(`Total de equipamentos: ${project.nodes?.length || 0}`, labelX, yOffset);
                        yOffset += 6 * mmToPx;
                        imgCtx.fillText(`Total de conexões: ${project.connections?.length || 0}`, labelX, yOffset);
                        yOffset += 6 * mmToPx;
                        imgCtx.fillText(`Salas/ambientes: ${project.rooms?.length || 0}`, labelX, yOffset);

                        // Footer
                        imgCtx.font = `${Math.round(8 * mmToPx)}px Arial`;
                        imgCtx.fillStyle = "#808080";
                        imgCtx.textAlign = "center";
                        imgCtx.fillText(`Gerado por NetPlan AI - ${new Date().toLocaleString('pt-BR')}`, canvasW / 2, page2Y + canvasH - 8 * mmToPx);

                        // Export the combined image
                        const link = document.createElement("a");
                        link.download = `PLANTA_${(config.title || "projeto").replace(/\s+/g, '_')}.${config.format}`;
                        link.href = imageCanvas.toDataURL(`image/${config.format === 'jpg' ? 'jpeg' : 'png'}`, 1.0);
                        link.click();
                    }

                    URL.revokeObjectURL(url);
                    resolve();
                } catch (err) {
                    console.error("Erro durante a renderização da exportação:", err);
                    alert("Erro ao processar a imagem de exportação.");
                    reject(err);
                }
            };
            img.onerror = () => {
                alert("Erro ao carregar o SVG para exportação. Verifique se há imagens corrompidas no projeto.");
                reject(new Error("Falha ao carregar imagem SVG"));
            };
            img.src = url;
        });
    }, [project]);

    const handleExportReport = useCallback(() => {
        const bom: Record<string, number> = {};
        const infraBom: Record<string, number> = {};
        let totalCableUTP = 0;
        let totalCableCoax = 0;
        let totalCableFiber = 0;
        let totalPower = 0;

        // Calculate infrastructure BOM (quantities based on unit length)
        const infrastructureBOM = generateInfrastructureBOM(project.infrastructure || []);
        infrastructureBOM.forEach(item => {
            infraBom[`${item.label} (${item.unitLabel})`] = item.quantity;
        });

        project.nodes.forEach(n => {
            const name = DEVICE_CATALOG[n.type].label;
            bom[name] = (bom[name] || 0) + 1;
            totalPower += DEVICE_CATALOG[n.type].defaultPower;
        });

        project.connections.forEach(c => {
            let len = 0;
            if (c.metadata?.length && !isNaN(parseFloat(c.metadata.length))) {
                len = parseFloat(c.metadata.length);
            } else {
                const s = project.nodes.find(n => n.id === c.sourceId);
                const t = project.nodes.find(n => n.id === c.targetId);
                if (s && t) len = parseFloat(((Math.hypot(t.x - s.x, t.y - s.y) / PIXELS_PER_METER) * 1.2).toFixed(1));
            }

            const cableType = c.cableType || 'utp';
            if (cableType === 'utp') totalCableUTP += len;
            else if (cableType === 'coax') totalCableCoax += len;
            else if (cableType === 'fiber') totalCableFiber += len;

            const infraType = c.infrastructureType || 'none';
            if (infraType !== 'none') {
                const label = INFRASTRUCTURE_CATALOG[infraType] || infraType;
                infraBom[label] = (infraBom[label] || 0) + len;
            }
        });

        const svgElement = document.getElementById('project-canvas') as unknown as SVGSVGElement | null;
        if (!svgElement) return;

        const clone = svgElement.cloneNode(true) as SVGSVGElement;
        const style = document.createElement('style');

        // Reuse styling logic from professional export but adapted for report background
        style.textContent = `
            text { font-family: 'Inter', sans-serif; }
            #bg-rect { display: none !important; }
            .print-wall-base { stroke: #ffffff !important; stroke-width: 4px !important; }
            .print-node-circle { stroke: #3b82f6 !important; stroke-width: 2px !important; fill: #1e293b !important; }
            .print-node-label { fill: #94a3b8 !important; font-size: 10px !important; }
            .print-node-icon { color: #3b82f6 !important; }
            .print-connection { stroke: #475569 !important; stroke-width: 2px !important; }
            .print-structure-rect { fill: #1e293b !important; stroke: #475569 !important; }
            .print-room-polygon { fill: rgba(59, 130, 246, 0.1) !important; stroke: #3b82f6 !important; stroke-dasharray: 4,4 !important; }
            .print-room-text { fill: #ffffff !important; font-weight: bold; }
            ${!project.layerVisibility.nodes ? '.layer-nodes { display: none !important; }' : ''}
            ${!project.layerVisibility.walls ? '.layer-walls { display: none !important; }' : ''}
            ${!project.layerVisibility.structures ? '.layer-structures { display: none !important; }' : ''}
            ${!project.layerVisibility.connections ? '.layer-connections { display: none !important; }' : ''}
            ${!project.layerVisibility.rooms ? '.room-overlay { display: none !important; }' : ''}
            ${!project.layerVisibility.notes ? '.layer-notes { display: none !important; }' : ''}
        `;
        clone.prepend(style);

        const width = svgElement.scrollWidth || 1920;
        const height = svgElement.scrollHeight || 1080;
        clone.setAttribute('width', width.toString());
        clone.setAttribute('height', height.toString());
        clone.style.backgroundColor = '#0f172a';

        const serializer = new XMLSerializer();
        let source = serializer.serializeToString(clone);
        if (!source.match(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)) source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');

        const svgBlob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(svgBlob);
        const img = new Image();
        img.crossOrigin = "anonymous";

        img.onload = function () {
            try {
                const canvas = document.createElement("canvas");
                const scale = 2;
                canvas.width = width * scale;
                canvas.height = height * scale;
                const ctx = canvas.getContext("2d");
                if (!ctx) return;

                ctx.scale(scale, scale);
                ctx.fillStyle = "#0f172a";
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);
                const imgData = canvas.toDataURL("image/jpeg", 0.85);

                const doc = new jsPDF();

                doc.setFontSize(18);
                doc.setTextColor(40, 40, 40);
                doc.text("Relatório de Projeto de Rede & CFTV", 14, 22);
                doc.setFontSize(10);
                doc.setTextColor(100, 100, 100);
                doc.text(`Gerado por NetPlan AI em ${new Date().toLocaleDateString()}`, 14, 28);

                const pdfWidth = doc.internal.pageSize.getWidth();
                const imgProps = doc.getImageProperties(imgData);
                const pdfImgHeight = (imgProps.height * (pdfWidth - 28)) / imgProps.width;
                doc.addImage(imgData, 'JPEG', 14, 35, pdfWidth - 28, pdfImgHeight);

                let yPos = 35 + pdfImgHeight + 10;

                if (yPos > 250) {
                    doc.addPage();
                    yPos = 20;
                }

                doc.setFontSize(14);
                doc.setTextColor(0, 0, 0);
                doc.text("Quantitativo de Equipamentos", 14, yPos);

                const deviceData = Object.entries(bom).map(([item, qtd]) => [item, qtd]);
                autoTable(doc, {
                    startY: yPos + 5,
                    head: [['Equipamento', 'Quantidade']],
                    body: deviceData,
                    theme: 'grid',
                    headStyles: { fillColor: [59, 130, 246] }
                });

                // @ts-ignore
                yPos = doc.lastAutoTable.finalY + 15;

                doc.text("Cabeamento e Infraestrutura", 14, yPos);
                const cableData = [];
                if (totalCableUTP > 0) cableData.push(['Cabo UTP Cat6 (Rede IP)', `~${Math.ceil(totalCableUTP)} m`]);
                if (totalCableCoax > 0) cableData.push(['Cabo Coaxial RG59 (CFTV Analógico)', `~${Math.ceil(totalCableCoax)} m`]);
                if (totalCableFiber > 0) cableData.push(['Fibra Óptica', `~${Math.ceil(totalCableFiber)} m`]);

                const infraData = Object.entries(infraBom).map(([item, mts]) => [item, `~${Math.ceil(mts)} m`]);

                autoTable(doc, {
                    startY: yPos + 5,
                    head: [['Item', 'Quantidade', 'Comprimento Total']],
                    body: [
                        ...cableData.map(([item, mts]) => [item, '-', mts]),
                        ...infraData
                    ],
                    theme: 'grid',
                    headStyles: { fillColor: [16, 185, 129] },
                    columnStyles: {
                        0: { cellWidth: 80 },
                        1: { cellWidth: 40, halign: 'center' },
                        2: { cellWidth: 50, halign: 'right' }
                    }
                });

                // @ts-ignore
                yPos = doc.lastAutoTable.finalY + 15;

                const portData: any[] = [];
                project.nodes.forEach(n => {
                    if (n.ports) {
                        const utilization = ((n.ports.used / n.ports.total) * 100).toFixed(0);
                        portData.push([
                            n.label,
                            `${n.ports.used}/${n.ports.total} portas`,
                            `${utilization}%`
                        ]);
                    }
                });

                if (portData.length > 0) {
                    doc.setFontSize(14);
                    doc.setTextColor(0, 0, 0);
                    doc.text("Ocupação de Equipamentos", 14, yPos);

                    autoTable(doc, {
                        startY: yPos + 5,
                        head: [['Equipamento', 'Portas Usadas', 'Ocupação']],
                        body: portData,
                        theme: 'grid',
                        headStyles: { fillColor: [139, 92, 246] }
                    });

                    // @ts-ignore
                    yPos = doc.lastAutoTable.finalY + 15;
                }

                // --- WALL PASSAGES BOM ---
                const passageBom: Record<string, number> = {};
                project.walls.forEach(w => {
                    if (w.passages) {
                        w.passages.forEach(p => {
                            let label = p.type as string;
                            // Try to find matching label in constant
                            const typeDefEntry = Object.entries(WALL_PASSAGE_TYPES).find(([_, def]) => def.type === p.type);
                            if (typeDefEntry) {
                                label = typeDefEntry[1].label;
                            } else {
                                // Fallback labels
                                if (p.type === 'conduit') label = 'Eletroduto Genérico';
                                else if (p.type === 'cable-tray') label = 'Eletrocalha Genérica';
                                else if (p.type === 'opening') label = 'Abertura/Furo';
                                else if (p.type === 'box') label = 'Caixa de Passagem';
                            }
                            passageBom[label] = (passageBom[label] || 0) + 1;
                        });
                    }
                });

                if (Object.keys(passageBom).length > 0) {
                    doc.setFontSize(14);
                    doc.setTextColor(0, 0, 0);
                    doc.text("Infraestrutura de Parede", 14, yPos);

                    const passageData = Object.entries(passageBom).map(([item, qtd]) => [item, `${qtd} un`]);

                    autoTable(doc, {
                        startY: yPos + 5,
                        head: [['Item', 'Quantidade']],
                        body: passageData,
                        theme: 'grid',
                        headStyles: { fillColor: [245, 158, 11] } // Amber color
                    });

                    // @ts-ignore
                    yPos = doc.lastAutoTable.finalY + 15;
                }

                doc.setFontSize(10);
                doc.text(`Consumo Energético Estimado: ${totalPower} Watts`, 14, yPos);
                yPos += 6;

                // Infrastructure cost estimate
                const infraCost = calculateInfrastructureCost(infrastructureBOM);
                if (infraCost > 0) {
                    doc.setFontSize(10);
                    doc.setFont(undefined, 'bold');
                    doc.text(`Custo Estimado de Infraestrutura: R$ ${infraCost.toFixed(2)}`, 14, yPos);
                    doc.setFont(undefined, 'normal');
                }

                doc.save(`relatorio_tecnico_${new Date().toISOString().slice(0, 10)}.pdf`);
                URL.revokeObjectURL(url);
            } catch (err) {
                console.error("Erro ao gerar relatório:", err);
                alert("Erro ao gerar PDF do relatório.");
            }
        };
        img.onerror = () => {
            alert("Erro ao processar imagem para o relatório.");
        };
        img.src = url;
    }, [project]);

    const handleImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validação de tipo de arquivo
        const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'];
        if (!validTypes.includes(file.type)) {
            toastError('Formato de imagem não suportado. Use PNG, JPG ou GIF.');
            e.target.value = '';
            return;
        }

        // Validação de tamanho (limite de 5MB)
        if (file.size > 5 * 1024 * 1024) {
            toastError('Imagem muito grande. Limite: 5MB. Tente comprimir a imagem.');
            e.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const img = new Image();
                img.onload = () => {
                    // Limitar tamanho máximo da imagem (10MP)
                    const maxPixels = 10 * 1000 * 1000;
                    if (img.width * img.height > maxPixels) {
                        toastError('Imagem muito grande. Dimensões máximas: ~3160x3160px');
                        e.target.value = '';
                        return;
                    }

                    setProject(prev => ({
                        ...prev,
                        backgroundImage: {
                            url: event.target?.result as string,
                            width: img.width,
                            height: img.height,
                            x: 0, y: 0,
                            opacity: 0.5,
                            scale: 1
                        }
                    }), true);
                    success(`Imagem de fundo carregada: ${img.width}×${img.height}px`);
                };
                img.onerror = () => {
                    toastError('Erro ao carregar imagem. Arquivo pode estar corrompido.');
                };
                img.src = event.target?.result as string;
            } catch (err) {
                console.error('Erro ao processar imagem:', err);
                toastError('Erro ao processar imagem. Tente novamente.');
            }
        };
        reader.onerror = () => {
            toastError('Erro ao ler o arquivo de imagem.');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    }, [setProject, success, toastError]);

    const handleExportBOMCSV = useCallback(() => {
        const report = generateBOM(project);
        const escapeCsv = (val: string | number | undefined): string => {
            const s = String(val ?? '');
            if (/[";\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
            return s;
        };
        const bom = '\uFEFF';
        const header = 'Categoria;Item;Quantidade;Unidade;Preço Unit.;Total;Observações';
        const lines = [header];
        report.items.forEach(item => {
            lines.push([
                escapeCsv(item.category),
                escapeCsv(item.name),
                item.quantity,
                escapeCsv(item.unit),
                item.unitPrice.toFixed(2).replace('.', ','),
                item.totalPrice.toFixed(2).replace('.', ','),
                escapeCsv(item.notes)
            ].join(';'));
        });
        lines.push('');
        lines.push(`Subtotal Dispositivos;${report.subtotals.devices.toFixed(2).replace('.', ',')}`);
        lines.push(`Subtotal Cabos;${report.subtotals.cables.toFixed(2).replace('.', ',')}`);
        lines.push(`Subtotal Infraestrutura;${report.subtotals.infrastructure.toFixed(2).replace('.', ',')}`);
        lines.push(`Subtotal Mão de Obra;${report.subtotals.labor.toFixed(2).replace('.', ',')}`);
        lines.push(`TOTAL;${report.total.toFixed(2).replace('.', ',')}`);
        const csv = bom + lines.join('\r\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `BOM_detalhado_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, [project]);

    const handleExportListaCompraCSV = useCallback(() => {
        const itens = generateListaCompra(project);
        const escapeCsv = (val: string | number | undefined): string => {
            const s = String(val ?? '');
            if (/[";\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
            return s;
        };
        const bom = '\uFEFF';
        const header = 'Descrição;Quantidade;Unidade;Observação';
        const lines = [header];
        itens.forEach((item) => {
            lines.push(
                [escapeCsv(item.descricao), item.quantidade, escapeCsv(item.unidade), escapeCsv(item.observacao)].join(';')
            );
        });
        const csv = bom + lines.join('\r\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `lista_para_compra_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, [project]);

    return {
        handleDownloadJSON,
        handleLoadJSON,
        handleExportReport,
        handleExportProfessional,
        handleExportBOMCSV,
        handleExportListaCompraCSV,
        handleImageUpload
    };
}
