const { chromium } = require('playwright'); const path = require('path');
// (v9.76) La tenue de la voie du lièvre par sol et par temps, calculée dans la page : force au passage / 30 s après / 90 s après (lièvre frais).
// Usage : node tests/tenue_voie.js [fichier=simulateur_venerie_pro.html]  — sur une version d'avant la v9.76 (sans ptLife), sans le couvert ni la durée par sol.
const FILE = process.argv[2] || 'simulateur_venerie_pro.html';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] }); const page = await b.newPage({ viewport: { width: 400, height: 300 } });
  await page.goto('file://' + path.resolve(__dirname, '..') + '/' + FILE); await page.waitForTimeout(1500);
  const out = await page.evaluate(() => {
    const keys = ['PRAIRIE', 'LUZERNE', 'COLZA', 'BETTERAVE', 'BLE', 'LABOUR', 'SEMIS', 'FOURRE', 'HAIE', 'SOUSBOIS', 'CHEMIN', 'GOUDRON'];
    const rows = [];
    for (const wk of ['COUVERT', 'SEC', 'VENT', 'BISE']) {
      const W = WX_ALL.find(w => w.key === wk); state.weather = W; state.voieJour = 1; state.wind.set(1, 0, 0).multiplyScalar(W.wind);
      const r = { wk };
      for (const k of keys) { const t = TERRAINS[k];
        let f = t.factor * soilWx(t, 'LIEVRE') * GAME_TYPES.LIEVRE.scentStr * wxScent('LIEVRE');
        let lk = 1; if (typeof voieTerrK === 'function') { f = voieTerrK(t, 'LIEVRE') * GAME_TYPES.LIEVRE.scentStr * wxScent('LIEVRE'); lk = ptLife({ x: 1e7, z: 1e7, lk: undefined }) && (() => { const g = Math.max(0.35, Math.min(1, 1.45 - 0.75 * wxScent('LIEVRE'))), rd = k === 'GOUDRON' ? 0.4 : k === 'CHEMIN' ? 0.65 : 1; return (1 + 0.6 * (t.cover || 0)) * Math.max(0.4, Math.min(1.2, soilWx(t, 'LIEVRE'))) * (1 - (1 - rd) * g); })(); }   // (v10.00) le temps d'abord, le terrain nuance
        else if (typeof ptLife === 'function') { f *= 1 + 0.3 * (t.cover || 0); lk = (1 + 0.6 * (t.cover || 0)) * Math.max(0.4, Math.min(1.2, soilWx(t, 'LIEVRE'))) * (k === 'GOUDRON' ? 0.4 : k === 'CHEMIN' ? 0.65 : 1); }
        const L = scentLife(), q = s => Math.max(0, f * (1 - s / L / lk));
        r[k] = [f, q(30), q(90)].map(x => x.toFixed(2)).join('/'); }
      rows.push(r);
    }
    return { rows, thr: CONFIG.houndMinQuality };
  });
  for (const r of out.rows) console.log(JSON.stringify(r));
  await b.close();
})();
