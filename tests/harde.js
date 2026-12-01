// La compagnie (ou la harde) qui déboule avec l'animal de meute : la voit-on ? On force une compagnie à la remise, on lance, on regarde.
// Usage : node tests/harde.js   (ANIMAL=SANGLIER ou CERF ou CHEVREUIL, FILE=…) ; captures : captures/harde_*.png
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'SANGLIER';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 9, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name) => { const d = await p.evaluate(() => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(900, 560); R.outputEncoding = renderer.outputEncoding;
      const cam = new THREE.PerspectiveCamera(camera.fov, 900 / 560, 0.05, 900); cam.position.copy(camera.position); cam.lookAt(animalGroup.position.x, animalGroup.position.y + 0.6, animalGroup.position.z); R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  const log = [];
  log.push(await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30 * 5; i++) simStep(1 / 30);
    const a = animalGroup.position; if (!wildlife.some(w => w.compagnie)) spawnCompagnie(a.x, a.z, selectedAnimal);
    const M = wildlife.filter(w => w.compagnie); const c = camera.position; c.x = a.x - 45; c.z = a.z - 10; streamWorld(true);
    return `remise en ${getTerrainData(a.x, a.z).key} (couvert ${getTerrainData(a.x, a.z).cover.toFixed(2)}) ; compagnie : ${M.length} ; hardes du pays : ${(state.hardes || []).length} (${(state.hardes || []).map(H => H.members.length + ' à ' + Math.round(Math.hypot(H.x - a.x, H.z - a.z)) + ' m').join(', ')})`; }));
  log.push(await p.evaluate(() => { const h = pack.find(q => !['CAMION', 'REPOS'].includes(q.mode)) || pack[0]; launchAnimal(true);
    const out = []; for (let s = 0; s < 40; s++) { for (let i = 0; i < 30; i++) simStep(1 / 30); const a = animalGroup.position, c = camera.position, M = wildlife.filter(w => w.compagnie);
      if (s % 4 === 0) out.push(`${s + 1} s : animal à ${Math.round(a.distanceTo(c))} m (${state.animalState}) ; compagnie : ${M.map(w => w.mode[0] + Math.round(w.mesh.position.distanceTo(a)) + (w.mesh.visible ? '' : '·inv')).join(' ')}`); }
    return out.join('\n'); }));
  await shot('harde_apres.png');
  console.log(log.join('\n')); console.log('erreurs', errs.slice(0, 5)); await b.close();
})();
