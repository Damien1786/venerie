// Le pays du lapin : la carte des ronciers (champ par champ) et une vue au sol d'une ronceraie. Usage : node tests/garenne.js (SEED=3) ; captures : captures/garenne_*.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const SEED = +(process.env.SEED || 3);
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((S) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'GARENNES', seed: S, animal: 'LAPIN', level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), SEED);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  const d = await p.evaluate(() => { const cv = document.createElement('canvas'), N = 600; cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const t = getTerrainData(-HALF + (i + 0.5) * CONFIG.mapSize / N, -HALF + (j + 0.5) * CONFIG.mapSize / N), c = t.key === 'FOURRE' ? [20, 30, 10] : t.color, o = (j * N + i) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0); let n = 0, k = 0; for (let j = 0; j < 250; j++) for (let i = 0; i < 250; i++) { k++; if (getTerrainData(-HALF + i * 4, -HALF + j * 4).key === 'FOURRE') n++; }
    return { url: cv.toDataURL('image/png'), txt: `carte ${CONFIG.mapSize} m ; ${JSON.stringify(window._ronciers)} ; ronces ${(100 * n / k).toFixed(1)} % de la surface` }; });
  fs.writeFileSync(CAPT + 'garenne_carte.png', Buffer.from(d.url.split(',')[1], 'base64')); console.log(d.txt);
  await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const v = await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30);
    // le coin le plus fourni en ronces : on s'y place à hauteur d'homme
    let best = null, bn = -1; for (let t = 0; t < 300; t++) { const x = (Math.random() - 0.5) * 800, z = (Math.random() - 0.5) * 800; let n = 0; for (let a = 0; a < 16; a++) if (getTerrainData(x + Math.cos(a) * 15, z + Math.sin(a) * 15).key === 'FOURRE') n++; if (n > bn && getTerrainData(x, z).key !== 'FOURRE') { bn = n; best = { x, z }; } }
    const c = camera.position; c.x = best.x; c.z = best.z; c.y = groundHeight(c.x, c.z) + 1.7; streamWorld(true); for (let i = 0; i < 5; i++) simStep(1 / 30);
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(900, 520); R.outputEncoding = renderer.outputEncoding;
    const cam = new THREE.PerspectiveCamera(60, 900 / 520, 0.05, 600); cam.position.set(c.x, c.y, c.z); cam.lookAt(c.x + 20, c.y - 2.5, c.z + 8); R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
  fs.writeFileSync(CAPT + 'garenne_sol.png', Buffer.from(v.split(',')[1], 'base64')); console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
