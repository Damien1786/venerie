const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
// (v9.52) le nom des chiens au-dessus d'eux selon le niveau (LV=DEBUTANT, INTERMEDIAIRE, EXPERT) et le jugement d'observation ; image : captures/noms_<niveau>.png
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 650 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  const LV = process.env.LV || 'DEBUTANT';
  await p.evaluate((LV) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('LIEVRE'), seed: 11, animal: 'LIEVRE', level: LV, hareMount: 'PIED', autostart: true })), LV);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => { state.isPaused = true;
    // quelques récris observés, pour voir les jugements
    pack.forEach((h, i) => { const o = houndObs(h); o.ok = i % 4 === 0 ? 1 : 5 + (i % 3); o.faux = i % 5 === 1 ? 3 : 0; o.babil = i % 7 === 2 ? 2 : 0; });
    const c = camera.position, P = pack.slice(0, 8); let ang = 0;
    // la meute devant le piqueux, à 6–20 m
    P.forEach((h, i) => { const d = 6 + i * 2, a = (i - 3.5) * 0.12, x = c.x - Math.sin(camera.rotation.y + a) * d, z = c.z - Math.cos(camera.rotation.y + a) * d; h.mesh.visible = true; h.mesh.position.set(x, groundHeight(x, z), z); });
    camera.rotation.x = -0.12; camera.updateMatrixWorld();
    nameTagTick(0.1); const vis = [...NAMES.tags.values()].filter(T => T.s.visible).length;
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(1000, 560); R.outputEncoding = renderer.outputEncoding; const cam = camera.clone(); cam.aspect = 1000 / 560; cam.updateProjectionMatrix(); R.render(scene, cam); window._img = R.domElement.toDataURL('image/png'); return { vis, names: P.map(h => h.name + ':' + obsVerdict(h).t) }; });
  const d = await p.evaluate(() => window._img); const buf = Buffer.from(d.split(',')[1], 'base64'); fs.writeFileSync(CAPT + 'noms_' + LV + '.png', buf);
  console.log(JSON.stringify(r)); console.log(errs.slice(0, 3)); await b.close();
})();
