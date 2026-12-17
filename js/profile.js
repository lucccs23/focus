'use strict';

/* ============================================================
   Perfil de estudo: cada pessoa escolhe para que estuda e o app
   ajusta os termos (Área/Matéria/Disciplina…) e os modelos
   prontos de matérias.
   ============================================================ */

// vocabulário atual (preenchido pelo perfil). S/s = matéria, P/p = assunto.
const T = {};

const ENEM_TEMPLATE = [
  ['Linguagens', '#b5566e', [['Interpretação de texto', 'a'], ['Gêneros textuais', 'a'], ['Gramática', 'm'], ['Literatura', 'm'], ['Funções da linguagem', 'm'], ['Variação linguística', 'm'], ['Inglês ou Espanhol', 'm'], ['Artes', 'b'], ['Educação física', 'b']]],
  ['Matemática', '#4f6d8f', [['Porcentagem, razão e proporção', 'a'], ['Estatística', 'a'], ['Geometria plana', 'a'], ['Geometria espacial', 'a'], ['Escalas e grandezas', 'a'], ['Funções', 'm'], ['Probabilidade e combinatória', 'm'], ['Progressões', 'b'], ['Trigonometria', 'b']]],
  ['Ciências da Natureza', '#5b8a6b', [['Ecologia', 'a'], ['Genética', 'm'], ['Fisiologia humana', 'm'], ['Citologia', 'm'], ['Eletricidade', 'a'], ['Mecânica', 'm'], ['Ondulatória', 'm'], ['Termologia', 'm'], ['Química orgânica', 'a'], ['Estequiometria', 'm'], ['Soluções', 'm'], ['Eletroquímica', 'm']]],
  ['Ciências Humanas', '#a5772c', [['História do Brasil', 'a'], ['História geral', 'm'], ['Geografia física e ambiental', 'a'], ['Geopolítica', 'm'], ['Urbanização', 'm'], ['Filosofia', 'm'], ['Sociologia', 'm'], ['Cidadania e direitos', 'm']]],
  ['Redação', '#c4623f', [['Estrutura do texto dissertativo', 'a'], ['Repertório sociocultural', 'a'], ['Proposta de intervenção', 'a'], ['Coesão e coerência', 'm']]],
];

const CONCURSO_TEMPLATE = [
  ['Língua Portuguesa', '#c4623f', [['Interpretação de texto', 'a'], ['Concordância', 'a'], ['Pontuação', 'a'], ['Crase', 'm'], ['Regência', 'm'], ['Classes de palavras', 'm'], ['Colocação pronominal', 'b']]],
  ['Raciocínio Lógico', '#4f6d8f', [['Proposições e conectivos', 'a'], ['Equivalências e negações', 'a'], ['Porcentagem', 'm'], ['Análise combinatória', 'm'], ['Probabilidade', 'm'], ['Sequências', 'b']]],
  ['Informática', '#3f8a8a', [['Word e Excel', 'a'], ['Segurança da informação', 'a'], ['Windows', 'm'], ['Internet e navegadores', 'm'], ['Redes', 'b']]],
  ['Direito Constitucional', '#8a5a8c', [['Direitos e garantias fundamentais', 'a'], ['Administração pública na CF', 'a'], ['Organização do Estado', 'm'], ['Organização dos Poderes', 'm']]],
  ['Direito Administrativo', '#5b8a6b', [['Princípios', 'a'], ['Atos administrativos', 'a'], ['Licitações e contratos', 'a'], ['Agentes públicos', 'm'], ['Responsabilidade civil do Estado', 'm'], ['Improbidade administrativa', 'm']]],
];

const PROFILES = {
  residencia: {
    label: 'Residência médica', short: 'residência médica',
    terms: { S: 'Área', s: 'área', SS: 'Áreas', ss: 'áreas', P: 'Tema', p: 'tema', PP: 'Temas', pp: 'temas' },
    template: () => RES_TEMPLATE, templateLabel: 'as 5 grandes áreas da residência',
    templates: [['res', 'Residência: 5 grandes áreas (resumido)', () => RES_TEMPLATE], ['resfull', 'Residência: 5 grandes áreas (detalhado, ~160 temas)', () => RES_DETAILED]],
  },
  concurso: {
    label: 'Concursos públicos', short: 'concurso',
    terms: { S: 'Matéria', s: 'matéria', SS: 'Matérias', ss: 'matérias', P: 'Assunto', p: 'assunto', PP: 'Assuntos', pp: 'assuntos' },
    template: () => CONCURSO_TEMPLATE, templateLabel: 'as matérias básicas de concurso',
    templates: [['cbas', 'Concurso: matérias básicas', () => CONCURSO_TEMPLATE], ['ctrib', 'Concurso: tribunais', () => CONC_TRIBUNAIS], ['cpol', 'Concurso: carreiras policiais', () => CONC_POLICIAL],
      ['cfis', 'Concurso: área fiscal', () => CONC_FISCAL], ['cban', 'Concurso: bancários', () => CONC_BANCARIO], ['cinss', 'Concurso: INSS', () => CONC_INSS]],
  },
  vestibular: {
    label: 'ENEM e vestibulares', short: 'ENEM e vestibular',
    terms: { S: 'Matéria', s: 'matéria', SS: 'Matérias', ss: 'matérias', P: 'Assunto', p: 'assunto', PP: 'Assuntos', pp: 'assuntos' },
    template: () => ENEM_TEMPLATE, templateLabel: 'as áreas do ENEM',
    templates: [['enem', 'ENEM: 4 áreas + redação', () => ENEM_TEMPLATE], ['fuvest', 'FUVEST (1ª fase)', () => FUVEST_TEMPLATE], ['med', 'Vestibular de Medicina', () => MEDICINA_VEST]],
  },
  faculdade: {
    label: 'Faculdade', short: 'faculdade',
    terms: { nav: 'Matérias', S: 'Disciplina', s: 'disciplina', SS: 'Disciplinas', ss: 'disciplinas', P: 'Assunto', p: 'assunto', PP: 'Assuntos', pp: 'assuntos' },
    template: null, templates: [],
  },
  outro: {
    label: 'Outro', short: 'os seus estudos',
    terms: { S: 'Matéria', s: 'matéria', SS: 'Matérias', ss: 'matérias', P: 'Assunto', p: 'assunto', PP: 'Assuntos', pp: 'assuntos' },
    template: null, templates: [],
  },
};

const Profile = {
  key() { const k = Store.data.settings.profile; return PROFILES[k] ? k : 'outro'; },
  get() { return PROFILES[this.key()]; },
  chosen() { return !!PROFILES[Store.data.settings.profile]; },

  // Quem já usava o app antes dos perfis estudava para residência.
  migrate(hadData) {
    const s = Store.data.settings;
    if (!s.profile && hadData) { s.profile = 'residencia'; Store.save(); }
  },

  set(k) {
    if (!PROFILES[k]) return;
    Store.data.settings.profile = k;
    Store.save();
    this.apply();
    App.renderAll();
  },

  // Troca os textos marcados no HTML: data-term (texto), data-term-ph (placeholder), data-term-title (título/aria)
  apply() {
    const p = this.get();
    Object.assign(T, { nav: p.terms.SS }, p.terms, { short: p.short });
    const fill = (tpl) => tpl.replace(/\{(\w+)\}/g, (m, k) => (T[k] ?? m));
    $$('[data-term]').forEach((el) => { el.textContent = fill(el.dataset.term); });
    $$('[data-term-ph]').forEach((el) => { el.placeholder = fill(el.dataset.termPh); });
    $$('[data-term-title]').forEach((el) => { const v = fill(el.dataset.termTitle); el.title = v; if (el.hasAttribute('aria-label') && !el.dataset.termAria) el.setAttribute('aria-label', v); });
    $$('[data-term-aria]').forEach((el) => el.setAttribute('aria-label', fill(el.dataset.termAria)));
    // modelo pronto (só nos perfis que têm)
    const tb = $('#tplPick');
    if (tb) tb.hidden = !this.variants().length;
    if (document.body) document.body.dataset.profile = this.key();
  },

  template() { const t = this.get().template; return t ? t() : null; },

  // perfis a mais ("também estudo para…"): somam os modelos prontos; os nomes vêm do principal
  extras() { const k = this.key(); return (Store.data.settings.profileExtra || []).filter((x) => PROFILES[x] && x !== k); },
  all() { return [this.key(), ...this.extras()]; },
  // modelos prontos disponíveis (do perfil principal primeiro)
  variants() { return this.all().flatMap((k) => PROFILES[k].templates || []); },
  variant(id) { const v = this.variants().find((x) => x[0] === id); return v ? v[2]() : null; },

  renderExtras() {
    const k = this.key(), ex = Store.data.settings.profileExtra || [];
    $('#profExtra').innerHTML = Object.entries(PROFILES).filter(([key]) => key !== k && key !== 'outro')
      .map(([key, p]) => `<label class="switch"><input type="checkbox" data-extra="${key}"${ex.includes(key) ? ' checked' : ''}> ${p.label}</label>`).join('');
  },

  renderSelect() {
    const k = Store.data.settings.profile || '';
    $('#profileSel').innerHTML = (k ? '' : '<option value="">Escolha…</option>') + Object.entries(PROFILES).map(([key, p]) => `<option value="${key}"${key === k ? ' selected' : ''}>${p.label}</option>`).join('');
  },
};
