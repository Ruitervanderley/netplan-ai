
import { useEffect, useCallback } from 'react';
import { ProjectState } from '../types';
import { useHistory } from './useHistory';

const STORAGE_KEY = 'netplan_project_v1';

const DEFAULT_LAYER_VISIBILITY = {
    nodes: true,
    connections: true,
    structures: true,
    walls: true,
    notes: true,
    rooms: true,
    infrastructure: true
} as const;

const getInitialState = (): ProjectState => {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            // Migration support
            const selectedIds = parsed.selectedIds || (parsed.selectedId ? [parsed.selectedId] : []);
            // Sempre mesclar layerVisibility com padrões para garantir todas as chaves (camadas funcionais)
            const layerVisibility = { ...DEFAULT_LAYER_VISIBILITY, ...(parsed.layerVisibility || {}) };
            return {
                nodes: parsed.nodes || [],
                connections: parsed.connections || [],
                walls: parsed.walls || [],
                structures: parsed.structures || [],
                notes: parsed.notes || [],
                rooms: parsed.rooms || [],
                backgroundImage: parsed.backgroundImage || null,
                layerVisibility,
                grid: parsed.grid || {
                    size: 20,
                    enabled: true,
                    snap: true
                },
                selectedIds: selectedIds,
                mode: 'SELECT',
                addingType: null,
                addingStructureType: null,
                assigningInfraType: null
            };
        }
    } catch (e) {
        console.error("Failed to load saved project:", e);
    }
    return {
        nodes: [],
        connections: [],
        walls: [],
        structures: [],
        notes: [],
        rooms: [],
        backgroundImage: null,
        layerVisibility: { ...DEFAULT_LAYER_VISIBILITY },
        grid: {
            size: 20,
            enabled: true,
            snap: true
        },
        selectedIds: [],
        mode: 'SELECT',
        addingType: null,
        addingStructureType: null,
        assigningInfraType: null
    };
};

export function useProjectState() {
    const { state: project, setState: setProject, undo, redo, canUndo, canRedo, history } = useHistory<ProjectState>(getInitialState);

    // Auto-save to LocalStorage
    useEffect(() => {
        const saveData = () => {
            const dataToSave = {
                nodes: project.nodes,
                connections: project.connections,
                walls: project.walls,
                structures: project.structures,
                notes: project.notes,
                rooms: project.rooms,
                backgroundImage: project.backgroundImage,
                selectedIds: project.selectedIds,
                layerVisibility: project.layerVisibility,
                grid: project.grid
            };

            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
            } catch (e) {
                console.warn("Storage quota exceeded. Attempting to save without background image.", e);
                if (dataToSave.backgroundImage) {
                    try {
                        const { backgroundImage, ...rest } = dataToSave;
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
                    } catch (e2) {
                        console.error("Critical: Could not save project.", e2);
                    }
                }
            }
        };

        const timeoutId = setTimeout(saveData, 800);
        const handleUnload = () => saveData();
        window.addEventListener('beforeunload', handleUnload);

        return () => {
            clearTimeout(timeoutId);
            window.removeEventListener('beforeunload', handleUnload);
        };
    }, [project]);

    const clearProject = useCallback(() => {
        if (window.confirm("Tem certeza que deseja iniciar um novo projeto? Isso apagará o mapa atual.")) {
            setProject({
                nodes: [],
                connections: [],
                walls: [],
                structures: [],
                notes: [],
                rooms: [],
                backgroundImage: null,
                layerVisibility: { ...DEFAULT_LAYER_VISIBILITY },
                grid: {
                    size: 20,
                    enabled: true,
                    snap: true
                },
                selectedIds: [],
                mode: 'SELECT',
                addingType: null,
                addingStructureType: null,
                assigningInfraType: null
            }, true);
        }
    }, [setProject]);

    return {
        project,
        setProject,
        undo,
        redo,
        canUndo,
        canRedo,
        clearProject
    };
}
