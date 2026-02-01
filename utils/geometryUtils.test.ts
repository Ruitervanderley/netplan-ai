import { describe, it, expect } from 'vitest';
import {
  perpendicularDistance,
  projectPointOnLine,
  distanceToSegment,
  lineIntersectsLine,
  getLineIntersection,
  calculateAlignment,
  calculateWallNormal,
  interpolateOnLine
} from './geometryUtils';

describe('geometryUtils', () => {
  it('perpendicularDistance for horizontal line', () => {
    const d = perpendicularDistance({ x: 0, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(d).toBeCloseTo(5, 4);
  });

  it('projectPointOnLine clamps to segment', () => {
    const p = projectPointOnLine({ x: 20, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(p).toEqual({ x: 10, y: 0 });
  });

  it('distanceToSegment uses projection', () => {
    const d = distanceToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(d).toBeCloseTo(3, 4);
  });

  it('lineIntersectsLine detects intersection', () => {
    const intersects = lineIntersectsLine(
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 10, y: 0 }
    );
    expect(intersects).toBe(true);
  });

  it('getLineIntersection returns point when lines cross', () => {
    const p = getLineIntersection(
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 10, y: 0 }
    );
    expect(p).toEqual({ x: 5, y: 5 });
  });

  it('calculateAlignment favors perpendicular', () => {
    const a = calculateAlignment({ x: 5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(a).toBeGreaterThan(0.7);
  });

  it('calculateWallNormal returns unit normal', () => {
    const n = calculateWallNormal({ x: 0, y: 0 }, { x: 10, y: 0 });
    expect(n.x).toBeCloseTo(0, 10);
    expect(n.y).toBeCloseTo(1, 10);
    expect(Math.hypot(n.x, n.y)).toBeCloseTo(1, 10);
  });

  it('interpolateOnLine returns midpoint at t=0.5', () => {
    const p = interpolateOnLine({ x: 0, y: 0 }, { x: 10, y: 10 }, 0.5);
    expect(p).toEqual({ x: 5, y: 5 });
  });
});
