// (v10.71) Au lièvre : prendre le lièvre frais pendant un défaut (touche W). On force un défaut et un lièvre frais, et l'on vérifie :
//  1. tant que des chiens tiennent la bonne voie, la touche refuse ; en défaut sans lièvre en vue, aussi ;
//  2. en défaut, le lièvre vu (ou mené) est proposé ; W échange les rôles : place, voie, caractère, fatigue ; les chiens qui le menaient sont sur la bonne voie ;
//  3. les distances de la voie neuve croissent jusqu'à lui et la voie est chaude ; l'ancien garde la sienne et sa fatigue ;
//  4. la chasse continue (le lièvre court, la meute le mène, aucune erreur) ; plus tard, l'ancien peut être repris, avec sa fatigue ;
//  5. rien de tout cela en mission ; le récit, le jugement et la carte du soir en parlent.
// Usage : node tests/lievre_frais.js (SEED=5, HASARD=777 ; FILE= une autre version)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 500 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.addInitScript(R => { let a = R; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, +process.env.HASARD || 777);
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(S => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'BOCAGE', seed: S, animal: 'LIEVRE', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })), +process.env.SEED || 5);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { Object.assign(window, { NO_FILM: true, NO_PERDU: true, FORCE_FOU: 0, FORCE_DUO: 0, FORCE_ETRANGER: false }); renderer.render = () => {}; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => {
    const o = {}, c = camera.position, step = s => { for (let i = 0; i < s * 30; i++) { state.isPaused = false; simStep(1 / 30); state.timeRemaining = Math.max(state.timeRemaining, 3000); } };
    const W = () => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', key: 'w', bubbles: true }));
    const mene = () => { const top = mainLog.length - 15; for (const h of pack) if (['QUETE', 'DEFAUT', 'RALLIE', 'VOIE'].includes(h.mode)) { const q = mainLog[Math.max(0, top - 4)]; h.mesh.position.set(q.x + Math.random(), groundHeight(q.x, q.z), q.z); startVoie(h, Math.max(0, top - 4), null, false, true); } };
    const perdue = () => { for (let k = 0; k < 30; k++) { pack.forEach((h, i) => { h.prey = null; h.mode = 'RALLIE'; h.rallyTo = null; h.mesh.position.set(c.x + 4 + i % 4, groundHeight(c.x, c.z), c.z + i); }); step(0.5); } };   // quinze secondes sans un chien sur la voie
    // un défaut : la meute dispersée, loin des deux voies ; un lièvre frais part près du piqueux, mené ou non par quelques chiens
    const defaut = n => { const a = animalGroup.position, w = wildlife.filter(w => w.key === 'LIEVRE' && w.same && !w.ancien && !w.nuit).sort((u, v) => v.mesh.position.distanceTo(a) - u.mesh.position.distanceTo(a))[0];
      const q = w.mesh.position; c.set(q.x + 130, groundHeight(q.x + 130, q.z) + 1.7, q.z); perdue(); c.set(q.x + 30, groundHeight(q.x + 30, q.z) + 1.7, q.z); w.mode = 'REST'; flushWild(w, q.x + 10, q.z); step(4);
      let k = 0; for (const h of pack) { h.mode = 'RALLIE'; h.rallyTo = null; h.mesh.position.set(c.x + 6 + k % 4, groundHeight(c.x, c.z), c.z + k); if (k++ < n) startVoie(h, w.log.length - 3, w, false, true); if (k <= n) h.chgRefusAt = null; } return w; };
    o.touche = fraisTouche(); let dit = []; const sb = showBanner; window.showBanner = showBanner = (t, s) => { dit.push(t); sb(t, s); }; const sa = showAlert; window.showAlert = showAlert = t => { dit.push(t); sa(t); };
    { const a = animalGroup.position; pack.forEach((h, i) => { h.mesh.position.set(a.x + 14 + i % 5 * 2, 0, a.z + 10 + i * 1.5); h.mode = 'QUETE'; h.prey = null; h.anchor = null; }); c.set(a.x + 40, groundHeight(a.x + 40, a.z + 40) + 1.7, a.z + 40); launchAnimal(true); }
    for (let k = 0; k < 8; k++) { mene(); step(5); } state.enduAnim = 52; mene(); step(0.1); const P0 = state.profile; W(); o.refusMenee = state.profile === P0 && dit.some(t => /TIENNENT VOTRE LIÈVRE/.test(t));
    const nH = wildlife.length, w = (dit.length = 0, defaut(4)); step(1); o.def = [fraisPossible(), +(state.chT.def || 0).toFixed(0), w.mode, w.log.length, Math.round(w.mesh.position.distanceTo(c)), pack.filter(h => onTrueVoie(h)).length, state.animalState]; o.propose = fraisCherche() === w && dit.some(t => /lièvre frais/i.test(t));
    const A = animalGroup.position.clone(), B = w.mesh.position.clone(), PW = w.profile, sur = pack.filter(h => h.prey === w && h.mode === 'VOIE').length, l0 = w.log.length, km0 = state.hareDist, e0 = state.enduAnim; W(); if (!w.endu) { o.rate = dit.slice(-4); return o; }
    const a = animalGroup.position; o.sur = sur; o.echange = a.distanceTo(B) < 2 && w.mesh.position.distanceTo(A) < 2 && state.profile === PW && w.profile === P0 && wildlife.length === nH;
    o.voie = mainLog.length === l0 && mainLog.every((q, i) => !i || q.dist >= mainLog[i - 1].dist) && Math.abs(mainLog[l0 - 1].dist - state.hareDist) < 1 && state.hareDist === km0; o.chaude = +trailQuality(mainLog[l0 - 1]).toFixed(2); o.fuite = [state.launchIdx, l0];
    o.chiens = pack.filter(h => h.mode === 'VOIE' && !h.prey).length; o.aucunSurAncien = !pack.some(h => h.prey === w); o.fond = [Math.round(e0), Math.round(state.enduAnim), Math.round(w.endu.e)]; o.corps = [animalGroup.children.length, w.mesh.children.length, animObj.mesh === animalGroup.children[0], w.anim.mesh === w.mesh.children[0]];
    const p0 = a.clone(); let plus = 0, prev = a.clone(), saut = 0; for (let k = 0; k < 30; k++) { if (k === 5) callPack(); step(1); saut = Math.max(saut, a.distanceTo(prev)); prev.copy(a); plus = Math.max(plus, pack.filter(h => h.mode === 'VOIE' && !h.prey).length); }
    o.court = Math.round(a.distanceTo(p0)); o.saut = Math.round(saut); o.menent = plus; o.etat = state.animalState; o.fini = !state.gameStarted;
    // plus tard, l'ancien est revu : on peut le reprendre, avec sa fatigue
    { const q = w.mesh.position; c.set(q.x + 130, groundHeight(q.x + 130, q.z) + 1.7, q.z); perdue(); c.set(q.x + 30, groundHeight(q.x + 30, q.z) + 1.7, q.z); w.mode = 'REST'; flushWild(w, q.x + 10, q.z); step(4); } state.fraisT = 0; W(); o.repris = state.profile === P0 && Math.round(state.enduAnim); mene(); step(20); o.apres = state.gameStarted && pack.filter(h => h.mode === 'VOIE' && !h.prey).length;
    const w3 = defaut(0); window.ADV_ON = true; const P3 = state.profile; W(); o.mission = state.profile === P3 && !fraisCherche(); window.ADV_ON = false;
    o.chron = (state.chron || []).filter(e => e.k === 'frais').map(e => e.txt); o.anciens = (state.anciens || []).map(x => [x.pts.length, x.e]);
    const nom = [...document.querySelectorAll('*')].length; let H = ''; try { H = huntStoryHTML(); const d = document.createElement('div'); d.innerHTML = H; document.body.appendChild(d); drawHuntStory(); } catch (e) { o.soir = e.message; } o.jugement = (H.match(/vous avez laissé un lièvre[^<]*/g) || []).length; return o; });
  console.log(JSON.stringify(r)); const ok = r.touche === 'W' && r.refusMenee && r.propose && r.echange && r.voie && r.chaude > 0.2 && r.chiens >= r.sur && r.aucunSurAncien && r.fond[1] > 80 && r.fond[2] === r.fond[0] && r.corps.join() === '1,1,true,true' && r.court > 60 && r.saut < 30 && r.menent >= 4 && !r.fini && r.repris !== false && r.repris < 75 && r.apres >= 4 && r.mission && r.chron.length === 2 && r.anciens.length === 2 && r.jugement === 2 && !r.soir && !errs.length;
  if (errs.length) console.log('ERREURS', errs.slice(0, 5)); console.log(ok ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1);
})();
