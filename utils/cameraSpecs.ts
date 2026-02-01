/**
 * CAMERA SPECIFICATIONS & UTILITIES
 * Especificações técnicas e utilitários para câmeras de segurança
 */

// Mapeamento de lente para FOV (Field of View)
export const LENS_FOV_MAP: Record<string, { horizontal: number; vertical: number }> = {
    '2.8mm': { horizontal: 103, vertical: 55 },
    '3.6mm': { horizontal: 84, vertical: 45 },
    '6mm': { horizontal: 54, vertical: 29 },
    '8mm': { horizontal: 40, vertical: 22 },
    '12mm': { horizontal: 28, vertical: 15 }
};

// Bitrate mínimo recomendado por resolução (kbps)
export const RESOLUTION_MIN_BITRATE: Record<string, number> = {
    '2MP': 2048,
    '4MP': 4096,
    '5MP': 6144,
    '8MP': 8192,
    '12MP': 12288
};

// Bitrate recomendado por resolução (kbps)
export const RESOLUTION_RECOMMENDED_BITRATE: Record<string, number> = {
    '2MP': 4096,
    '4MP': 6144,
    '5MP': 8192,
    '8MP': 12288,
    '12MP': 16384
};

// Padrões PoE
export const POE_STANDARDS = {
    'IEEE 802.3af': { maxPower: 15.4, perPort: 15.4, name: 'PoE' },
    'IEEE 802.3at': { maxPower: 30, perPort: 30, name: 'PoE+' },
    'IEEE 802.3bt': { maxPower: 60, perPort: 60, name: 'PoE++' }
};

// Consumo típico de câmeras por tipo
export const TYPICAL_CAMERA_POWER: Record<string, number> = {
    'ip-2mp': 4,
    'ip-4mp': 6,
    'ip-5mp': 8,
    'ip-8mp': 12,
    'ip-12mp': 15,
    'ip-ptz': 25,
    'analog': 2  // Câmeras analógicas não usam PoE, mas consomem energia
};

/**
 * Calcula FOV horizontal baseado na lente
 */
export function calculateFOV(lens: string): number {
    return LENS_FOV_MAP[lens]?.horizontal || 90;
}

/**
 * Calcula FOV vertical baseado na lente
 */
export function calculateVerticalFOV(lens: string): number {
    return LENS_FOV_MAP[lens]?.vertical || 50;
}

/**
 * Valida se o bitrate é adequado para a resolução
 */
export function validateBitrate(resolution: string, bitrate: number): {
    valid: boolean;
    message?: string;
    severity: 'error' | 'warning' | 'info';
} {
    const minBitrate = RESOLUTION_MIN_BITRATE[resolution];
    const recommendedBitrate = RESOLUTION_RECOMMENDED_BITRATE[resolution];

    if (!minBitrate) {
        return { valid: true, severity: 'info' };
    }

    if (bitrate < minBitrate) {
        return {
            valid: false,
            message: `Bitrate muito baixo. Mínimo: ${minBitrate} kbps`,
            severity: 'error'
        };
    }

    if (bitrate < recommendedBitrate) {
        return {
            valid: true,
            message: `Bitrate abaixo do recomendado (${recommendedBitrate} kbps). Qualidade pode ser afetada.`,
            severity: 'warning'
        };
    }

    return { valid: true, severity: 'info' };
}

/**
 * Estima consumo PoE baseado na resolução
 */
export function estimatePoEPower(resolution: string, isPTZ: boolean = false): number {
    if (isPTZ) return TYPICAL_CAMERA_POWER['ip-ptz'];

    const key = `ip-${resolution.toLowerCase()}`;
    return TYPICAL_CAMERA_POWER[key] || 8;
}

/**
 * Valida se o consumo PoE está dentro dos limites
 */
export function validatePoEPower(power: number): {
    valid: boolean;
    message?: string;
    standard?: string;
} {
    if (power <= 0) {
        return {
            valid: false,
            message: 'Consumo PoE deve ser maior que 0W'
        };
    }

    if (power <= POE_STANDARDS['IEEE 802.3af'].maxPower) {
        return {
            valid: true,
            standard: 'IEEE 802.3af (PoE)'
        };
    }

    if (power <= POE_STANDARDS['IEEE 802.3at'].maxPower) {
        return {
            valid: true,
            standard: 'IEEE 802.3at (PoE+)'
        };
    }

    if (power <= POE_STANDARDS['IEEE 802.3bt'].maxPower) {
        return {
            valid: true,
            standard: 'IEEE 802.3bt (PoE++)'
        };
    }

    return {
        valid: false,
        message: `Consumo ${power}W excede limite máximo de 60W (IEEE 802.3bt)`
    };
}

/**
 * Calcula largura de banda total para múltiplas câmeras
 */
export function calculateTotalBandwidth(cameras: Array<{ resolution: string; bitrate?: number; fps?: number }>): {
    totalMbps: number;
    breakdown: Record<string, number>;
} {
    let totalKbps = 0;
    const breakdown: Record<string, number> = {};

    cameras.forEach(camera => {
        const bitrate = camera.bitrate || RESOLUTION_RECOMMENDED_BITRATE[camera.resolution] || 4096;
        totalKbps += bitrate;

        const key = camera.resolution;
        breakdown[key] = (breakdown[key] || 0) + bitrate;
    });

    return {
        totalMbps: Math.ceil(totalKbps / 1024),
        breakdown: Object.fromEntries(
            Object.entries(breakdown).map(([k, v]) => [k, Math.ceil(v / 1024)])
        )
    };
}

/**
 * Recomenda configuração de câmera baseada no tipo de ambiente
 */
export function recommendCameraConfig(environment: 'indoor' | 'outdoor' | 'corridor' | 'parking'): {
    lens: string;
    resolution: string;
    fps: number;
    recordingProfile: string;
} {
    const configs = {
        indoor: {
            lens: '2.8mm',
            resolution: '4MP',
            fps: 20,
            recordingProfile: 'motion'
        },
        outdoor: {
            lens: '3.6mm',
            resolution: '5MP',
            fps: 25,
            recordingProfile: 'continuous'
        },
        corridor: {
            lens: '6mm',
            resolution: '4MP',
            fps: 20,
            recordingProfile: 'motion'
        },
        parking: {
            lens: '2.8mm',
            resolution: '8MP',
            fps: 15,
            recordingProfile: 'motion'
        }
    };

    return configs[environment] || configs.indoor;
}

/**
 * Calcula espaço de armazenamento necessário
 */
export function calculateStorageRequirements(
    cameras: number,
    resolution: string,
    fps: number,
    days: number,
    recordingProfile: 'continuous' | 'motion' | 'scheduled' = 'continuous'
): {
    totalGB: number;
    totalTB: number;
    perCamera: number;
} {
    const bitrate = RESOLUTION_RECOMMENDED_BITRATE[resolution] || 4096;

    // Fator de redução por perfil
    const profileFactor = {
        continuous: 1.0,
        motion: 0.3,      // ~30% do tempo
        scheduled: 0.5    // ~50% do tempo
    };

    const factor = profileFactor[recordingProfile];

    // Cálculo: (bitrate kbps * 60s * 60min * 24h * days * factor) / 8 / 1024 / 1024
    const gbPerCamera = (bitrate * 60 * 60 * 24 * days * factor) / 8 / 1024 / 1024;
    const totalGB = gbPerCamera * cameras;

    return {
        totalGB: Math.ceil(totalGB),
        totalTB: Math.ceil(totalGB / 1024 * 10) / 10,  // Arredonda para 1 casa decimal
        perCamera: Math.ceil(gbPerCamera)
    };
}
