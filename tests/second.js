// Carrière : après une prise rapide (lapin), le bouton « découpler sur un second animal » ; la seconde chasse part le même jour, l'après-midi seulement.
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  const AN = process.env.ANIMAL || 'LAPIN';
  console.log(await p.evaluate((AN) => { localStorage.removeItem('venerie-carriere-v1'); CAREER.data = null; openCareer(); CAREER.ui0 = { mode: 'UNIQUE', voie: AN, level: 'DEBUTANT' }; careerCreateScreen(); carCreate();
    const C = CAREER.data; CAREER.ui.animal = AN; return `carrière : ${carVoie(C)}, ${C.kennel.length} chiens, date ${C.date}`; }, AN));
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; carStart(); });
  await p.waitForFunction(() => document.getElementById('map-preview') || (window.state && state.gameStarted), null, { timeout: 300000 });
  await p.waitForTimeout(500); await p.evaluate(() => { window.NO_HALLALI_SCENE = true; if (!state.gameStarted && window.startGame && !CAREER.run) {} });
  if (!(await p.evaluate(() => state.gameStarted))) await p.evaluate(() => startGame());
  await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log(await p.evaluate(() => `1re chasse : ${selectedAnimal}, second=${!!CAREER.run.second}, temps ${Math.round(state.timeRemaining)} s, date ${CAREER.data.date}`));
  console.log(await p.evaluate(() => { window.NO_HALLALI_SCENE = true; state.isPaused = true; for (let i = 0; i < 30 * 5; i++) simStep(1 / 30); state.elapsed = 600; endGame(true, 'Pris (test)');
    const h = document.getElementById('start-screen').innerHTML; return `bilan : bouton second = ${/DÉCOUPLER SUR UN SECOND/.test(h)}`; }));
  const bt = await p.$('button[onclick^="carSecond"]'); if (!bt) { console.log('pas de bouton'); await b.close(); return; }
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; document.querySelector('button[onclick^="carSecond"]').click(); });
  await p.waitForFunction(() => document.getElementById('map-preview') || (window.state && state.gameStarted), null, { timeout: 300000 }); await p.waitForTimeout(500);
  if (!(await p.evaluate(() => state.gameStarted))) await p.evaluate(() => startGame());
  await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log(await p.evaluate(() => `avant : historique ${CAREER.data.history.length} ; ` + `2e chasse : ${selectedAnimal}, second=${!!(CAREER.run && CAREER.run.second)}, temps ${Math.round(state.timeRemaining)} s, date ${CAREER.data.date}, chiens ${pack.length}`));
  console.log(await p.evaluate(() => { window.NO_HALLALI_SCENE = true; state.isPaused = true; for (let i = 0; i < 30 * 3; i++) simStep(1 / 30); state.elapsed = 500; endGame(true, 'Pris (test 2)'); const h = document.getElementById('start-screen').innerHTML; const C = CAREER.data;
    return `bilan 2 : bouton second = ${/DÉCOUPLER SUR UN SECOND/.test(h)} ; historique (${C.history.length}) : ${C.history.slice(-3).map(x => x.date + ' ' + x.animal + (x.second ? ' (second)' : '')).join(' / ')}`; }));
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
