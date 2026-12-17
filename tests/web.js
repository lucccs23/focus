'use strict';
// Teste da versão web (celular/navegador), rodando num Chromium completo (Electron):
//  - abre todas as telas de todos os perfis em 3 tamanhos (celular, tablet, PC) procurando erros e conteúdo fora da tela;
//  - confere cálculos (estatísticas de foco, termos do perfil) e que dados antigos (questões, cards…) continuam guardados;
//  - confere o modo offline (service worker).
// Uso: npm run test:web
const { app, BrowserWindow } = require('electron');
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { waitFor, createReport, watchdog, appReady } = require('./helpers');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const report = createReport();
const { check } = report;
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'focus-web-')));

// servidor local só com os arquivos do app
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});

// varredura que roda dentro da página
const SWEEP = `(async () => {
  const errs = []; const onErr = (e) => errs.push(e.message); window.addEventListener('error', onErr);
  const issues = [];
  const chk = (label) => { if (document.documentElement.scrollWidth > innerWidth + 1) issues.push(label + ': página rola de lado'); const dlg = document.querySelector('dialog[open]'); if (dlg) { const r = dlg.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) issues.push(label + ': janela sai da tela'); if (dlg.scrollWidth > dlg.clientWidth + 2) issues.push(label + ': conteúdo mais largo que a janela'); } };
  for (const prof of ['residencia', 'concurso', 'vestibular', 'faculdade', 'outro']) {
    localStorage.removeItem('focolab.v1'); Store.load(); Timer.init(); $$('dialog[open]').forEach((d) => d.close());
    Store.data.settings.profile = prof; Store.data.settings.onboardDone = true; Store.data.settings.lastSeenVersion = APP_VERSION;
    Store.data.settings.profileExtra = prof === 'outro' ? ['concurso', 'vestibular', 'faculdade'] : []; Profile.apply();
    const t = Profile.template(); if (t) Templates.load(t); Store.seedDemo();
    Store.data.tasks.filter((x) => x.demo).slice(-3).forEach((x) => { x.archived = false; x.done = false; });
    Store.data.activeTaskId = Store.data.tasks.find((x) => !x.archived)?.id || null;
    App.renderAll(); chk(prof + '/início');
    const opens = { Histórico: () => History.open(Date.now()), Matérias: () => Subjects.open(), Estatísticas: () => Stats.open(), Ajustes: () => Settings.open(),
      Tarefa: () => App.openTask(), Relatório: () => Report.open(), TelaInicial: () => Custom.openHome(),
      Guia: () => $('#guideDlg').showModal(), Atalhos: () => $('#keysDlg').showModal(), Anotação: () => Subjects.openNote(Store.activeSubjects()[0]?.topics[0]?.id),
      Tempo: () => History.openSess(null), BoasVindas: () => { Custom.renderWelcome(); $('#welcomeDlg').showModal(); }, Sobre: () => About.open() };
    for (const [name, fn] of Object.entries(opens)) { try { fn(); } catch (e) { issues.push(prof + '/' + name + ': ERRO ' + e.message); } chk(prof + '/' + name); $$('dialog[open]').forEach((d) => d.close()); }
    Custom.zen(true); chk(prof + '/modo foco'); Custom.zen(false);
  }
  window.removeEventListener('error', onErr); localStorage.removeItem('focolab.v1');
  return { issues, errs };
})()`;

// cálculos das funções
const UNITS = `(() => {
  const r = {};
  // dados de quem usava a versão 1.3 (questões, revisões, simulados, cards, redações) continuam guardados
  const old = { version: 2, settings: { profile: 'concurso', onboardDone: true, lastSeenVersion: APP_VERSION, navHidden: ['btnReviews', 'btnCards'], home: { order: ['exams', 'today'], parts: { counter: true } } },
    subjects: [{ id: 's1', name: 'Português', color: '#c4623f', topics: [{ id: 't1', name: 'Crase', studied: true, pdfs: [{ fp: 'C:/x.pdf', name: 'x.pdf', page: 2 }] }], goalH: 2, goalQ: 50, weight: 2, grades: [{ name: 'P1', w: 1, v: 8 }] }],
    tasks: [{ id: 'k1', title: 'Questões de crase', subjectId: 's1', topicId: 't1', type: 'questoes', est: 1, pomos: 1, focusMs: 1500000, done: false, archived: false, createdAt: 1 }],
    sessions: [{ id: 'x1', start: Date.now() - 3600000, end: Date.now() - 2100000, ms: 1500000, mode: 'pomodoro', completed: true, taskId: 'k1', subjectId: 's1', topicId: 't1', taskType: 'questoes' }],
    questions: [{ id: 'q1', date: 1, subjectId: 's1', total: 10, correct: 7 }], reviews: [{ id: 'r1', subjectId: 's1', due: 1, stage: 0, done: false }],
    simulados: [{ id: 'm1', name: 'S1', date: 1, rows: [{ subjectId: 's1', total: 10, correct: 6 }] }], cards: [{ id: 'c1', front: 'a', back: 'b', subjectId: 's1' }], essays: [{ id: 'e1', date: 1, c: [120, 120, 120, 120, 120] }] };
  localStorage.setItem('focolab.v1', JSON.stringify(old)); Store.load(); Profile.apply(); Custom.applyHome(); Custom.applyNav();
  App.renderAll(); Stats.open(); Stats.render(); History.open(Date.now()); Settings.open(); $$('dialog[open]').forEach((d) => d.close()); Store.save();
  const back = JSON.parse(localStorage.getItem('focolab.v1'));
  r.dadosAntigosGuardados = ['questions', 'reviews', 'simulados', 'cards', 'essays'].every((k) => back[k].length === 1 && back[k][0].id === old[k][0].id)
    && back.subjects[0].goalQ === 50 && back.subjects[0].topics[0].pdfs.length === 1 && back.tasks[0].type === 'questoes';
  r.botoesAntigosForaDoMais = $('#btnMore').hidden === true;
  const c = Stats.compute();
  r.estatisticasDeFoco = c.focus === 1500000 && c.pomos === 1 && c.sessions === 1;
  Profile.set('concurso'); r.termosConcurso = T.S === 'Matéria' && T.P === 'Assunto';
  Profile.set('faculdade'); r.termosFaculdade = T.SS === 'Disciplinas' && T.nav === 'Matérias';
  Profile.set('residencia'); r.termosResidencia = T.S === 'Área' && T.p === 'tema';
  r.semanaDomingo = (Store.data.settings.weekStart = '0', new Date(D.weekStart(Date.now())).getDay() === 0); Store.data.settings.weekStart = 1;
  localStorage.removeItem('focolab.v1');
  return r;
})()`;

watchdog(app, 240000, report);

app.whenReady().then(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const w = new BrowserWindow({ show: false, width: 1440, height: 900 });
  const js = (c) => w.webContents.executeJavaScript(c);
  try {
    await w.loadURL(url);
    await appReady(w);
    // emulação de dispositivo: o Windows não deixa uma janela comum ficar com largura de celular
    w.webContents.debugger.attach('1.3');
    const cdp = (m, p) => w.webContents.debugger.sendCommand(m, p);
    for (const [label, wd, ht, mobile] of [['PC', 1440, 900, false], ['tablet', 820, 1100, true], ['celular', 375, 812, true]]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width: wd, height: ht, deviceScaleFactor: 1, mobile });
      await cdp('Emulation.setTouchEmulationEnabled', { enabled: mobile });
      await waitFor(async () => (await js('innerWidth')) === wd, `a tela ficar com ${wd}px`);
      const r = await js(SWEEP);
      check(`telas sem erros nem vazamentos (${label})`, !r.issues.length && !r.errs.length, [...r.issues, ...r.errs].slice(0, 5).join(' | '));
    }
    const u = await js(UNITS);
    for (const [k, v] of Object.entries(u)) check(`cálculo: ${k}`, v);

    // offline de verdade: espera o app ficar guardado, desliga o servidor e abre de novo
    const swFiles = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/const FILES = \[([\s\S]*?)\];/)[1];
    const expected = [...swFiles.matchAll(/'[^']+'/g)].length;
    await waitFor(() => js('navigator.serviceWorker.getRegistration().then((r) => !!(r && r.active) && !!navigator.serviceWorker.controller)'), 'o service worker assumir a página');
    const cached = await waitFor(async () => {
      const n = await js('caches.keys().then(async (k) => k.length ? (await (await caches.open(k[0])).keys()).length : 0)');
      return n >= expected && n;
    }, `${expected} arquivos no cache`);
    check('arquivos guardados para uso offline', true, `${cached} arquivos`);
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    await w.loadURL(url);
    check('abre sem internet', (await waitFor(() => js('document.getElementById("time")?.textContent'), 'o timer aparecer')).includes(':'));
  } catch (e) { check('execução', false, e.stack); }
  app.exit(report.finish('Tudo certo na versão web.'));
});
