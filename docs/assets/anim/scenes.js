// Cenas fictícias: o repositório "loja" e a feature "cupom de desconto".
window.SCENES = {};

// ───────────────────────────── setup-project
SCENES['setup-project'] = {
  title: 'setup-project',
  tagline: 'Configura o repositório uma vez: descobre os fatos, pergunta o que falta e grava o contrato.',
  duration: 15.5,
  nodes: [
    { id: 'ci', x: 36, y: 104, w: 196, h: 46, label: 'CI', sub: '.github/workflows/ci.yml', at: 0.3, color: 'blue' },
    { id: 'git', x: 36, y: 162, w: 196, h: 46, label: 'histórico do git', sub: 'commits · branches · IDs', at: 0.5, color: 'blue' },
    { id: 'man', x: 36, y: 220, w: 196, h: 46, label: 'manifestos', sub: 'package.json · Makefile', at: 0.7, color: 'blue' },
    { id: 'own', x: 36, y: 278, w: 196, h: 46, label: 'review', sub: 'CODEOWNERS · bots', at: 0.9, color: 'blue' },
    { id: 'agt', x: 36, y: 336, w: 196, h: 46, label: 'arquivos de agente', sub: 'AGENTS.md · CLAUDE.md', at: 1.1, color: 'blue' },
    { id: 'm', kind: 'table', x: 300, y: 104, w: 268, h: 196, label: 'matriz de fatos', at: 2.6, color: 'mauve', fs: 12,
      rows: [
        { text: 'tracker    GitHub Issues', at: 3.0, marks: [{ at: 3.3, text: 'alta', color: 'green' }, { at: 9.0, text: '✓ testado', color: 'green' }] },
        { text: 'validação  npm test', at: 3.3, marks: [{ at: 3.6, text: 'alta', color: 'green' }, { at: 9.3, text: '✓ rodou', color: 'green' }] },
        { text: 'review     @acme/loja-devs', at: 3.6, marks: [{ at: 3.9, text: 'média', color: 'yellow' }] },
        { text: 'notifica   ?', at: 3.9, marks: [{ at: 4.2, text: 'baixa', color: 'red' }, { at: 7.4, text: 'Slack', color: 'green' }] },
        { text: 'merge      ?', at: 4.2, marks: [{ at: 4.5, text: 'time', color: 'red' }, { at: 7.6, text: 'human', color: 'green' }] },
        { text: 'diff       ?', at: 4.5, marks: [{ at: 4.8, text: 'time', color: 'red' }, { at: 7.8, text: '300', color: 'green' }] },
      ] },
    { id: 'q', kind: 'gate', x: 300, y: 330, w: 268, h: 62, label: 'uma rodada de perguntas', sub: '3 dúvidas · cada uma com default', at: 5.4, color: 'yellow' },
    { id: 'h', kind: 'pill', x: 330, y: 410, w: 208, h: 40, label: 'time', sub: '', at: 5.6, color: 'ov' },
    { id: 'docs', kind: 'file', x: 628, y: 104, w: 296, h: 234, label: 'docs/agents/', at: 9.6, color: 'green', fs: 12.5, rowGap: 19.5,
      rows: ['README.md', 'workflow.md   ← valores', 'contracts/    ← regras', 'tracker.md', 'repo.md', 'review.md', 'notify.md', 'validation.md', 'observability.md', 'health.md']
        .map((text, i) => ({ text, at: 10.0 + i * 0.22 })) },
    { id: 'agm', kind: 'file', x: 628, y: 358, w: 296, h: 100, label: 'AGENTS.md', at: 12.2, color: 'peach', fs: 12,
      rows: [{ text: '<!-- dedalo:start -->', at: 12.5, dim: true }, { text: 'config: docs/agents/README.md', at: 12.7 }, { text: 'CLAUDE.md, GEMINI.md → aqui', at: 12.9 }] },
  ],
  edges: [
    ...['ci', 'git', 'man', 'own', 'agt'].map((f, i) => ({ h: true, from: f, to: 'm', at: 1.4 + i * 0.12, color: 's1' })),
    { from: 'm', to: 'q', at: 5.2, color: 'yellow' },
    { from: 'q', to: 'h', at: 5.8, color: 'ov' },
    { from: 'm', to: 'docs', at: 9.4, color: 'green' },
    { from: 'docs', to: 'agm', at: 12.0, color: 'peach' },
  ],
  tokens: [
    ...['ci', 'git', 'man', 'own', 'agt'].map((f, i) => ({ h: true, from: f, to: 'm', at: 1.8 + i * 0.18, dur: 0.9, color: 'blue' })),
    { from: 'q', to: 'h', at: 6.0, dur: 0.8, label: '?', color: 'yellow' },
    { from: 'h', to: 'q', at: 6.9, dur: 0.7, label: 'ok', color: 'green' },
    { from: 'm', to: 'docs', at: 9.6, dur: 0.9, label: 'fatos', color: 'green' },
  ],
  states: [
    { id: 'q', at: 7.4, sub: 'defaults aceitos', badge: '✓', color: 'green' },
    { id: 'docs', at: 12.0, badge: '0 {{', color: 'green' },
  ],
  captions: [
    { at: 0, step: 1, text: 'Lê CI, histórico, manifestos e arquivos de agente (só leitura)', focus: ['ci', 'git', 'man', 'own', 'agt'] },
    { at: 2.6, step: 2, text: 'Monta a matriz: valor, evidência e confiança de cada fato', focus: ['m'] },
    { at: 5.2, step: 3, text: 'Junta tudo que é dúvida ou decisão do time numa rodada só', focus: ['q', 'h'] },
    { at: 8.6, step: 4, text: 'Testa as ligações e grava o contrato em docs/agents/', focus: ['m', 'docs'] },
    { at: 12.0, step: 5, text: 'Vincula no AGENTS.md; os outros arquivos de agente apontam para ele', focus: ['agm'] },
    { at: 14.0, text: 'Repo configurado. Próximo passo: write-rules' },
  ],
};

// ───────────────────────────── write-rules
SCENES['write-rules'] = {
  title: 'write-rules',
  tagline: 'Transforma o código real em regras curtas e verificáveis, aprovadas pelo time.',
  duration: 14.5,
  nodes: [
    { id: 'code', kind: 'file', x: 36, y: 104, w: 230, h: 186, label: 'src/ (amostra)', at: 0.3, color: 'blue', fs: 12.5,
      rows: [
        ...['payments/client.ts', 'orders/create.ts', 'api/orders.ts', 'lib/result.ts', 'test/orders.test.ts'].map((text, i) => ({ text, at: 0.6 + i * 0.25 })),
        { text: 'mais alterados + importados', at: 2.0, dim: true, gap: 0 },
      ] },
    { id: 'ev', kind: 'table', x: 304, y: 104, w: 300, h: 178, label: 'evidência medida', at: 2.6, color: 'mauve', fs: 12,
      rows: [
        { text: 'erros via Result    41/44', at: 3.0, marks: [{ at: 3.5, text: 'regra', color: 'green' }] },
        { text: 'entrada com zod     23/24', at: 3.4, marks: [{ at: 3.9, text: 'regra', color: 'green' }] },
        { text: 'fetch × axios       12/11', at: 3.8, marks: [{ at: 4.3, text: 'pergunta', color: 'yellow' }] },
        { text: 'logger estruturado   0/30', at: 4.2, marks: [{ at: 4.7, text: 'fora', color: 'ov' }] },
        { text: '≥ 80% conforme → vira regra', at: 5.0, dim: true },
      ] },
    { id: 'crit', x: 304, y: 306, w: 300, h: 64, label: 'criticidade: alta', sub: 'gateway de pagamento · client.ts:30', at: 5.8, color: 'red' },
    { id: 'gate', kind: 'gate', x: 640, y: 104, w: 284, h: 72, label: 'proposta ao time', sub: '2 regras · 1 pergunta', at: 7.2, color: 'yellow' },
    { id: 'file', kind: 'file', x: 640, y: 222, w: 284, h: 228, label: 'payments/instructions.md', at: 9.8, color: 'green', fs: 12, rowGap: 25,
      rows: [
        { text: 'criticality: alta', at: 10.1, color: 'red' },
        { text: 'R-ERR-001  MUST  usar Result', at: 10.4 },
        { text: '  verif: git grep "throw new"', at: 10.7, dim: true },
        { text: 'R-VAL-002  SHOULD  zod na entrada', at: 11.0 },
        { text: '  evidência: api/orders.ts:12', at: 11.3, dim: true },
        { text: 'violações conhecidas: 3', at: 11.6, color: 'yellow' },
      ] },
  ],
  edges: [
    { h: true, from: 'code', to: 'ev', at: 2.4, color: 's1' },
    { from: 'code', to: 'crit', at: 5.6, color: 'red' },
    { h: true, from: 'ev', to: 'gate', at: 7.0, color: 'yellow' },
    { from: 'crit', to: 'gate', at: 7.0, color: 'yellow' },
    { from: 'gate', to: 'file', at: 9.6, color: 'green' },
  ],
  tokens: [
    { h: true, from: 'code', to: 'ev', at: 2.5, dur: 0.9, label: 'padrões', color: 'blue' },
    { from: 'gate', to: 'file', at: 9.7, dur: 0.6, label: 'ok', color: 'green' },
  ],
  states: [
    { id: 'gate', at: 9.0, sub: 'aprovada; axios × fetch fica de fora', badge: '✓', color: 'green' },
    { id: 'file', at: 12.2, badge: 'verificações rodam ✓', color: 'green' },
  ],
  captions: [
    { at: 0, step: 1, text: 'Lê uma amostra do código vivo, com os arquivos inteiros', focus: ['code'] },
    { at: 2.4, step: 2, text: 'Conta conformidades: só vira regra o que o código já segue', focus: ['ev'] },
    { at: 5.6, step: 3, text: 'Classifica a criticidade do domínio, com evidência', focus: ['crit'] },
    { at: 7.0, step: 4, text: 'Mostra a proposta e espera o time aprovar', focus: ['gate'] },
    { at: 9.6, step: 5, text: 'Grava regras com nível, verificação e âncora file:line', focus: ['file'] },
    { at: 12.8, text: 'Regras aprovadas e verificáveis. Próximo passo: shape-product' },
  ],
};

// ───────────────────────────── shape-product
SCENES['shape-product'] = {
  title: 'shape-product',
  tagline: 'Transforma uma ideia bruta num PRD. O que ninguém sabe vira open question, nunca chute.',
  duration: 16,
  nodes: [
    { id: 'idea', x: 36, y: 150, w: 224, h: 88, label: '"quero cupom de\ndesconto no checkout"', fs: 14, at: 0.3, color: 'peach' },
    { id: 'amb', kind: 'table', x: 300, y: 104, w: 260, h: 214, label: 'ambiguidade', at: 1.6, color: 'mauve', fs: 12,
      rows: [
        ['problema', 'parcial', 'yellow'], ['público', 'clara', 'green'], ['métrica', 'ausente', 'red'],
        ['escopo', 'parcial', 'yellow'], ['non-goals', 'ausente', 'red'], ['RNF', 'ausente', 'red'],
      ].map(([text, m, c], i) => ({ text, at: 1.9 + i * 0.25, marks: [{ at: 2.2 + i * 0.25, text: m, color: c }] }))
        .concat([{ text: '5 lacunas → até 3 rodadas', at: 3.8, color: 'mauve' }]) },
    { id: 'gate', kind: 'gate', x: 300, y: 340, w: 260, h: 64, label: 'entrevista', sub: 'rodada 1 de 3 · 5 perguntas', at: 4.6, color: 'yellow' },
    { id: 'h', kind: 'pill', x: 36, y: 352, w: 224, h: 40, label: 'produto / time', at: 4.8, color: 'ov' },
    { id: 'prd', kind: 'file', x: 600, y: 104, w: 324, h: 250, label: 'docs/product/cupom.md', at: 8.8, color: 'green', fs: 12, rowGap: 26,
      rows: [
        { text: 'problema · público · escopo', at: 9.1 },
        { text: 'non-goals: cupom de frete', at: 9.4 },
        { text: 'RF-1 aplicar cupom % ou fixo', at: 9.7 },
        { text: 'RF-2 recusar cupom vencido', at: 10.0 },
        { text: 'CA-1 Dado… Quando… Então…', at: 10.3 },
        { text: 'KPI conversão · baseline ?', at: 10.6 },
        { text: 'OQ-1 limite por cliente?', at: 10.9, color: 'yellow', marks: [{ at: 11.2, text: 'bloqueante', color: 'red' }, { at: 13.0, text: 'respondida', color: 'green' }] },
      ] },
    { id: 'trk', x: 600, y: 380, w: 324, h: 60, label: 'épico no tracker', sub: 'criado só depois do seu "sim"', at: 14.0, color: 'blue' },
  ],
  edges: [
    { h: true, from: 'idea', to: 'amb', at: 1.4, color: 's1' },
    { from: 'amb', to: 'gate', at: 4.4, color: 'yellow' },
    { h: true, from: 'gate', to: 'h', at: 4.8, color: 'ov' },
    { h: true, from: 'amb', to: 'prd', at: 8.6, color: 'green' },
    { from: 'gate', to: 'prd', at: 8.6, color: 'green' },
    { from: 'prd', to: 'trk', at: 13.8, color: 'blue' },
  ],
  tokens: [
    { h: true, from: 'idea', to: 'amb', at: 1.4, dur: 0.8, label: 'ideia', color: 'peach' },
    { h: true, from: 'gate', to: 'h', at: 5.1, dur: 0.7, label: '?', color: 'yellow' },
    { h: true, from: 'h', to: 'gate', at: 5.9, dur: 0.7, label: 'resposta', color: 'green' },
    { h: true, from: 'gate', to: 'h', at: 6.7, dur: 0.7, label: '?', color: 'yellow' },
    { h: true, from: 'h', to: 'gate', at: 7.5, dur: 0.7, label: 'não sei', color: 'yellow' },
  ],
  states: [
    { id: 'gate', at: 6.4, sub: 'rodada 2 de 3' },
    { id: 'gate', at: 8.2, sub: '"não sei" vira open question', badge: '✓', color: 'green' },
    { id: 'prd', at: 11.4, badge: 'draft', color: 'yellow' },
    { id: 'prd', at: 13.2, badge: 'ready', color: 'green' },
  ],
  captions: [
    { at: 0, step: 1, text: 'Parte de uma ideia bruta, sem inventar nada', focus: ['idea'] },
    { at: 1.4, step: 2, text: 'Mede a ambiguidade: o que falta decidir define a entrevista', focus: ['amb'] },
    { at: 4.4, step: 3, text: 'Entrevista em rodadas; "não sei" vira open question com dono', focus: ['gate', 'h'] },
    { at: 8.6, step: 4, text: 'Escreve o PRD: RF testáveis, Dado/Quando/Então e métricas', focus: ['prd'] },
    { at: 12.0, step: 5, text: 'Só fica ready sem open question bloqueante', focus: ['prd'] },
    { at: 14.6, text: 'PRD pronto. Próximo passo: plan-cards' },
  ],
};

// ───────────────────────────── plan-cards
SCENES['plan-cards'] = {
  title: 'plan-cards',
  tagline: 'Quebra o PRD em cards que um agente executa sem perguntar e que viram PRs pequenos.',
  duration: 14.5,
  nodes: [
    { id: 'prd', x: 36, y: 112, w: 200, h: 60, label: 'PRD cupom', sub: 'RF-1 … RF-4 · ready', at: 0.3, color: 'peach' },
    { id: 'code', x: 36, y: 192, w: 200, h: 60, label: 'código + regras', sub: 'âncoras file:line', at: 0.6, color: 'blue' },
    { id: 'wip', x: 36, y: 272, w: 200, h: 60, label: 'tracker + PRs abertos', sub: 'trabalho em andamento', at: 0.9, color: 'blue' },
    { id: 'red', kind: 'table', x: 280, y: 112, w: 284, h: 172, label: 'varredura anti-redundância', at: 1.8, color: 'mauve', fs: 12,
      rows: [
        ['RF-1 aplicar cupom', 'novo', 'green'], ['RF-2 recusar vencido', 'novo', 'green'],
        ['RF-3 limite por cliente', 'parcial', 'yellow'], ['RF-4 cupom no e-mail', 'já existe', 'ov'],
      ].map(([text, m, c], i) => ({ text, at: 2.1 + i * 0.4, marks: [{ at: 2.45 + i * 0.4, text: m, color: c }] })) },
    { id: 'c1', x: 604, y: 104, w: 150, h: 58, label: 'C1 schema', sub: 'S · ~60 linhas', monoLabel: true, at: 4.6, color: 'mauve' },
    { id: 'c2', x: 774, y: 104, w: 150, h: 58, label: 'C2 regra', sub: 'M · ~150', monoLabel: true, at: 5.0, color: 'mauve' },
    { id: 'c3', x: 604, y: 192, w: 150, h: 58, label: 'C3 endpoint', sub: 'M · ~140', monoLabel: true, at: 5.4, color: 'mauve' },
    { id: 'c4', x: 774, y: 192, w: 150, h: 58, label: 'C4 UI + flag', sub: 'S · ~90', monoLabel: true, at: 5.8, color: 'mauve' },
    { id: 'gate', kind: 'gate', x: 280, y: 312, w: 284, h: 72, label: 'prévia obrigatória', sub: 'tabela · cobertura · corpo', at: 7.0, color: 'yellow' },
    { id: 'out', kind: 'table', x: 604, y: 284, w: 320, h: 166, label: 'tracker', at: 9.6, color: 'green', fs: 12,
      rows: [
        ['#412 C1 schema', 'ready', 'green'], ['#413 C2 regra', 'backlog', 'ov'],
        ['#414 C3 endpoint', 'risk:high', 'red'], ['#415 C4 UI + flag', 'backlog', 'ov'],
      ].map(([text, m, c], i) => ({ text, at: 9.9 + i * 0.35, marks: [{ at: 10.2 + i * 0.35, text: m, color: c }] }))
        .concat([{ text: 'dependências com IDs reais', at: 11.6, dim: true }]) },
  ],
  edges: [
    ...['prd', 'code', 'wip'].map((f, i) => ({ h: true, from: f, to: 'red', at: 1.5 + i * 0.12, color: 's1' })),
    { h: true, from: 'red', to: 'c1', at: 4.4, color: 'mauve' },
    { h: true, from: 'c1', to: 'c2', at: 5.2, color: 's2' },
    { from: 'c2', to: 'c3', at: 5.6, color: 's2' },
    { h: true, from: 'c3', to: 'c4', at: 6.0, color: 's2' },
    { from: 'c3', to: 'gate', at: 6.8, color: 'yellow' },
    { h: true, from: 'gate', to: 'out', at: 9.4, color: 'green' },
  ],
  tokens: [
    ...['prd', 'code', 'wip'].map((f, i) => ({ h: true, from: f, to: 'red', at: 1.7 + i * 0.2, dur: 0.8, color: 'blue' })),
    { h: true, from: 'red', to: 'c1', at: 4.4, dur: 0.6, label: 'fatiar', color: 'mauve' },
    { h: true, from: 'gate', to: 'out', at: 9.4, dur: 0.7, label: 'criar', color: 'green' },
  ],
  states: [
    { id: 'gate', at: 8.8, sub: 'aprovada pelo time', badge: '✓', color: 'green' },
    { id: 'out', at: 12.0, badge: '4 cards', color: 'green' },
  ],
  captions: [
    { at: 0, step: 1, text: 'Lê o PRD e acha no código cada ponto que a mudança toca', focus: ['prd', 'code'] },
    { at: 1.5, step: 2, text: 'Varre tracker, código e PRs abertos para não duplicar trabalho', focus: ['red'] },
    { at: 4.4, step: 3, text: 'Fatia em cards verticais que cabem no orçamento de diff', focus: ['c1', 'c2', 'c3', 'c4'] },
    { at: 6.8, step: 4, text: 'Mostra a prévia completa e só segue com aprovação', focus: ['gate'] },
    { at: 9.4, step: 5, text: 'Cria os cards em ordem topológica, com labels e estado', focus: ['out'] },
    { at: 12.6, text: 'Backlog pronto. O #412 vai primeiro para o run-card' },
  ],
};

// ───────────────────────────── run-card
(() => {
  const st = [
    ['s1', 36, 104, 'trava', 'card #412 · agent:wip'],
    ['s2', 262, 104, 'branch + baseline', 'base verde antes de mudar'],
    ['s3', 488, 104, 'testes primeiro', '3 testes novos'],
    ['s4', 714, 104, 'implementa', 'a menor mudança'],
    ['s5', 714, 228, 'valida', 'comandos do validation.md'],
    ['s6', 488, 228, 'orçamento de diff', 'limite: 300 linhas'],
    ['s7', 262, 228, 'attack-local', 'criticidade alta'],
    ['s8', 36, 228, 'abre o PR', 'template + labels'],
  ];
  const nodes = st.map(([id, x, y, label, sub], i) => ({ id, x, y, w: 196, h: 66, label, sub, at: 0.2 + i * 0.1, color: 'blue' }));
  nodes.push({ id: 'watch', x: 36, y: 364, w: 196, h: 62, label: 'watch-pr', sub: 'encadeado', at: 1.0, color: 'mauve', monoLabel: true });
  nodes.push({ id: 'park', x: 488, y: 364, w: 422, h: 62, label: 'park  (B1–B7)', sub: 'estado salvo · trava liberada · aviso', at: 1.0, color: 'ov', dashed: true });
  const t0 = [1.9, 3.3, 5.3, 6.9, 8.5, 10.1, 11.7, 13.3];
  const ids = st.map((s) => s[0]).concat(['watch']);
  SCENES['run-card'] = {
    title: 'run-card',
    tagline: 'Leva um card de ready a PR aberto: test-first, validação, orçamento de diff e park limpo.',
    duration: 16.5,
    nodes,
    edges: [
      ...ids.slice(0, -1).map((f, i) => ({ h: !['s4', 's8'].includes(f), from: f, to: ids[i + 1], at: 0.4 + i * 0.1, color: 's1' })),
      { from: 's5', to: 'park', dashed: true, at: 1.2, color: 'ov', label: 'B4', lx: 14 },
      { from: 's6', to: 'park', dashed: true, at: 1.2, color: 'ov', label: 'B5', lx: 14 },
    ],
    tokens: t0.map((at, i) => ({ h: !['s4', 's8'].includes(ids[i]), from: ids[i], to: ids[i + 1], at, dur: 0.8, label: '#412', color: 'mauve' })),
    states: [
      { id: 's1', at: 1.4, badge: 'travado', color: 'blue' },
      { id: 's2', at: 2.9, badge: '✓', color: 'green' },
      { id: 's3', at: 4.4, sub: '3 falhando, motivo certo', badge: '✗ vermelho', color: 'red' },
      { id: 's4', at: 6.4, sub: 'os 3 passando', badge: '✓ verde', color: 'green' },
      { id: 's5', at: 8.0, sub: 'lint ✓ types ✓ test ✓', badge: '✓', color: 'green' },
      { id: 's6', at: 9.6, sub: '105 / 300 linhas', badge: 'OK', color: 'green' },
      { id: 's7', at: 11.2, sub: '6 KILLED · 0 SURVIVED', badge: '✓', color: 'green' },
      { id: 's8', at: 12.8, label: 'PR #87 aberto', sub: 'card → in_review', badge: '✓', color: 'green' },
      { id: 'watch', at: 14.2, badge: '▶', color: 'mauve' },
    ],
    captions: [
      { at: 0, step: 1, text: 'Trava o card no tracker para ninguém pegar o mesmo trabalho', focus: ['s1'] },
      { at: 1.9, step: 2, text: 'Cria a branch e mede a baseline antes de mudar qualquer coisa', focus: ['s2'] },
      { at: 3.3, step: 3, text: 'Testes primeiro: eles precisam falhar pelo motivo certo', focus: ['s3'] },
      { at: 5.3, step: 4, text: 'Implementa a menor mudança que deixa os testes verdes', focus: ['s4'] },
      { at: 6.9, step: 5, text: 'Valida com os comandos do projeto e mede o diff', focus: ['s5', 's6'] },
      { at: 10.1, step: 6, text: 'Criticidade alta: roda o attack-local antes do PR', focus: ['s7'] },
      { at: 11.7, step: 7, text: 'Abre o PR com template e labels e encadeia o watch-pr', focus: ['s8', 'watch'] },
      { at: 14.6, text: 'PR aberto. Se algo travar (B1–B7), park limpo', focus: ['park'] },
    ],
  };
})();

// ───────────────────────────── attack-local
SCENES['attack-local'] = {
  title: 'attack-local',
  tagline: 'Assume que a mudança está errada e tenta provar isso com testes, só no ambiente local.',
  duration: 15,
  nodes: [
    { id: 'zone', kind: 'zone', x: 24, y: 98, w: 912, h: 362, label: 'só local · nada de staging ou produção', at: 0.2, color: 'green' },
    { id: 'diff', x: 48, y: 120, w: 190, h: 64, label: 'diff + card', sub: 'regras · criticidade', at: 0.4, color: 'peach' },
    { id: 'surf', kind: 'table', x: 270, y: 112, w: 272, h: 150, label: 'superfície de ataque', at: 1.4, color: 'mauve', fs: 12,
      rows: ['api/orders.ts:31  body JSON', 'create.ts:58  idempotency', 'client.ts:20  gateway'].map((text, i) => ({ text, at: 1.7 + i * 0.3 })) },
    { id: 'hyp', x: 270, y: 284, w: 272, h: 64, label: 'hipótese + oráculo', sub: 'sem oráculo → INCONCLUSIVE', at: 2.8, color: 'blue' },
    { id: 'rounds', kind: 'table', x: 572, y: 112, w: 342, h: 250, label: 'rodadas (máx. 3)', at: 3.8, color: 'mauve', fs: 11.5, rowGap: 22,
      rows: [
        { text: 'R1 amplitude', at: 4.0, color: 'mauve' },
        { text: 'A-1 quantidade negativa', at: 4.3, marks: [{ at: 4.9, text: 'KILLED', color: 'green' }] },
        { text: 'A-2 pedido de outro tenant', at: 4.6, marks: [{ at: 5.3, text: 'KILLED', color: 'green' }] },
        { text: 'A-3 mesma key em paralelo', at: 4.9, marks: [{ at: 5.7, text: 'SURVIVED', color: 'red' }] },
        { text: 'A-4 timeout do gateway', at: 5.2, marks: [{ at: 6.1, text: 'INCONCLUSIVE', color: 'yellow' }] },
        { text: 'R2 profundidade', at: 7.0, color: 'mauve' },
        { text: 'A-3 ×3: cobrança dupla 3/3', at: 7.3, marks: [{ at: 8.0, text: 'SURVIVED', color: 'red' }] },
        { text: 'R3 confirmação', at: 8.8, color: 'mauve' },
        { text: 'A-3 reprodução mínima', at: 9.1, marks: [{ at: 9.7, text: 'da mudança', color: 'red' }] },
      ] },
    { id: 'o1', x: 48, y: 384, w: 280, h: 60, label: 'PR bloqueado', sub: 'attack:survived → volta ao run-card', at: 10.6, color: 'red' },
    { id: 'o2', x: 346, y: 384, w: 280, h: 60, label: 'testes de regressão', sub: 'KILLED que cobrem algo novo', at: 11.2, color: 'green' },
    { id: 'o3', x: 644, y: 384, w: 270, h: 60, label: 'card [FIX] em backlog', sub: 'se a falha é pré-existente', at: 11.8, color: 'yellow' },
  ],
  edges: [
    { h: true, from: 'diff', to: 'surf', at: 1.2, color: 's1' },
    { from: 'surf', to: 'hyp', at: 2.6, color: 's1' },
    { h: true, from: 'hyp', to: 'rounds', at: 3.6, color: 's1' },
    { from: 'r', to: 'o1', pts: [[600, 366], [300, 380]], at: 10.4, color: 'red' },
    { from: 'r', to: 'o2', pts: [[680, 366], [560, 380]], at: 11.0, color: 'green' },
    { from: 'r', to: 'o3', pts: [[800, 366], [800, 380]], at: 11.6, color: 'yellow' },
  ],
  tokens: [
    { h: true, from: 'diff', to: 'surf', at: 1.2, dur: 0.7, color: 'peach' },
    { h: true, from: 'hyp', to: 'rounds', at: 3.6, dur: 0.7, label: 'A-1…A-4', color: 'blue' },
  ],
  states: [
    { id: 'rounds', at: 10.0, badge: 'A-3 SURVIVED', color: 'red' },
  ],
  captions: [
    { at: 0, step: 1, text: 'Recebe o diff, o card e as regras, sem reler a implementação', focus: ['diff'] },
    { at: 1.2, step: 2, text: 'Mapeia a superfície: onde entra dado não confiável', focus: ['surf'] },
    { at: 2.6, step: 3, text: 'Cada ataque tem hipótese e oráculo; sem oráculo não há falha', focus: ['hyp'] },
    { at: 3.6, step: 4, text: 'Até 3 rodadas: amplitude, profundidade, confirmação', focus: ['rounds'] },
    { at: 10.4, step: 5, text: 'SURVIVED bloqueia o PR; KILLED útil vira teste de regressão', focus: ['o1', 'o2', 'o3'] },
    { at: 13.2, text: 'Relatório no PR, atualizado sempre no mesmo comentário' },
  ],
};

// ───────────────────────────── watch-pr
SCENES['watch-pr'] = {
  title: 'watch-pr',
  tagline: 'Acompanha o PR até o merge: CI, reviews e bots, sem deixar comentário sem resposta.',
  duration: 16,
  nodes: [
    { id: 'pr', x: 330, y: 190, w: 250, h: 86, label: 'PR #87', sub: 'cupom de desconto', monoLabel: true, fs: 18, at: 0.3, color: 'mauve' },
    { id: 'ci', x: 36, y: 112, w: 230, h: 58, label: 'CI', sub: 'e2e: timeout', at: 0.6, color: 'red' },
    { id: 'rev', x: 36, y: 204, w: 230, h: 58, label: 'review humano', sub: 'blocker + nit', at: 0.8, color: 'yellow' },
    { id: 'bot', x: 36, y: 296, w: 230, h: 58, label: 'bot de review', sub: 'uma pergunta', at: 1.0, color: 'blue' },
    { id: 'round', kind: 'table', x: 636, y: 104, w: 288, h: 176, label: 'rodada 1', at: 3.6, color: 'mauve', fs: 12,
      rows: [
        { text: 'CI: suspeita de flaky', at: 4.0, marks: [{ at: 4.5, text: 'reexecuta 1×', color: 'yellow' }] },
        { text: 'blocker', at: 4.4, marks: [{ at: 4.9, text: 'corrige', color: 'green' }] },
        { text: 'nit', at: 4.8, marks: [{ at: 5.3, text: 'ajusta', color: 'green' }] },
        { text: 'pergunta do bot', at: 5.2, marks: [{ at: 5.7, text: 'responde', color: 'blue' }] },
        { text: '→ 1 commit · 1 push · 1 CI', at: 6.4, color: 'mauve' },
      ] },
    { id: 'reply', x: 636, y: 300, w: 288, h: 58, label: 'responde a todos', sub: '<!-- dedalo:reply-to=… -->', at: 7.4, color: 'blue' },
    { id: 'merge', kind: 'gate', x: 330, y: 318, w: 250, h: 60, label: 'merge', sub: 'merge_policy: human', at: 10.6, color: 'yellow' },
    { id: 'close', x: 636, y: 378, w: 288, h: 72, label: 'fechamento', sub: 'card done · branch removida\ntrava liberada · aviso', at: 12.8, color: 'green' },
  ],
  edges: [
    ...['ci', 'rev', 'bot'].map((f, i) => ({ h: true, from: f, to: 'pr', at: 1.2 + i * 0.12, color: 's1' })),
    { h: true, from: 'pr', to: 'round', at: 3.4, color: 'mauve' },
    { from: 'round', to: 'reply', at: 7.2, color: 'blue' },
    { from: 'pr', to: 'merge', at: 10.4, color: 'yellow' },
    { h: true, from: 'merge', to: 'close', at: 12.6, color: 'green' },
  ],
  tokens: [
    { h: true, from: 'ci', to: 'pr', at: 1.6, dur: 0.8, label: '✗', color: 'red' },
    { h: true, from: 'rev', to: 'pr', at: 1.9, dur: 0.8, label: '2', color: 'yellow' },
    { h: true, from: 'bot', to: 'pr', at: 2.2, dur: 0.8, label: '?', color: 'blue' },
    { h: true, from: 'pr', to: 'round', at: 3.4, dur: 0.7, label: 'snapshot', color: 'mauve' },
    { h: true, from: 'merge', to: 'close', at: 12.6, dur: 0.7, label: 'merged', color: 'green' },
  ],
  states: [
    { id: 'ci', at: 8.8, sub: 'verde após 1 rerun', badge: '✓', color: 'green' },
    { id: 'rev', at: 9.2, sub: 'aprovado', badge: '✓', color: 'green' },
    { id: 'bot', at: 9.4, sub: 'respondido', badge: '✓', color: 'green' },
    { id: 'pr', at: 10.0, sub: 'aprovado · CI verde', badge: 'pronto', color: 'green' },
    { id: 'merge', at: 12.0, sub: 'feito por uma pessoa', badge: '✓', color: 'green' },
  ],
  captions: [
    { at: 0, step: 1, text: 'Tira um snapshot do PR: CI, reviews, threads e comentários', focus: ['pr', 'ci', 'rev', 'bot'] },
    { at: 3.4, step: 2, text: 'Classifica cada item: aceitar, responder ou recusar com motivo', focus: ['round'] },
    { at: 6.2, step: 3, text: 'Aplica tudo junto: um commit e um push por rodada', focus: ['round'] },
    { at: 7.2, step: 4, text: 'Responde a todos, inclusive nits e bots', focus: ['reply'] },
    { at: 10.4, step: 5, text: 'Merge é humano por padrão; o agente avisa que está pronto', focus: ['merge'] },
    { at: 12.6, step: 6, text: 'Depois do merge, fecha o card, limpa a branch e avisa', focus: ['close'] },
    { at: 14.4, text: 'Ciclo fechado. Os cards desbloqueados seguem para o run-card' },
  ],
};

// ───────────────────────────── watch-health
SCENES['watch-health'] = {
  title: 'watch-health',
  tagline: 'Confere a produção pelos sinais que importam e dá um veredicto por indicador. Só lê.',
  duration: 16,
  nodes: [
    { id: 'prov', x: 36, y: 112, w: 200, h: 66, label: 'provedor', sub: 'Datadog · New Relic\nCloudWatch · outro', at: 0.3, color: 'blue' },
    { id: 'cfg', kind: 'file', x: 36, y: 210, w: 200, h: 118, label: 'health.md', at: 0.7, color: 'peach', fs: 12,
      rows: [{ text: 'consultas', at: 1.0 }, { text: 'limites do time', at: 1.2 }, { text: 'SLOs e janelas', at: 1.4 }] },
    { id: 'dep', kind: 'pill', x: 36, y: 362, w: 200, h: 44, label: 'deploy v1.8.2', sub: '', fs: 13, at: 0.9, color: 'ov' },
    { id: 'tab', kind: 'table', x: 290, y: 104, w: 366, h: 216, label: 'atual × baseline', at: 2.4, color: 'mauve', fs: 12.5, rowGap: 34,
      rows: [
        { text: 'errors       0,31%  ·  0,28%', at: 3.0, marks: [{ at: 6.4, text: 'OK', color: 'green' }] },
        { text: 'latency p95  1240 ms · 310 ms', at: 3.4, marks: [{ at: 6.8, text: 'BREACH', color: 'red' }] },
        { text: 'traffic      607  ·  640 rpm', at: 3.8, marks: [{ at: 7.2, text: 'OK', color: 'green' }] },
        { text: 'saturation   403 na consulta', at: 4.2, marks: [{ at: 7.6, text: 'UNKNOWN', color: 'yellow' }] },
        { text: 'SLO burn     3,1 (1h) · 2,8 (5m)', at: 4.6, marks: [{ at: 8.0, text: 'OK', color: 'green' }] },
      ] },
    { id: 'ev', x: 290, y: 356, w: 366, h: 62, label: 'evaluate.sh', sub: 'a regra decide, não a impressão', monoLabel: true, at: 5.6, color: 'mauve' },
    { id: 'ntf', x: 712, y: 112, w: 212, h: 58, label: 'aviso', sub: 'health_breach', at: 10.4, color: 'red' },
    { id: 'fix', x: 712, y: 206, w: 212, h: 58, label: 'card [FIX]', sub: 'em backlog, sem duplicar', at: 10.8, color: 'peach' },
    { id: 'unk', x: 712, y: 300, w: 212, h: 58, label: 'o que falta', sub: 'permissão para ler a CPU', at: 11.2, color: 'yellow' },
    { id: 'hum', kind: 'gate', x: 712, y: 394, w: 212, h: 58, label: 'rollback?', sub: 'uma pessoa decide', at: 12.8, color: 'yellow' },
  ],
  edges: [
    { h: true, from: 'prov', to: 'tab', at: 2.2, color: 'blue' },
    { h: true, from: 'cfg', to: 'tab', at: 2.4, color: 'peach' },
    { h: true, from: 'dep', to: 'ev', at: 5.4, color: 'ov', dashed: true },
    { from: 'tab', to: 'ev', at: 5.4, color: 'mauve' },
    { h: true, from: 'tab', to: 'ntf', at: 10.2, color: 'red' },
    { h: true, from: 'tab', to: 'fix', at: 10.6, color: 'peach' },
    { h: true, from: 'tab', to: 'unk', at: 11.0, color: 'yellow' },
    { h: true, from: 'ev', to: 'hum', at: 12.6, color: 'yellow', dashed: true },
  ],
  tokens: [
    { h: true, from: 'prov', to: 'tab', at: 2.6, dur: 0.8, label: 'números', color: 'blue' },
    { h: true, from: 'cfg', to: 'tab', at: 3.0, dur: 0.8, label: 'limites', color: 'peach' },
    { from: 'tab', to: 'ev', at: 5.6, dur: 0.6, color: 'mauve' },
    { h: true, from: 'tab', to: 'ntf', at: 10.4, dur: 0.7, color: 'red' },
  ],
  states: [
    { id: 'ev', at: 8.6, sub: 'overall: BREACH', badge: 'BREACH', color: 'red' },
    { id: 'dep', at: 9.0, label: 'começou 4 min depois', color: 'peach' },
  ],
  captions: [
    { at: 0, step: 1, text: 'Lê as consultas, os limites e os SLOs que o time definiu', focus: ['prov', 'cfg'] },
    { at: 2.4, step: 2, text: 'Consulta cada sinal em duas janelas: agora e a baseline', focus: ['tab'] },
    { at: 5.4, step: 3, text: 'Aplica os limites. Consulta que falhou é UNKNOWN, nunca OK', focus: ['tab', 'ev'] },
    { at: 8.8, step: 4, text: 'Procura o que mudou perto do início, separando fato de hipótese', focus: ['dep'] },
    { at: 10.2, step: 5, text: 'Avisa, propõe um card e diz o que falta para decidir o UNKNOWN', focus: ['ntf', 'fix', 'unk'] },
    { at: 12.6, step: 6, text: 'Não mexe em produção: recomenda, e uma pessoa decide', focus: ['hum'] },
    { at: 14.6, text: 'Um veredicto por indicador, com a evidência ao lado' },
  ],
};

// ───────────────────────────── ciclo completo (README)
SCENES['ciclo'] = {
  title: 'ciclo completo',
  tagline: 'Oito skills, da ideia à produção, ligadas por um contrato versionado no repositório.',
  duration: 18.5,
  nodes: [
    { id: 'setup', x: 176, y: 100, w: 300, h: 56, label: 'setup-project', sub: 'contrato em docs/agents/', monoLabel: true, at: 0.2, color: 'blue' },
    { id: 'wr', x: 506, y: 100, w: 300, h: 56, label: 'write-rules', sub: 'regras em instructions.md', monoLabel: true, at: 0.5, color: 'blue' },
    { id: 'idea', kind: 'pill', x: 36, y: 222, w: 110, h: 44, label: 'ideia', at: 1.4, color: 'peach' },
    { id: 'sp', x: 176, y: 212, w: 160, h: 62, label: 'shape-product', sub: 'PRD', monoLabel: true, fs: 14, at: 1.6, color: 'mauve' },
    { id: 'pc', x: 366, y: 212, w: 160, h: 62, label: 'plan-cards', sub: 'cards', monoLabel: true, fs: 14, at: 3.4, color: 'mauve' },
    { id: 'rc', x: 556, y: 212, w: 160, h: 62, label: 'run-card', sub: 'test-first → PR', monoLabel: true, fs: 14, at: 5.4, color: 'mauve' },
    { id: 'al', x: 776, y: 212, w: 148, h: 62, label: 'attack-local', sub: 'ataque local', monoLabel: true, fs: 14, at: 5.6, color: 'red' },
    { id: 'wp', x: 556, y: 350, w: 160, h: 62, label: 'watch-pr', sub: 'review + CI', monoLabel: true, fs: 14, at: 9.4, color: 'mauve' },
    { id: 'done', kind: 'pill', x: 366, y: 358, w: 160, h: 46, label: 'card done', fs: 13, at: 11.0, color: 'green' },
    { id: 'wh', x: 176, y: 350, w: 160, h: 62, label: 'watch-health', sub: 'após o deploy', monoLabel: true, fs: 14, at: 12.0, color: 'teal' },
    { id: 'park', x: 776, y: 350, w: 148, h: 62, label: 'park', sub: 'B1–B7', monoLabel: true, fs: 14, at: 14.6, color: 'ov', dashed: true },
  ],
  edges: [
    { from: 'setup', to: 'sp', dashed: true, at: 1.8, color: 'blue' },
    { from: 'setup', to: 'pc', dashed: true, at: 3.6, color: 'blue' },
    { from: 'wr', to: 'rc', dashed: true, at: 5.6, color: 'blue' },
    { h: true, from: 'idea', to: 'sp', at: 1.6, color: 's2' },
    { h: true, from: 'sp', to: 'pc', at: 3.4, color: 's2' },
    { h: true, from: 'pc', to: 'rc', at: 5.4, color: 's2' },
    { from: 'rc', to: 'al', pts: [[720, 232], [772, 232]], at: 5.8, color: 'red' },
    { from: 'al', to: 'rc', pts: [[772, 256], [720, 256]], at: 5.8, color: 'green' },
    { from: 'rc', to: 'wp', at: 9.4, color: 's2' },
    { h: true, from: 'wp', to: 'done', at: 11.0, color: 'green' },
    { h: true, from: 'done', to: 'wh', dashed: true, at: 12.0, color: 'teal' },
    { from: 'rc', to: 'park', dashed: true, at: 14.8, color: 'ov' },
    { h: true, from: 'wp', to: 'park', dashed: true, at: 14.8, color: 'ov' },
  ],
  tokens: [
    { h: true, from: 'idea', to: 'sp', at: 2.2, dur: 0.8, label: 'ideia', color: 'peach' },
    { h: true, from: 'sp', to: 'pc', at: 3.8, dur: 0.9, label: 'PRD', color: 'mauve' },
    { h: true, from: 'pc', to: 'rc', at: 5.8, dur: 0.9, label: '#412', color: 'mauve' },
    { pts: [[720, 232], [772, 232]], at: 7.2, dur: 0.6, color: 'red' },
    { pts: [[772, 256], [720, 256]], at: 8.4, dur: 0.6, color: 'green' },
    { from: 'rc', to: 'wp', at: 9.8, dur: 0.9, label: 'PR #87', color: 'mauve' },
    { h: true, from: 'wp', to: 'done', at: 11.4, dur: 0.8, label: 'merge', color: 'green' },
  ],
  states: [
    { id: 'al', at: 8.2, badge: 'KILLED', color: 'green' },
    { id: 'done', at: 12.0, badge: '✓', color: 'green' },
    { id: 'wh', at: 13.4, badge: 'OK', color: 'green' },
  ],
  captions: [
    { at: 0, step: 1, text: 'Uma vez por repo: o contrato (setup-project) e as regras (write-rules)', focus: ['setup', 'wr'] },
    { at: 1.6, step: 2, text: 'shape-product transforma a ideia num PRD, sem inventar respostas', focus: ['sp'] },
    { at: 3.4, step: 3, text: 'plan-cards fatia o PRD em cards pequenos, com prévia aprovada', focus: ['pc'] },
    { at: 5.4, step: 4, text: 'run-card faz test-first e chama o attack-local quando o risco pede', focus: ['rc', 'al'] },
    { at: 9.4, step: 5, text: 'watch-pr cuida do review e do CI até o merge', focus: ['wp', 'done'] },
    { at: 12.0, step: 6, text: 'Depois do deploy, watch-health confere a produção: OK, BREACH ou UNKNOWN', focus: ['wh'] },
    { at: 14.6, step: 7, text: 'Qualquer bloqueio vira park: estado salvo, aviso e saída limpa', focus: ['park'] },
    { at: 16.8, text: 'Da ideia à produção, com gates de qualidade explícitos' },
  ],
};
