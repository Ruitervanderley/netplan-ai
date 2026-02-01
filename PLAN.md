# NetPlan AI - Roadmap & Technical Plan

> **Note:** Para estado atual do projeto e contexto técnico, consulte [AI_CONTEXT.md](./AI_CONTEXT.md). Este arquivo descreve o roadmap de alto nível.

## 🚀 Feature Roadmap

### ✅ Completed / Stable
- **Core Editor**: Wall drawing, Scaling, Zoom/Pan.
- **Infrastructure**: Conduits (Eletrodutos), Trays (Eletrocalhas), Snapping.
- **Cable Routing**: A* Pathfinding (Worker-based), Infrastructure adherence.
- **Rack System**:
    - Visualization (Cabinet view).
    - Device Mounting (U-Position).
    - Properties Panel Integration.
- **Documentation**:
    - Points Schedule (Quadro de Pontos).
    - Technical Memorial (Memorial Descritivo).
    - Report Visibility in Toolbar.

### 🚧 Immediate Next Steps
1.  **Export to PDF**: Generate professional prints with title bock (Carimbo).
2.  **Smart Validation**: Real-time checking (e.g., "Cable exceeds 90m", "Conduit Fill > 40%").
3.  **Detailed BOM**: Export Bill of Materials to CSV/Excel.

### 🔮 Future Capabilities
- **Fiber Optics Design**: Specific tools for fusion splicing diagrams.
- **3D Visualization**: Simple extrusion of walls and racks.
- **Mobile Companion App**: For site surveys.

---

## 🛠 Technical Debt & Improvements

### Quality Assurance (QA)
- [ ] **Linting & Formatting**: Enforce ESLint + Prettier (Strict Mode).
- [ ] **Unit Tests**: Add coverage for `pathfinding.ts` and `geometry.ts` (Vitest).
- [ ] **Integration Tests**: Test main flows (Add Node -> Connect -> Route).

### Performance
- [x] **Worker Offloading**: Routing is now handled in a Web Worker.
- [ ] **Canvas Optimization**: Reduce re-renders on expensive layers (Grid/Background).
- [ ] **Virtualization**: Implement for large projects (>1000 nodes).

### DevOps
- [x] **CI Pipeline**: GitHub Actions para Build/Test (`.github/workflows/ci.yml`).
- [ ] **Release Management**: Automação de versionamento semântico.