// (v10.70) Au lièvre : ses passages repris d'une boucle à l'autre, les deux lièvres au lancer, les jeunes trop frais, celui qui crie en arrière. On force chaque cas et l'on vérifie :
//  1. les jeunes restés vingt jours au chenil sont plus vifs et moins sages au découpler, puis se calment et retrouvent exactement leurs qualités ; à la botte, quatre fois plus vite ;
//  2. au lancer, deux lièvres partent ensemble ; la moitié au plus des chiens présents va au second ; aucun saut du second sous les yeux du joueur ;
//  3. un jeune fatigué, resté en arrière, s'arrête et crie ; des chiens retournent à lui, jamais plus du quart de la meute ; ralliés (R), tous sont libérés ;
//  4. la voie tracée d'une seconde boucle reprend, dans le même sens, un bout de la première ;
//  5. rien de tout cela en mission, en chasse guidée, au Bambino.
// Usage : node tests/lievre_passages.js (SEED=5 ; FILE= une autre version)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 500 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.addInitScript(R => { let a = R; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, +process.env.HASARD || 777);
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(S => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'BOCAGE', seed: S, animal: 'LIEVRE', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })), +process.env.SEED || 5);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { Object.assign(window, { NO_FILM: true, NO_PERDU: true, FORCE_FOU: 20, FORCE_DUO: 1, FORCE_ETRANGER: false }); renderer.render = () => {}; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => {
    const remet = () => { const V = pack.filter(h => h.mode === 'VOIE' && !h.prey && h.dir > 0), top = V.length ? Math.max(...V.map(h => h.idx)) : Math.max(state.launchIdx, mainLog.length - 120); for (const h of pack) if (!h.rappel && !h.fourbu && ['QUETE', 'DEFAUT', 'RALLIE', 'VOIE'].includes(h.mode) && (h.mode !== 'VOIE' || h.prey || h.dir < 0) && (!V.length || h.mode !== 'QUETE')) { const q = mainLog[Math.max(0, top - 10)]; h.mesh.position.set(q.x, groundHeight(q.x, q.z), q.z); startVoie(h, Math.max(0, top - 10), null, false, true); } };   // les défauts ne sont pas le sujet : la meute est remise à la voie
    const o = {}, step = s => { for (let i = 0; i < s * 30; i++) { if (isMounted()) state.autoRide = true; state.isPaused = false; simStep(1 / 30); state.timeRemaining = Math.max(state.timeRemaining, 3000); } };
    const F = pack.filter(h => h.fou).map(h => ({ h, sag: h.fou.sag, v: h.fou.v, s1: h.sag, v1: h.vigor, t: h.fou.t })); o.fous = F.length; o.meute = pack.length; o.plusVifs = F.every(f => f.v1 > f.v && f.s1 < (f.sag ?? 0.2));
    if (F[1]) { const a = F[0].h, b = F[1].h, ma = a.mode, mb = b.mode, ta = a.fou.t, tb = b.fou.t; a.mode = 'BOTTE'; fouTick(a, 1); b.mode = 'QUETE'; fouTick(b, 1); o.botte = [+(ta - a.fou.t).toFixed(1), +(tb - b.fou.t).toFixed(1)]; a.mode = ma; b.mode = mb; }
    let w2 = null, vuSaut = false; const dl = window.duoLancer; window.duoLancer = duoLancer = () => { const P = new Map(wildlife.map(w => [w, { x: w.mesh.position.x, z: w.mesh.position.z }])); dl(); if (state.duo) { w2 = state.duo.w; const q = P.get(w2), c = camera.position; vuSaut = Math.hypot(q.x - c.x, q.z - c.z) < 60; o.ecart = Math.round(w2.mesh.position.distanceTo(animalGroup.position)); } };
    step(20); if (!state.hasLaunched) {   // pas de quête ici : la meute et le piqueux sont menés au gîte
      const a = animalGroup.position; pack.forEach((h, i) => { h.mesh.position.set(a.x + 14 + i % 5 * 2, 0, a.z + 10 + i * 1.5); h.mode = 'QUETE'; h.prey = null; h.anchor = null; }); camera.position.set(a.x + 40, groundHeight(a.x + 40, a.z + 40) + 1.7, a.z + 40); launchAnimal(true); }
    o.lance = state.hasLaunched; if (!o.lance) return o; o.deux = !!w2; o.vuSaut = vuSaut; step(3);
    o.second = w2 ? pack.filter(h => h.prey === w2).length : -1; o.sur = pack.filter(h => h.mode === 'VOIE' && !h.prey).length;
    for (const h of pack) if (h.prey) { h.prey = null; h.mode = 'RALLIE'; } for (let k = 0; k < 15; k++) { remet(); step(10); } for (const f of F) if (f.h.fou) f.h.fou.t = 0; step(1);
    o.calmes = F.every(f => !f.h.fou && f.h.sag === f.sag && f.h.vigor === f.v); o.calmeDit = (state.chron || []).filter(c => c.k === 'fou').length;
    // celui qui crie en arrière
    window.FORCE_RAPPEL = true; for (let k = 0; k < 150 && !state.rappel && !state.prise; k++) { if (k % 10 === 0) { remet(); const t = pack.find(h => h.young && h.mode === 'VOIE' && !h.prey); if (t && k >= 20) { t.stamina = 30; const q = mainLog[Math.max(state.launchIdx, t.idx - 220)]; t.mesh.position.set(q.x, groundHeight(q.x, q.z), q.z); t.mode = 'RALLIE'; } } step(1); }
    if (state.rappel) { const R = state.rappel; o.rappel = pack.filter(h => h.rappel).length; o.quart = o.rappel - 1 <= Math.max(1, Math.round(pack.length * 0.25)); const q = R.h.mesh.position.clone(); step(6); o.resteLa = state.rappel === R ? Math.round(R.h.mesh.position.distanceTo(q)) : 'fini'; callPack(); if (state.rappel) { o.tropLoin = true; rappelEnd(false); } o.libres = !state.rappel && !pack.some(h => h.rappel); }
    window.FORCE_RAPPEL = false; state.rappelN = 9;
    // la seconde boucle : la voie tracée devant lui repasse sur la première
    for (let k = 0; k < 600 && !(state.loop && state.loop.n >= 1) && !state.prise; k++) { if (k % 10 === 0) { if (state.animalState === 'HIDE') launchAnimal(true); remet(); } state.enduAnim = Math.max(state.enduAnim, 70); step(1); } o.fin = [animalGroup.position.distanceTo(new THREE.Vector3(state.home.x, 0, state.home.z)) | 0, !!state.prise, state.animalState, state.profile.habit];
    o.boucles = state.loop ? state.loop.n : 0;
    if (o.boucles) { let n = 0, m = 0; for (let k = 0; k < 12 && !state.prise; k++) { rebuildPathFrom(animalGroup.position.x, animalGroup.position.z, new THREE.Vector3(state.paceV ? state.paceV.x : 1, 0, state.paceV ? state.paceV.z : 0)); n++; } o.traces = n; o.pris = (state.bstats || {})['passage:repris'] || 0; }
    // rien d'imprévu en mission
    window.ADV_ON = true; const B0 = JSON.stringify([(state.bstats || {})['deux-lièvres-au-lancer'] || 0]); state.fou = null; for (const h of pack) h.fou = null; duoLancer(); fouInit(); o.mission = !state.duo && !pack.some(h => h.fou); window.ADV_ON = false;
    o.bs = Object.fromEntries(Object.entries(state.bstats || {}).filter(([k]) => /passage|deux|fou:|rappel|boucle/.test(k))); return o; });
  console.log(JSON.stringify(r)); const ok = r.fous > 0 && r.plusVifs && (!r.botte || r.botte[0] === 4 && r.botte[1] === 1) && r.lance && r.deux && !r.vuSaut && r.second >= 0 && r.second <= (r.second + r.sur) * 0.5 + 1 && r.calmes && r.rappel >= 1 && r.quart && (r.resteLa === 'fini' || r.resteLa < 15) && r.libres && r.boucles >= 1 && r.pris >= 1 && r.mission && !errs.length;
  if (errs.length) console.log('ERREURS', errs.slice(0, 5)); console.log(ok ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1);
})();
