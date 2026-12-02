// Aux abois (sanglier, à cheval) : on descend de cheval, on essaie d'avancer vers l'animal ; peut-on bouger ? qu'a-t-on devant les yeux ?
// Usage : node tests/abois.js (ANIMAL=SANGLIER, AVANT=1 : pied à terre avant les abois) ; captures : captures/abois_*.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const ANIMAL = process.env.ANIMAL || 'SANGLIER';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 560 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 11, animal: A, level: 'INTERMEDIAIRE', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name) => { const d = await p.evaluate(() => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(900, 560); R.outputEncoding = renderer.outputEncoding;
      const cam = camera.clone(); cam.aspect = 900 / 560; cam.updateProjectionMatrix(); R.render(scene, cam); return R.domElement.toDataURL('image/png'); }); fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  const st = () => p.evaluate(() => { const c = camera.position, a = animalGroup.position, h = parkedHorse.position; return `piqueux ${c.x.toFixed(1)},${c.y.toFixed(2)},${c.z.toFixed(1)} (monté ${isMounted()}, abois ${state.inAbois}, phase ${state.aboisPhase}, renversé ${state.aboisHits || 0}/3${state.aboisDown ? ', à terre' : ''}) ; à ${Math.hypot(c.x - a.x, c.z - a.z).toFixed(1)} m de l'animal ; cheval à ${Math.hypot(c.x - h.x, c.z - h.z).toFixed(1)} m (visible ${parkedHorse.visible}) ; vue ${VIEW.tp ? '3e' : '1re'} ; spd ${(state.spd || 0).toFixed(2)}`; });
  console.log(await p.evaluate(([AVANT, BOIS]) => { state.isPaused = true; for (let i = 0; i < 30 * 5; i++) simStep(1 / 30);
    const a = animalGroup.position, c = camera.position; let best = null;
    if (BOIS) { const trees = obs.filter(o => o.r < 1.5 && Math.abs(o.x) < CONFIG.pathLimit - 100 && Math.abs(o.z) < CONFIG.pathLimit - 100); let bn = -1;
      for (let i = 0; i < trees.length; i += 11) { const o = trees[i]; let n = 0; for (const q of trees) if (Math.abs(q.x - o.x) < 15 && Math.abs(q.z - o.z) < 15) n++; if (n > bn) { bn = n; best = { x: o.x + o.r + 1.2, z: o.z }; } } }
    for (let k = 0; k < 2000 && !best; k++) { const x = c.x + (Math.random() - 0.5) * 800, z = c.z + (Math.random() - 0.5) * 800, t = getTerrainData(x, z); if (!t.water && obsFree(x, z, 14) && t.cover < 0.5) best = { x, z }; }
    a.set(best.x, groundHeight(best.x, best.z), best.z); animalGroup.visible = true; state.hasLaunched = true; state.animalState = 'TIRED'; state.enduAnim = 30;
    c.x = a.x + 14; c.z = a.z + 3; for (let t = 0; t < 40 && isBlocked(c.x, c.z, 0.45, false); t++) { c.x = a.x + Math.cos(t) * 14; c.z = a.z + Math.sin(t) * 14; } c.y = playerEyeY(c.x, c.z); camera.rotation.set(0, Math.atan2(c.x - a.x, c.z - a.z), 0, 'YXZ'); streamWorld(true);
    for (const h of pack.slice(0, 12)) { h.mesh.visible = true; h.mesh.position.set(a.x + (Math.random() - 0.5) * 6, 0, a.z + (Math.random() - 0.5) * 6); }
    if (AVANT) toggleMount();
    startAbois(); for (let i = 0; i < 30; i++) simStep(1 / 30); return 'abois lancés' + (BOIS ? ` au bois (${getTerrainData(a.x, a.z).key}, troncs à 10 m : ${obs.filter(o => Math.hypot(o.x - a.x, o.z - a.z) < 10).length})` : ''); }, [!!process.env.AVANT, !!process.env.BOIS]));
  console.log('après les abois :', await st()); await shot('abois_0.png');
  console.log(await p.evaluate(() => { const c0 = camera.position.clone(); keys.w = true; for (let i = 0; i < 60; i++) simStep(1 / 30); keys.w = false; return `en avançant 2 s : déplacé de ${camera.position.distanceTo(c0).toFixed(2)} m`; }));
  console.log('ensuite :', await st()); await shot('abois_1.png');
  console.log(await p.evaluate(() => { toggleView(); const c0 = camera.position.clone(); keys.w = true; for (let i = 0; i < 60; i++) simStep(1 / 30); keys.w = false; return `vue changée (${VIEW.tp ? '3e' : '1re'}), en avançant 2 s : déplacé de ${camera.position.distanceTo(c0).toFixed(2)} m`; }));
  console.log(await p.evaluate(() => { toggleView(); const c0 = camera.position.clone(); keys.w = true; for (let i = 0; i < 60; i++) simStep(1 / 30); keys.w = false; return `revenu en ${VIEW.tp ? '3e' : '1re'} personne, en avançant 2 s : déplacé de ${camera.position.distanceTo(c0).toFixed(2)} m`; }));
  console.log('fin :', await st()); await shot('abois_2.png');
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
