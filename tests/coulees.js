// Haies et barrières : le lièvre, le renard et les petits chiens ne sont pas obligés de sauter (ils passent par la coulée, sous la lisse) ;
// le lapin et les beagles / bassets passent toujours dessous ; les grands chiens, le cerf et le chevreuil sautent.
// Lancer : node tests/coulees.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 300000 });
  const r = await p.evaluate(() => {
    const out = {}, real = jumpKindAt;
    for (const kind of ['haie', 'barriere']) {
      jumpKindAt = (x, z) => x > 2 && x < 2.6 ? kind : null;   // un obstacle en travers, à 2 m
      for (const br of ['BEAGLE', 'BASSET_FAUVE', 'AFPV', 'ANGLO_TRI']) { const m = buildHoundMesh({ breed: br }); let n = 0;
        for (let t = 0; t < 120; t++) { const h = { mesh: m, speedNow: 6, mode: 'QUETE' }, hp = { x: 0, z: 0 }; let up = false;
          houndJump(h, hp, 0.016); for (let i = 0; i < 60; i++) { hp.x += 0.1; if (houndJump(h, hp, 0.016) > 0) up = true; } if (up) n++; }
        out[kind + ' ' + br] = Math.round(100 * n / 120) + ' % sautent'; }
      for (const an of ['LIEVRE', 'RENARD', 'LAPIN', 'CHEVREUIL']) { selectedAnimal = an; let n = 0;
        for (let t = 0; t < 120; t++) { state.aj = null; state.animSpeed = 8; const a = { x: 0, z: 0 }; let up = false;
          animalJump(a, 0.016); for (let i = 0; i < 60; i++) { a.x += 0.13; if (animalJump(a, 0.016) > 0) up = true; } if (up) n++; }
        out[kind + ' ' + an] = Math.round(100 * n / 120) + ' % sautent'; }
    }
    jumpKindAt = real; return out;
  });
  for (const k in r) console.log(k.padEnd(24), r[k]);
  const pc = k => parseInt(r[k]);
  const ok = pc('haie BEAGLE') === 0 && pc('barriere BASSET_FAUVE') === 0 && pc('barriere ANGLO_TRI') === 100 && pc('haie CHEVREUIL') === 100 && pc('haie LAPIN') === 0
    && pc('haie LIEVRE') > 0 && pc('haie LIEVRE') < 40 && pc('barriere RENARD') > 0 && pc('barriere RENARD') < 55 && pc('barriere AFPV') > 15 && pc('barriere AFPV') < 65;
  console.log('erreurs', errs); console.log(ok && !errs.length ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok && !errs.length ? 0 : 1);
})();
