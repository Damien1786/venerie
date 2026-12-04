// Mon équipage : la carrière sur le vrai calendrier (Équipage de la Vallée de la Seudre, 2026-2027) — création, calendrier, première journée
// (la Braconne, avec l'Équipage de Levescault) sur la vraie carte, la chasse, le retour, la journée suivante (le Murat).
// Usage : node tests/reel_carriere.js ; captures : captures/evs_*.png
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1200, height: 900 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  console.log(await p.evaluate(() => { localStorage.removeItem('venerie-carriere-v1'); CAREER.data = null; openCareer(); CAREER.ui0 = { mode: 'UNIQUE', voie: 'LIEVRE', level: 'INTERMEDIAIRE' }; carRealPreset(); return 'préréglage'; }));
  await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'evs_creation.png' });
  console.log(await p.evaluate(() => { carCreate(); const C = CAREER.data, S = C.cal.slots;
    return `${C.equipage} — real ${C.real}, ${C.breed}, ${carMonte(C)}, ${S.length} jours au calendrier (${S.filter(s => s.plan === 'MOI').length} menés), objectif ${C.obj.prises} prises / ${carDays(C)} j.
  1er : ${calLbl(S[0].d)} ${evsDayTxt(S[0].r)} ; invitation : ${C.invite && C.invite.by} (avec ${C.invite && C.invite.av}) ; Saint-Hubert : ${S.filter((s, k) => calSth(C, k)).map(s => calLbl(s.d)).join(', ')}`; }));
  await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'evs_journee.png' });
  await p.evaluate(() => { CAREER.ui.tab = 'cal'; careerScreen(); }); await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'evs_calendrier.png', fullPage: true });
  await p.evaluate(() => { CAREER.ui.tab = 'jour'; careerScreen(); });
  const t0 = Date.now();
  await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => carStart())]);
  await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  await p.waitForFunction(() => document.getElementById('map-preview') || (window.state && state.gameStarted), null, { timeout: 300000 });
  console.log('journée 1 prête en', ((Date.now() - t0) / 1000).toFixed(1), 's :', await p.evaluate(() => `${MAP_KEY} « ${MAP.name} » (${REEL && REEL.id}), invité ${CAREER.run && CAREER.run.invite}, meute ${huntBreed()}, ${huntMount()}`));
  await p.screenshot({ path: CAPT + 'evs_pret.png' });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log(await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30 * 5; i++) simStep(1 / 30); state.elapsed = 1500; endGame(true, 'Pris (test)');
    const C = CAREER.data; return `après : prises ${C.stats.prises}, relation Levescault ${amiRel(C, EVS_EQ.EL)}, invite ${C.invite}`; }));
  await p.waitForTimeout(1200); await p.screenshot({ path: CAPT + 'evs_rapport.png' });
  console.log(await p.evaluate(() => { carNext(); const C = CAREER.data, R = C.cal.slots[C.cal.i].r; return `journée suivante : ${calLbl(C.date)} ${evsDayTxt(R)} — invite ${C.invite ? C.invite.by : 'aucune'}`; }));
  await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => carStart())]);
  await p.waitForFunction(() => document.getElementById('map-preview') || (window.state && state.gameStarted), null, { timeout: 300000 });
  console.log('journée 2 :', await p.evaluate(() => `${MAP_KEY} « ${MAP.name} » (${REEL && REEL.id}), cantons ${Object.values(SECTORS).map(s => s.name).join(', ')}`));
  console.log('erreurs :', errs.slice(0, 8)); await b.close(); })();
