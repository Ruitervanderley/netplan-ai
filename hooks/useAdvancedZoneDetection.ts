/**
 * ADVANCED ZONE DETECTION HOOK
 * Hook React para gerenciar detecção avançada de zonas
 */

import { useState, useCallback, useMemo } from 'react';
import { Room, Wall, Structure } from '../types';
import { enhanceZone, enhanceAllZones } from '../utils/advancedZoneDetection';

export interface ZoneDetectionConfig {
    gridSize: number;              // Tamanho do grid para detecção (pixels)
    autoEnhance: boolean;          // Aprimorar zonas automaticamente
    showAmbiguities: boolean;      // Mostrar overlays de ambiguidades
    minZoneArea: number;           // Área mínima (m²)
}

export const useAdvancedZoneDetection = (
    zones: Room[],
    walls: Wall[],
    structures: Structure[]
) => {
    const [config, setConfig] = useState<ZoneDetectionConfig>({
        gridSize: 30,
        autoEnhance: true,
        showAmbiguities: true,
        minZoneArea: 1.5
    });

    // Aprimorar todas as zonas com metadados
    const enhancedZones = useMemo(() => {
        if (!config.autoEnhance) return zones;
        return enhanceAllZones(zones, walls, structures, config.gridSize);
    }, [zones, walls, structures, config.autoEnhance, config.gridSize]);

    // Aprimorar zona específica
    const enhanceSingleZone = useCallback((zoneId: string): Room | null => {
        const zone = zones.find(z => z.id === zoneId);
        if (!zone) return null;

        return enhanceZone(zone, walls, structures, zones, config.gridSize);
    }, [zones, walls, structures, config.gridSize]);

    // Obter estatísticas de ambiguidades
    const ambiguityStats = useMemo(() => {
        const stats = {
            total: 0,
            high: 0,
            medium: 0,
            low: 0,
            byType: {
                gap: 0,
                overlap: 0,
                'thin-wall': 0,
                'diagonal-leak': 0
            }
        };

        for (const zone of enhancedZones) {
            if (!zone.metadata?.ambiguities) continue;

            for (const amb of zone.metadata.ambiguities) {
                stats.total++;
                stats[amb.severity]++;
                stats.byType[amb.type]++;
            }
        }

        return stats;
    }, [enhancedZones]);

    // Obter zonas com problemas
    const problematicZones = useMemo(() => {
        return enhancedZones.filter(zone => {
            if (!zone.metadata) return false;
            const hasHighSeverity = zone.metadata.ambiguities.some(a => a.severity === 'high');
            const lowConfidence = zone.metadata.autoClassification.confidence === 'low';
            return hasHighSeverity || lowConfidence;
        });
    }, [enhancedZones]);

    // Atualizar configuração
    const updateConfig = useCallback((updates: Partial<ZoneDetectionConfig>) => {
        setConfig(prev => ({ ...prev, ...updates }));
    }, []);

    return {
        enhancedZones,
        config,
        updateConfig,
        enhanceSingleZone,
        ambiguityStats,
        problematicZones
    };
};
