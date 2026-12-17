'use strict';

/* ============================================================
   Pick: seletores "Matéria" + "Assunto" reaproveitados nos formulários
   (campos subjectId, topicId, newSubject, newTopic e [data-new]).
   ============================================================ */
const Pick = {
  bind(form) {
    form.subjectId.addEventListener('change', () => {
      this.fillTopics(form, null);
      this.toggleNew(form);
      if (form.subjectId.value === '__new') form.newSubject.focus();
    });
    form.topicId.addEventListener('change', () => {
      this.toggleNew(form);
      if (form.topicId.value === '__new') form.newTopic.focus();
    });
  },

  fill(form, subjectId, topicId) {
    // matérias em uso + a do registro, se for de um semestre encerrado (para não perdê-la ao editar)
    const subs = Store.activeSubjects();
    const cur = Store.subject(subjectId);
    if (cur?.archived) subs.push(cur);
    form.subjectId.innerHTML = `<option value="">Sem ${T.s}</option>`
      + subs.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')
      + `<option value="__new">+ Nova ${T.s}…</option>`;
    form.subjectId.value = subs.some((s) => s.id === subjectId) ? subjectId : '';
    form.newSubject.value = '';
    form.newTopic.value = '';
    this.fillTopics(form, topicId);
    this.toggleNew(form);
  },

  fillTopics(form, topicId) {
    const sid = form.subjectId.value;
    const s = Store.subject(sid);
    const topics = s ? s.topics : [];
    form.topicId.innerHTML = `<option value="">Sem ${T.p}</option>`
      + topics.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')
      + (sid ? `<option value="__new">+ Novo ${T.p}…</option>` : '');
    form.topicId.value = topics.some((t) => t.id === topicId) ? topicId : '';
    form.topicId.disabled = !sid;
  },

  toggleNew(form) {
    $('[data-new="subject"]', form).hidden = form.subjectId.value !== '__new';
    $('[data-new="topic"]', form).hidden = form.topicId.value !== '__new';
  },

  // Lê a escolha, criando matéria/assunto novos se for o caso. Retorna {subjectId, topicId} ou {error}.
  read(form) {
    let subjectId = form.subjectId.value || null;
    let topicId = form.topicId.value || null;
    if (subjectId === '__new') {
      const s = Store.addSubject(form.newSubject.value);
      if (!s) return { error: `Digite o nome da nova ${T.s}.`, el: form.newSubject };
      subjectId = s.id;
    }
    if (topicId === '__new') {
      const t = Store.addTopic(subjectId, form.newTopic.value);
      if (!t) return { error: `Digite o nome do novo ${T.p}.`, el: form.newTopic };
      topicId = t.id;
    }
    return { subjectId, topicId };
  },
};

/* ============================================================
   Matérias e assuntos (seção de Ajustes): nome, cor, meta de
   horas por semana, assuntos e as anotações de cada assunto.
   ============================================================ */
const Subjects = {
  noteTopic: null,

  init() {
    $('#subjAddForm').onsubmit = (e) => {
      e.preventDefault();
      const inp = e.target.name;
      if (Store.addSubject(inp.value)) { inp.value = ''; this.changed(); }
    };
    $('#btnTemplate').onclick = () => {
      const { ns, nt } = Templates.load(Profile.variant($('#tplSel').value));
      App.toast(ns || nt ? `Modelo carregado: ${ns} ${T.s}(s) e ${nt} ${T.p}(s) novos` : 'O modelo já estava carregado');
      this.changed();
    };

    const box = $('#subjCards');
    box.addEventListener('change', (e) => this.onChange(e));
    box.addEventListener('click', (e) => this.onClick(e));
    box.addEventListener('submit', (e) => {
      e.preventDefault();
      const card = e.target.closest('.scard');
      const names = e.target.names.value.split(/\r?\n/).map((x) => x.replace(/^[\s\-–•\d.)]+/, '').trim()).filter(Boolean);
      names.forEach((n) => Store.addTopic(card.dataset.id, n));
      this.changed();
      $(`.scard[data-id="${card.dataset.id}"] textarea`)?.focus();
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && e.target.tagName === 'TEXTAREA') { e.preventDefault(); e.target.form.requestSubmit(); }
    });

    // anotações do assunto
    const nf = $('#noteForm');
    nf.onsubmit = (e) => {
      e.preventDefault();
      const t = Store.topic(this.noteTopic);
      if (t) t.notes = nf.notes.value.trim();
      $('#noteDlg').close();
      this.changed();
    };
    nf.notes.addEventListener('input', () => this.noteLinks());
  },

  // abre Ajustes já na seção de matérias
  open() {
    Settings.open();
    const sec = $('#subjSec');
    sec.scrollIntoView({ block: 'start' });
    if (!Store.activeSubjects().length) $('#subjAddForm').name.focus();
  },
  isOpen() { return !!$('#settingsDlg')?.open; },
  changed() { this.render(); App.renderAll(); },

  openNote(topicId) {
    const t = Store.topic(topicId);
    if (!t) return;
    this.noteTopic = topicId;
    const s = Store.data.subjects.find((x) => x.topics.includes(t));
    $('#noteTitle').textContent = t.name;
    $('#noteSub').textContent = s ? s.name : '';
    $('#noteForm').notes.value = t.notes || '';
    this.noteLinks();
    this.notePdfs(t);
    $('#noteDlg').showModal();
    $('#noteForm').notes.focus();
  },
  // PDFs ligados a este tema pelo Leitor de Estudos (só no app de desktop)
  notePdfs(t) {
    const box = $('#notePdfs'), list = Array.isArray(t.pdfs) ? t.pdfs : [];
    box.hidden = !window.desktop?.bridgeOpen || !list.length;
    if (box.hidden) { box.innerHTML = ''; return; }
    box.innerHTML = `<span class="hint">PDFs no Vetra</span>` + list.map((p, i) =>
      `<button type="button" class="btn sm" data-pdf="${i}" title="Abrir no Vetra, na página ${p.page || 1}">📄 ${esc(String(p.name || 'PDF').replace(/\.pdf$/i, ''))}${p.page > 1 ? ` · p. ${p.page}` : ''}</button>`).join('');
    box.onclick = (e) => {
      const b = e.target.closest('[data-pdf]'); if (!b) return;
      const p = list[+b.dataset.pdf];
      window.desktop.bridgeOpen({ fp: p.fp, name: p.name, page: p.page });
      App.toast('Abrindo no Vetra…');
    };
  },
  // links encontrados na anotação viram botões clicáveis
  noteLinks() {
    const urls = [...new Set(($('#noteForm').notes.value.match(/https?:\/\/[^\s<>"']+/g) || []))];
    $('#noteLinks').innerHTML = urls.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\//, '').slice(0, 60))}</a>`).join('');
  },

  onChange(e) {
    const card = e.target.closest('.scard');
    if (!card) return;
    const s = Store.subject(card.dataset.id);
    if (!s) return;
    const f = e.target.dataset.f, tf = e.target.dataset.t;
    if (f === 'name') { const n = e.target.value.trim(); if (n) s.name = n; else e.target.value = s.name; }
    if (f === 'color') s.color = e.target.value;
    if (f === 'goalH') {
      const v = Math.max(0, Math.min(100, Math.round((+e.target.value || 0) * 2) / 2));
      s.goalH = v; e.target.value = v || '';
    }
    if (tf === 'name') {
      const t = s.topics.find((x) => x.id === e.target.closest('[data-tid]').dataset.tid);
      if (!t) return;
      const n = e.target.value.trim();
      if (n) t.name = n; else e.target.value = t.name;
    }
    this.changed();
  },

  onClick(e) {
    const card = e.target.closest('.scard');
    if (!card) return;
    const s = Store.subject(card.dataset.id);
    if (!s) return;
    const d = Store.data;
    const note = e.target.closest('[data-note]');
    if (note) return this.openNote(note.closest('[data-tid]').dataset.tid);
    if (e.target.closest('[data-del-subj]')) {
      if (!confirm(`Excluir a ${T.s} "${s.name}"?\nTarefas e registros dela passam para "Sem ${T.s}".`)) return;
      // inclui os registros antigos (questões, revisões, cartões e simulados) que continuam guardados
      [...d.tasks, ...d.sessions, ...d.questions, ...d.reviews, ...d.cards].forEach((x) => { if (x.subjectId === s.id) { x.subjectId = null; x.topicId = null; } });
      d.simulados.forEach((sim) => (sim.rows || []).forEach((r) => { if (r.subjectId === s.id) r.subjectId = null; }));
      d.subjects = d.subjects.filter((x) => x.id !== s.id);
      this.changed();
    }
    const del = e.target.closest('[data-del-topic]');
    if (del) {
      const tid = del.closest('[data-tid]').dataset.tid;
      const t = s.topics.find((x) => x.id === tid);
      if (!t || !confirm(`Excluir o ${T.p} "${t.name}"?\nOs registros dele continuam na ${T.s}, como "Sem ${T.p}".`)) return;
      [...d.tasks, ...d.sessions, ...d.questions, ...d.reviews, ...d.cards].forEach((x) => { if (x.topicId === tid) x.topicId = null; });
      s.topics = s.topics.filter((x) => x.id !== tid);
      this.changed();
    }
  },

  render() {
    if (!this.isOpen()) return;
    const subs = Store.activeSubjects();
    const vs = Profile.variants(), sel = $('#tplSel'), cur = sel.value;
    $('#tplPick').hidden = !vs.length;
    sel.innerHTML = vs.map(([id, label]) => `<option value="${id}">${esc(label)}</option>`).join('');
    if (vs.some((v) => v[0] === cur)) sel.value = cur;
    $('#btnTemplate').textContent = subs.length ? 'Completar com o modelo' : 'Carregar modelo';

    // não redesenha enquanto a pessoa digita num campo da lista (perderia o cursor)
    if ($('#subjCards').contains(document.activeElement) && document.activeElement.matches('input, textarea')) return;
    const noteIco = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3.5H7A2.5 2.5 0 0 0 4.5 6v12A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5V9z"/><path d="M14 3.5V9h5.5"/><path d="M8.5 13h7M8.5 16.5h5"/></svg>';
    $('#subjCards').innerHTML = subs.length ? subs.map((s) => `<div class="scard" data-id="${s.id}">
        <div class="scard-head">
          <input type="color" value="${Store.subjectColor(s.id)}" data-f="color" aria-label="Cor">
          <input class="sname" value="${esc(s.name)}" data-f="name" maxlength="60" aria-label="Nome da ${T.s}">
          <button type="button" class="kebab" data-del-subj title="Excluir ${T.s}" aria-label="Excluir ${T.s}">×</button>
        </div>
        <div class="scard-goals">
          <label class="goal">Meta/semana <input type="number" min="0" max="100" step="0.5" value="${s.goalH || ''}" placeholder="0" data-f="goalH" aria-label="Horas por semana"> h</label>
        </div>
        ${s.topics.length ? `<div class="topic-list">${s.topics.map((t) => `<div class="topic-row" data-tid="${t.id}">
          <input class="tname" value="${esc(t.name)}" data-t="name" maxlength="80" aria-label="Nome do ${T.p}">
          <button type="button" class="kebab note-btn${t.notes || t.pdfs?.length ? ' has' : ''}" data-note title="${t.notes ? 'Ver anotações' : 'Anotações e links'}" aria-label="Anotações">${noteIco}</button>
          <button type="button" class="kebab" data-del-topic title="Excluir ${T.p}" aria-label="Excluir ${T.p}">×</button>
        </div>`).join('')}</div>` : ''}
        <form class="tadd"><textarea name="names" rows="1" placeholder="Novo ${T.p} — ou cole uma lista, um por linha" aria-label="Novo ${T.p}"></textarea><button class="btn" type="submit">Adicionar</button></form>
      </div>`).join('')
      : `<p class="empty">Nenhuma ${T.s} ainda. ${vs.length ? 'Carregue um modelo pronto acima ou adicione' : 'Adicione'} a primeira.</p>`;
  },
};

/* ============================================================
   Metas da semana (cartão da tela inicial): horas por matéria
   ============================================================ */
const Week = {
  progress() {
    const ws = D.weekStart(Date.now());
    const f = new Map();
    Store.data.sessions.forEach((s) => { if (s.end >= ws && s.subjectId) f.set(s.subjectId, (f.get(s.subjectId) || 0) + s.ms); });
    return Store.activeSubjects().filter((s) => s.goalH > 0).map((s) => {
      const fh = f.get(s.id) || 0;
      return { s, fh, ratio: Math.min(1, fh / (s.goalH * 3600000)) };
    });
  },

  // Próxima matéria: a que está mais longe da meta da semana.
  next(rows = this.progress()) {
    return rows.filter((r) => r.ratio < 1).sort((a, b) => a.ratio - b.ratio)[0] || null;
  },

  render() {
    const el = $('#week');
    const subs = Store.activeSubjects();
    const rows = this.progress();
    if (!rows.length) {
      el.hidden = !subs.length;
      el.innerHTML = `<div class="panel-head"><h3>Metas da semana</h3></div>
        <p class="hint" style="margin:0">Defina quantas horas por semana quer dar a cada ${T.s} para acompanhar o progresso aqui.
        <button class="link" data-open-subjects>Definir metas</button></p>`;
      return;
    }
    el.hidden = false;
    const ws = D.weekStart(Date.now());
    const nx = this.next(rows);
    const bar = (v, color) => `<div class="bar sm"><i style="width:${(Math.min(1, v) * 100).toFixed(1)}%;background:${color}"></i></div>`;
    el.innerHTML = `
      <div class="panel-head"><h3>Metas da semana</h3><span class="muted">${D.ddmm(ws)} – ${D.ddmm(D.addDays(ws, 6))}</span></div>
      <div class="week-rows">
        ${rows.map(({ s, fh }) => `<div class="week-row">
          <span class="tag" style="--c:${Store.subjectColor(s.id)}">${esc(s.name)}</span>
          <div class="week-goal">${bar(fh / (s.goalH * 3600000), Store.subjectColor(s.id))}<small>${Fmt.dur(fh)} / ${s.goalH}h</small></div>
        </div>`).join('')}
      </div>
      <div class="cycle-next">${nx
        ? `Mais longe da meta: <b>${esc(nx.s.name)}</b> <span class="muted">(${Math.round(nx.ratio * 100)}%)</span> <button class="btn primary sm" data-study="${nx.s.id}">Estudar agora</button>`
        : '<b>Todas as metas da semana foram batidas.</b> <span class="muted">Bom trabalho!</span>'}</div>`;
  },

  studyNow(subjectId) {
    const s = Store.subject(subjectId);
    if (!s) return;
    const d = Store.data;
    let t = d.tasks.find((x) => x.subjectId === s.id && !x.done && !x.archived);
    if (!t) {
      t = { id: uid(), title: `Estudo de ${s.name}`, subjectId: s.id, topicId: null, type: 'estudo', est: 1, pomos: 0, focusMs: 0, done: false, archived: false, createdAt: Date.now() };
      d.tasks.push(t);
    }
    d.activeTaskId = t.id;
    if (!Timer.isStarted()) { Timer.setMode('pomodoro'); Timer.start(); }
    App.renderAll();
    App.toast(`Estudando: ${t.title}`);
  },
};
