const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('SANGLIER'), seed: 21, animal: 'SANGLIER', level: 'EXPERT', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => { state.isPaused = true; let t = 0;
    while (t < 400 && !state.hasLaunched) { if (isMounted()) state.autoRide = true; simStep(1 / 15); t += 1 / 15; }
    for (let i = 0; i < 15 * 30; i++) { if (isMounted()) state.autoRide = true; simStep(1 / 15); }
    // le change : un congénère (une laie, un ragot…) part, et quelques chiens le prennent
    const c = camera.position, w = wildlife.filter(w => w.same && w.key === 'SANGLIER').sort((u, v) => u.mesh.position.distanceTo(c) - v.mesh.position.distanceTo(c))[0];
    if (!w) return { err: 'pas de congénère' };
    flushWild(w, w.mesh.position.x + 5, w.mesh.position.z + 5); for (let i = 0; i < 15 * 12; i++) simStep(1 / 15);
    const dogs = pack.filter(h => h.mode !== 'CAMION').slice(0, 6); const i0 = Math.max(0, w.log.length - 40);
    for (const h of dogs) { const pt = w.log[i0]; h.mesh.position.set(pt.x, h.mesh.position.y, pt.z); startVoie(h, i0, w, false, true); }
    for (let i = 0; i < 15 * 3; i++) simStep(1 / 15);
    const h = dogs.find(h => h.prey === w) || dogs[0];
    camera.position.x = h.mesh.position.x + 4; camera.position.z = h.mesh.position.z + 3;
    const out = { launched: state.hasLaunched, change: w.profile && w.profile.cls, hunted: state.profile && state.profile.cls, onChange: dogs.filter(d => d.prey === w).length, mounted: isMounted() };
    huntLoupe(); out.open = !!state.loupe; out.desc = document.getElementById('loupe-desc').innerText; return out; });
  console.log(JSON.stringify(r, null, 1));
  await p.waitForTimeout(400); await p.screenshot({ path: CAPT + 'apercu_v879_pied.png' });
  console.log('errors', errs.slice(0, 3)); await b.close();
})();
