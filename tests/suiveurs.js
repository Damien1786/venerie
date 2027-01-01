// (v10.78) Les suiveurs : toujours par les routes, les allées et les pistes ; et l'enceinte cadrée, un suiveur à chaque coin.
// On lance l'animal, on laisse courir la chasse sans le piqueux (temps simulé), et l'on relève : où ils passent, les coins tenus, ce qu'ils voient, le temps de calcul.
// Usage : node tests/suiveurs.js ANIMAL NIVEAU (MAP=…, SEED=…, T=600 s, REP=0-100 renommée simulée, FILE=…, FIXE=1 le piqueux ne bouge pas, TRACE=1) ; image : captures/suiveurs_<ANIMAL>.png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const A = process.argv[2] || 'CERF', N = process.argv[3] || 'INTERMEDIAIRE', SEED = +(process.env.SEED || 7), T = +(process.env.T || 600), MAP = process.env.MAP || '', REP = process.env.REP;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 800, height: 500 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  const carte = await p.evaluate(([S, M, A, N]) => { M = M || mapsFor(A)[S % mapsFor(A).length]; sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: S, animal: A, level: N, hareMount: 'CHEVAL', autostart: true })); return M; }, [SEED, MAP, A, N]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(R => { window.NO_HALLALI_SCENE = window.NO_FILM = window.NO_REATTAQUE = true; renderer.render = () => {}; if (R != null) { const r = R / 100, q = Math.min(1, 0.22 + 0.62 * r + 0.07); followerQuality = () => ({ q, n: 0.55 + 0.95 * r, skill: [0.42 + 0.42 * q, 0.62 + 0.35 * q], sight: 0.82 + 0.4 * q, hail: 20 + 130 * q }); } startGame(); }, REP != null ? +REP : null);
  await p.waitForFunction(() => state.gameStarted && !START_BUSY, null, { timeout: 300000 });
  const R = await p.evaluate(async ([T, process_fixe]) => { state.isPaused = true; for (let i = 0; i < 90; i++) simStep(1 / 30);
    { const a = animalGroup.position; for (const h of pack) if (h.mode !== 'CAMION') { const an = Math.random() * 6.28; h.mesh.position.set(a.x + 40 + Math.cos(an) * 4, a.y, a.z + Math.sin(an) * 4); } }
    launchAnimal(true); for (const f of followers) f.repost = 0; const O = { n: followers.length, pas: 0, route: 0, lisiere: 0, bois: 0, dedans: 0, loin: 0, modes: {}, enc: [], coins: [0, 0, 0, 0, 0], ms: 0, pic: 0, nt: 0, vu: 0 }, TR = followers.map(() => []), AN = []; let E = null;
    const has = typeof CADRE !== 'undefined'; if (has) { const f0 = cadreTick; cadreTick = dt => { const due = CADRE.t <= dt, t = performance.now(); f0(dt); const m = performance.now() - t; if (due) { O.ms += m; O.nt++; if (m > O.pic) O.pic = m; } }; }
    { const g = followerSignal; followerSignal = (f, x, z, tr, w) => { O.vu++; (O.vues || (O.vues = [])).push(`${Math.round(state.elapsed)}s ${tr} à ${Math.round(Math.hypot(f.x - x, f.z - z))} m`); return g(f, x, z, tr, w); }; }
    for (let s = 0; s < T; s++) { { const c = packCentroid(); if (c && !process_fixe) { camera.position.x = c.x - 30; camera.position.z = c.z; } }   // le piqueux suit ses chiens
      for (let i = 0; i < 30; i++) simStep(1 / 30); if (s % 20 === 19) await new Promise(r => setTimeout(r, 0));
      followers.forEach((f, i) => { if (s % 2 === 0) TR[i].push([f.x, f.z]); if (!f.moving) return; O.pas++; O.modes[f.mode] = (O.modes[f.mode] || 0) + 1; const w = agAt(f.x, f.z), c = agNearest(f.x, f.z, 15), d = c ? Math.hypot(c[0] * 8 - HALF + 4 - f.x, c[1] * 8 - HALF + 4 - f.z) : 99, r = nearestRoadCell(f.x, f.z, 3);
        if (w >= 2 || (r && Math.hypot(r[0] * 4 - HALF + 2 - f.x, r[1] * 4 - HALF + 2 - f.z) < 8)) O.route++; else if (d < 9) O.lisiere++; else { O.dedans++; if (getTerrainData(f.x, f.z).wood) O.bois++; } if (d > O.loin) O.loin = +d.toFixed(1); });
      const a = animalGroup.position; AN.push([a.x, a.z]);
      if (has && CADRE.E) { const C = CADRE.E; if (C !== E) { E = C; O.enc.push({ t: s, bois: C.bois, ha: +(C.nb * 64 / 1e4).toFixed(1), postes: C.posts.length, coins: C.posts.filter(o => o.coin).map(o => o.vide ? 'oublié' : null), ring: C.ring.length }); }
        const L = O.enc[O.enc.length - 1]; C.posts.filter(o => o.coin).forEach((o, i) => { if (o.la && L.coins[i] == null) L.coins[i] = Math.round(o.la - C.t) + ' s'; }); O.coins[C.posts.filter(o => o.coin && o.f && o.la).length]++; }
      if (s % 15 === 0) (O.trace || (O.trace = [])).push(`${s}s ${state.animalState} chiens ${pack.filter(h => h.mode === 'VOIE').length} ${followers.map(f => (f.mounted ? 'c' : 'p') + f.mode.slice(0, 2) + (f.held ? 'h' : '') + (f.cad ? Math.round(Math.hypot(f.cad.but.x - f.x, f.cad.but.z - f.z)) + (f.cad.la ? '*' : '') : f.loin ? 'loin' : '')).join(' ')}`);
      if (['PRIS', 'MORT', 'DEAD'].includes(state.animalState) || state.gameOver || state.ended) { O.fin = s; break; } }
    O.ms = +(O.ms / Math.max(1, O.nt)).toFixed(2); O.pic = +O.pic.toFixed(1); O.q = state.fq && +state.fq.q.toFixed(2); O.st = Object.fromEntries(Object.entries(state.bstats || {}).filter(([k]) => /suiveur|cadre/.test(k)));
    // la carte : les bois, les allées, les trajets, la dernière enceinte et ses postes
    const cv = document.createElement('canvas'), n = 1000; cv.width = cv.height = n; const g = cv.getContext('2d'), P = has && CADRE.E ? CADRE.E : { x: animalGroup.position.x, z: animalGroup.position.z }, Z = Math.min(HALF, 750), X = x => (x - P.x + Z) / (2 * Z) * n;
    const Y = z => (z - P.z + Z) / (2 * Z) * n, im = g.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = P.x - Z + i / n * 2 * Z, z = P.z - Z + j / n * 2 * Z, k = (j * n + i) * 4, t = Math.abs(x) < HALF && Math.abs(z) < HALF ? getTerrainData(x, z) : null, c = !t ? [20, 20, 20] : t.water ? [90, 130, 170] : t === T_.GOUDRON ? [60, 60, 60] : t === T_.CHEMIN ? [230, 215, 170] : t.wood ? [70, 110, 60] : t.cover > 0.55 ? [110, 130, 70] : [190, 195, 140]; im.data.set([...c, 255], k); } g.putImageData(im, 0, 0);
    if (P.ring) { g.fillStyle = 'rgba(255,80,0,.35)'; for (const r of P.ring) g.fillRect(X(r.x) - 2, Y(r.z) - 2, 4, 4); }
    g.lineWidth = 1.6; TR.forEach((t, i) => { g.strokeStyle = `hsl(${i * 47 % 360} 90% 45%)`; g.beginPath(); t.forEach(([x, z], k) => k ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z))); g.stroke(); });
    g.strokeStyle = '#000'; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); AN.forEach(([x, z], k) => k ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z))); g.stroke(); g.setLineDash([]);
    if (P.posts) for (const o of P.posts) { g.beginPath(); g.arc(X(o.x), Y(o.z), o.coin ? 11 : 6, 0, 7); g.lineWidth = 3; g.strokeStyle = o.vide ? '#888' : o.la ? '#fff' : '#f0f'; g.stroke(); }
    followers.forEach((f, i) => { g.fillStyle = `hsl(${i * 47 % 360} 90% 45%)`; g.beginPath(); g.arc(X(f.x), Y(f.z), 5, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); });
    O.img = cv.toDataURL('image/png'); return O; }, [T, !!process.env.FIXE]);
  fs.mkdirSync('captures', { recursive: true }); fs.writeFileSync(`captures/suiveurs_${A}${process.env.TAG || ''}.png`, Buffer.from(R.img.split(',')[1], 'base64')); delete R.img;
  const pc = x => (100 * x / Math.max(1, R.pas)).toFixed(1) + ' %', bon = []; const ok = (n, c, d) => { bon.push(!!c); console.log((c ? '  ok  ' : '  KO  ') + n + ' — ' + d); };
  console.log(`${A} ${N} ${carte} (${SEED}) : ${R.n} suiveurs, qualité ${R.q}, ${R.fin != null ? 'fini à ' + R.fin + ' s' : T + ' s'} ; en route ${R.pas} s (${JSON.stringify(R.modes)})`);
  ok('sur les routes, allées et pistes', R.route / R.pas > 0.8, `${pc(R.route)} ; en lisière ou au bord d'un champ ${pc(R.lisiere)}`); ok('pas à travers l\'enceinte', R.dedans / R.pas < 0.02, `${pc(R.dedans)} (sous bois ${pc(R.bois)}) ; au plus ${R.loin} m de l'allée`);
  for (const e of R.enc) console.log(`  enceinte à ${e.t} s : ${e.bois ? 'bois' : 'plaine'} de ${e.ha} ha, ${e.postes} postes, coins tenus après : ${e.coins.map(c => c || '—').join(', ')}`);
  const tt = R.coins.reduce((a, c) => a + c, 0), m = R.coins.reduce((a, c, i) => a + c * i, 0) / Math.max(1, tt); console.log(`  coins tenus en moyenne : ${m.toFixed(2)} sur 4 (0 à 4 : ${R.coins.map(c => Math.round(100 * c / Math.max(1, tt)) + ' %').join(', ')})`);
  const L = R.enc.map((e, i) => ({ ...e, dur: (i + 1 < R.enc.length ? R.enc[i + 1].t : R.fin != null ? R.fin : T) - e.t })).filter(e => e.dur >= 60);
  if (L.length) console.log(`  enceintes où la chasse reste une minute ou plus : ${L.length} ; coins gardés à la fin : ${L.map(e => e.coins.filter(c => c && c !== 'oublié').length + '/' + e.coins.length).join(', ')}`);
  ok('temps de calcul', R.pic < 60, `${R.ms} ms en moyenne, ${R.pic} ms au plus`); console.log(`  vues : ${R.vu} (${(R.vues || []).join(' ; ')})\n  ${JSON.stringify(R.st)}`);
  if (process.env.TRACE) console.log(R.trace.join('\n'));
  ok('aucune erreur', !errs.length, errs.slice(0, 3).join(' | ') || '—'); await b.close(); process.exit(bon.every(Boolean) ? 0 : 1);
})();
