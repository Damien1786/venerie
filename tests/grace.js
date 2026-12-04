// L'animal réfugié près des maisons : la fenêtre de décision (gracier, repartir, attendre, servir), en chasse libre puis en carrière (les conséquences au rapport).
// Usage : node tests/grace.js (CHOIX=GRACE,PARTIR,ATTENDRE,SERVIR) ; captures : captures/grace_choix.png, grace_rapport_<CHOIX>.png
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const CHOIX = (process.env.CHOIX || 'GRACE,PARTIR,ATTENDRE,SERVIR').split(',');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const errs = [];
  // l'animal, fatigué, se jette près d'une maison : on le pose là, sur ses fins
  const refuge = p => p.evaluate(() => { state.isPaused = true; window.NO_HALLALI_SCENE = true; window.NO_FILM = true;
      for (let i = 0; i < 30 * 40 && !state.hasLaunched; i++) simStep(1 / 30); if (!state.hasLaunched) { state.hasLaunched = true; state.animalState = 'FLUSH'; }
      const b = buildings.find(q => q.kind === 'MAISON') || buildings[0]; if (!b) return 'pas de maison';
      const a = animalGroup.position; a.set(b.x + b.r + 6, groundHeight(b.x + b.r + 6, b.z), b.z); state.enduAnim = 12; state.animalState = 'TIRED';
      const c = camera.position; c.set(a.x + 25, groundHeight(a.x + 25, a.z) + 1.7, a.z + 10); camera.lookAt(a.x, a.y + 1, a.z); streamWorld(true);
      refugeTick(1); return `réfugié : ${state.refuge && state.refuge.kind} (${state.refuge && state.refuge.n} maisons), fenêtre ${!!document.getElementById('refuge-ui')}`; });
  for (const k of CHOIX) {
    const p = await b.newPage({ viewport: { width: 1100, height: 760 } }); p.on('pageerror', e => errs.push(k + ': ' + e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
    await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
    // en carrière (lièvre, à pied)
    await p.evaluate(() => { localStorage.removeItem('venerie-carriere-v1'); CAREER.data = null; openCareer(); CAREER.ui0 = { mode: 'UNIQUE', voie: 'LIEVRE', level: 'INTERMEDIAIRE' }; careerCreateScreen(); carCreate(); });
    const before = await p.evaluate(() => { const C = CAREER.data, m = gen1(C, 'maire'); return { rep: C.rep, caisse: C.caisse, maire: m ? m.rel : null, boutons: C.boutonsN }; });
    await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => carStart())]);
    await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
    await p.waitForFunction(() => document.getElementById('map-preview') || (window.state && state.gameStarted), null, { timeout: 300000 });
    await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; if (!state.gameStarted) startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
    console.log(k, '—', await refuge(p));
    if (k === CHOIX[0]) { await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'grace_choix.png' }); }
    console.log(await p.evaluate((k) => { refugeChoose(k); if (state.gameStarted) { for (let i = 0; i < 30 * 20; i++) simStep(1 / 30); const r = `la chasse reprend : ${state.animalState}, fond ${Math.round(state.enduAnim)}`; endGame(false, 'Manqué (test)'); return r; } return 'fin de chasse'; }, k));
    await p.waitForTimeout(1500);
    console.log(await p.evaluate((B) => { const C = CAREER.data, m = gen1(C, 'maire'); const txt = (document.getElementById('start-screen').innerText || '').split('\n').filter(l => /gracié|Gracié|réfugié|riverains|vidéo|boutons ont vu|attendu|habitante|sans un mot|servi/.test(l)).slice(0, 4).join(' | ');
      return `  rapport : ${txt.slice(0, 600)}\n  réputation ${B.rep} → ${C.rep}, caisse ${B.caisse} → ${C.caisse}, maire ${B.maire} → ${m ? m.rel : null}, boutons ${B.boutons} → ${C.boutonsN}, grâces ${JSON.stringify(C.graces)}`; }, before));
    await p.screenshot({ path: CAPT + `grace_rapport_${k}.png` }); await p.close(); }
  console.log('erreurs', errs.slice(0, 8)); await b.close(); })();
