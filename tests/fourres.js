// (v9.95) Les fourrés : impénétrables à cheval, opaques, presque rien à voir dedans à pied.
//  - à cheval, galop droit sur un fourré : on s'arrête au bord (aucune case de fourré foulée) ; le pilotage (I) le contourne ;
//  - à pied, on y entre (au pas, les ronces freinent) ; la brume s'y épaissit (portée de vue de quelques mètres) ;
//  - un cavalier au milieu d'un fourré (retombé d'un saut) peut en sortir ;
//  - captures : le fourré vu de la lisière à cheval (opaque), et dedans à pied.
// Usage : node tests/fourres.js   (MAP=FORET_SANGLIER, FILE=… pour une autre copie du jeu)   captures : captures/fourre_*.png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const RACINE = path.resolve(__dirname, '..'), JEU = 'file://' + RACINE + '/' + (process.env.FILE || 'simulateur_venerie_pro.html'), CAPT = RACINE + '/captures/', MAP = process.env.MAP || 'FORET_SANGLIER';
fs.mkdirSync(CAPT, { recursive: true });
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  const t0 = Date.now();
  await p.goto(JEU, { timeout: 240000 });
  await p.evaluate(M => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 5, animal: 'SANGLIER', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true, season: 'AUTOMNE' })), MAP);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const charge = Math.round((Date.now() - t0) / 1000);
  const r = await p.evaluate(() => {
    state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30); state.animalState = 'HIDE';
    const F = T_.FOURRE.id, isF = (x, z) => landMap[cellIdx(x, z)] === F, L = CONFIG.mapLimit - 200, c = camera.position, out = {};
    // une lisière : 40 m de sol franc (futaie, prairie), puis au moins 25 m de fourré, tout droit
    let S = null;
    for (let n = 0; n < 300000 && !S; n++) { const x = (Math.random() * 2 - 1) * L, z = (Math.random() * 2 - 1) * L; if (!isF(x, z)) continue;
      const a = Math.random() * 6.283, dx = Math.sin(a), dz = Math.cos(a); let ok = true;
      for (let s = 0; s <= 25 && ok; s += 1) if (!isF(x + dx * s, z + dz * s)) ok = false;
      let e = 0; for (; e < 30 && isF(x - dx * e, z - dz * e); e += 0.5); if (e >= 30) ok = false;
      const ex = x - dx * e, ez = z - dz * e;
      for (let s = 1.5; s <= 40 && ok; s += 1.5) { const qx = ex - dx * s, qz = ez - dz * s, t = getTerrainData(qx, qz); if (isF(qx, qz) || t.water || jumpKindAt(qx, qz) || isBlocked(qx, qz, 1.2, true, false, true) || t.horse < 0.7) ok = false; }
      if (ok) S = { ex, ez, dx, dz }; }
    if (!S) return { err: 'pas de lisière de fourré' };
    // 1. à cheval, au galop sur le fourré
    const ride = (mounted, secs) => { if (mounted) { if (!isMounted()) remount(); } else if (isMounted()) dismount();
      c.x = S.ex - S.dx * 35; c.z = S.ez - S.dz * 35; camera.rotation.set(0, Math.atan2(-S.dx, -S.dz), 0); state.hd = camera.rotation.y; state.autoRide = false; state.spd = 0; state.gait = 3;
      let inF = 0, maxIn = -99; for (let i = 0; i < 30 * secs; i++) { keys.w = true; keys.shift = false; camera.rotation.y = Math.atan2(-S.dx, -S.dz); simStep(1 / 30);
        if (isF(c.x, c.z)) inF++; maxIn = Math.max(maxIn, (c.x - S.ex) * S.dx + (c.z - S.ez) * S.dz); }
      keys.w = false; return { casesFourre: inF, enfoncement: +maxIn.toFixed(1) }; };
    out.cheval = ride(true, 9);
    out.pied = ride(false, 25);
    // la brume dedans, à pied
    for (let i = 0; i < 60; i++) simStep(1 / 30); out.brume = +scene.fog.density.toFixed(3); out.vue95 = +(Math.sqrt(-Math.log(0.05)) / scene.fog.density).toFixed(1);   // à cette distance, il reste 5 % de l'image
    // 3. remis en selle au milieu du fourré : il en sort
    const mx = S.ex + S.dx * 12, mz = S.ez + S.dz * 12; remount(); c.x = mx; c.z = mz; state.spd = 0; state.gait = 1; camera.rotation.set(0, Math.atan2(S.dx, S.dz), 0);
    for (let i = 0; i < 30 * 40 && isF(c.x, c.z); i++) { keys.w = true; camera.rotation.y = Math.atan2(S.dx, S.dz); simStep(1 / 30); } keys.w = false;
    out.sortieEnSelle = !isF(c.x, c.z);
    window._S = S; return out;
  });
  console.log('chargement', charge, 's'); console.log(JSON.stringify(r));
  if (!r.err) {
    const shot = async (nom, mounted, d, h) => { await p.evaluate(([mounted, d, h]) => { const S = _S, c = camera.position; if (mounted) { if (!isMounted()) remount(); } else if (isMounted()) dismount();
        c.x = S.ex + S.dx * d; c.z = S.ez + S.dz * d; c.y = groundHeight(c.x, c.z) + h; camera.rotation.set(0, Math.atan2(-S.dx, -S.dz), 0); state.hd = camera.rotation.y; state.spd = 0; keys.w = false;
        state.isPaused = true; for (let i = 0; i < 90; i++) simStep(1 / 30); c.y = groundHeight(c.x, c.z) + h; streamWorld && streamWorld(true); renderer.render(scene, camera); }, [mounted, d, h]);
      await p.waitForTimeout(400); await p.evaluate(() => renderer.render(scene, camera)); await p.screenshot({ path: CAPT + 'fourre_' + nom + '.png' }); };
    await shot('lisiere_cheval', true, -6, 2.55); await shot('dedans_pied', false, 8, 1.6);
  }
  let bad = !!r.err;
  if (!bad) { if (r.cheval.casesFourre > 3) { bad = true; console.log('✘ à cheval, on entre dans le fourré'); }
    if (!(r.pied.enfoncement > 5)) { bad = true; console.log("✘ à pied, on n'entre pas dans le fourré"); }
    if (!(r.vue95 < 15)) { bad = true; console.log('✘ dedans, on voit trop loin'); }
    if (!r.sortieEnSelle) { bad = true; console.log('✘ en selle au milieu du fourré, on reste coincé'); } }
  console.log('erreurs', errs.slice(0, 3)); console.log(bad || errs.length ? 'ÉCHEC' : 'OK'); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
