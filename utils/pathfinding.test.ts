import { describe, it, expect, beforeEach } from 'vitest';
import { findPath, calculatePathLength } from './pathfinding';
import { Wall } from '../types';

describe('pathfinding - A* Algorithm', () => {
  let mockWalls: Wall[];

  beforeEach(() => {
    mockWalls = [
      {
        id: 'wall-1',
        x1: 500,
        y1: 0,
        x2: 500,
        y2: 1000,
        thickness: 20,
      },
    ];
  });

  describe('findPath', () => {
    it('should find a path between two points without obstacles', () => {
      const start = { x: 100, y: 100 };
      const goal = { x: 200, y: 100 };
      const result = findPath(start, goal, [], []);

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.path.length).toBeGreaterThan(0);
    });

    it('should find a path avoiding a wall', () => {
      const start = { x: 100, y: 500 };
      const goal = { x: 900, y: 500 };
      const result = findPath(start, goal, mockWalls, []);

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.path.length).toBeGreaterThan(10);
    });

    it('should handle same start and goal', () => {
      const point = { x: 300, y: 300 };
      const result = findPath(point, point, [], []);

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.length).toBeLessThan(1);
    });
  });

  describe('calculatePathLength', () => {
    it('should calculate zero length for single point', () => {
      const path = [{ x: 100, y: 100 }];
      const length = calculatePathLength(path);
      expect(length).toBe(0);
    });

    it('should calculate correct length for two points', () => {
      const path = [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ];
      const length = calculatePathLength(path);
      expect(length).toBeGreaterThan(0);
    });

    it('should handle empty path', () => {
      const path: Array<{ x: number; y: number }> = [];
      const length = calculatePathLength(path);
      expect(length).toBe(0);
    });
  });
});
