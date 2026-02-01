## Debug visual e logs de renderização

Para identificar re-renderizações e profiling visual:

- No console do navegador, ative:
  
   ```js
   window.__NETPLAN_DEBUG = true;
   ```
  
   Isso fará Canvas e WallView logarem no console e piscarem borda rosa a cada render.
- Para desativar:
  
   ```js
   window.__NETPLAN_DEBUG = false;
   ```

Esse modo não afeta usuários finais e pode ser ativado/desativado a qualquer momento.
<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>


# NetPlan AI

> **🤖 AI AGENTS:** Please refer to [AI_CONTEXT.md](./AI_CONTEXT.md) for architectural context and current project state.

## Visão Geral
NetPlan AI é um editor visual para projetos de redes e CFTV, com arquitetura baseada em React, hooks customizados e validação em cascata. O sistema prioriza performance, observabilidade e experiência do usuário.

## 🚀 Recursos Principais

### Planejamento Inteligente
- **Smart Rooms**: Detecção automática de ambientes fechados e cálculo de área (m²).
- **Roteamento Automático**: Algoritmo A* que conecta cabos respeitando paredes e usando eletrocalhas.
- **Detecção de Obstáculos**: Cabos contornam pilares e paredes automaticamente.

### Gestão de Equipamentos
- **Catálogo Completo**: Câmeras, Racks, Switches, NVRs com especificações reais (W, Mbps).
- **Racks & Gabinetes**: Visualização física de racks com montagem de equipamentos (U-Position).
- **Validação de Portas**: Impede conexão se o switch estiver cheio.

### Visualização Profissional
- **Camadas (Layers)**: Controle de visibilidade para Cabos, Zonas, Estruturas, etc.
- **Modo Planta de Campo**: Visualização de alto contraste para obras.
- **Relatórios**: Geração de "Quadro de Pontos" e "Memorial Descritivo" automáticos.

## 🛠 Stack Tecnológica
## Arquitetura
- **Hooks principais:**
   - `useProjectState`: estado centralizado, undo/redo, persistência local
   - `useCableRouting`: roteamento inteligente de cabos (A*), cache e métricas
   - `useFileIO`, `useAdvancedZoneDetection`, `useInfrastructureCapacity`, etc.
- **Componentes-chave:**
   - `Canvas`: renderização otimizada (SVG), feedback visual, tooltips, animações
   - `CableRouteView`: visualização de rotas, agrupamento, métricas
   - `PropertiesPanel`, `Toolbar`, `Chat`, etc.
- **Validação:**
   - Estruturada, em cascata, com logs e debug detalhado
   - Funções: `validateProject`, `sanitizeProject`, `validateBulkChanges`

## Observabilidade e Debug
- **Logs e métricas:**
   - Ative no console: `window.__NETPLAN_DEBUG = true;`
   - Canvas e WallView exibem logs e borda rosa a cada render
   - Métricas de performance do pathfinding disponíveis em `window.__NETPLAN_METRICS`
- **Testes:**
   - Unitários: Vitest, foco em pathfinding, validação, detecção de salas
   - Integração: testes simulando fluxo real no App e Canvas
   - Scripts: `npm run test`, `npm run lint`, `npm run check:all`

## Fluxo de Desenvolvimento
1. Instale dependências: `npm install`
2. Configure `.env.local` com `GEMINI_API_KEY`
3. Rode local: `npm run dev`
4. Teste: `npm run test`
5. Lint/format: `npm run lint:fix`

## Recomendações e Próximos Passos
- Virtualização para mapas grandes
- Suporte a segmentos verticais (queda/subida de cabos)
- Relatórios de BOM e métricas de rotas
- Edição interativa de rotas

## Uso básico
1. **Novo projeto**: Use a barra de ferramentas para desenhar paredes, adicionar equipamentos (câmeras, switches, racks) e infraestrutura (eletrocalhas/eletrodutos).
2. **Conectar**: Selecione o modo Conectar e clique em origem e destino; o roteamento A* calcula o caminho pelos trechos de infraestrutura.
3. **Relatórios**: Abra "Quadro de Pontos" ou "Memorial Técnico" pela Toolbar para gerar documentação com comprimentos e quantitativos.
4. **Exportar**: Use Exportar para PNG/PDF com carimbo e fundo da planta.
5. **Estado atual**: Para contexto técnico, prioridades e mapa de arquivos, consulte [AI_CONTEXT.md](./AI_CONTEXT.md).

---
Para detalhes técnicos, consulte também:
- [AI_CONTEXT.md](./AI_CONTEXT.md) — arquitetura, estado atual e regras para agentes
- [PLAN.md](./PLAN.md) — roadmap e débito técnico
- [PLANO_DE_MELHORIAS.md](./PLANO_DE_MELHORIAS.md) — plano de melhorias priorizado (curto/médio/longo prazo)
- [IMPLEMENTATION_NOTES.md](./IMPLEMENTATION_NOTES.md) — algoritmos, hooks e exemplos de uso
