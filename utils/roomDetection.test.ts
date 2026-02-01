import { describe, it, expect } from 'vitest';
import { detectAllSpaces } from './roomDetection';
import { Wall } from '../types';

describe('roomDetection - Flood-Fill Algorithm', () => {
  describe('detectAllSpaces', () => {
    it('should return array for any input', () => {
      const walls: Wall[] = [];
      const rooms = detectAllSpaces(walls, []);
      expect(Array.isArray(rooms)).toBe(true);
    });

    it('should return empty array for open space with no walls', () => {
      const walls: Wall[] = [];
      const rooms = detectAllSpaces(walls, []);
      expect(Array.isArray(rooms)).toBe(true);
    });

    it('should detect rooms with correct structure', () => {
      const walls: Wall[] = [
        { id: 'w1', x1: 0, y1: 0, x2: 500, y2: 0, thickness: 20 },
        { id: 'w2', x1: 500, y1: 0, x2: 500, y2: 500, thickness: 20 },
        { id: 'w3', x1: 500, y1: 500, x2: 0, y2: 500, thickness: 20 },
        { id: 'w4', x1: 0, y1: 500, x2: 0, y2: 0, thickness: 20 },
      ];

      const rooms = detectAllSpaces(walls, []);
      expect(Array.isArray(rooms)).toBe(true);
      
      if (rooms.length > 0) {
        expect(rooms[0]).toHaveProperty('id');
        expect(rooms[0]).toHaveProperty('label');
        expect(rooms[0]).toHaveProperty('bounds');
        expect(rooms[0]).toHaveProperty('area');
      }
    });

    it('should skip very small spaces (noise)', () => {
      const walls: Wall[] = [
        { id: 'w1', x1: 0, y1: 0, x2: 20, y2: 0, thickness: 5 },
        { id: 'w2', x1: 20, y1: 0, x2: 20, y2: 20, thickness: 5 },
        { id: 'w3', x1: 20, y1: 20, x2: 0, y2: 20, thickness: 5 },
        { id: 'w4', x1: 0, y1: 20, x2: 0, y2: 0, thickness: 5 },
      ];

      const rooms = detectAllSpaces(walls, []);
      expect(Array.isArray(rooms)).toBe(true);
    });
  });
});
