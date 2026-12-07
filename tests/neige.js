// v9.36 : la neige. Le pays blanc (sol, herbe), le temps « Neige au sol », les flocons quand il neige, et les pieds dans la neige :
// le lièvre au galop laisse des groupes de quatre pieds (antérieurs l'un derrière l'autre, postérieurs côte à côte devant), espacés selon sa vitesse ;
// la neige fraîche couvre les pieds déjà passés. Lancer : node tests/neige.js   (captures : captures/neige_*.png)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
require('fs').mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(300);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('LIEVRE'), seed: 5, season: 'HIVER', snow: true, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'PIED', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 300000 });
  await p.waitForFunction(() => !state.phase, null, { timeout: 120000 }).catch(() => {});
  let ok = true; const chk = (c, m) => { console.log((c ? '  ok  ' : '  ÉCHEC ') + m); if (!c) ok = false; };
  const r1 = await p.evaluate(() => { const c = GROUND_LOW.getContext('2d'), d = c.getImageData(0, 0, GROUND_LOW.width, GROUND_LOW.height).data; let L = 0, n = 0, w = 0;
    for (let i = 0; i < d.length; i += 4 * 97) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; L += l; n++; if (l > 200) w++; }
    return { snow: SNOW, wx: state.weather.key, name: state.weather.name, lum: Math.round(L / n), white: Math.round(100 * w / n), frost: FROSTU.uFrost.value }; });
  chk(r1.snow && r1.wx === 'NEIGE', `temps du jour : ${r1.name}`);
  chk(r1.white > 55, `le pays est blanc (${r1.white} % du sol, luminosité moyenne ${r1.lum})`);
  // la chasse : on la laisse courir jusqu'à ce que le lièvre ait fait un bon bout de chemin
  const r2 = await p.evaluate(() => { let n = 0; for (; n < 30 * 900 && state.gameStarted && !(state.hasLaunched && mainLog.length > 400); n++) simStep(1 / 30);
    for (let i = 0; i < 30 * 30 && state.gameStarted; i++) simStep(1 / 30);
    for (let i = 0; i < 10; i++) mudTick(0.31);
    const S = MUD.sets.find(q => q.main); if (!S) return { none: true, launched: state.hasLaunched, log: mainLog.length };
    const P = S.pts.filter(Boolean), gaps = []; for (let i = 1; i < P.length; i++) { const g = Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); if (g < 6) gaps.push(g); }
    gaps.sort((a, b) => a - b);
    return { launched: state.hasLaunched, t: Math.round(state.elapsed), log: mainLog.length, galop: S.galop, n: S.n, others: MUD.sets.length - 1, g10: gaps[Math.floor(gaps.length * 0.1)], g50: gaps[gaps.length >> 1], g90: gaps[Math.floor(gaps.length * 0.9)] }; });
  console.log('  chasse :', JSON.stringify(r2));
  chk(!r2.none && r2.galop === 1 && r2.n > 50, `les pieds du lièvre marquent dans la neige (${r2.n} groupes)`);
  chk(r2.g10 < r2.g90 && r2.g90 > 1.6, `les bonds s'allongent quand il va vite (écart entre groupes : 10 % ${r2.g10 && r2.g10.toFixed(2)}, médiane ${r2.g50 && r2.g50.toFixed(2)}, 90 % ${r2.g90 && r2.g90.toFixed(2)} m)`);
  // les captures : un groupe de pieds vu d'en haut, puis de biais à hauteur d'homme
  const hide = () => p.evaluate(() => { state.isPaused = true; for (const id of ['pause-screen', 'lost-warning', 'context-prompt', 'ui-layer', 'crosshair', 'start-screen', 'fanfare-banner', 'event-alert', 'minimap']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; } });
  const place = await p.evaluate(() => { const S = MUD.sets.find(q => q.main), P = S.pts.filter(Boolean); let best = null;
    for (let i = 5; i < P.length - 5; i++) { const a = P[i], t = getTerrainData(a.x, a.z); if (t.wood || woodDensity(a.x, a.z) > 0.1 || t.water) continue; const g = Math.hypot(P[i + 1].x - a.x, P[i + 1].z - a.z); if (g > 1.2 && g < 3 && (!best || Math.abs(g - 2) < best.e)) best = { i, e: Math.abs(g - 2), a, b: P[i + 1] }; }
    window._pp = best; return best ? { x: best.a.x, z: best.a.z } : null; });
  chk(!!place, 'un groupe de pieds en terrain découvert pour la capture');
  if (place) {
    await hide();
    await p.evaluate(() => { const { a, b } = window._pp, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; camera.position.set(mx, groundHeight(mx, mz) + 3.2, mz + 0.01); camera.fov = 55; camera.updateProjectionMatrix(); camera.lookAt(mx, groundHeight(mx, mz), mz);
      streamWorld(true); try { updateFog(10); } catch (e) {} applySky(); renderWorld(); });
    await p.waitForTimeout(300); await p.evaluate(() => renderWorld()); await p.screenshot({ path: CAPT + 'neige_pieds_haut.png' });
    await p.evaluate(() => { const { a, b } = window._pp, ux = (b.x - a.x), uz = (b.z - a.z), l = Math.hypot(ux, uz), x = a.x - ux / l * 4.5 + uz / l * 1.2, z = a.z - uz / l * 4.5 - ux / l * 1.2;
      camera.position.set(x, groundHeight(x, z) + 1.6, z); camera.fov = 60; camera.updateProjectionMatrix(); camera.lookAt(b.x + ux / l * 3, groundHeight(b.x, b.z), b.z + uz / l * 3); renderWorld(); });
    await p.waitForTimeout(200); await p.evaluate(() => renderWorld()); await p.screenshot({ path: CAPT + 'neige_pieds_sol.png' });
  }
  // il neige : les flocons, puis la neige fraîche couvre les pieds déjà passés
  const r3 = await p.evaluate(() => { const B = state.weatherBase; state.wx.snowfall = { at: 0, dur: 400, I: 0.9, ph: 0 }; weatherTick(); state.isPaused = false; state.phase = null;
    const before = MUD.sets.reduce((a, S) => a + S.pts.filter(Boolean).length, 0); for (let i = 0; i < 40; i++) snowTick(0.1); const flakes = !!(SNOWFALL.L && SNOWFALL.L[0].pts.visible);
    for (let i = 0; i < 30 * 125 && state.gameStarted; i++) simStep(1 / 30); weatherTick(); mudTick(0.31);
    const t0 = state.wx.snowfall.t0, old = MUD.sets.reduce((a, S) => a + S.pts.filter(q => q && q.t >= 0 && q.t < t0).length, 0), after = MUD.sets.reduce((a, S) => a + S.pts.filter(Boolean).length, 0);
    return { name: state.weather.name, flakes, before, after, old, done: state.wx.snowfall.done }; });
  chk(r3.flakes && /neige|flocon/i.test(r3.name), `il neige : flocons (${r3.name})`);
  chk(r3.done && r3.before > 0 && r3.old === 0, `la neige fraîche a couvert les pieds d'avant (${r3.before} pieds avant la neige, ${r3.old} encore visibles ; ${r3.after} pieds frais marqués depuis)`);
  // l'intensité : quelques flocons, puis la neige qui tombe dru, à gros flocons ; et la pluie, de la bruine à la forte averse
  const shot = async (name, I) => { const r = await p.evaluate((I) => { const SF = state.wx.snowfall; SF.t0 = state.elapsed - 100; SF.dur = 400; SF.I = I; SF.ph = 0; weatherTick();
      SNOWFALL.I = state.weather.precip; for (let i = 0; i < 40; i++) snowTick(0.05); camera.fov = 70; camera.updateProjectionMatrix(); renderWorld();
      return { name: state.weather.name, I: +state.weather.precip.toFixed(2), fine: SNOWFALL.L[0].pts.geometry.drawRange.count, gros: SNOWFALL.L[1].pts.geometry.drawRange.count, taille: +SNOWFALL.L[1].pts.material.size.toFixed(3) }; }, I);
    await p.screenshot({ path: CAPT + name }); return r; };
  const faible = await shot('neige_flocons_faible.png', 0.22), fort = await shot('neige_flocons.png', 1);
  console.log('  faible :', JSON.stringify(faible), '\n  forte  :', JSON.stringify(fort));
  chk(faible.gros === 0 && fort.gros > 1000 && fort.fine > 2 * faible.fine && fort.taille > 0.2 && /gros flocons/.test(fort.name), `flocons selon l'intensité : « ${faible.name} » (${faible.fine} fins, ${faible.gros} gros) → « ${fort.name} » (${fort.fine} fins, ${fort.gros} gros)`);
  const rn = await p.evaluate(() => { const out = {}; state.wx.snowfall.dur = 0; for (const [k, I] of [['bruine', null], ['averse', 0.95]]) {
      if (I == null) { state.wx.shower = null; state.weatherBase = Object.assign({}, WEATHERS.find(w => w.key === 'BRUINE')); }
      else state.wx.shower = { at: 0, t0: state.elapsed - 100, dur: 400, I, ph: 0 };
      weatherTick(); rainI = state.weather.precip; updateRain(0.05); out[k] = { name: state.weather.name, I: state.weather.precip, traits: rainGeo.drawRange.count / 2, vis: rain.visible }; }
    return out; });
  console.log('  pluie :', JSON.stringify(rn));
  chk(rn.bruine.vis && rn.averse.vis && rn.averse.traits > 3 * rn.bruine.traits, `pluie selon l'intensité : bruine ${rn.bruine.traits} gouttes → ${rn.averse.name.toLowerCase()} ${rn.averse.traits}`);
  console.log('erreurs', errs.slice(0, 6)); ok = ok && !errs.length; console.log(ok ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1);
})();
