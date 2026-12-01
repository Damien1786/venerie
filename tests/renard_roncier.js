// Le renard au roncier : combien de tours, combien de temps ; passe-t-il de fourré en fourré ? Usage : node tests/renard_roncier.js (SEED=…, DUREE=600)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', SEED = +(process.env.SEED || 4), DUREE = +(process.env.DUREE || 600);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((S) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'FOURRES', seed: S, animal: 'RENARD', level: 'INTERMEDIAIRE', autostart: true })), SEED);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log(await p.evaluate((D) => { state.isPaused = true; window.NO_PRISE = true; window.NO_HALLALI_SCENE = true; for (let i = 0; i < 30 * 5; i++) simStep(1 / 30);
    const a = animalGroup.position; const h0 = pack.filter(h => !['CAMION', 'REPOS'].includes(h.mode)); for (const h of h0.slice(0, 12)) { h.mesh.visible = true; h.mesh.position.set(a.x + (Math.random() - 0.5) * 8, 0, a.z + (Math.random() - 0.5) * 8); }
    launchAnimal(true); state.enduAnim = Math.max(state.enduAnim, 80);
    const ev = []; let prev = null, t0 = 0;
    for (let s = 0; s < D * 2; s++) { for (let i = 0; i < 15; i++) simStep(1 / 30); const R = state.ronde;
      if (R && !prev) { t0 = state.elapsed; ev.push(`${Math.round(state.elapsed)} s : il tourne (r = ${Math.round(R.r)} m, prévu ${Math.round(R.until - state.elapsed)} s)`); }
      if (!R && prev) ev.push(`${Math.round(state.elapsed)} s : il sort après ${Math.round(state.elapsed - t0)} s${state.foxNext ? ' → vers un autre fourré à ' + Math.round(Math.hypot(state.foxNext.x - a.x, state.foxNext.z - a.z)) + ' m' : state.parti ? ' → il prend son parti' : ''}`);
      prev = R; if (state.animalState === 'TERRE' || !state.gameStarted) { ev.push(`${Math.round(state.elapsed)} s : ${state.animalState}`); break; } }
    return ev.join('\n') + `\nendurance ${Math.round(state.enduAnim)}`; }, DUREE));
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
