
// Simple Spatial Hash for 2D optimization
// Breaks the world into large grid cells to avoid iterating strictly over all items

const CELL_SIZE = 2000; // Large buckets (20 meters approx)

interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export class SpatialIndex<T> {
  private grid: Map<string, T[]> = new Map();
  private allItems: T[] = [];

  constructor(items: T[], getBounds: (item: T) => BoundingBox) {
    this.allItems = items;
    this.build(items, getBounds);
  }

  private getKey(cx: number, cy: number): string {
    return `${cx},${cy}`;
  }

  private build(items: T[], getBounds: (item: T) => BoundingBox) {
    this.grid.clear();

    // Safety check for huge lists to prevent hanging thread during build
    // But build happens on data change, not render, so usually ok.

    for (const item of items) {
      const bounds = getBounds(item);
      const startX = Math.floor(bounds.minX / CELL_SIZE);
      const startY = Math.floor(bounds.minY / CELL_SIZE);
      const endX = Math.floor(bounds.maxX / CELL_SIZE);
      const endY = Math.floor(bounds.maxY / CELL_SIZE);

      for (let x = startX; x <= endX; x++) {
        for (let y = startY; y <= endY; y++) {
          const key = this.getKey(x, y);
          if (!this.grid.has(key)) {
            this.grid.set(key, []);
          }
          this.grid.get(key)!.push(item);
        }
      }
    }
  }

  public query(visibleBounds: BoundingBox): T[] {
    const startX = Math.floor(visibleBounds.minX / CELL_SIZE);
    const startY = Math.floor(visibleBounds.minY / CELL_SIZE);
    const endX = Math.floor(visibleBounds.maxX / CELL_SIZE);
    const endY = Math.floor(visibleBounds.maxY / CELL_SIZE);

    const results = new Set<T>();

    for (let x = startX; x <= endX; x++) {
      for (let y = startY; y <= endY; y++) {
        const key = this.getKey(x, y);
        const cell = this.grid.get(key);
        if (cell) {
          for (const item of cell) {
            results.add(item);
          }
        }
      }
    }

    // Spread iterator is faster than Array.from in modern JS engines usually
    return [...results];
  }
}
