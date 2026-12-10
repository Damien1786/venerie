// (v9.53) À cheval, on ne traverse pas les bâtiments : le piqueux poussé droit sur un mur au galop (et au pas, et en lacets),
// sous tous les angles, sur N bâtiments (N=30 par défaut). On compte les pas où le cavalier ou la tête du cheval (1,2 m devant) est dans un mur.
// Usage : node tests/cheval_batiments.js (FILE= une autre version pour comparer) ; pays de boqueteaux (le bocage n'est pas un pays à chevreuil)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/'; const N = +process.env.N || 30;
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 560 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'BOQUETEAUX', seed: 5, animal: 'CHEVREUIL', level: 'INTERMEDIAIRE', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  await p.waitForFunction(() => !state.phase, null, { timeout: 120000 }).catch(() => {}); await p.evaluate(() => { state.phase = null; });
  const r = await p.evaluate((N) => {
    if (!isMounted() && typeof toggleMount === 'function') toggleMount();
    const c = camera.position, out = { cas: 0, pas: 0, dansMur: 0, teteDansMur: 0, exemples: [], parAllure: {} };
    const L = bldCols().filter(B => B.w > 4 && B.d > 4 && Math.abs(B.x) < HALF - 80 && Math.abs(B.z) < HALF - 80);
    for (let k = 0; k < N && L.length; k++) {
      const B = L[(k * 7919) % L.length], gait = [3, 3, 1, 2][k % 4], mode = k % 5 === 4 ? 'lacets' : 'droit';
      let ok = false, x0, z0;
      for (let t = 0; t < 60 && !ok; t++) { const a = Math.random() * Math.PI * 2, R = Math.max(B.w, B.d) / 2 + 18; x0 = B.x + Math.cos(a) * R; z0 = B.z + Math.sin(a) * R; ok = !isBlocked(x0, z0, 0.6, true); }
      if (!ok) continue;
      for (const kk in keys) keys[kk] = false; c.x = x0; c.z = z0; c.y = groundHeight(x0, z0) + 2.6; state.spd = 0; state.jumpT = 0; state.shove = null;
      state.hd = Math.atan2(-(B.x - x0), -(B.z - z0)); camera.rotation.y = state.hd; state.gait = gait; out.cas++;
      const A = out.parAllure[gait] = out.parAllure[gait] || { pas: 0, dansMur: 0 };
      for (let i = 0; i < 30 * 8; i++) {
        keys.w = true; if (mode === 'lacets') { keys.a = (i % 60) < 30; keys.d = !keys.a; } else state.hd = Math.atan2(-(B.x - c.x), -(B.z - c.z));
        camera.rotation.y = state.hd; simStep(1 / 30); state.isPaused = false; state.timeRemaining = Math.max(state.timeRemaining, 3000);
        if (!isMounted()) { if (typeof toggleMount === 'function') toggleMount(); }
        const fx = -Math.sin(camera.rotation.y), fz = -Math.cos(camera.rotation.y), inR = bldInside(c.x, c.z, 0), inH = bldInside(c.x + fx * 1.2, c.z + fz * 1.2, 0);
        out.pas++; A.pas++; if (inR) { out.dansMur++; A.dansMur++; if (out.exemples.length < 4) out.exemples.push({ k, gait, mode, i, spd: +state.spd.toFixed(1), jump: state.jumpT > 0 }); } if (inH) out.teteDansMur++;
      }
    }
    for (const kk in keys) keys[kk] = false; return out; }, N);
  console.log(JSON.stringify(r));
  console.log(r.dansMur === 0 ? 'BON : le cavalier n\'entre jamais dans un mur' : `RATÉ : ${r.dansMur} pas dans un mur sur ${r.pas}`, '| tête du cheval dans un mur :', r.teteDansMur);
  console.log('erreurs :', errs.slice(0, 4)); await b.close(); })();
