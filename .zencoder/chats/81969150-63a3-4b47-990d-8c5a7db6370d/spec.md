# Technical Specification: Optimizing Cable Routing Performance

## Technical Context
- **Language**: TypeScript
- **Framework**: React
- **Core Logic**: A* Pathfinding in `utils/pathfinding.ts`
- **State Management**: `hooks/useCableRouting.ts`

## Problem Analysis
The current cable routing implementation suffers from several performance issues that scale poorly with project size:
1. **O(N*M) Obstacle Checking**: `isPointBlocked` iterates over all walls for every node exploration in A*.
2. **O(L) Open Set Operations**: `openSet` uses array-based searching for the lowest `f` score and for existing node checks.
3. **Redundant Calculations**: All routes are recalculated whenever any wall, node, or connection changes.
4. **Main Thread Blocking**: Pathfinding for many connections runs on the main thread, causing UI stutters.
5. **O(C^2) Bundling Logic**: Bundle detection compares every path against every other path.

## Implementation Approach

### 1. Optimized A* Data Structures
- **Priority Queue**: Implement a Binary Heap for the `openSet` to achieve O(log L) insertion and extraction of the minimum element.
- **Lookup Map**: Use a `Map<string, PathPoint>` to track nodes in the `openSet` for O(1) existence checks.

### 2. Spatial Grid Pre-calculation
- Instead of checking all walls in `isPointBlocked`, pre-calculate a "collision grid" (bitmask or boolean array) when walls are modified.
- Pathfinding will then perform O(1) lookups in this grid.

### 3. Incremental Recalculation & Caching
- Implement a caching mechanism in `useCableRouting`.
- Only recalculate routes when:
  - The connection's endpoints change.
  - Walls within the connection's bounding box (with padding) are modified.
- Use a `Map` to store cached results keyed by a hash of (sourceId, targetId, relevantWallsHash).

### 4. Web Worker Integration (Optional but Recommended)
- Move `findPath` calls to a Web Worker to keep the UI responsive during large project recalculations.
- Implement a worker pool or a queue for multiple pathfinding requests.

### 5. Efficient Bundling
- Use spatial hashing to group paths that are in the same general area before performing detailed similarity checks.

## Source Code Structure Changes
- `utils/pathfinding.ts`: Update with Binary Heap and grid lookup.
- `utils/spatialIndex.ts`: New utility for wall-to-grid mapping.
- `hooks/useCableRouting.ts`: Update with caching logic and Worker integration.
- `workers/pathfinding.worker.ts`: New worker for background processing.

## Data Model / API Changes
- No major changes to public interfaces of `useCableRouting`.
- Internal `CableRoute` might include a `timestamp` or `version` for cache invalidation.

## Verification Approach
- **Unit Tests**:
  - Test Binary Heap implementation.
  - Compare A* results before and after optimization for correctness.
- **Performance Benchmarking**:
  - Measure execution time for 10, 50, and 100 connections.
  - Measure UI frame rate during recalculations.
- **Linting**: Run `npm run lint`.
