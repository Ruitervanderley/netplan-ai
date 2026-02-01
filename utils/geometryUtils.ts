/**
 * GEOMETRY UTILITIES
 * Funções geométricas para cálculos espaciais e detecção de colisões
 */

export interface Point {
    x: number;
    y: number;
}

export interface Line {
    start: Point;
    end: Point;
}

/**
 * Calcula a distância perpendicular de um ponto a uma linha (infinita)
 */
export function perpendicularDistance(
    point: Point,
    lineStart: Point,
    lineEnd: Point
): number {
    const dx = lineEnd.x - lineStart.x;
    const dy = lineEnd.y - lineStart.y;

    // Comprimento da linha ao quadrado
    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared === 0) {
        // Linha é um ponto
        return Math.hypot(point.x - lineStart.x, point.y - lineStart.y);
    }

    // Calcular distância perpendicular usando produto vetorial
    const numerator = Math.abs(
        (lineEnd.y - lineStart.y) * point.x -
        (lineEnd.x - lineStart.x) * point.y +
        lineEnd.x * lineStart.y -
        lineEnd.y * lineStart.x
    );

    const denominator = Math.sqrt(lengthSquared);

    return numerator / denominator;
}

/**
 * Projeta um ponto sobre uma linha (ponto mais próximo na linha)
 * Clamped ao segmento (0 <= t <= 1)
 */
export function projectPointOnLine(
    point: Point,
    lineStart: Point,
    lineEnd: Point
): Point {
    const dx = lineEnd.x - lineStart.x;
    const dy = lineEnd.y - lineStart.y;

    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared === 0) {
        // Linha é um ponto
        return { ...lineStart };
    }

    // Parâmetro t da projeção (0 = início, 1 = fim)
    const t = Math.max(0, Math.min(1,
        ((point.x - lineStart.x) * dx + (point.y - lineStart.y) * dy) / lengthSquared
    ));

    return {
        x: lineStart.x + t * dx,
        y: lineStart.y + t * dy
    };
}

/**
 * Calcula a distância euclidiana de um ponto até o segmento de reta mais próximo
 */
export function distanceToSegment(
    point: Point,
    lineStart: Point,
    lineEnd: Point
): number {
    const projected = projectPointOnLine(point, lineStart, lineEnd);
    return Math.hypot(point.x - projected.x, point.y - projected.y);
}

/**
 * Verifica se duas linhas se intersectam
 */
export function lineIntersectsLine(
    line1Start: Point,
    line1End: Point,
    line2Start: Point,
    line2End: Point
): boolean {
    const ccw = (A: Point, B: Point, C: Point): boolean => {
        return (C.y - A.y) * (B.x - A.x) > (B.y - A.y) * (C.x - A.x);
    };

    return (
        ccw(line1Start, line2Start, line2End) !== ccw(line1End, line2Start, line2End) &&
        ccw(line1Start, line1End, line2Start) !== ccw(line1Start, line1End, line2End)
    );
}

/**
 * Calcula o ponto de interseção entre duas linhas (se existir)
 */
export function getLineIntersection(
    line1Start: Point,
    line1End: Point,
    line2Start: Point,
    line2End: Point
): Point | null {
    const x1 = line1Start.x;
    const y1 = line1Start.y;
    const x2 = line1End.x;
    const y2 = line1End.y;
    const x3 = line2Start.x;
    const y3 = line2Start.y;
    const x4 = line2End.x;
    const y4 = line2End.y;

    const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);

    if (denom === 0) return null; // Linhas paralelas

    const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
    const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;

    if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1) {
        return {
            x: x1 + ua * (x2 - x1),
            y: y1 + ua * (y2 - y1)
        };
    }

    return null;
}

/**
 * Normaliza um vetor
 */
export function normalize(point: Point): Point {
    const len = Math.sqrt(point.x * point.x + point.y * point.y);
    if (len === 0) return { x: 0, y: 0 };
    return { x: point.x / len, y: point.y / len };
}

/**
 * Calcula o comprimento de uma linha
 */
export function lineLength(start: Point, end: Point): number {
    return Math.hypot(end.x - start.x, end.y - start.y);
}

/**
 * Calcula a distância entre dois pontos
 */
export function distance(p1: Point, p2: Point): number {
    return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

/**
 * Calcula alinhamento angular entre um ponto e uma linha
 * 1.0 = Perpendicular (melhor para câmeras)
 * 0.0 = Paralelo
 */
export function calculateAlignment(
    point: Point,
    lineStart: Point,
    lineEnd: Point
): number {
    // Vetor da linha
    const dx = lineEnd.x - lineStart.x;
    const dy = lineEnd.y - lineStart.y;

    // Vetor do ponto ao centro da linha (aproximado)
    const midX = (lineStart.x + lineEnd.x) / 2;
    const midY = (lineStart.y + lineEnd.y) / 2;
    const pdx = point.x - midX;
    const pdy = point.y - midY;

    // Ângulo entre vetores
    const dot = dx * pdx + dy * pdy;
    const mag1 = Math.sqrt(dx * dx + dy * dy);
    const mag2 = Math.sqrt(pdx * pdx + pdy * pdy);

    if (mag1 === 0 || mag2 === 0) return 0;

    // Cos do ângulo
    const cosAngle = Math.abs(dot / (mag1 * mag2));

    // Queremos perpendicular (cos = 0), então invertemos
    return 1 - cosAngle;
}

/**
 * Calcula a normal de uma parede (vetor unitário perpendicular)
 */
export function calculateWallNormal(start: Point, end: Point): Point {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.sqrt(dx * dx + dy * dy);

    if (len === 0) return { x: 0, y: 1 };

    // Normal (-dy, dx)
    return {
        x: -dy / len,
        y: dx / len
    };
}

/**
 * Retorna um ponto interpolado na linha (t=0..1)
 */
export function interpolateOnLine(start: Point, end: Point, t: number): Point {
    return {
        x: start.x + (end.x - start.x) * t,
        y: start.y + (end.y - start.y) * t
    };
}
