// (v9.80) node tests/boussole.js [fichier] [NIVEAU] [image.png] : en Tradition, la boussole en bas de l'écran (affichée ? le cap de la caméra) ; une capture de l'écran et du coin de la boussole.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '..', process.argv[2] || 'simulateur_venerie_pro.html')); await p.waitForTimeout(300);
  await p.evaluate(([a, l]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(a), seed: 4242, animal: a, level: l, autostart: true })), ['CHEVREUIL', process.argv[3] || 'TRADITION']);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
  console.log('carte prête'); await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 200000 }).catch(async () => console.log('PAS DÉMARRÉ', await p.evaluate(() => JSON.stringify({ phase: state.phase, lvl: selectedLevel, trad: typeof tradition !== 'undefined' && tradition, vis: [...document.querySelectorAll('body > div, #ui-layer > div')].filter(e => e.offsetParent && e.offsetWidth > 300).map(e => e.id).slice(0, 12) }))));
  await p.waitForTimeout(4000);
  console.log(await p.evaluate(() => JSON.stringify({ trad: isTrad(), lvl: selectedLevel, mm: getComputedStyle(document.getElementById('minimap')).display, vis: document.getElementById('minimap').getBoundingClientRect().width })));
  console.log('cap', await p.evaluate(() => camera.rotation.y.toFixed(2) + ' ' + bearingName(-Math.sin(camera.rotation.y), -Math.cos(camera.rotation.y))));
  await p.waitForTimeout(600);
  await p.screenshot({ path: process.argv[4] || 'trad.png' }); await p.screenshot({ path: (process.argv[4] || 'trad.png').replace('.png', '_z.png'), clip: { x: 880, y: 440, width: 400, height: 280 } }); console.log('ERR', errs.slice(0, 3)); await b.close(); })();
