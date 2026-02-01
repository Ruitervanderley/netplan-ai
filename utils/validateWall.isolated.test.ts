import { describe, it, expect } from 'vitest';
import { validateWall } from './dataValidation';

describe('validateWall (isolated)', () => {
  it('should fail validation with same start and end points', () => {
    const wall = {
      id: 'wall-1',
      x1: 100,
      y1: 100,
      x2: 100,
      y2: 100,
      thickness: 20,
    };
    const result = validateWall(wall);
    
    // Verifica que possui erro com a palavra "iguais" ou "igual"
    expect(result.isValid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.some((e) => /iguais?/i.test(e))).toBe(true);
  });
});
