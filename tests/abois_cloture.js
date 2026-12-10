// (v9.55) Aux abois derrière une clôture de pâture : le piqueux à pied l'enjambe en avançant dessus ;
// P aux abois : on remonte à cheval sans rompre le ferme, et l'on remet pied à terre plus loin pour reprendre les abois.
// Usage : node tests/abois_cloture.js (ANIMAL=SANGLIER, NIVEAU=INTERMEDIAIRE, MAP=…) ; captures : captures/abois_cloture_*.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const ANIMAL = process.env.ANIMAL || 'SANGLIER', NIVEAU = process.env.NIVEAU || 'INTERMEDIAIRE';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 560 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  // une carte avec des pâtures closes
  await p.evaluate(([A, N, M]) => { sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M || mapsFor(A).find(m => /MAIS|VALLEE/.test(m)) || mapsFor(A)[0], seed: 11, animal: A, level: N, autostart: true })); }, [ANIMAL, NIVEAU, process.env.MAP || '']);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name) => { const d = await p.evaluate(() => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(900, 560); R.outputEncoding = renderer.outputEncoding;
      const cam = camera.clone(); cam.aspect = 900 / 560; cam.updateProjectionMatrix(); R.render(scene, cam); return R.domElement.toDataURL('image/png'); }); fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  const st = () => p.evaluate(() => { const c = camera.position, a = animalGroup.position, h = parkedHorse.position; return `à ${Math.hypot(c.x - a.x, c.z - a.z).toFixed(1)} m de l'animal (monté ${isMounted()}, abois ${state.inAbois}, phase ${state.aboisPhase}, état ${state.animalState}) ; clôture entre : ${fenceBetween(c.x, c.z, a.x, a.z)} ; cheval à ${Math.hypot(c.x - h.x, c.z - h.z).toFixed(1)} m ; consigne « ${document.getElementById('abois-prompt').textContent} » ; indice « ${state.hint || ''} »`; });
  const r0 = await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30 * 3; i++) simStep(1 / 30);
    const HALFm = MAPN / 2, cells = []; for (let k = 0; k < fenceMap.length; k += 7) if (fenceMap[k]) cells.push(k);
    if (!cells.length) return null;
    // une clôture droite, du champ libre des deux côtés
    for (let t = 0; t < 4000; t++) { const k = cells[(Math.random() * cells.length) | 0], fx = (k % MAPN) - HALFm + 0.5, fz = ((k / MAPN) | 0) - HALFm + 0.5;
      if (Math.abs(fx) > CONFIG.pathLimit - 80 || Math.abs(fz) > CONFIG.pathLimit - 80) continue;
      for (let q = 0; q < 16; q++) { const an = q * Math.PI / 8, dx = Math.cos(an), dz = Math.sin(an), ax = fx + dx * 3.5, az = fz + dz * 3.5, px = fx - dx * 9, pz = fz - dz * 9;
        let ok = !isBlocked(ax, az, 0.45, false) && !isBlocked(px, pz, 0.45, false) && obsFree(ax, az, 3) && obsFree(px, pz, 3);
        let n = 0; for (let e = -8.5; e <= 3; e += 0.25) if (fenceMap[cellIdx(fx + dx * e, fz + dz * e)]) n++; if (n > 8) ok = false;   // une seule clôture, traversée franchement
        for (let e = -8.5; e <= 3 && ok; e += 0.5) if (getTerrainData(fx + dx * e, fz + dz * e).water || gardenMap[cellIdx(fx + dx * e, fz + dz * e)] || (buildings.length && bldInside(fx + dx * e, fz + dz * e, 1))) ok = false;
        if (!ok) continue;
        const a = animalGroup.position, c = camera.position;
        a.set(ax, groundHeight(ax, az), az); animalGroup.visible = true; state.hasLaunched = true; state.animalState = 'BAYED'; state.bayTimer = 0; state.enduAnim = 12; state.sprintAnim = 0; state.fermeDepart = false; state.bayHold = 300; state.bayCooldown = 0;
        if (isHorseHunt() && !isMounted()) remount();
        c.x = px; c.z = pz; c.y = playerEyeY(c.x, c.z); camera.rotation.set(0, Math.atan2(c.x - a.x, c.z - a.z), 0, 'YXZ'); streamWorld(true);
        for (const h of pack.slice(0, 10)) { h.mesh.visible = true; const g = Math.random() * 6.28; h.mesh.position.set(a.x + Math.cos(g) * 3, 0, a.z + Math.sin(g) * 3); setHoundAbois(h); }
        window.ABOIS_T = { fx, fz, dx, dz };
        return `clôture en ${fx.toFixed(0)},${fz.toFixed(0)} ; animal à 3,5 m d'un côté, piqueux à 9 m de l'autre, à cheval : ${isMounted()}`; } }
    return null; });
  if (!r0) { console.log('pas de clôture utilisable sur cette carte'); await b.close(); return; }
  console.log(r0);
  // à cheval : en arrivant à moins de 30 m, les abois commencent et l'on met pied à terre
  await p.evaluate(() => { for (let i = 0; i < 20; i++) simStep(1 / 30); });
  console.log('arrivée :', await st()); await shot('abois_cloture_0.png');
  const side = () => p.evaluate(() => { const T = window.ABOIS_T, c = camera.position; return Math.sign((c.x - T.fx) * T.dx + (c.z - T.fz) * T.dz); });
  console.log('côté du piqueux avant :', await side());
  // avancer droit sur l'animal
  // jusqu'au milieu de l'enjambée (capture), puis la suite
  await p.evaluate(() => { keys.w = true; let k = -1; for (let i = 0; i < 30 * 4; i++) { simStep(1 / 30); if (state.fj && state.fj.jump && k < 0) k = i; if (k >= 0 && i - k >= 16) break; } keys.w = false; });
  await shot('abois_cloture_1.png');
  const climb = await p.evaluate(() => { const log = []; let maxY = 0; keys.w = true;
    for (let i = 0; i < 30 * 3; i++) { simStep(1 / 30); const c = camera.position; maxY = Math.max(maxY, c.y - playerEyeY(c.x, c.z)); if (i % 15 === 0) log.push(`${(i / 30).toFixed(1)} s : ${Math.hypot(c.x - animalGroup.position.x, c.z - animalGroup.position.z).toFixed(1)} m${state.fj && state.fj.jump ? ' (enjambe)' : ''}`); if (state.aboisPhase === 'CHARGE' && !(state.fj && state.fj.jump)) break; }
    keys.w = false; return log.join(' · ') + ` ; hauteur max au-dessus du sol ${maxY.toFixed(2)} m ; alerte « ${document.getElementById('event-alert').innerText} »`; });
  console.log('en avançant :', climb);
  console.log('côté du piqueux après :', await side());
  console.log('maintenant :', await st()); await shot('abois_cloture_2.png');
  // P : remonter à cheval, sans rompre
  console.log(await p.evaluate(() => { state.aboisPhase = 'HOLD'; state.aboisDown = null; state.dodgeMove = null; toggleMount(); for (let i = 0; i < 30 * 3; i++) simStep(1 / 30); return `P aux abois → monté ${isMounted()}, abois ${state.inAbois}, état ${state.animalState}, chiens aux abois ${pack.filter(h => h.mode === 'ABOIS').length}, indice « ${state.hint || ''} »`; }));
  // reculer à cheval un peu, puis pied à terre : les abois reprennent
  console.log(await p.evaluate(() => { toggleMount(); for (let i = 0; i < 10; i++) simStep(1 / 30); const c = camera.position, a = animalGroup.position; return `P (pied à terre) à ${Math.hypot(c.x - a.x, c.z - a.z).toFixed(1)} m → monté ${isMounted()}, abois ${state.inAbois}`; }));
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
