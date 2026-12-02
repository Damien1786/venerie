// Au gîte en plaine : le lièvre tapi au fond d'un sillon (labour), ou dans sa forme (prairie, chaumes) ; le sanglier arrêté en plein champ.
// Ce qu'on en voit, à pied, de près et de loin, en travers et le long des sillons (formeVis : hauteur visible / distance ; « repéré » au-delà de FORME_SEEN).
// Usage : node tests/gite.js (ANIMAL=LIEVRE, SOL=LABOUR) ; captures : captures/gite_*.png (la vue du piqueux, et la même au zoom)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const ANIMAL = process.env.ANIMAL || 'LIEVRE', SOL = process.env.SOL || 'LABOUR';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 560 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 11, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name, fov) => { const d = await p.evaluate((fov) => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(900, 560); R.outputEncoding = renderer.outputEncoding;
      const cam = camera.clone(); cam.aspect = 900 / 560; if (fov) { cam.fov = fov; cam.lookAt(animalGroup.position.x, animalGroup.position.y + 0.1, animalGroup.position.z); } cam.updateProjectionMatrix(); R.render(scene, cam); return R.domElement.toDataURL('image/png'); }, fov);
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  // un grand champ du bon sol, loin de ses bords : l'animal y est remis
  const place = await p.evaluate((SOL) => { state.isPaused = true; window.NO_HALLALI_SCENE = true; for (let i = 0; i < 30; i++) simStep(1 / 30);
    const T = TERRAINS[SOL], c = camera.position; let best = null;
    for (let k = 0; k < 40000 && !best; k++) { const x = (Math.random() - 0.5) * (CONFIG.pathLimit * 1.8), z = (Math.random() - 0.5) * (CONFIG.pathLimit * 1.8); if (getTerrainData(x, z) !== T) continue;
      let ok = true; for (let a = 0; a < 6.28 && ok; a += 0.4) for (const r of [10, 25, 45]) if (getTerrainData(x + Math.cos(a) * r, z + Math.sin(a) * r) !== T) { ok = false; break; } if (ok) best = { x, z }; }
    if (!best) return null;
    if (isMounted()) toggleMount();
    const a = animalGroup.position; a.set(best.x, groundHeight(best.x, best.z), best.z); state.hasLaunched = false; state.animalState = 'HIDE'; state.waterHide = false; state.rabat = null;
    state.inCover = getTerrainData(a.x, a.z).cover; state.inBush = state.inCover > 0.5; state._stPrev = null;
    c.set(a.x + 60, playerEyeY(a.x + 60, a.z), a.z); streamWorld(true); simStep(1 / 30);
    const F = state.forme, rr = reliefRows(a.x, a.z); return { x: a.x.toFixed(1), z: a.z.toFixed(1), forme: F && { rows: F.rows && { P: F.rows.P, h: F.rows.h, ang: +F.rows.ang.toFixed(2) }, ring: F.ring, sink: F.sink }, off: rr && +rr.off.toFixed(3), ridges: RELIEF.chunks.size, formeMottes: FORME.group.children.length && FORME.group.children[0].count };
  }, SOL);
  console.log('remise :', JSON.stringify(place)); if (!place) { console.log('pas de champ', SOL); await b.close(); return; }
  // les vues : à pied, à d mètres, en travers des sillons (q = 1) ou le long (q = 0) ; ou, sans sillon, dans l'axe x
  const view = (d, q, eye) => p.evaluate(([d, q, eye]) => { const a = animalGroup.position, F = state.forme, ang = F && F.rows ? F.rows.ang : 0;
      const nx = -Math.sin(ang), nz = Math.cos(ang), ux = Math.cos(ang), uz = Math.sin(ang), dx = nx * q + ux * (1 - q), dz = nz * q + uz * (1 - q), l = Math.hypot(dx, dz);
      const c = camera.position; c.x = a.x + dx / l * d; c.z = a.z + dz / l * d; c.y = groundHeight(c.x, c.z) + (eye || 1.62);
      camera.rotation.set(-Math.atan2(c.y - a.y - 0.1, d), Math.atan2(c.x - a.x, c.z - a.z), 0, 'YXZ'); streamWorld(true);
      const st0 = state.animalState; for (let i = 0; i < 6; i++) simStep(1 / 30); const etat = state.animalState; state.animalState = st0; state._stPrev = st0;
      return { d, q, vis: animalGroup.visible, part: +(formeVis(c.x, c.y, c.z) * 1000).toFixed(1), repere: state.formeSeen, etat, oeil: +(c.y - groundHeight(a.x, a.z)).toFixed(2), sol: +(c.y - groundHeight(c.x, c.z)).toFixed(2), dd: +Math.hypot(c.x - a.x, c.z - a.z).toFixed(1) }; }, [d, q, eye]);
  const res = [];
  for (const [d, q, eye, nm] of [[50, 1, 0, 'travers_50m'], [25, 1, 0, 'travers_25m'], [25, 0.15, 0, 'long_25m'], [12, 1, 0, 'travers_12m'], [6, 1, 0, 'travers_6m']]) {   // du plus loin au plus près : à quelques pas, il part
    const r = await view(d, q, eye); res.push(r); console.log(nm, JSON.stringify(r));
    await shot(`gite_${SOL}_${nm}.png`); await shot(`gite_${SOL}_${nm}_zoom.png`, Math.max(2.5, 60 / d)); }
  console.log('erreurs :', errs.slice(0, 6)); await b.close(); })();
