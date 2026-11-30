// La curée jouée : après l'hallali et les honneurs, tenir la meute à la nappe, lever la nappe, le forhu.
// Un robot la joue : MODE=bon (il tient la meute au fouet, lève la nappe à la fin de la fanfare), MODE=passif (il ne fait rien), MODE=echap (il passe la curée).
// Usage : node tests/curee.js   (FILE=autre.html, ANIMAL=CERF, MODE=passif) ; captures : captures/cu_*.png
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'CHEVREUIL', MODE = process.env.MODE || 'bon';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 31, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name) => { const d = await p.evaluate(() => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(900, 560); R.outputEncoding = renderer.outputEncoding;
      const cam = new THREE.PerspectiveCamera(camera.fov, 900 / 560, 0.05, 600); cam.position.copy(camera.position); cam.quaternion.copy(camera.quaternion); R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  const log = [];
  log.push(await p.evaluate(() => {
    state.isPaused = true; for (let i = 0; i < 30 * 10; i++) simStep(1 / 30);
    // l'animal pris, en clairière près du piqueux
    const c = camera.position, a = animalGroup.position; let best = null;
    for (let k = 0; k < 400 && !best; k++) { const x = c.x + (Math.random() - 0.5) * 120, z = c.z + (Math.random() - 0.5) * 120, t = getTerrainData(x, z); if (!t.water && obsFree(x, z, 6) && t.cover < 0.4) best = { x, z }; }
    best = best || { x: c.x + 12, z: c.z }; a.set(best.x, 0, best.z); a.y = groundHeight(a.x, a.z); c.x = a.x + 10; c.z = a.z + 3; streamWorld(true);
    state.hasLaunched = true; animalGroup.visible = true;
    startHallaliScene(true, `${pack[0].name} et la meute ont pris ${GAME_TYPES[selectedAnimal].le} ! (Pris)`);
    for (let i = 0; i < 30 * 3; i++) simStep(1 / 30);
    const ok = cureeOk(); halKey('Space');   // on passe les honneurs : à la curée
    return `hallali → curée possible : ${ok}, curée commencée : ${!!HAL.cur}, chiens : ${HAL.hounds.length}`;
  }));
  // le robot
  await p.evaluate((MODE) => { window._bot = (sec) => { for (let i = 0; i < sec * 30 && HAL.on; i++) { const C = HAL.cur;
      if (C && MODE === 'echap' && C.t > 4) { halKey('Escape'); break; }
      if (C && C.st === 'TENIR' && MODE === 'bon') { const m = Math.max(...HAL.hounds.map(o => o.broke ? 9 : o.push / o.reach)); if (m > 0.55) cureeFouet(); }
      if (C && C.st === 'TENIR' && C.fanEnd != null && C.t > C.fanEnd + 0.5) cureeEntree();
      if (C && C.st === 'MANGE' && C.t - C.liftT > 8) cureeEntree();
      simStep(1 / 30); } }; }, MODE);
  await p.evaluate(() => _bot(5)); await shot('cu_tenir.png');
  if (MODE === 'echap') { console.log(log.concat(await p.evaluate(() => `passée : HAL.on=${HAL.on}, curée=${JSON.stringify(state.curee)} ; rapport : ${(document.querySelector('#start-screen p') || {}).textContent}`)).join('\n')); console.log('erreurs', errs.slice(0, 5)); await b.close(); return; }
  log.push(await p.evaluate(() => { const C = HAL.cur; return `à la nappe (5 s) : ${C.st}, fanfare jusqu'à ${C.fanEnd && C.fanEnd.toFixed(1)} s, ${HAL.hounds.filter(o => o.broke).length} sur la nappe, ${C.whips} coups de fouet`; }));
  await p.evaluate(() => { for (let k = 0; k < 40 && HAL.cur && HAL.cur.st === 'TENIR'; k++) _bot(0.5); _bot(4); }); await shot('cu_mange.png');
  log.push(await p.evaluate(() => { const C = HAL.cur; return `nappe levée à ${C.liftT && C.liftT.toFixed(1)} s (${C.byValet ? 'par le valet' : C.volee ? 'forcée par la meute' : 'par le piqueux'}) ; voleurs : ${[...C.voleurs].join(', ') || 'aucun'} ; ${C.whips} coups de fouet (${C.vides} à vide)`; }));
  await p.evaluate(() => { for (let k = 0; k < 40 && HAL.cur && HAL.cur.st === 'MANGE'; k++) _bot(0.5); _bot(2); }); await shot('cu_forhu.png');
  await p.evaluate(() => _bot(6)); await shot('cu_forhu_jete.png');
  log.push(await p.evaluate(() => { _bot(40); return `fin : HAL.on=${HAL.on}, curée=${JSON.stringify(state.curee)}`; }));
  log.push(await p.evaluate(() => 'rapport : ' + (document.querySelector('#start-screen p') || {}).textContent));
  console.log(log.join('\n')); console.log('erreurs', errs.slice(0, 5)); await b.close();
})();
