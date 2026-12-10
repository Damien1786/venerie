const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
// (v9.52) trois clics sur « ENTRER DANS LE BOIS » pendant que les modèles se chargent : une seule chasse, pas de rechargement de la page (mark=1)
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 650 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html') + '', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('LIEVRE'), seed: 11, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'PIED', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  const early = await p.evaluate(() => !!window.MODELS_OK);
  await p.evaluate(() => { window.__mark = 1; const btn = [...document.querySelectorAll('#start-screen button')].find(b => /ENTRER|COMMENCER|Découpler/.test(b.textContent)); btn.click(); btn.click(); btn.click(); window.__txt = btn.textContent; });
  const txt = await p.evaluate(() => window.__txt);
  await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 }); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => ({ mark: window.__mark, started: state.gameStarted, waits: document.querySelectorAll('#models-wait').length }));
  console.log('modèles prêts au clic :', early, '| bouton après clic :', JSON.stringify(txt), '|', JSON.stringify(r)); console.log(errs.slice(0, 3)); await b.close();
})();
