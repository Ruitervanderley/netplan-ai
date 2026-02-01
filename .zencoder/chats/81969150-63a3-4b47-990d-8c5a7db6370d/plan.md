# Spec and build

## Agent Instructions

Ask the user questions when anything is unclear or needs their input. This includes:

- Ambiguous or incomplete requirements
- Technical decisions that affect architecture or user experience
- Trade-offs that require business context

Do not make assumptions on important decisions — get clarification first.

---

## Workflow Steps

### [x] Step: Technical Specification

Assess the task's difficulty, as underestimating it leads to poor outcomes.

- **Difficulty**: hard

Create a technical specification for the task that is appropriate for the complexity level.

Saved to `d:\PROJETOS\netplan-ai\.zencoder\chats\81969150-63a3-4b47-990d-8c5a7db6370d/spec.md`.

---

### [ ] Step: Implementation

1. **[ ] Implement Priority Queue and Optimized A***
   - Add a Binary Heap implementation for the A* open set.
   - Use a Map for O(1) existence checks in the open set.
   - Refactor `findPath` in `utils/pathfinding.ts`.
   - **Verification**: Run unit tests (if any) or manually verify pathfinding still works correctly.

2. **[ ] Implement Spatial Grid for Collision Detection**
   - Create `utils/spatialIndex.ts` to pre-calculate a "blocked grid" from walls.
   - Update `findPath` to use the pre-calculated grid for O(1) collision checks.
   - Ensure the grid is updated only when walls are modified.
   - **Verification**: Verify that pathfinding correctly avoids walls using the grid.

3. **[ ] Implement Route Caching and Incremental Updates**
   - Modify `useCableRouting` to cache routes.
   - Implement logic to invalidate cache only when necessary (endpoint changes or relevant wall changes).
   - **Verification**: Monitor performance when adding/moving nodes vs. changing walls.

4. **[ ] Web Worker Integration**
   - Create `workers/pathfinding.worker.ts`.
   - Update `useCableRouting` to delegate `findPath` calls to the worker.
   - Handle asynchronous route updates in the UI.
   - **Verification**: Ensure the UI remains responsive (no freezing) during path calculation for many connections.

5. **[ ] Final Report**
   - Write completion report to `d:\PROJETOS\netplan-ai\.zencoder\chats\81969150-63a3-4b47-990d-8c5a7db6370d/report.md`.
   - **Verification**: Run `npm run lint` and `npm run typecheck` (if available).
