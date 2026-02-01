import { ProjectState, DeviceType } from '../types';
import { DEVICE_CATALOG } from '../constants';

/**
 * BOM GENERATOR - Bill of Materials
 * Generates professional materials list with quantities and prices
 */

export interface BOMItem {
    category: 'devices' | 'cables' | 'infrastructure' | 'labor';
    name: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    totalPrice: number;
    notes?: string;
}

export interface BOMReport {
    items: BOMItem[];
    subtotals: {
        devices: number;
        cables: number;
        infrastructure: number;
        labor: number;
    };
    total: number;
    generatedAt: Date;
    projectName?: string;
}

// Default prices (in BRL)
const DEFAULT_PRICES = {
    // Devices
    [DeviceType.CAMERA_BULLET]: 450,
    [DeviceType.CAMERA_DOME]: 500,
    [DeviceType.CAMERA_PTZ]: 1200,
    [DeviceType.CAMERA_ANALOG]: 250,
    [DeviceType.NVR]: 2500,
    [DeviceType.DVR]: 800,
    [DeviceType.SWITCH_POE]: 1200,
    [DeviceType.SWITCH]: 600,
    [DeviceType.ROUTER]: 800,
    [DeviceType.SERVER]: 5000,
    [DeviceType.WORKSTATION]: 2000,
    [DeviceType.WIFI_AP]: 600,
    [DeviceType.PRINTER]: 1500,

    // Cables (per meter)
    cable_cat6: 2.5,
    cable_cat5e: 1.8,
    cable_fiber: 8.0,
    cable_coaxial: 3.0,

    // Infrastructure (per meter)
    conduit_3_4: 5.0,
    conduit_1: 7.0,
    tray_50x50: 15.0,
    tray_100x100: 25.0,

    // Connectors and accessories
    connector_rj45: 1.5,
    patch_cord_1m: 8.0,
    junction_box: 12.0,

    // Labor (flat rates)
    installation_basic: 3500,
    configuration: 1500
};

/**
 * Generate BOM from project
 */
export function generateBOM(project: ProjectState): BOMReport {
    const items: BOMItem[] = [];

    // 1. Count devices
    const deviceCounts = new Map<DeviceType, number>();
    project.nodes.forEach(node => {
        const count = deviceCounts.get(node.type) || 0;
        deviceCounts.set(node.type, count + 1);
    });

    // Add devices to BOM
    deviceCounts.forEach((quantity, deviceType) => {
        const deviceDef = DEVICE_CATALOG[deviceType];
        if (deviceDef) {
            const unitPrice = DEFAULT_PRICES[deviceType] || 0;
            items.push({
                category: 'devices',
                name: deviceDef.label,
                quantity,
                unit: 'un',
                unitPrice,
                totalPrice: quantity * unitPrice
            });
        }
    });

    // 2. Calculate cable lengths by type
    const cableLengths = new Map<string, number>();
    project.connections.forEach(conn => {
        const length = conn.metadata?.length || 0;
        const lengthNum = typeof length === 'number' ? length : parseFloat(String(length));

        if (!isNaN(lengthNum) && lengthNum > 0) {
            const cableType = conn.cableType || conn.type || 'ethernet';
            const current = cableLengths.get(cableType) || 0;
            cableLengths.set(cableType, current + lengthNum);
        }
    });

    // Add cables to BOM
    cableLengths.forEach((length, cableType) => {
        const lengthRounded = Math.ceil(length); // Round up
        const priceKey = `cable_${cableType.toLowerCase()}` as keyof typeof DEFAULT_PRICES;
        const unitPrice = DEFAULT_PRICES[priceKey] || DEFAULT_PRICES.cable_cat6;

        items.push({
            category: 'cables',
            name: `Cabo ${cableType.toUpperCase()}`,
            quantity: lengthRounded,
            unit: 'm',
            unitPrice,
            totalPrice: lengthRounded * unitPrice
        });

        // Add connectors (2 per cable)
        const connectorCount = Math.ceil(lengthRounded / 50) * 2; // Estimate
        items.push({
            category: 'cables',
            name: 'Conector RJ45 Cat6',
            quantity: connectorCount,
            unit: 'un',
            unitPrice: DEFAULT_PRICES.connector_rj45,
            totalPrice: connectorCount * DEFAULT_PRICES.connector_rj45
        });
    });

    // 3. Calculate infrastructure
    if (project.infrastructure && project.infrastructure.length > 0) {
        const infraLengths = new Map<string, number>();

        project.infrastructure.forEach(seg => {
            const length = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1) / 40; // Convert pixels to meters
            const current = infraLengths.get(seg.type) || 0;
            infraLengths.set(seg.type, current + length);
        });

        infraLengths.forEach((length, type) => {
            const lengthRounded = Math.ceil(length);
            let name = '';
            let priceKey: keyof typeof DEFAULT_PRICES = 'conduit_3_4';

            if (type === 'CONDUIT') {
                name = 'Eletroduto PVC 3/4"';
                priceKey = 'conduit_3_4';
            } else if (type === 'TRAY') {
                name = 'Calha PVC 50x50mm';
                priceKey = 'tray_50x50';
            }

            if (name) {
                items.push({
                    category: 'infrastructure',
                    name,
                    quantity: lengthRounded,
                    unit: 'm',
                    unitPrice: DEFAULT_PRICES[priceKey],
                    totalPrice: lengthRounded * DEFAULT_PRICES[priceKey]
                });
            }
        });
    }

    // 4. Add labor
    items.push({
        category: 'labor',
        name: 'Instalação de rede estruturada',
        quantity: 1,
        unit: 'serviço',
        unitPrice: DEFAULT_PRICES.installation_basic,
        totalPrice: DEFAULT_PRICES.installation_basic,
        notes: 'Mão de obra para instalação completa'
    });

    items.push({
        category: 'labor',
        name: 'Configuração de equipamentos',
        quantity: 1,
        unit: 'serviço',
        unitPrice: DEFAULT_PRICES.configuration,
        totalPrice: DEFAULT_PRICES.configuration,
        notes: 'Configuração e testes'
    });

    // Calculate subtotals
    const subtotals = {
        devices: items.filter(i => i.category === 'devices').reduce((sum, i) => sum + i.totalPrice, 0),
        cables: items.filter(i => i.category === 'cables').reduce((sum, i) => sum + i.totalPrice, 0),
        infrastructure: items.filter(i => i.category === 'infrastructure').reduce((sum, i) => sum + i.totalPrice, 0),
        labor: items.filter(i => i.category === 'labor').reduce((sum, i) => sum + i.totalPrice, 0)
    };

    const total = Object.values(subtotals).reduce((sum, val) => sum + val, 0);

    return {
        items,
        subtotals,
        total,
        generatedAt: new Date(),
        projectName: project.name || 'Projeto NetPlan AI'
    };
}

/**
 * Format BOM as text
 */
export function formatBOMAsText(bom: BOMReport): string {
    const lines: string[] = [];

    lines.push('═══════════════════════════════════════════════════════════════');
    lines.push('LISTA DE MATERIAIS - NetPlan AI');
    lines.push(`Projeto: ${bom.projectName}`);
    lines.push(`Data: ${bom.generatedAt.toLocaleDateString('pt-BR')}`);
    lines.push('═══════════════════════════════════════════════════════════════');
    lines.push('');

    // Devices
    const devices = bom.items.filter(i => i.category === 'devices');
    if (devices.length > 0) {
        lines.push('DISPOSITIVOS ATIVOS');
        lines.push('───────────────────────────────────────────────────────────────');
        devices.forEach(item => {
            const qty = `${item.quantity}x`.padEnd(4);
            const name = item.name.padEnd(35);
            const price = `R$ ${item.unitPrice.toFixed(2)}`.padStart(12);
            const total = `R$ ${item.totalPrice.toFixed(2)}`.padStart(15);
            lines.push(`${qty} ${name} ${price} = ${total}`);
        });
        lines.push('');
    }

    // Cables
    const cables = bom.items.filter(i => i.category === 'cables');
    if (cables.length > 0) {
        lines.push('CABEAMENTO E CONECTORES');
        lines.push('───────────────────────────────────────────────────────────────');
        cables.forEach(item => {
            const qty = `${item.quantity}${item.unit}`.padEnd(6);
            const name = item.name.padEnd(33);
            const price = `R$ ${item.unitPrice.toFixed(2)}/${item.unit}`.padStart(14);
            const total = `R$ ${item.totalPrice.toFixed(2)}`.padStart(13);
            lines.push(`${qty} ${name} ${price} = ${total}`);
        });
        lines.push('');
    }

    // Infrastructure
    const infra = bom.items.filter(i => i.category === 'infrastructure');
    if (infra.length > 0) {
        lines.push('INFRAESTRUTURA');
        lines.push('───────────────────────────────────────────────────────────────');
        infra.forEach(item => {
            const qty = `${item.quantity}${item.unit}`.padEnd(6);
            const name = item.name.padEnd(33);
            const price = `R$ ${item.unitPrice.toFixed(2)}/${item.unit}`.padStart(14);
            const total = `R$ ${item.totalPrice.toFixed(2)}`.padStart(13);
            lines.push(`${qty} ${name} ${price} = ${total}`);
        });
        lines.push('');
    }

    // Labor
    const labor = bom.items.filter(i => i.category === 'labor');
    if (labor.length > 0) {
        lines.push('MÃO DE OBRA');
        lines.push('───────────────────────────────────────────────────────────────');
        labor.forEach(item => {
            const name = item.name.padEnd(45);
            const total = `R$ ${item.totalPrice.toFixed(2)}`.padStart(15);
            lines.push(`${name} ${total}`);
        });
        lines.push('');
    }

    // Totals
    lines.push('═══════════════════════════════════════════════════════════════');
    lines.push(`Subtotal Dispositivos:        R$ ${bom.subtotals.devices.toFixed(2)}`.padStart(63));
    lines.push(`Subtotal Cabeamento:          R$ ${bom.subtotals.cables.toFixed(2)}`.padStart(63));
    if (bom.subtotals.infrastructure > 0) {
        lines.push(`Subtotal Infraestrutura:      R$ ${bom.subtotals.infrastructure.toFixed(2)}`.padStart(63));
    }
    lines.push(`Subtotal Mão de Obra:         R$ ${bom.subtotals.labor.toFixed(2)}`.padStart(63));
    lines.push('═══════════════════════════════════════════════════════════════');
    lines.push(`TOTAL ESTIMADO:               R$ ${bom.total.toFixed(2)}`.padStart(63));
    lines.push('═══════════════════════════════════════════════════════════════');

    return lines.join('\n');
}

/**
 * Lista de materiais para compra (cabos de rede, CFTV, RJ45, etc.)
 * Focada em facilitar a compra com descrições claras e quantidades.
 */
export interface ItemListaCompra {
    descricao: string;
    quantidade: number;
    unidade: string;
    observacao?: string;
}

const MARGEM_CABO_PERCENT = 10; // 10% de margem para perdas e acabamento

export function generateListaCompra(project: ProjectState): ItemListaCompra[] {
    const itens: ItemListaCompra[] = [];
    let totalRedeM = 0;
    let totalCoaxialM = 0;
    let totalFibraM = 0;
    let qtdPontosRede = 0;
    let qtdPontosCFTV = 0;

    project.connections.forEach((conn) => {
        const length = conn.metadata?.length;
        const lenNum = typeof length === 'number' ? length : parseFloat(String(length || 0));
        const len = !Number.isNaN(lenNum) && lenNum > 0 ? lenNum : 0;

        if (conn.cableType === 'coax' || conn.type === 'coax') {
            totalCoaxialM += len;
            qtdPontosCFTV += 1;
        } else if (conn.cableType === 'fiber' || conn.type === 'fiber') {
            totalFibraM += len;
        } else {
            totalRedeM += len;
            qtdPontosRede += 1;
        }
    });

    // Cabo UTP Cat6 (Rede)
    if (totalRedeM > 0) {
        const comMargem = Math.ceil(totalRedeM * (1 + MARGEM_CABO_PERCENT / 100));
        itens.push({
            descricao: 'Cabo UTP Cat6 - Rede de dados',
            quantidade: comMargem,
            unidade: 'm',
            observacao: `Metragem base: ${Math.ceil(totalRedeM)}m + ${MARGEM_CABO_PERCENT}% margem`
        });
    }

    // Cabo Coaxial RG59 (CFTV)
    if (totalCoaxialM > 0) {
        const comMargem = Math.ceil(totalCoaxialM * (1 + MARGEM_CABO_PERCENT / 100));
        itens.push({
            descricao: 'Cabo Coaxial RG59 - CFTV',
            quantidade: comMargem,
            unidade: 'm',
            observacao: `Metragem base: ${Math.ceil(totalCoaxialM)}m + ${MARGEM_CABO_PERCENT}% margem`
        });
    }

    // Cabo Fibra Óptica
    if (totalFibraM > 0) {
        const comMargem = Math.ceil(totalFibraM * (1 + MARGEM_CABO_PERCENT / 100));
        itens.push({
            descricao: 'Cabo Fibra Óptica',
            quantidade: comMargem,
            unidade: 'm',
            observacao: `Metragem base: ${Math.ceil(totalFibraM)}m + ${MARGEM_CABO_PERCENT}% margem`
        });
    }

    // Conectores RJ45 (2 por ponto de rede)
    if (qtdPontosRede > 0) {
        const qtd = qtdPontosRede * 2;
        itens.push({
            descricao: 'Conector RJ45 (plug macho)',
            quantidade: Math.ceil(qtd * 1.1),
            unidade: 'un',
            observacao: '2 por ponto de rede (margem 10%)'
        });
    }

    // Conectores BNC (2 por ponto CFTV)
    if (qtdPontosCFTV > 0) {
        const qtd = qtdPontosCFTV * 2;
        itens.push({
            descricao: 'Conector BNC para coaxial',
            quantidade: Math.ceil(qtd * 1.1),
            unidade: 'un',
            observacao: '2 por ponto CFTV (margem 10%)'
        });
    }

    // Patch cord 1m (estimativa: 1 por ponto de rede para uso em rack/patch panel)
    if (qtdPontosRede > 0) {
        itens.push({
            descricao: 'Patch cord UTP 1m (rede)',
            quantidade: qtdPontosRede,
            unidade: 'un',
            observacao: 'Para ligação entre patch panel e equipamentos'
        });
    }

    // Fita isolante / identificação
    if (project.connections.length > 0) {
        itens.push({
            descricao: 'Fita isolante ou etiquetas para identificação',
            quantidade: 2,
            unidade: 'un',
            observacao: 'Para etiquetar cabos'
        });
    }

    return itens;
}

/**
 * Export BOM as CSV
 */
export function exportBOMAsCSV(bom: BOMReport): string {
    const lines: string[] = [];

    lines.push('Categoria,Item,Quantidade,Unidade,Preço Unitário,Total');

    bom.items.forEach(item => {
        lines.push(`${item.category},${item.name},${item.quantity},${item.unit},${item.unitPrice.toFixed(2)},${item.totalPrice.toFixed(2)}`);
    });

    lines.push('');
    lines.push(`Subtotal Dispositivos,,,,,${bom.subtotals.devices.toFixed(2)}`);
    lines.push(`Subtotal Cabeamento,,,,,${bom.subtotals.cables.toFixed(2)}`);
    lines.push(`Subtotal Infraestrutura,,,,,${bom.subtotals.infrastructure.toFixed(2)}`);
    lines.push(`Subtotal Mão de Obra,,,,,${bom.subtotals.labor.toFixed(2)}`);
    lines.push(`TOTAL,,,,,${bom.total.toFixed(2)}`);

    return lines.join('\n');
}
