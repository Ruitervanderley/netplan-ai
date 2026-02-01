import { Node, DeviceType } from '../types';

export interface ConnectionCheckResult {
    allowed: boolean;
    reason?: string;
    suggestedType?: 'ethernet' | 'coax' | 'fiber';
}

const CONCENTRATORS = [
    DeviceType.SWITCH,
    DeviceType.SWITCH_POE,
    DeviceType.ROUTER,
    DeviceType.NVR,
    DeviceType.DVR,
    DeviceType.SERVER,
    DeviceType.WIFI_AP
];

const IP_CAMERAS = [DeviceType.CAMERA_BULLET, DeviceType.CAMERA_DOME, DeviceType.CAMERA_PTZ];
const LEAF_DATA = [DeviceType.WORKSTATION, DeviceType.PRINTER];

function isConcentrator(type: DeviceType): boolean {
    return CONCENTRATORS.includes(type);
}

function isIPCamera(type: DeviceType): boolean {
    return IP_CAMERAS.includes(type);
}

/**
 * Verifica se uma conexão entre dois dispositivos é permitida (realista para implementação).
 * Regras: Câmera IP → NVR/Switch PoE; Câmera Analógica → DVR; Workstation/Printer → Switch/Router/NVR; etc.
 */
export function canConnect(source: Node, target: Node): ConnectionCheckResult {
    const a = source.type;
    const b = target.type;

    // Mesmo nó
    if (source.id === target.id) {
        return { allowed: false, reason: 'Selecione outro equipamento.' };
    }

    // --- Câmera analógica: só com DVR ---
    if (a === DeviceType.CAMERA_ANALOG || b === DeviceType.CAMERA_ANALOG) {
        const cam = a === DeviceType.CAMERA_ANALOG ? source : target;
        const other = a === DeviceType.CAMERA_ANALOG ? target : source;
        if (other.type !== DeviceType.DVR) {
            return {
                allowed: false,
                reason: 'Câmera analógica deve ser conectada apenas a um DVR (coaxial).',
                suggestedType: 'coax'
            };
        }
        return { allowed: true, suggestedType: 'coax' };
    }

    // --- Câmera IP: NVR, Switch PoE, Switch, Router, Server (não DVR) ---
    if (isIPCamera(a) || isIPCamera(b)) {
        const cam = isIPCamera(a) ? source : target;
        const other = isIPCamera(a) ? target : source;
        if (other.type === DeviceType.DVR) {
            return {
                allowed: false,
                reason: 'Câmera IP não se conecta a DVR. Use NVR ou Switch PoE.',
                suggestedType: 'ethernet'
            };
        }
        if (![DeviceType.NVR, DeviceType.SWITCH_POE, DeviceType.SWITCH, DeviceType.ROUTER, DeviceType.SERVER, DeviceType.WIFI_AP].includes(other.type)) {
            return {
                allowed: false,
                reason: 'Câmera IP deve ser conectada a NVR, Switch (PoE), Roteador ou Servidor.',
                suggestedType: 'ethernet'
            };
        }
        return { allowed: true, suggestedType: 'ethernet' };
    }

    // --- Workstation / Impressora: Switch, Router, NVR, Server, WiFi AP ---
    if (LEAF_DATA.includes(a) || LEAF_DATA.includes(b)) {
        const leaf = LEAF_DATA.includes(a) ? source : target;
        const other = LEAF_DATA.includes(a) ? target : source;
        if (!isConcentrator(other.type) || other.type === DeviceType.DVR) {
            return {
                allowed: false,
                reason: 'Computador/Impressora deve ser conectado a Switch, Roteador, NVR ou Servidor (não DVR).',
                suggestedType: 'ethernet'
            };
        }
        return { allowed: true, suggestedType: 'ethernet' };
    }

    // --- WiFi AP: Switch, Router, Server (uplink) ---
    if (a === DeviceType.WIFI_AP || b === DeviceType.WIFI_AP) {
        const other = a === DeviceType.WIFI_AP ? target : source;
        if (![DeviceType.SWITCH, DeviceType.SWITCH_POE, DeviceType.ROUTER, DeviceType.SERVER].includes(other.type)) {
            return {
                allowed: false,
                reason: 'Ponto de acesso Wi-Fi deve ser conectado a Switch ou Roteador.',
                suggestedType: 'ethernet'
            };
        }
        return { allowed: true, suggestedType: 'ethernet' };
    }

    // --- NVR: câmeras IP (já coberto) ou uplink para Switch/Router ---
    if (a === DeviceType.NVR || b === DeviceType.NVR) {
        const other = a === DeviceType.NVR ? target : source;
        const allowed = [
            ...IP_CAMERAS,
            DeviceType.SWITCH,
            DeviceType.SWITCH_POE,
            DeviceType.ROUTER,
            DeviceType.SERVER
        ].includes(other.type);
        if (!allowed) {
            return {
                allowed: false,
                reason: 'NVR conecta-se a câmeras IP ou a Switch/Roteador (uplink).',
                suggestedType: 'ethernet'
            };
        }
        return { allowed: true, suggestedType: 'ethernet' };
    }

    // --- DVR: apenas câmeras analógicas (já coberto acima) ---

    // --- Rack: não conecta cabos diretamente (equipamentos dentro do rack conectam) ---
    if (a === DeviceType.RACK || b === DeviceType.RACK) {
        return {
            allowed: false,
            reason: 'Rack não recebe conexão de cabo diretamente. Conecte aos equipamentos dentro do rack.'
        };
    }

    // --- Switch / Router / Server entre si (trunk / uplink) ---
    if ([DeviceType.SWITCH, DeviceType.SWITCH_POE, DeviceType.ROUTER, DeviceType.SERVER].includes(a) &&
        [DeviceType.SWITCH, DeviceType.SWITCH_POE, DeviceType.ROUTER, DeviceType.SERVER].includes(b)) {
        return { allowed: true, suggestedType: 'ethernet' };
    }

    // Pares não cobertos: bloquear por padrão para manter realismo
    return {
        allowed: false,
        reason: 'Este tipo de conexão não é suportado. Verifique o manual de cabos (rede, CFTV).'
    };
}
