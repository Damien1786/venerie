// Le contre-pied : la probabilité selon l'angle d'arrivée et le vent, puis des chasses entières (combien de contres, combien de temps,
// les récris qui s'espacent, et la meute qui revient ou que l'on remet dans le bon sens).
// Usage : node tests/contre.js (ANIMAL=LIEVRE, MAP=BOCAGE, CHASSES=3)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const A = process.env.ANIMAL || 'LIEVRE', MAP = process.env.MAP || 'BOCAGE', N = +(process.env.CHASSES || 3);
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, M]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 11, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), [A, MAP]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  // 1) la probabilité : un chien posé sur une voie de 2 min, selon son angle d'arrivée et le vent
  console.log(await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30 * 40 && !state.hasLaunched; i++) simStep(1 / 30);
    for (let i = 0; i < 30 * 120; i++) simStep(1 / 30);
    const L = mainLog; let idx = L.length - 1; while (idx > 20 && state.elapsed - L[idx].t < 120) idx--; const a = L[idx - 6], c = L[idx + 6], ul = Math.hypot(c.x - a.x, c.z - a.z), ux = (c.x - a.x) / ul, uz = (c.z - a.z) / ul, h = pack.find(o => o.mode !== 'REPOS'), sv = state.wind.clone(), C = state.contre;
    state.contre = null; const out = [], sm = pack.map(o => o.mode); for (const o of pack) if (o !== h) o.mode = 'REPOS';
    for (const [nom, wx, wz] of [['sans vent', 0, 0], ['animal sous le vent', ux * 3, uz * 3], ['animal au vent', -ux * 3, -uz * 3], ['vent de travers', -uz * 3, ux * 3]]) {
      state.wind.set(wx, 0, wz); const r = [];
      for (const [an, ang] of [['dans le sens', 0], ['en travers', Math.PI / 2], ['à rebours', Math.PI]]) { const ca = Math.cos(ang), sa = Math.sin(ang), fx = ux * ca - uz * sa, fz = ux * sa + uz * ca;
        h.mesh.position.set(L[idx].x, h.mesh.position.y, L[idx].z); h.mesh.lookAt(L[idx].x + fx, h.mesh.position.y, L[idx].z + fz); r.push(`${an} ${(100 * contreProba(h, idx)).toFixed(0)} %`); }
      out.push(`${nom.padEnd(20)} : ${r.join(' · ')}`); }
    pack.forEach((o, i) => o.mode = sm[i]); state.wind.copy(sv); state.contre = C; return 'probabilité de contre (chien moyen, voie de 2 min) :\n  ' + out.join('\n  '); }));
  // 2) des chasses entières, sans intervenir
  for (let k = 0; k < N; k++) {
    if (k) { await p.evaluate(([A, M, k]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 11 + k * 7, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), [A, MAP, k]);
      await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
      await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 300000 }); }
    console.log(await p.evaluate(() => { state.isPaused = true; let tC = 0, barksC = 0, barksV = 0, tV = 0, maxD = 0, last = null; const ep = [];
      const PR = []; { const o0 = window.contreProba; window.contreProba = function (h, i) { const r = o0(h, i); PR.push(r); return r; }; }
      const orig = window.playHoundVoice, onBark = []; window.playHoundVoice = function (pos) { onBark.push(pos); return orig.apply(this, arguments); };
      for (let i = 0; i < 30 * 60 * 14 && state.gameStarted && !state.phase; i++) { onBark.length = 0; simStep(1 / 30);
        const nC = pack.filter(h => h.mode === 'VOIE' && h.dir < 0).length, nV = pack.filter(h => h.mode === 'VOIE' && h.dir > 0 && !h.prey).length;
        if (nC) { tC += 1 / 30; for (const q of onBark) if (pack.some(h => h.dir < 0 && h.mode === 'VOIE' && h.mesh.position.distanceTo(q) < 0.5)) barksC++; }
        if (nV) { tV += 1 / 30; for (const q of onBark) if (pack.some(h => h.dir > 0 && h.mode === 'VOIE' && !h.prey && h.mesh.position.distanceTo(q) < 0.5)) barksV++; }
        if (nC && !last) last = { t: state.elapsed, n: 0, d0: Math.hypot(state.contre ? state.contre.x - animalGroup.position.x : 0, state.contre ? state.contre.z - animalGroup.position.z : 0) };
        if (last) { last.n = Math.max(last.n, nC); if (state.contre && state.contre.lead) last.dmax = Math.max(last.dmax || 0, state.contre.lead.mesh.position.distanceTo(animalGroup.position)); }
        if (!nC && last) { ep.push(`${Math.round(state.elapsed - last.t)} s, ${last.n} chiens, jusqu'à ${Math.round(last.dmax || 0)} m de l'animal`); last = null; } }
      window.playHoundVoice = orig; const prs = PR.length ? `${PR.length} reprises de voie en quête/défaut, P moyenne ${(100 * PR.reduce((a, b) => a + b, 0) / PR.length).toFixed(1)} %, ${PR.filter(x => x >= 0.05).length} au-dessus de 5 %` : 'aucune reprise';
      const S = state.contreStats || {}; return `chasse : ${Math.round(state.elapsed / 60)} min, issue ${state.phase || state.animalState}${state.prise || state.hallaliDone ? ' (pris)' : ''} ; contres ${S.n || 0} — ${ep.join(' | ') || 'aucun'}\n  récris par chien·minute : au contre ${tC ? (barksC / tC * 60 / Math.max(1, 1)).toFixed(1) : '-'} /min de contre, dans le bon sens ${tV ? (barksV / tV * 60).toFixed(1) : '-'} /min ; ${prs} ; chronique : ${(state.chron || []).filter(e => /contre/.test(e.k)).map(e => e.txt).join(' ; ')}`; }));
  }
  console.log('erreurs', errs.slice(0, 6)); await b.close(); })();
