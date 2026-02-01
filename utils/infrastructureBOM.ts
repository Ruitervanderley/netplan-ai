/**
 * INFRASTRUCTURE BOM (Bill of Materials) CALCULATIONS
 * Calculates quantities of infrastructure units needed
 */

import { InfrastructureSegment, InfrastructureType } from '../types';
import { INFRASTRUCTURE_SPECS, PIXELS_PER_METER } from '../constants';

export interface InfrastructureBOMItem {
  type: InfrastructureType;
  label: string;
  totalLength: number; // meters
  unitLength: number; // meters per unit
  unitLabel: string;
  quantity: number; // number of units needed (rounded up)
  segments: InfrastructureSegment[]; // segments of this type
}

/**
 * Calculate total length of infrastructure segments
 */
export const calculateInfrastructureLength = (segment: InfrastructureSegment): number => {
  const dx = segment.x2 - segment.x1;
  const dy = segment.y2 - segment.y1;
  const lengthPx = Math.hypot(dx, dy);
  return lengthPx / PIXELS_PER_METER; // Convert to meters
};

/**
 * Calculate how many units are needed for a given length
 */
export const calculateUnitsNeeded = (
  totalLength: number,
  unitLength: number
): number => {
  if (unitLength <= 0) return 0;
  return Math.ceil(totalLength / unitLength); // Always round up (can't buy half a unit)
};

/**
 * Generate BOM for all infrastructure in project
 */
export const generateInfrastructureBOM = (
  infrastructure: InfrastructureSegment[]
): InfrastructureBOMItem[] => {
  const bomMap = new Map<InfrastructureType, InfrastructureBOMItem>();

  infrastructure.forEach(segment => {
    const spec = INFRASTRUCTURE_SPECS[segment.type];
    if (!spec) return;

    const segmentLength = calculateInfrastructureLength(segment);
    
    if (!bomMap.has(segment.type)) {
      bomMap.set(segment.type, {
        type: segment.type,
        label: spec.label,
        totalLength: 0,
        unitLength: spec.unitLength,
        unitLabel: spec.unitLabel,
        quantity: 0,
        segments: []
      });
    }

    const bomItem = bomMap.get(segment.type)!;
    bomItem.totalLength += segmentLength;
    bomItem.segments.push(segment);
  });

  // Calculate quantities for each type
  const bom: InfrastructureBOMItem[] = [];
  bomMap.forEach(item => {
    item.quantity = calculateUnitsNeeded(item.totalLength, item.unitLength);
    bom.push(item);
  });

  return bom.sort((a, b) => a.label.localeCompare(b.label));
};

/**
 * Get formatted BOM summary string
 */
export const formatBOMSummary = (bom: InfrastructureBOMItem[]): string => {
  if (bom.length === 0) return 'Nenhuma infraestrutura';

  return bom.map(item => {
    return `${item.quantity}x ${item.label} (${item.totalLength.toFixed(1)}m total)`;
  }).join('\n');
};

/**
 * Calculate total cost estimate (if cost per unit is available)
 */
export const calculateInfrastructureCost = (bom: InfrastructureBOMItem[]): number => {
  // This is a placeholder - you'd need to add costPerUnit to INFRASTRUCTURE_SPECS
  // For now, we'll use a simple estimate
  let totalCost = 0;
  
  bom.forEach(item => {
    // Rough estimates (in reais)
    const costPerUnit: Record<InfrastructureType, number> = {
      [InfrastructureType.CONDUIT]: 15.0, // R$ 15 por barra de 3m
      [InfrastructureType.TRAY]: 25.0,    // R$ 25 por barra de 3m
      [InfrastructureType.SHAFT]: 30.0,   // R$ 30 por barra de 3m
      [InfrastructureType.UNDERFLOOR]: 8.0 // R$ 8 por placa de 60cm
    };
    
    totalCost += item.quantity * (costPerUnit[item.type] || 0);
  });

  return totalCost;
};
