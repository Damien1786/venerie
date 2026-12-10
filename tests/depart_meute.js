// (v9.53) Le départ de la chasse avec ma meute (meute FICTIVE de tests/donnees_meute_fictive) : aucune longue tâche d'un seul tenant
// (Edge et Chrome affichent « Page ne répondant pas » au-delà de quelques secondes), message de progression, puis une seconde chasse
// où les robes peintes sont reprises de la mémoire du navigateur (départ plus court).  Usage : node tests/depart_meute.js
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', D = path.resolve(__dirname, 'donnees_meute_fictive') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const LT = [], MSG = []; p.on('console', m => { const t = m.text(); if (t.startsWith('LT ')) LT.push(+t.slice(3)); else if (t.startsWith('MSG ')) MSG.push(t.slice(4)); });
  await p.addInitScript(() => { new PerformanceObserver(l => { for (const e of l.getEntries()) if (window.__ph) console.log('LT ' + Math.round(e.duration)); }).observe({ type: 'longtask' });
    let last = ''; setInterval(() => { const el = document.getElementById('prep-msg'), t = el ? el.textContent : ''; if (t && t !== last && window.__ph) console.log('MSG ' + t); last = t; }, 40); });
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  await p.waitForFunction(() => typeof mrDB !== 'undefined' && mrDB, null, { timeout: 60000 });   // (la base de la meute ouverte : sinon l'import n'est pas gardé)
  await p.evaluate(() => { mrClearAll(); openMeute(); }); await p.waitForTimeout(300);
  const inp = await p.$$('#meute-lib input[type=file]'); await inp[0].setInputFiles(D + 'carnet_export.json'); await p.waitForFunction(() => MR.dogs.length > 0, null, { timeout: 20000 }); await p.waitForTimeout(2500);
  for (const run of [1, 2]) {
    await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE', seed: 3, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'PIED', autostart: true })));
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
    for (let i = 0; i < 30 && !(await p.evaluate(() => MR.dogs.length)); i++) await p.waitForTimeout(1000);   // (la meute revient de la base du navigateur)
    await p.evaluate(() => { setPackChoice('MAMEUTE'); window.NO_FILM = true; window.NO_HALLALI_SCENE = true; });
    await p.evaluate(() => window.MODELS_READY); await p.waitForTimeout(500);
    LT.length = 0; MSG.length = 0; const t0 = Date.now();
    await p.evaluate(() => { window.__ph = 1; startGame(); });
    if (run === 1) { for (let i = 0; i < 600; i++) { if (MSG.some(m => /La meute :/.test(m))) { await p.screenshot({ path: CAPT + 'depart_meute.png' }); break; } await p.waitForTimeout(100); } }
    await p.waitForFunction(() => state.gameStarted, null, { timeout: 400000, polling: 200 }); const dt = (Date.now() - t0) / 1000;
    await p.evaluate(() => { window.__ph = 0; });
    const r = await p.evaluate(() => ({ n: pack.length, mr: pack.filter(h => h.mr).length, robes: Object.keys(HOUND_TEX).length, gardees: HTEX.have.size, reprises: HTEX.got || 0 }));
    console.log(`chasse ${run} : départ ${dt.toFixed(1)} s · ${r.n} chiens (${r.mr} de ma meute) · robes ${r.robes} (dont ${r.reprises} reprises de la mémoire) · gardées ${r.gardees} · plus longue tâche ${Math.max(0, ...LT)} ms`);
    console.log('   messages :', MSG.filter((m, i) => i % 4 === 0 || /robes|route/.test(m)).join(' | '));
    await p.waitForTimeout(2500);
  }
  console.log('erreurs :', errs.slice(0, 5)); await b.close(); })();
