// v9.35 : (1) en Tradition, la minicarte et la carte Maj+K restent, sans chiens ni animal ; (2) en chasse, la loupe (F) n'offre plus de brisée ;
// (3) à la chute, le jeune cheval vert s'emballe parfois à plusieurs centaines de mètres et vient mal au sifflet ; le cheval fait s'arrête à quelques foulées et revient.
// Lancer : node tests/chute_tradition.js   (captures : captures/v935_minicarte_tradition.png, captures/v935_cheval_emballe.png)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
require('fs').mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(300);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('CHEVREUIL'), seed: 11, animal: 'CHEVREUIL', level: 'TRADITION', hareMount: 'CHEVAL', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 300000 });
  await p.waitForFunction(() => !state.phase, null, { timeout: 120000 }).catch(() => {});
  let ok = true; const chk = (c, m) => { console.log((c ? '  ok  ' : '  ÉCHEC ') + m); if (!c) ok = false; };

  // --- 1. Tradition : la minicarte et la carte du camion
  const r1 = await p.evaluate(() => { for (let i = 0; i < 30 * 40; i++) simStep(1 / 30);
    state.minimapTimer = 0; updateMinimap(0.016); const mm = document.getElementById('minimap');
    for (const h of pack) h.mode = h.mode === 'CAMION' ? h.mode : 'VOIE';   // (tous les chiens « sur la voie » : on verrait leurs points verts)
    const green = id => { const cv = document.getElementById(id), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 68 && d[i + 1] === 255 && d[i + 2] === 68) n++; return n; };
    truckKey(true); const open = !!state.truckMapOpen; drawTruckMap(); const gT = green('truck-canvas');
    tradition = false; drawTruckMap(); const gE = green('truck-canvas'); tradition = true; drawTruckMap(); closeTruckMap(); state.isPaused = false;
    return { trad: isTrad(), mmShown: getComputedStyle(mm).display !== 'none', open, gT, gE }; });
  chk(r1.trad, 'niveau Tradition');
  chk(r1.mmShown, 'minicarte affichée en Tradition');
  chk(r1.open, 'Maj+K ouvre la carte en Tradition');
  chk(r1.gT === 0 && r1.gE > 0, `pas de chiens sur la carte du camion en Tradition (${r1.gT} px verts ; ${r1.gE} en Expert)`);
  await p.evaluate(() => { state.minimapTimer = 0; updateMinimap(0.016); });
  const mmb = await (await p.$('#minimap')).boundingBox(); await p.screenshot({ path: CAPT + 'v935_minicarte_tradition.png', clip: { x: mmb.x - 4, y: mmb.y - 4, width: mmb.width + 8, height: mmb.height + 8 } });

  // --- 2. La loupe : au bois, la brisée ; en chasse, seulement « vu »
  const r2 = await p.evaluate(() => {
    const L = mainLog && mainLog.length ? mainLog[Math.max(0, mainLog.length - 30)] : null; if (!L) return { none: true };
    state.hasLaunched = true; state.inAbois = false; const pm = isMounted(); if (pm) dismount();
    camera.position.x = L.x; camera.position.z = L.z; huntLoupe(); const shown = document.getElementById('loupe').style.display === 'block', html = document.getElementById('loupe-btns').innerHTML, hunt = !!(state.loupe && state.loupe.hunt);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' })); const closed = !state.loupe; return { shown, html, hunt, closed, brisees: (state.brisees || []).length }; });
  if (r2.none) chk(false, 'loupe : pas de voie enregistrée');
  else { chk(r2.shown && r2.hunt, 'loupe de chasse ouverte (F)');
    chk(!/BRIS/i.test(r2.html) && /VU/.test(r2.html), 'en chasse : plus de bouton « briser » (' + r2.html.replace(/<[^>]+>/g, '') + ')');
    chk(r2.closed, 'Entrée ferme la loupe en chasse sans faire de brisée'); }

  // --- 3. La chute : jeune cheval vert et fougueux / cheval fait
  const r3 = await p.evaluate(() => {
    const young = { name: 'Gamin', age: 4, fougue: 0.9, metier: { haie: 0.3, fosse: 0.3, eau: 0.25 }, dressage: { chiens: 0.3, trompe: 0.35, fouet: 0.3 }, stats: { chutes: 0, passed: {} } };
    const made = { name: 'Vieux Sage', age: 11, fougue: 0.3, metier: { haie: 0.9, fosse: 0.9, eau: 0.85 }, dressage: { chiens: 0.9, trompe: 0.9, fouet: 0.85 }, stats: { chutes: 0, passed: {} } };
    const out = {}, c = camera.position, sav = state.horseRide;
    for (const [k, R] of [['jeune', young], ['fait', made]]) { state.horseRide = R; const D = [], E = []; let nE = 0;
      for (let i = 0; i < 400; i++) { const B = horseBolt(1, 0, 1); D.push(B.m); if (B.emb) { nE++; E.push(B.m); } }
      D.sort((a, b) => a - b); E.sort((a, b) => a - b);
      // au sifflet : à 60 m, puis à 500 m, juste après la chute
      const call = (m) => { let n = 0, part = 0; for (let i = 0; i < 300; i++) { horseBolt(1, 0, 1); state.horseLoose.calls = 0; state.horseLoose.t = state.elapsed;
          parkedHorse.visible = true; state.onFoot = true; parkedHorse.position.set(c.x + m / DIST_K, c.y, c.z); state.horseCall = false; callHorse(); if (state.horseCall) { n++; if (state.horseCallStop) part++; } }
        return `${Math.round(100 * n / 300)} % viennent${part ? ` (${Math.round(100 * part / Math.max(1, n))} % s'arrêtent en chemin)` : ''}`; };
      out[k] = { made: horseMade(R).toFixed(2), wild: horseWild(R).toFixed(2), emb: Math.round(100 * nE / 400), med: D[200], embMed: E.length ? E[E.length >> 1] : 0, embMax: E.length ? E[E.length - 1] : 0, s60: call(60), s500: call(500) }; }
    state.horseRide = sav; return out; });
  for (const k in r3) console.log(`  ${k.padEnd(5)} fait ${r3[k].made}, fougue/vert ${r3[k].wild} : s'emballe ${r3[k].emb} % (alors ${r3[k].embMed} m, jusqu'à ${r3[k].embMax} m) ; distance médiane ${r3[k].med} m ; sifflet à 60 m : ${r3[k].s60} ; à 500 m : ${r3[k].s500}`);
  chk(r3.fait.emb === 0 && r3.fait.med < 50, 'le cheval fait ne s\'emballe pas et s\'arrête à quelques foulées');
  chk(/^100 %/.test(r3.fait.s60) && /^100 %/.test(r3.fait.s500), 'le cheval fait revient toujours au sifflet');
  chk(r3.jeune.emb >= 25 && r3.jeune.embMed >= 200, 'le jeune cheval s\'emballe souvent, à plusieurs centaines de mètres');
  chk(parseInt(r3.jeune.s60) < 90 && parseInt(r3.jeune.s500) < parseInt(r3.jeune.s60), 'le jeune cheval ne vient pas toujours, et moins encore de loin');

  // une vraie chute, en selle, avec le jeune cheval : il file ; on le voit sur la minicarte ; approché en courant, il s'éloigne
  const r4 = await p.evaluate(() => {
    state.horseRide = { name: 'Gamin', age: 4, fougue: 0.95, metier: { haie: 0.2, fosse: 0.2, eau: 0.2 }, dressage: { chiens: 0.2, trompe: 0.2, fouet: 0.2 }, stats: { chutes: 0, passed: {} } };
    if (!isMounted()) { parkedHorse.visible = true; parkedHorse.position.copy(camera.position); remount(); }
    let tries = 0; do { if (!isMounted()) { parkedHorse.position.set(camera.position.x, 0, camera.position.z); remount(); } startFall(null); tries++; } while (!state.horseLoose.emb && tries < 40);
    for (let i = 0; i < 30 * 50; i++) simStep(1 / 30);
    const c = camera.position, h = parkedHorse.position, d = Math.round(Math.hypot(h.x - c.x, h.z - c.z) * DIST_K);
    state.minimapTimer = 0; updateMinimap(0.016); return { tries, emb: state.horseLoose && state.horseLoose.emb, d, vis: parkedHorse.visible }; });
  chk(r4.emb && r4.d > 150 && r4.vis, `chute réelle : le jeune cheval s'est emballé à ${r4.d} m (${r4.tries} chute(s))`);
  await p.screenshot({ path: CAPT + 'v935_cheval_emballe.png', clip: { x: mmb.x - 4, y: mmb.y - 4, width: mmb.width + 8, height: mmb.height + 8 } });
  const r5 = await p.evaluate(() => {   // on court vers lui
    const h = parkedHorse.position, c = camera.position; state.horseMove = null; state.horseCall = false; state.horseLoose.w = 0.9; state.horseLoose.shy = 0; state.horseLoose.t = state.elapsed;
    const a = Math.atan2(c.z - h.z, c.x - h.x); c.x = h.x + Math.cos(a) * 12; c.z = h.z + Math.sin(a) * 12; state.horseLoose.px = c.x; state.horseLoose.pz = c.z;
    const h0 = h.clone(); for (let i = 0; i < 20; i++) { c.x -= Math.cos(a) * 0.2; c.z -= Math.sin(a) * 0.2; updateHorseAlone(1 / 30); }
    for (let i = 0; i < 30 * 6; i++) updateHorseAlone(1 / 30);
    return { shy: state.horseLoose.shy, moved: Math.round(h.distanceTo(h0) * DIST_K) }; });
  chk(r5.shy >= 1 && r5.moved > 10, `approché en courant, il s'éloigne de ${r5.moved} m`);
  const r6 = await p.evaluate(() => { const h = parkedHorse.position, c = camera.position; c.x = h.x + 3; c.z = h.z; remount(); return { mounted: isMounted(), loose: state.horseLoose }; });
  chk(r6.mounted && !r6.loose, 'rattrapé : on remonte (P)');
  console.log('erreurs', errs.slice(0, 6)); ok = ok && !errs.length; console.log(ok ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1);
})();
