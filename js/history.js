'use strict';

/* ============================================================
   Histórico: ver, editar e apagar sessões de foco;
   adicionar tempo estudado fora do app.
   ============================================================ */
const History = {
  dlg: null,
  day: D.sod(Date.now()),
  editSessId: null,

  init() {
    this.dlg = $('#histDlg');
    $('#histPrev').onclick = () => this.go(-1);
    $('#histNext').onclick = () => this.go(1);
    $('#histToday').onclick = () => { this.day = D.sod(Date.now()); this.render(); };
    $('#histDate').onchange = (e) => { if (e.target.value) { this.day = D.fromKey(e.target.value); this.render(); } };
    $('#histAddTime').onclick = () => this.openSess(null);
    $('#histBody').onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = b.closest('[data-id]').dataset.id;
      ({
        'edit-s': () => this.openSess(Store.data.sessions.find((s) => s.id === id)),
        'del-s': () => this.delSess(id),
      })[b.dataset.act]?.();
    };
    const f = $('#sessForm');
    Pick.bind(f);
    f.onsubmit = (e) => { e.preventDefault(); this.saveSess(); };
  },

  open(day) {
    if (day != null) this.day = D.sod(day);
    this.dlg.showModal();
    this.render();
  },
  isOpen() { return !!this.dlg?.open; },
  go(n) { this.day = D.addDays(this.day, n); this.render(); },

  render() {
    if (!this.isOpen()) return;
    const d = Store.data, a = this.day, b = D.addDays(a, 1);
    $('#histDate').value = D.key(a);
    $('#histNext').disabled = b > Date.now();
    const ss = d.sessions.filter((s) => s.end >= a && s.end < b).sort((x, y) => x.start - y.start);

    const focus = sum(ss, (s) => s.ms);
    const pomos = ss.filter((s) => s.mode === 'pomodoro' && s.completed).length;
    const kind = (s) => (s.source === 'leitor' ? 'Leitura (Vetra)' : s.manual ? 'Manual' : s.mode === 'stopwatch' ? 'Cronômetro' : s.completed ? 'Pomodoro' : 'Foco interrompido');
    const btns = (t) => `<button class="kebab" data-act="edit-${t}" title="Editar" aria-label="Editar">✎</button><button class="kebab" data-act="del-${t}" title="Excluir" aria-label="Excluir">×</button>`;

    const rows = [
      ...ss.map((s) => ({ at: s.start, html: `<div class="hrow" data-id="${s.id}">
        <span class="htime">${Fmt.time(s.start)}–${Fmt.time(s.end)}</span>
        <div class="hmain"><span class="tag" style="--c:${Store.subjectColor(s.subjectId)}">${esc(Store.label(s.subjectId, s.topicId))}</span>
          <small>${kind(s)}${Store.task(s.taskId) ? ` · ${esc(Store.task(s.taskId).title)}` : ''}</small></div>
        <span class="hval">${Fmt.dur(s.ms)}</span>${btns('s')}</div>` })),
    ].sort((x, y) => x.at - y.at);

    const isToday = a === D.sod(Date.now());
    $('#histBody').innerHTML = `
      <p class="stats-sub">${isToday ? 'Hoje' : D.weekday(a)}, ${D.ddmmyy(a)} · <b>${Fmt.dur(focus)}</b> de foco · <b>${pomos}</b> pomodoro${pomos === 1 ? '' : 's'}</p>
      ${rows.length ? `<div class="hlist">${rows.map((r) => r.html).join('')}</div>` : '<p class="empty">Nada registrado neste dia. Use “+ Tempo” para lançar estudo feito fora do app.</p>'}`;
  },

  openSess(s) {
    this.editSessId = s?.id || null;
    const f = $('#sessForm');
    $('#sessDlgTitle').textContent = s ? 'Editar sessão' : 'Adicionar tempo';
    const start = s ? s.start : (this.day === D.sod(Date.now()) ? Date.now() - 3600000 : this.day + 9 * 3600000);
    f.date.value = D.key(start);
    f.time.value = Fmt.time(start);
    f.minutes.value = s ? Math.max(1, Math.round(s.ms / 60000)) : 60;
    const t = Store.activeTask();
    Pick.fill(f, s ? s.subjectId : t?.subjectId, s ? s.topicId : t?.topicId);
    $('#sessErr').textContent = '';
    $('#sessDlg').showModal();
    f.minutes.focus();
  },

  saveSess() {
    const f = $('#sessForm');
    const err = (m, el) => { $('#sessErr').textContent = m; el?.focus(); };
    const min = Math.round(+f.minutes.value);
    if (!f.date.value) return err('Escolha a data.', f.date);
    if (!f.time.value) return err('Informe o horário de início.', f.time);
    if (!(min >= 1 && min <= 1440)) return err('A duração deve ficar entre 1 e 1440 minutos.', f.minutes);
    const [hh, mm] = f.time.value.split(':').map(Number);
    const start = D.fromKey(f.date.value) + (hh * 60 + mm) * 60000;
    const ms = min * 60000;
    if (start + ms > Date.now() + 60000) return err('A sessão não pode terminar no futuro.', f.minutes);
    const pick = Pick.read(f);
    if (pick.error) return err(pick.error, pick.el);
    const d = Store.data;
    const s = d.sessions.find((x) => x.id === this.editSessId);
    if (s) {
      const t = Store.task(s.taskId);
      if (t) t.focusMs = Math.max(0, (t.focusMs || 0) + ms - s.ms);
      Object.assign(s, { start, end: start + ms, ms, subjectId: pick.subjectId, topicId: pick.topicId });
      App.toast('Sessão atualizada');
    } else {
      d.sessions.push({ id: uid(), start, end: start + ms, ms, mode: 'manual', manual: true, completed: false, taskId: null, subjectId: pick.subjectId, topicId: pick.topicId, taskType: 'estudo' });
      App.toast(`${Fmt.dur(ms)} adicionados`);
    }
    $('#sessDlg').close();
    this.day = D.sod(start);
    App.renderAll();
    this.render();
  },

  delSess(id) {
    const d = Store.data, s = d.sessions.find((x) => x.id === id);
    if (!s || !confirm(`Excluir esta sessão de ${Fmt.dur(s.ms)}?`)) return;
    const t = Store.task(s.taskId);
    if (t) {
      t.focusMs = Math.max(0, (t.focusMs || 0) - s.ms);
      if (s.completed && s.mode === 'pomodoro') t.pomos = Math.max(0, (t.pomos || 0) - 1);
    }
    d.sessions = d.sessions.filter((x) => x.id !== id);
    App.renderAll();
    this.render();
  },
};
