// Les pieds dans la boue pendant la chasse : combien l'animal (et les autres) en laisse, et la vue à pied, tout près.
// Usage : node tests/boue.js (ANIMAL=LIEVRE, METEO=BRUINE, MAP=PLAINE, DUREE=240) ; captures : captures/boue_*.png
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const A = process.env.ANIMAL || 'LIEVRE', METEO = process.env.METEO || 'BRUINE', MAP = process.env.MAP || 'PLAINE', DUREE = +(process.env.DUREE || 240);
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, M]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 21, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), [A, MAP]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  await p.evaluate((W) => { state.isPaused = true; state.weather = state.weatherBase = WEATHERS.find(w => w.key === W); state.wx = { said: {} }; }, METEO);
  for (let t = 0; t < DUREE; t += 20) { const r = await p.evaluate(() => { for (let i = 0; i < 600; i++) { if (state.prise || !state.gameStarted) break; simStep(1 / 30); } return `${state.elapsed.toFixed(0)} s ${state.animalState} lancé ${state.hasLaunched} pieds ${MUD.sets.map(S => (S.main ? 'ANIMAL ' : (S.w && S.w.key || '?') + ' ') + Math.min(S.n, MUD.N)).join(', ')}`; }); if (t % 60 === 0) console.log(r); }
  console.log(await p.evaluate(() => { const S = MUD.sets.find(q => q.main && q.n) || MUD.sets.find(q => q.n); if (!S) return 'aucun pied dans la boue';
    let i = Math.max(0, Math.min(S.n, MUD.N) - 3); for (let j = Math.min(S.n, MUD.N) - 3; j > 6; j--) { const q = S.pts[j]; if (q && /CHEMIN|LABOUR|MARAIS|SEMIS/.test(getTerrainData(q.x, q.z).key) && Math.hypot(S.pts[j - 4].x - q.x, S.pts[j - 4].z - q.z) < 5) { i = j; break; } } const P = S.pts[i]; const c = camera.position; if (isMounted()) toggleMount();
    const a = Math.atan2(S.pts[Math.max(0, i - 6)].x - P.x, S.pts[Math.max(0, i - 6)].z - P.z) || 0;
    c.set(P.x - Math.sin(a) * 1.6, groundHeight(P.x, P.z) + CONFIG.foot.eye, P.z - Math.cos(a) * 2.2); camera.rotation.set(-0.62, Math.atan2(c.x - P.x, c.z - P.z), 0, 'YXZ'); camera.updateMatrixWorld();
    streamWorld(true); applySky(); renderWorld(); for (const el of document.body.children) if (el.id !== 'canvas-container' && el.tagName !== 'SCRIPT') el.style.visibility = 'hidden';
    window._PP = P; return `vue : ${S.main ? 'l’animal de chasse' : S.w.key} sur ${getTerrainData(P.x, P.z).name} (boue ${mudAt(P.x, P.z).toFixed(2)})`; }));
  await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'boue_pres.png' });
  console.log(await p.evaluate(() => { for (const el of document.body.children) if (el.id !== 'canvas-container' && el.tagName !== 'SCRIPT') el.style.visibility = ''; state.loupe = null; huntLoupe();
    const d = document.getElementById('loupe-desc'); return 'loupe : ' + (d ? d.innerText.replace(/\n/g, ' | ').slice(0, 300) : '?'); }));
  await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'boue_loupe.png' });
  console.log('erreurs', errs.slice(0, 6)); await b.close(); })();
