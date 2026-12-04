// Lumière et météo du matin : soleil bas qui monte, brume qui se lève, gelée blanche qui fond au soleil et tient à l'ombre.
// Usage : node tests/meteo.js (METEO=GELEE|BROUILLARD|COUVERT|SEC, SAISON=AUTOMNE, MAP=BOCAGE, ANIMAL=LIEVRE — le territoire doit convenir à l'animal) ; captures : captures/meteo_<METEO>_<f>.png
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const METEO = process.env.METEO || 'GELEE', SAISON = process.env.SAISON || 'AUTOMNE', MAP = process.env.MAP || 'BOCAGE', AN = process.env.ANIMAL || 'LIEVRE', FS = (process.env.FS || '0,0.12,0.25,0.45').split(',').map(Number);
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error' || /ERROR|THREE\.WebGLProgram/.test(m.text())) errs.push('console: ' + m.text().slice(0, 400)); });
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([M, S, AN]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 5, animal: AN, season: S, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), [MAP, SAISON, AN]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log(await p.evaluate((W) => { state.isPaused = true; window.NO_HALLALI_SCENE = true; state.weather = state.weatherBase = WEATHERS.find(w => w.key === W); state.wx = null; for (let i = 0; i < 10; i++) simStep(1 / 30);
    // une lisière : un pré devant, le bois derrière, regard vers le soleil du matin (sud-est)
    let best = null; for (let k = 0; k < 30000; k++) { const x = (Math.random() - 0.5) * CONFIG.pathLimit * 1.6, z = (Math.random() - 0.5) * CONFIG.pathLimit * 1.6, t = getTerrainData(x, z);
      if (t.wood || t.water || t.cover > 0.3) continue; const w = woodDensity(x + 40, z + 40), w0 = woodDensity(x - 30, z - 30); if (w > 0.4 && w0 < 0.15) { best = { x, z }; break; } }
    if (!best) best = { x: 0, z: 0 }; window._P = best; return 'lisière ' + JSON.stringify(best) + ', temps ' + state.weather.name; }, METEO));
  for (const f of FS) {
    for (const look of ['soleil', 'dos']) {
      const r = await p.evaluate(([f, look]) => { state.timeRemaining = state.dayTotal * (1 - f); state.elapsed = 60 + f * 1500; weatherTick(); for (let i = 0; i < 40; i++) updateFog(1 / 10);
        const c = camera.position, P = window._P; c.set(P.x, groundHeight(P.x, P.z) + CONFIG.foot.eye, P.z); applySky();
        const s = POST.sunW, yaw = Math.atan2(-s.x, -s.z) + (look === 'dos' ? Math.PI : 0.35); camera.rotation.set(look === 'dos' ? -0.12 : 0.02, yaw, 0, 'YXZ'); camera.updateMatrixWorld();
        streamWorld(true); applySky(); renderWorld(); for (const el of document.body.children) if (el.id !== 'canvas-container' && el.tagName !== 'SCRIPT') el.style.visibility = 'hidden';
        return `f=${f} ${dayLegal(DAY.h)} soleil ${(Math.asin(DAY.sinEl) * 57.3).toFixed(1)}° brume ${DAY.mist.toFixed(2)} givre ${DAY.frostB.toFixed(2)} brouillard ${scene.fog.density.toFixed(4)} — ${state.weather.name} : ${state.weather.note} — ${duskLabel(f)}`; }, [f, look]);
      if (look === 'soleil') console.log(r);
      await p.waitForTimeout(300); await p.screenshot({ path: CAPT + `meteo_${METEO}_${f}_${look}.png` });
    } }
  console.log('erreurs', errs.slice(0, 6)); await b.close(); })();
