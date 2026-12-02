// Aux abois, combien de fois reste-t-on bloqué ? 40 abois au hasard dans le pays du sanglier (au bois, aux fourrés) ; à 8 m de l'animal, on avance (W) 2 s.
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'FORET_SANGLIER', seed: 5, animal: 'SANGLIER', level: 'INTERMEDIAIRE', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  if (process.env.APPUI_P) await p.evaluate(() => { window.APPUI_P = true; });
  console.log(await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30 * 3; i++) simStep(1 / 30); window.NO_HALLALI_SCENE = true;
    const a = animalGroup.position, c = camera.position, res = []; let n = 0, stuck = 0, slow = 0, tot = 0, served = 0;
    for (let k = 0; k < 4000 && n < 40; k++) { const x = (Math.random() - 0.5) * 2 * (CONFIG.pathLimit - 200), z = (Math.random() - 0.5) * 2 * (CONFIG.pathLimit - 200), t = getTerrainData(x, z);
      if (t.water || !(t.wood || t.cover > 0.4) || isBlocked(x, z, 0.3, false)) continue;
      n++; if (state.inAbois) exitAbois(false); a.set(x, groundHeight(x, z), z); animalGroup.visible = true; state.hasLaunched = true; state.animalState = 'TIRED'; state.enduAnim = 10;
      if (!isMounted()) remount(); const an = Math.random() * 6.283; c.x = x + Math.cos(an) * 8; c.z = z + Math.sin(an) * 8; c.y = playerEyeY(c.x, c.z);
      startAbois(); if (window.APPUI_P) toggleMount(); state.enduAnim = 10; c.x = x + Math.cos(an) * 8; c.z = z + Math.sin(an) * 8; const c0 = c.clone(); keys.w = true;
      for (let i = 0; i < 60 && state.inAbois; i++) { state.aboisPhase = 'HOLD'; updateAboisMechanic(1 / 30); } keys.w = false;
      const dd = c.distanceTo(c0), r = Math.hypot(c.x - x, c.z - z); tot++; if (dd < 0.3) stuck++; else if (r > 4) slow++; }
    if (state.inAbois) exitAbois(false);
    return `${window.APPUI_P ? "(P pressé aux abois) " : ""}${tot} abois au bois ou au fourré : bloqué net ${stuck}, n'arrive pas à 4 m en 2 s ${slow} ; à cheval : ${isMounted()}`; }));
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
