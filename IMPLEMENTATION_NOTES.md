
# IMPLEMENTATION NOTES — NetPlan AI

## Resumo das Fases
- **Fase 1:** Detecção inteligente de zonas (flood-fill, nomeação automática, cálculo de área)
- **Fase 2:** Roteamento inteligente de cabos (A*, 3 tipos de cabo, contorno de paredes, cálculo real de comprimento)
- **Fase 3:** Visualização e agrupamento de rotas (CableRouteView, labels, efeitos visuais, agrupamento, conflitos)
- **Fase 4:** Integração total (hooks, auto-recalculo, camada dedicada no Canvas)

## Algoritmos e Hooks
- `utils/pathfinding.ts`: Algoritmo A* com cache, métricas, modos strict/permissive
- `utils/roomDetection.ts`: Flood-fill para detecção de salas
- `hooks/useCableRouting.ts`: Gerencia rotas, cache, agrupamento, conflitos
- `components/CableRouteView.tsx`: Visualização SVG otimizada

## Exemplos de Uso
```ts
// Em App.tsx:
const cableRouting = useCableRouting(project.walls, project.nodes, project.connections);
useEffect(() => {
	cableRouting.recalculateAllRoutes();
}, [project.walls, project.connections]);
// Retorna:
// {
//   routes: Map<connectionId, CableRoute>
//   bundledCables: Array<BundleInfo>
//   autoRoute: boolean
//   setAutoRoute: (bool) => void
//   bundleVisualization: boolean
//   setBundleVisualization: (bool) => void
//   checkConflicts: () => ConflictInfo[]
// }
```

## Recursos Principais
- Detecção de zona por flood-fill
- Pathfinding A* evitando paredes
- Suporte a múltiplos tipos de cabo
- Cálculo de comprimento real
- Agrupamento e detecção de conflitos
- Renderização profissional (gradientes, sombras)
- Auto-recálculo de rotas
- TypeScript type-safe

## Sistema de ligação dos equipamentos (realismo)
- **A\*** (`pathfinding.ts`): calcula o caminho entre origem e destino evitando paredes e usando passagens; custo menor sobre infraestrutura (eletrocalhas/eletrodutos) para que o traçado prefira seguir por elas.
- **Snap à infraestrutura** (`infrastructureSnapping.ts`): após o A*, o caminho é ajustado para se alinhar às bandas de infraestrutura (raio ~55px), deixando o cabo visualmente sobre a eletrocalha quando possível.
- **Metragem**: o comprimento usado no Quadro de Pontos é o comprimento geométrico do caminho (em metros), sem multiplicador de custo.
- Para cabos passarem mais dentro da eletrocalha: desenhe os segmentos de infraestrutura ao longo dos corredores e sobre as áreas desejadas; o A* e o snap fazem o traçado preferir e aderir a esses trechos.
- **Paredes**: o A* só atravessa paredes por passagens definidas (PassageEditor no painel da parede).

## Melhorias Futuras
- Suporte a conduítes/bandejas (já existe infraestrutura; evoluir para “obrigar” trecho inicial/final até a banda)
- Sugestões de agrupamento em tempo real
- Roteamento com restrições e multi-caminho
- Integração BOM e relatórios
- Edição interativa de rotas

## Notas Técnicas
- Grid pathfinding: 20px | Grid salas: 30px
- A* 8-direcional | Flood-fill 4-direcional
- Limite agrupamento: 150px | Área mínima sala: 2000px

// Exemplo de Uso:
// 
// Em App.tsx:
// const cableRouting = useCableRouting(project.walls, project.nodes, project.connections);
// 
// useEffect(() => {
//   cableRouting.recalculateAllRoutes();
// }, [project.walls, project.connections]);
//
// Retorna:
// {
//   routes: Map<connectionId, CableRoute>  // Todas as rotas calculadas
//   bundledCables: Array<BundleInfo>       // Rotas de cabos agrupadas
//   autoRoute: boolean                      // Auto-roteamento habilitado
//   setAutoRoute: (bool) => void
//   bundleVisualization: boolean           // Mostrar agrupamentos
//   setBundleVisualization: (bool) => void
//   checkConflicts: () => ConflictInfo[]   // Detectar problemas
// }


## Performance & Otimização (Fev 2026)

### Estratégias de Renderização (Canvas)
- **Visibility Culling**: O Canvas renderiza *apenas* objetos dentro do viewport visível (`visibleBounds`). Isso reduz o processamento em 90% para grandes plantas.
- **Memoização Agressiva**:
    - `React.memo` customizado no `Canvas.tsx` evita re-renders desnecessários.
    - Remoção de `JSON.stringify` nas comparações de props, substituído por shallow equality loops.
- **Web Workers**: Pathfinding A* pesado roda em thread separada (`cableRouting.worker.ts`).

### Conversão de Unidades
- **Interno**: Pixels (referência visual). Escala definida em `constants.tsx`: `PIXELS_PER_METER = 40` (única fonte de verdade).
- **UI**: Metros/Centímetros.
- **Correção de Escala**: Infraestrutura (Eletrocalhas) usa `cm * 0.4` para renderizar largura correta em pixels.

### Métricas de Referência
- **Drag & Drop**: ~16ms por frame (60fps) com 100+ nós.
- **Zoom/Pan**: Latência < 20ms graças à memoização de arrays no `App.tsx`.
