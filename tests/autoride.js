const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
const animal = process.argv[2] || 'CHEVREUIL', seed = +(process.argv[3] || 12345), dur = +(process.argv[4] || 600);
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message + ' @ ' + (e.stack||'').split('\n').slice(1,3).join(' ')));
  await page.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await page.waitForTimeout(200);
  await page.evaluate(([a, M, sd]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M || pickMapFor(a), seed: sd, animal: a, level: 'INTERMEDIAIRE', autostart: true })), [animal, process.env.MAP, seed]);
  await page.reload({ timeout: 240000 }); await page.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
  await page.evaluate(() => startGame());
  await page.waitForFunction(() => state.gameStarted, null, { timeout: 300000 }).catch(() => {});
  const out = await page.evaluate((dur) => {
    state.isPaused = true; document.getElementById('pause-screen').style.display = 'none';
    Math.random = (() => { let s = 99; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    let t = 0, ms = 0, mx = 0, n = 0, dsum = 0, dn = 0, low = 0, road = 0, rideT = 0, spd = 0, jumps = [], wasJ = false, preV = 0, falls = 0, slow = 0;
    const lead = () => pack.filter(h => onTrueVoie(h)).sort((a, b) => b.idx - a.idx)[0];
    while (state.gameStarted && t < dur) {
      const c = camera.position; keys.w = keys.s = keys.a = keys.d = keys.shift = false;
      if (!isMounted() && parkedHorse.visible && !state.fallAnim) { c.x = parkedHorse.position.x + 1; c.z = parkedHorse.position.z + 1; toggleMount(); falls++; }
      if (isMounted() && !state.inAbois) state.autoRide = true;
      const t0 = performance.now(); simStep(1/30); const dd = performance.now() - t0; ms += dd; mx = Math.max(mx, dd); n++;
      t += 1/30;
      const L = lead();
      if (isMounted() && state.autoRide && state.hasLaunched && L) {
        rideT += 1/30; const d = Math.hypot(L.mesh.position.x - c.x, L.mesh.position.z - c.z); dsum += d; dn++;
        const tr = getTerrainData(c.x, c.z); if (tr.horse < 0.6 && !tr.water) low += 1/30; if (isRoadAt(c.x, c.z) || tr.key === 'CHEMIN' || tr.key === 'GOUDRON') road += 1/30;
        spd += state.playerSpeed / 30; if (d > 40 && state.playerSpeed < 3) slow += 1/30;
      }
      const j = state.jumpT > 0; if (j && !wasJ) preV = state.playerSpeed; if (!j && wasJ) jumps.push({ pre: preV, t }); wasJ = j;
      for (const J of jumps) if (J.post == null && t - J.t > 1.0) J.post = state.playerSpeed;
    }
    const jr = jumps.filter(J => J.post != null && J.pre > 0); 
    return { t: Math.round(t), launched: state.hasLaunched, rideT: Math.round(rideT), meanDist: dn ? Math.round(dsum / dn) : null, lowPct: rideT ? Math.round(100 * low / rideT) : 0, roadPct: rideT ? Math.round(100 * road / rideT) : 0,
      meanSpd: rideT ? +(spd / rideT).toFixed(2) : 0, slowS: Math.round(slow), jumps: jr.length, jumpKeep: jr.length ? +(jr.reduce((s, J) => s + J.post / J.pre, 0) / jr.length).toFixed(2) : null, remount: falls, ms: +(ms / n).toFixed(2), mx: Math.round(mx) };
  }, dur);
  console.log(process.env.FILE || 'new', animal, seed, JSON.stringify(out), errors.slice(0, 3));
  await browser.close();
})();
