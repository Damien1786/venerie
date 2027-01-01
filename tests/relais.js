// (v10.73) Le relais n'est donné que sur ordre. Chasse lancée, chiens frais au camion :
//  1. plus de trois minutes sans rien demander : le camion n'a pas bougé, aucun chien n'est découplé ;
//  2. K : le camion se rapproche par les routes et suit la chasse, sans rien découpler, même tout près ;
//  3. K, tout près : découplés ; en combien de temps rallient-ils ?
//  4. K deux fois de suite, de loin : découplés d'où ils sont.
// Usage : [FILE=...] node tests/relais.js [niveaux=DEBUTANT] [animal=SANGLIER] [graine=77]
const { chromium } = require('playwright'); const path = require('path');
const LV = (process.argv[2] || 'DEBUTANT').split(','), AN = process.argv[3] || 'SANGLIER', SEED = +(process.argv[4] || 77);
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); let ko = 0; const ok = (n, v, d) => { if (!v) ko++; console.log((v ? 'ok  ' : 'KO  ') + n + ' : ' + d); };
  for (const lv of LV) {
    const p = await b.newPage({ viewport: { width: 1000, height: 640 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
    await p.evaluate(([l, s, an]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(an), seed: s, animal: an, level: l, hareMount: 'CHEVAL', autostart: true })), [lv, SEED, AN]);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => window.MODELS_OK || document.getElementById('map-preview'), null, { timeout: 240000 });
    await p.evaluate(() => { renderer.render = () => {}; window.NO_FILM = true; window.NO_HALLALI_SCENE = true; window._b = []; const sb = showBanner; window.showBanner = showBanner = (t, d) => { _b.push(t); sb(t, d); }; const sa = showAlert; window.showAlert = showAlert = t => { _b.push('!' + t); sa(t); }; startGame(); });
    await p.waitForFunction(() => state.gameStarted && !START_BUSY, null, { timeout: 240000 });
    const E = (f, a) => p.evaluate(f, a);
    await E(() => { window.auCam = () => pack.filter(h => h.mode === 'CAMION').length;
      window.pas = (s, f) => { for (let i = 0; i < s * 30; i++) { if (state.isPaused) state.isPaused = false; state.enduAnim = Math.max(state.enduAnim, 60);
        if (state.hasLaunched) { const q = huntFront(), c = camera.position, dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz); if (d > 60) { c.x += dx / d * 0.4; c.z += dz / d * 0.4; } } simStep(1 / 30); if (f && f(i / 30)) return i / 30; } return -1; }; });
    const o = await E(() => { state.derobe = null; const a = animalGroup.position; for (const h of pack) if (h.mode !== 'CAMION') { const an = Math.random() * 6.28; h.mesh.position.set(a.x + 45 + Math.cos(an) * 5, 0, a.z + Math.sin(an) * 5); } camera.position.x = a.x + 60; camera.position.z = a.z; launchAnimal(true); pas(1); window.T0 = { x: truck.x, z: truck.z }; return { auCam: auCam(), use: state.useTruck, d: truckDist() }; });
    if (!o.use) { console.log('pas de camion à cette chasse'); continue; }
    for (let k = 0; k < 4; k++) await E(() => { pas(50); }); const r1 = await E(() => ({ auCam: auCam(), bouge: Math.round(Math.hypot(truck.x - T0.x, truck.z - T0.z)), d: truckDist(), hud: document.getElementById('pack-summary').innerText }));
    ok(`${lv} : sans ordre, rien ne part`, r1.auCam === o.auCam && r1.bouge === 0, JSON.stringify(r1));
    const r2 = await E(() => { truckKey(); const m = _b[_b.length - 1]; return { m, auCam: auCam(), suit: truck.suit }; }); ok(`${lv} : K, le camion se rapproche`, r2.auCam === o.auCam && (r2.suit || truck), JSON.stringify(r2));
    let t2 = -1; for (let k = 0; k < 14 && t2 < 0; k++) { const q = await E(() => pas(25, () => truckNearHunt())); if (q >= 0) t2 = k * 25 + q; }
    const r3 = await E(() => { const d = truckDist(); pas(15); return { d, auCam: auCam(), m: _b.filter(x => /attend votre ordre/.test(x)).slice(-1)[0] }; });
    ok(`${lv} : tout près en ${Math.round(t2)} s, il attend l'ordre`, t2 >= 0 && r3.auCam === o.auCam && !!r3.m, JSON.stringify(r3));
    const r4 = await E(() => { let q = 0; while (!truckNearHunt() && q++ < 60) pas(1); const F = pack.filter(h => h.mode === 'CAMION'); truckKey(); const n = auCam(), m = _b[_b.length - 1], t = pas(90, () => F.filter(h => onTrueVoie(h) || h.mode === 'ABOIS').length >= F.length * 0.5); return { n, m, t: Math.round(t), sur: F.filter(h => onTrueVoie(h) || h.mode === 'ABOIS').length, de: F.length }; });
    ok(`${lv} : K, découplés, la moitié à la voie en ${r4.t} s`, r4.n === 0 && r4.t >= 0, JSON.stringify(r4));
    const r5 = await E(() => { const F = pack.slice(-5); for (const h of F) { h.mode = 'CAMION'; h.mesh.visible = false; } const f = huntFront(); let b = null, bd = 0; for (let k = 0; k < 60; k++) { const c = nearestRoadCell((Math.random() - 0.5) * 2 * HALF * 0.8, (Math.random() - 0.5) * 2 * HALF * 0.8, 20); if (!c) continue; const x = c[0] * 4 - HALF, z = c[1] * 4 - HALF, d = Math.hypot(x - f.x, z - f.z); if (d > bd) { bd = d; b = { x, z }; } } placeTruck(b.x, b.z); truckKey(); const a = auCam(); pas(1); const m0 = _b[_b.length - 1]; truckKey(); return { d: Math.round(bd * 2), a, apres: auCam(), m0, m: _b[_b.length - 1] }; });
    ok(`${lv} : deux fois K, de loin`, r5.a === 5 && r5.apres === 0, JSON.stringify(r5)); ok('aucune erreur de page', !errs.length, errs.slice(0, 3).join(' | ')); await p.close();
  }
  console.log(ko ? ko + ' KO' : 'TOUT BON'); await b.close(); process.exit(ko ? 1 : 0); })();
