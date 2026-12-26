// (v10.11) « Quand je monte sur le cheval en chasse, le cheval s'enfonce dans le sol. » En plusieurs endroits d'altitude différente : on descend, on remonte, on part au pas, au trot, au galop ;
// à chaque image, la hauteur du sabot le plus bas au-dessus du sol (os toes_end), pour le cheval de la scène et celui de l'avatar. Puis : on monte alors qu'on écoutait à genoux au terrier.
// Avant : le cheval qu'on quitte prenait l'altitude du premier endroit où on l'avait posé (jusqu'à 16 m sous terre), et l'accroupissement s'appliquait au cheval (1,08 m).
// Usage : node tests/cheval_sol.js   (FILE=… une autre version, MAP=… une autre carte)
const { chromium } = require('playwright'); const path = require('path'), FILE = process.env.FILE || path.resolve(__dirname, '..', 'simulateur_venerie_pro.html');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 320, height: 200 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + FILE, { timeout: 240000 }); await p.evaluate(m => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: m, seed: 11, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'CHEVAL', autostart: true, season: 'AUTOMNE' })), process.env.MAP || 'PLAINE_VALLONS');
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 240000 });
  await p.evaluate(() => { renderer.render = () => {}; window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 240000 });
  const r = await p.evaluate(() => { state.isPaused = true; VIEW.tp = true; let T = performance.now(); performance.now = () => T; const R = {}, v = new THREE.Vector3(), c = camera.position;
    const toes = g => { if (!g._t) { g._t = []; g.traverse(o => { if (o.isBone && /^toes_end_[lr]_0/.test(o.name)) g._t.push(o); }); } g.updateMatrixWorld(true); let mn = 9; for (const h of g._t) { h.getWorldPosition(v); mn = Math.min(mn, v.y - groundHeight(v.x, v.z)); } return mn; };
    const add = (k, d) => { const q = R[k] || (R[k] = { n: 0, mn: 9, mx: -9 }); q.n++; q.mn = Math.min(q.mn, d); q.mx = Math.max(q.mx, d); };
    const step = k => { T += 33; simStep(1 / 30); renderWorld(); if (!k || state.jumpT > 0 || state.fallAnim) return; if (parkedHorse.visible) add(k + ', à terre', toes(parkedHorse)); if (VIEW.g && VIEW.g.visible && VIEW.horseG.visible) add(k + ', monté', toes(VIEW.horseG)); };
    const sl = (x, z) => Math.hypot(groundHeight(x + 1, z) - groundHeight(x - 1, z), groundHeight(x, z + 1) - groundHeight(x, z - 1)) / 2; let manque = 0;
    for (let s = 0; s < 8; s++) { let P = null; for (let t = 0; t < 4000 && !P; t++) { const x = (Math.random() - 0.5) * 2000, z = (Math.random() - 0.5) * 2000, q = sl(x, z); if (q < 0.5 && (s % 2 === 0 || q > 0.15) && !getTerrainData(x, z).water && !isBlocked(x, z, 2, true)) P = { x, z }; } if (!P) continue;
      state.jumpT = 0; state.fallAnim = null; c.x = P.x; c.z = P.z; streamWorld(true); state.spd = 0; state.gait = 0; camera.rotation.y = state.hd = Math.random() * 6.28; for (let i = 0; i < 20; i++) step();
      if (!isMounted()) { manque++; continue; }
      toggleMount(); for (let i = 0; i < 200 && (state.mountAnim || state.wantDown); i++) step('1 descente'); for (let i = 0; i < 20; i++) step('2 arrêt');
      toggleMount(); for (let i = 0; i < 300 && state.mountAnim; i++) step('3 montée'); if (!isMounted()) { manque++; continue; } for (let i = 0; i < 20; i++) step('4 en selle');
      for (const g of [1, 2, 3]) { keys.w = true; for (let i = 0; i < 40 && isMounted() && !state.fallAnim; i++) { state.gait = g; step(['', '5 pas', '6 trot', '7 galop'][g]); } } keys.w = false; state.gait = 0; state.spd = 0; }
    // à genoux au terrier, on remonte
    let oreille = null; if (isMounted()) { for (let i = 0; i < 30; i++) step(); toggleMount(); for (let i = 0; i < 200 && (state.mountAnim || state.wantDown); i++) step(); state.earK = 1; state.terreY = 1.08; state.terre = null; toggleMount(); for (let i = 0; i < 300 && state.mountAnim; i++) { state.earK = 1; state.terreY = 1.08; step(); }
      state.earK = 1; state.terreY = 1.08; state.bendY = 0.3; simStep(1 / 30); oreille = isMounted() ? c.y - groundHeight(c.x, c.z) - CONFIG.horse.eye : null; state.earK = state.terreY = state.bendY = 0; }
    return { R, manque, oreille }; });
  let pire = 9; for (const k of Object.keys(r.R).sort()) { const q = r.R[k]; pire = Math.min(pire, q.mn); console.log(k.padEnd(22), 'images', q.n, 'sabot le plus bas : de', q.mn.toFixed(2), 'à', q.mx.toFixed(2), 'm'); } console.log('en selle après l\'écoute à genoux, écart de hauteur :', r.oreille == null ? 'non mesuré' : r.oreille.toFixed(2) + ' m');
  const ko = []; if (pire < -0.08) ko.push('un sabot entre de plus de 8 cm dans le sol'); for (const k in r.R) if (/^[1-4]/.test(k) && r.R[k].mx > 0.12) ko.push(k + ' : le cheval flotte'); if (r.manque > 2) ko.push('trop de montées manquées'); if (r.oreille == null || Math.abs(r.oreille) > 0.1) ko.push("l'accroupissement baisse le cheval"); if (errs.length) ko.push('erreurs : ' + errs.slice(0, 3).join(' | '));
  console.log(ko.length ? 'ÉCHEC : ' + ko.join(' ; ') : 'OK'); await b.close(); process.exit(ko.length ? 1 : 0); })();
