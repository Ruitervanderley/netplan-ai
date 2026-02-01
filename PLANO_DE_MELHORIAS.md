# Plano de Melhorias — NetPlan AI

> Documento vivo: prioridades e ideias para evolução do projeto. Consulte também [PLAN.md](./PLAN.md) e [AI_CONTEXT.md](./AI_CONTEXT.md).

---

## 1. Prioridade alta (curto prazo)

### 1.1 Exportação e documentação de obra
- [x] **Exportar para PDF** com carimbo (título, escala, data, **cliente**, **autor**), planta de fundo e camadas configuráveis.
- [x] **BOM detalhado**: exportar lista de materiais (cabos, conectores, infraestrutura) para CSV/Excel com quantidades e metragens — botão "Exportar BOM (CSV)" na seção Documentação da Toolbar.
- [x] **Legenda no Quadro de Pontos**: seção recolhível "Legenda das etiquetas" explicando o formato [SISTEMA]-[ORIGEM]-[PONTO] (REDE/CFTV, R01/S01/NVR01, P01/C01).

### 1.2 Validação em tempo real
- [x] **Alertas ao vivo**: cabo > 90 m (Ethernet), queda de tensão PoE, conduíte > 40% de ocupação.
- [x] **Painel de validação** sempre acessível (ex.: ícone no Toolbar) com lista de erros/avisos e link para o elemento.
- [x] **Ação “Corrigir”** onde fizer sentido (ex.: converter cabo analógico para coaxial a partir do aviso).

### 1.3 Qualidade de código e testes
- [x] **ESLint + Prettier** em modo estrito e rodando no CI para todo o repositório.
- [x] **Testes unitários**: ampliar cobertura em `geometryUtils.ts`, `connectionCompatibility.ts`, `autoLabel.ts` (além de `pathfinding.ts`/`roomDetection.ts` já existentes).
- [ ] **Testes de integração**: fluxos principais (adicionar nó → conectar → recalcular rotas → exportar Quadro de Pontos).

### 1.4 UX e consistência
- [x] **Feedback ao conectar**: manter toast de “conexão não permitida” e, quando aplicável, sugerir equipamento correto (ex.: “Conecte a um DVR”).
- [x] **Undo/redo** visível (ícones desabilitados quando não houver histórico) e, se possível, atalhos na interface.
- [x] **Atalhos de teclado** documentados numa janela de ajuda (ex.: ? ou F1).

---

## 2. Prioridade média (médio prazo)

### 2.1 Roteamento e infraestrutura
- [ ] **Trecho obrigatório na infraestrutura**: opção para que o cabo “entre” na eletrocalha/eletroduto em um raio definido e siga por ela até próximo do destino.
- [ ] **Sugestões de infraestrutura**: indicar onde falta bandeja/conduíte com base em concentração de cabos.
- [ ] **Segmentos verticais**: modelo de “queda/subida” de cabos (altura ou andar) para memorial e BOM mais realistas.

### 2.2 Relatórios e listas
- [x] **Filtros no Quadro de Pontos**: por sistema (REDE/CFTV), ambiente, tipo de cabo.
- [x] **Ordenação** por coluna (etiqueta, ambiente, metragem).
- [ ] **Memorial técnico**: enriquecer com trechos de infraestrutura, passagens e, quando existir, segmentos verticais.

### 2.3 Performance
- [ ] **Menos re-renders no Canvas**: isolar grid/background em componentes estáveis ou memoizados para não redesenhar a cada interação.
- [ ] **Virtualização**: para projetos grandes (>500 nós), renderizar só nós/estruturas na viewport.
- [ ] **Debounce/throttle** em recálculo de rotas e validação ao editar em massa.

### 2.4 Edição em massa e painel direito
- [x] **Bulk edit para mais tipos**: Rack, Roteador, Workstation, Server, WiFi AP, Impressora (campos comuns: rótulo, IP).
- [ ] **Conexão em massa** a partir da seleção múltipla no canvas (ex.: “Conectar seleção ao switch X”).
- [ ] **Painel da conexão**: campo “Observações” editável no painel direito (hoje só no ConnectionEditor flutuante, se usado).

---

## 3. Prioridade baixa / futuro

### 3.1 Funcionalidades avançadas
- [ ] **Desenho de fibra óptica**: ferramentas específicas (fusão, caixas, derivações).
- [ ] **Visualização 3D**: extrusão simples de paredes e racks para revisão.
- [ ] **App de campo**: versão mobile ou PWA para levantamento em obra (leitura de projeto, checklist).

### 3.2 DevOps e release
- [ ] **Versionamento semântico** automatizado (ex.: Conventional Commits + release please ou similar).
- [ ] **Changelog** gerado a partir de commits ou tags.
- [ ] **Ambiente de staging** (preview) para testes antes de produção.

### 3.3 Acessibilidade e i18n
- [ ] **Acessibilidade**: foco por teclado, ARIA nos controles principais, contraste adequado.
- [ ] **Internacionalização (i18n)**: preparar textos para pt-BR/en (pelo menos interface principal).

---

## 4. Melhorias técnicas pontuais

### 4.1 Arquitetura e tipos
- [ ] Unificar `updateNote` / `updateRoom` no `PropertiesPanel`: garantir que as props existam no App e evitar `console.warn`.
- [ ] Revisar uso do `ConnectionEditor` flutuante: integrar ao fluxo de “clique na conexão” ou consolidar edição no painel direito.
- [ ] Documentar em `AI_CONTEXT.md` o uso de `connectionCompatibility.ts` e das regras de ligação.

### 4.2 Dados e persistência
- [ ] **Versão do schema** no JSON do projeto para migração futura (ex.: `projectVersion: 1`).
- [ ] **Validação na carga**: ao abrir arquivo, validar com `validateProject` e exibir resumo de avisos (opção “abrir mesmo assim”).

### 4.3 Observabilidade
- [ ] Manter e documentar `window.__NETPLAN_DEBUG` e `window.__NETPLAN_METRICS` no README.
- [ ] Opção de exportar métricas de roteamento (tempo, comprimentos) para análise.

---

## 5. Resumo por tema

| Tema              | Curto prazo                    | Médio prazo                         | Longo prazo        |
|------------------|--------------------------------|-------------------------------------|--------------------|
| **Exportação**   | PDF, BOM CSV, legenda Quadro   | Filtros/ordenação Quadro            | —                  |
| **Validação**    | Alertas ao vivo, painel, corrigir | —                               | —                  |
| **Testes**       | ESLint/Prettier, unitários, integração | —                            | —                  |
| **UX**           | Toasts, undo visível, atalhos | Bulk edit + conexão em massa       | A11y, i18n         |
| **Roteamento**   | —                              | Infra obrigatória, sugestões, vertical | Fibra, 3D      |
| **Performance**  | —                              | Canvas, virtualização, debounce     | —                  |
| **DevOps**       | —                              | —                                  | Release, changelog |

---

## 6. Como usar este plano

1. **Sprints**: escolher 2–4 itens de “Prioridade alta” por ciclo.
2. **Documentação**: ao concluir um item, marcar `[x]` e, se relevante, atualizar [PLAN.md](./PLAN.md) ou [AI_CONTEXT.md](./AI_CONTEXT.md).
3. **Novas ideias**: adicionar na seção correspondente (alta/média/baixa) com `[ ]`.
4. **Dúvidas de contexto**: ver [AI_CONTEXT.md](./AI_CONTEXT.md) e [IMPLEMENTATION_NOTES.md](./IMPLEMENTATION_NOTES.md).

---

*Última atualização: fevereiro de 2026.*
