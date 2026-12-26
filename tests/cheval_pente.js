// (v10.02) « Quand je monte à cheval ou que je descends, parfois le cheval s'enfonce dans la terre. » Sur une pente de plus de 30 %, dix fois : on descend, on remonte,
// et à chaque image on mesure la hauteur des sabots au-dessus du sol (os toes_end). Avant : jusqu'à 35 cm dans le sol (pente d'ailleurs gardée, pas de dévers).
// Usage : node tests/cheval_pente.js   (MAP=… pour une autre carte)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 900, height: 560 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU, { timeout: 240000 });
  await p.evaluate(m => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: m, seed: 11, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'CHEVAL', autostart: true, season: 'AUTOMNE' })), process.env.MAP || 'PLAINE_VALLONS');
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
  const r = await p.evaluate((TP) => { state.isPaused = true; VIEW.tp = !!TP; for (let i = 0; i < 20; i++) simStep(0.05);
    const hb = g => { const L = []; g.traverse(o => { if (o.isBone && /^toes_end_[lr]_0/.test(o.name)) L.push(o); }); return L; };
    const meas = G => { const HS = hb(G); G.updateMatrixWorld(true); const v = new THREE.Vector3(); let mn = 9, mx = -9; for (const h of HS) { h.getWorldPosition(v); const d = v.y - groundHeight(v.x, v.z); mn = Math.min(mn, d); mx = Math.max(mx, d); } return [+mn.toFixed(2), +mx.toFixed(2)]; };
    const c = camera.position, out = []; const sl = (x, z) => Math.hypot(groundHeight(x + 1, z) - groundHeight(x - 1, z), groundHeight(x, z + 1) - groundHeight(x, z - 1)) / 2;
    let best = null; for (let t = 0; t < 4000 && !best; t++) { const x = c.x + (Math.random() - 0.5) * 600, z = c.z + (Math.random() - 0.5) * 600; if (sl(x, z) > 0.3 && !isBlocked(x, z, 2, true)) best = { x, z }; }
    if (best) { c.x = best.x; c.z = best.z; c.y = groundHeight(c.x, c.z) + CONFIG.horse.eye; } for (let i = 0; i < 40; i++) simStep(0.05);
    for (let k = 0; k < 10; k++) {
      // à cheval, au pas, une vingtaine de mètres dans une direction au hasard, puis on s'arrête et on descend
      camera.rotation.y = Math.random() * 6.28; state.hd = camera.rotation.y; state.gait = 0; for (let i = 0; i < 10; i++) simStep(0.05); state.gait = 0; for (let i = 0; i < 40; i++) simStep(0.05);
      const o = { pos: [Math.round(c.x), Math.round(c.z)], slope: +(Math.hypot(groundHeight(c.x + 1, c.z) - groundHeight(c.x - 1, c.z), groundHeight(c.x, c.z + 1) - groundHeight(c.x, c.z - 1)) / 2).toFixed(2), mounted: isMounted() };
      toggleMount(); o.anim = !!state.mountAnim; let mn = 9, n = 0; const yo = [];
      for (let i = 0; i < 200 && (state.wantDown || state.mountAnim); i++) { simStep(0.05); n++; if (parkedHorse.visible) { const m = meas(parkedHorse); if (m[0] < mn) o.at = i; mn = Math.min(mn, m[0]);  if (i % 10 === 0) yo.push(+(parkedHorse.position.y - groundHeight(parkedHorse.position.x, parkedHorse.position.z)).toFixed(2)); } }
      o.n = n; o.onFoot = state.onFoot; o.descMin = mn; o.yoff = yo; o.apres = meas(parkedHorse);
      for (let i = 0; i < 20; i++) simStep(0.05); o.apres1s = meas(parkedHorse);
      toggleMount(); let m2 = 9, n2 = 0; for (let i = 0; i < 200 && state.mountAnim; i++) { simStep(0.05); n2++; if (parkedHorse.visible) m2 = Math.min(m2, meas(parkedHorse)[0]); }
      o.n2 = n2; o.remMin = m2; o.mounted2 = isMounted(); out.push(o);
    }
    return out; }, process.env.TP);
  for (const o of r) console.log(JSON.stringify({ pente: o.slope, descente: o.descMin, arret: o.apres1s, remontee: o.remMin }));
  const ko = []; const pire = Math.min(...r.map(o => Math.min(o.descMin, o.apres1s[0], o.remMin))); console.log('sabot le plus enfoncé :', pire, 'm');
  if (pire < -0.06) ko.push('un sabot entre de plus de 6 cm dans le sol'); if (r.some(o => !o.onFoot || !o.mounted2)) ko.push('descente ou remontée manquée'); if (errs.length) ko.push('erreurs : ' + errs.slice(0, 3).join(' | '));
  console.log(ko.length ? 'ÉCHEC : ' + ko.join(' ; ') : 'OK'); await b.close(); process.exit(ko.length ? 1 : 0); })();
