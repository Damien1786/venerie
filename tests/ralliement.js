// (v10.85) Le ralliement (R) se fait sur la tête : les chiens de tête gardent leur voie, ceux de derrière les rejoignent.
//  A. cinq chiens en tête sur la bonne voie, quatre loin derrière, le reste éparpillé : R — la tête garde la voie, les autres rallient le chien le plus avant ;
//  B. la même chose à l'instant où la tête vient de lever le nez (un défaut de 3 s) ;
//  C. la même chose juste après un relancé (le point de lancer vient d'avancer devant les chiens) ;
//  D. des chiens arrêtés au change par un suiveur : il les renvoie de lui-même à la tête.
// Usage : node tests/ralliement.js [ANIMAL] (SEED=8 ; NIVEAU=EXPERT ; FILE= une autre version)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', AN = process.argv[2] || 'LIEVRE';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 400 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(R => { let a = R; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, +process.env.HASARD || 777);
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 });
  await p.evaluate(([A, S, L]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: mapsFor(A)[0], seed: S, animal: A, level: L, hareMount: 'CHEVAL', autostart: true })), [AN, +process.env.SEED || 8, process.env.NIVEAU || 'EXPERT']);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 240000 });
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; window.NO_FILM = window.NO_HALLALI_SCENE = window.NO_PERDU = true; startGame(); }); await p.waitForFunction(() => state.gameStarted && !START_BUSY, null, { timeout: 240000 });
  const r = await p.evaluate(() => {
    renderer.render = () => {}; const out = {}, al = []; const sa = window.showAlert; window.showAlert = function (t) { al.push(String(t)); return sa.apply(this, arguments); };
    const step = s => { for (let i = 0; i < s * 30; i++) { if (isMounted()) state.autoRide = true; state.isPaused = false; simStep(1 / 30); state.timeRemaining = 3000; state.enduAnim = Math.max(state.enduAnim, 60); } };
    step(3); { const a = animalGroup.position, c = camera.position; c.x = a.x + 12; c.z = a.z; pack.forEach((h, i) => { if (!['CAMION', 'REPOS'].includes(h.mode)) { h.mode = 'QUETE'; h.mesh.position.set(a.x + 6 + i % 4, groundHeight(a.x, a.z), a.z + (i >> 2)); } }); } for (let k = 0; k < 120 && !state.hasLaunched; k++) step(1); if (!state.hasLaunched) launchAnimal(true); if (!state.hasLaunched) return { pasLance: true };
    const tete = () => pack.filter(h => onTrueVoie(h) && h.dir > 0).reduce((a, h) => !a || h.idx > a.idx ? h : a, null);
    const place = () => { for (let k = 0; k < 60 && pack.filter(h => onTrueVoie(h) && h.dir > 0).length < 6; k++) step(5);
      const T = tete(); if (!T) return null; const A = pack.filter(h => !['CAMION', 'REPOS', 'PERDU'].includes(h.mode)), log = mainLog, at = (h, i) => { i = Math.max(1, Math.min(log.length - 1, i)); h.mesh.position.set(log[i].x + Math.random() * 3, groundHeight(log[i].x, log[i].z), log[i].z + Math.random() * 3); startVoie(h, i, null, false, true); };
      const I = Math.min(T.idx, log.length - 3), F = [T, ...A.filter(h => h !== T)]; F.forEach((h, i) => { h.prey = null; h.holder = null; if (i < 5) at(h, I - i); else if (i < 9) at(h, Math.max(1, I - 170 - i * 4)); else { at(h, I - 60); h.mode = 'QUETE'; h.mesh.position.x += 130 + i * 8; h.retargetTimer = 0; } });
      const c = camera.position, q = log[Math.max(1, I - 200)]; c.x = q.x; c.z = q.z; state.autoRide = false; return F; };
    const essai = (nom, prep) => { const F = place(); if (!F) { out[nom] = 'pas de tête'; return; } prep && prep(F); al.length = 0; callPack();
      const lache = F.slice(0, 5).filter(h => h.mode === 'RALLIE' && !h.toRep).length, versTete = F.slice(5).filter(h => h.mode === 'RALLIE' && (h.rallyTo || h.toRep)).length, versMoi = F.slice(5).filter(h => h.mode === 'RALLIE' && !h.rallyTo && !h.toRep).length, dit = al[al.length - 1];
      const disp = () => { const T = F[0].mesh.position; return F.map(h => h.mesh.position.distanceTo(T)).sort((a, b) => a - b)[Math.floor(F.length * 0.8)].toFixed(0); }, d0 = disp(); step(25);
      out[nom] = { teteQuiLache: lache, versLaTete: versTete, versMoi, dispersion: d0 + ' → ' + disp() + ' m', dit }; };
    essai('A. tête sur la voie');
    essai('B. la tête vient de lever le nez', F => { for (const h of F) if (h.mode === 'VOIE') { toDefaut(h); h.defautTimer = 3; } });
    essai('C. juste après un relancé', () => { state.launchIdx = mainLog.length - 1; });
    { const F = place(), f = followers[0]; if (F && f && typeof stopperTick === 'function') { f.mode = 'TIENT'; f.tienT = state.elapsed; for (const h of F.slice(9)) { h.mode = 'ARRETE'; h.holder = f; h.arreteT = state.elapsed; } const n = F.length - 9; step(22); out['D. arrêtés par un suiveur'] = { arretes: n, encoreTenus: F.slice(9).filter(h => h.mode === 'ARRETE').length }; } }
    return out; });
  const ok = r['A. tête sur la voie'] && !r['A. tête sur la voie'].teteQuiLache && !r['B. la tête vient de lever le nez'].teteQuiLache && !r['C. juste après un relancé'].teteQuiLache;
  console.log(JSON.stringify(r, null, 1)); console.log(ok ? 'OK' : 'ÉCHEC : la tête lâche sa voie', errs.slice(0, 3)); await b.close(); })().catch(e => { console.log('KO', e.message); process.exit(1); });
