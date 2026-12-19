// La photo du vrai pied dans la loupe : un sanglier de 8 à 10 cm (quartanier, solitaire) la montre, une laie non.
const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('SANGLIER'), seed: 21, animal: 'SANGLIER', level: 'DEBUTANT', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const essai = async (cls) => p.evaluate((cls) => {
    state.isPaused = true; for (let i = 0; i < 15 * 20; i++) simStep(1 / 15);
    if (state.loupe) closeLoupe();
    state.huntSpec = piedSpec('SANGLIER', { cls });
    const pt = mainLog[mainLog.length - 1]; camera.position.x = pt.x; camera.position.z = pt.z;
    huntLoupe(); const box = document.getElementById('loupe-photo');
    return { cls, L: state.huntSpec.L.toFixed(1), open: !!state.loupe, photo: box.style.display === 'block' && !!box.querySelector('img'), leg: box.innerText.slice(0, 80) };
  }, cls);
  const r2 = await essai('LAIE'); console.log(JSON.stringify(r2));
  let r1; for (let n = 0; n < 5; n++) { r1 = await essai('SOLI'); if (r1.open) break; } console.log(JSON.stringify(r1));
  await p.waitForTimeout(600); await p.screenshot({ path: CAPT + 'pied_photo_solitaire.png' });
  console.log('errors', errs.slice(0, 3)); await b.close();
})();
