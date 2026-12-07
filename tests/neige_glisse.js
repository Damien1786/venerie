// v9.38 : la neige sous les pieds et la pluie dans les oreilles.
// (1) la neige est molle (fraîche) ou durcie (croûte gelée le matin, tassée sur les chemins) ; le pas du piqueux et le sabot y sont feutrés, la croûte crisse ;
// (2) sur la neige durcie, le cheval glisse dans les tournants, à l'arrêt brutal, à la réception des sauts — il se rattrape, ou il tombe ; la neige mouillée botte ;
// (3) la pluie battante assourdit : on entend la meute de moins loin (et plus sourdement), les chiens entendent moins la trompe ; le bruit de la pluie.
// Lancer : node tests/neige_glisse.js   (sortie : captures/neige_glisse.json, captures/neige_glisse.png)
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
fs.mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(300);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('CHEVREUIL'), seed: 9, season: 'HIVER', snow: true, animal: 'CHEVREUIL', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 300000 });
  await p.waitForFunction(() => !state.phase, null, { timeout: 120000 }).catch(() => {});
  let ok = true; const chk = (c, m) => { console.log((c ? '  ok  ' : '  ÉCHEC ') + m); if (!c) ok = false; }; const out = {};

  // --- 1. l'état de la neige et ce qui sonne sous le pied
  const r1 = await p.evaluate(() => {
    for (let i = 0; i < 30 * 3; i++) simStep(1 / 30);
    const W = state.wx; W.snowfall = null; W.shower = null; const c = camera.position;
    // un champ ouvert, loin des chemins et des bois
    let spot = null; for (let n = 0; n < 4000 && !spot; n++) { const x = c.x + (Math.random() - 0.5) * 600, z = c.z + (Math.random() - 0.5) * 600, t = getTerrainData(x, z);
      if (!t.wood && !t.water && t.key !== 'CHEMIN' && t.key !== 'GOUDRON' && getTerrainData(x + 25, z).key === t.key && getTerrainData(x - 25, z).key === t.key && getTerrainData(x, z + 25).key === t.key && getTerrainData(x, z - 25).key === t.key) spot = { x, z, key: t.key }; }
    const res = { spot };
    W.snowQ = { cold: 1, fresh: 0 }; weatherTick(); res.dure = { hard: +SNOWQ.hard.toFixed(2), name: state.weather.name, sol: hoofSurface(spot.x, spot.z) };
    W.snowQ = { cold: 0.5, fresh: 0.9 }; weatherTick(); res.molle = { hard: +SNOWQ.hard.toFixed(2), name: state.weather.name, sol: hoofSurface(spot.x, spot.z) };
    return res; });
  console.log('  ', JSON.stringify(r1)); out.etat = r1;
  chk(r1.dure.hard > 0.8 && r1.dure.sol === 'NEIGE_DURE' && /durcie/.test(r1.dure.name), `neige gelée du matin : « ${r1.dure.name} », le pied sonne ${r1.dure.sol}`);
  chk(r1.molle.hard < 0.2 && r1.molle.sol === 'NEIGE' && /fraîche/.test(r1.molle.name), `neige fraîche : « ${r1.molle.name} », le pied sonne ${r1.molle.sol}`);

  // --- 2. le son : on écoute chaque coup (analyseur branché sur la sortie des pas)
  const r2 = await p.evaluate(async () => {   // chaque coup rendu hors ligne (le même hoofHit, sur un contexte audio hors ligne)
    if (!HEAR.noise) { const n = audioCtx.sampleRate, b = audioCtx.createBuffer(1, n, audioCtx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; HEAR.noise = b; }
    const src = hoofHit.toString().replace(/HEAR\.hoofOut/g, 'OUTN').replace(/audioCtx/g, 'OAC'), res = {};
    for (const [kind, foot] of [['ROUTE', false], ['CHEMIN', false], ['PRE', false], ['NEIGE', false], ['NEIGE_DURE', false], ['CHEMIN', true], ['NEIGE', true], ['NEIGE_DURE', true], ['GLISSE', false]]) {
      let E = 0, ED = 0, pk = 0, N = 0;
      for (let rep = 0; rep < 6; rep++) {
        const OAC = new OfflineAudioContext(1, Math.floor(audioCtx.sampleRate * 0.6), audioCtx.sampleRate), OUTN = OAC.createGain(); OUTN.connect(OAC.destination);
        const f = new Function('OAC', 'OUTN', 'HEAR', 'return ' + src)(OAC, OUTN, HEAR); f(kind, foot ? 0.03 : 0.1, 0.8, foot);
        const d = (await OAC.startRendering()).getChannelData(0);
        for (let i = 1; i < d.length; i++) { E += d[i] * d[i]; ED += (d[i] - d[i - 1]) ** 2; pk = Math.max(pk, Math.abs(d[i])); } N++; }
      res[kind + (foot ? '_pied' : '')] = { centre: Math.round(audioCtx.sampleRate / (2 * Math.PI) * Math.sqrt(ED / E)), energie: +(1e3 * E / N).toFixed(2), crete: +(1000 * pk).toFixed(1) }; }
    return res; });
  console.log('  ', JSON.stringify(r2)); out.son = r2;
  chk(r2.NEIGE.crete < 0.6 * r2.CHEMIN.crete && r2.NEIGE.centre < r2.CHEMIN.centre, `sabot dans la neige molle : feutré (crête ${r2.NEIGE.crete} contre ${r2.CHEMIN.crete} sur un chemin ; fréquence moyenne ${r2.NEIGE.centre} Hz contre ${r2.CHEMIN.centre})`);
  chk(r2.NEIGE_DURE.centre > r2.NEIGE.centre * 1.5 && r2.NEIGE_DURE.crete < 0.8 * r2.CHEMIN.crete && r2.NEIGE_DURE_pied.crete < 0.8 * r2.CHEMIN_pied.crete, `la croûte gelée crisse (fréquence moyenne ${r2.NEIGE_DURE.centre} Hz contre ${r2.NEIGE.centre}) mais reste feutrée (crête ${r2.NEIGE_DURE.crete} contre ${r2.CHEMIN.crete} sur un chemin ; à pied ${r2.NEIGE_DURE_pied.crete} contre ${r2.CHEMIN_pied.crete})`);
  chk(r2.NEIGE_pied.crete < 0.7 * r2.CHEMIN_pied.crete, `pas du piqueux dans la neige : feutré (crête ${r2.NEIGE_pied.crete} contre ${r2.CHEMIN_pied.crete} sur un chemin)`);

  // --- 3. la pluie battante : on entend moins loin ; le bruit de la pluie
  const r3 = await p.evaluate(async () => {
    state.isPaused = false; const k = () => { hearTick(0.05); return HEAR.k; };
    rainI = 0; const k0 = k(), lp0 = HEAR.wxLp; rainI = 0.95; const k1 = k(), lp1 = HEAR.wxLp, wx = HEAR.wx; const T0 = audioCtx.currentTime;
    for (let i = 0; i < 15; i++) { await new Promise(r => setTimeout(r, 100)); rainI = 0.95; hearTick(0.05); }
    const g = HEAR.rainG ? HEAR.rainG.gain.value : -1; rainI = 0; hearTick(0.05);
    return { m0: Math.round(CONFIG.houndHearRange * k0 * DIST_K), m1: Math.round(CONFIG.houndHearRange * k1 * DIST_K), lp0: +lp0.toFixed(2), lp1: +lp1.toFixed(2), wx: +wx.toFixed(2), gain: +g.toFixed(3), audio: audioCtx.state, horloge: +(audioCtx.currentTime - T0).toFixed(2), pause: state.isPaused }; });
  console.log('  ', JSON.stringify(r3)); out.pluie = r3;
  chk(r3.m1 < 0.6 * r3.m0 && r3.lp1 < 0.65, `pluie battante : la meute s'entend jusqu'à ${r3.m1} m (contre ${r3.m0} m au sec), et plus sourdement (aigus ×${r3.lp1})`);
  if (r3.audio === 'running') chk(r3.gain > 0.05, `on entend la pluie (niveau ${r3.gain})`);

  // --- 4. à cheval : galoper en lacets, s'arrêter net — neige durcie contre neige fraîche
  const ride = (cold, fresh, mode, secs) => p.evaluate(([cold, fresh, mode, secs, spot]) => {
    state.horseRide = state.horseRide || { name: 'Gamin', age: 8, fougue: 0.3, metier: { haie: 0.8, fosse: 0.8, eau: 0.8 }, dressage: { chiens: 0.8, trompe: 0.8, fouet: 0.8 }, stats: { chutes: 0, passed: {} } };
    const R = state.horseRide; R.stats.glissades = 0; R.stats.chutes = 0; state.botte = 0; if (state.grip) state.grip.said = { hint: 1, botte: 1 };
    const W = state.wx; W.snowfall = null; W.shower = null; W.snowQ = { cold, fresh }; weatherTick();
    let chutes = 0, ns = 0; const c = camera.position, home = () => { c.x = spot.x; c.z = spot.z; state.hd = Math.random() * 6.28; camera.rotation.y = state.hd; if (state.grip) { state.grip.pd = null; state.grip.e = 0; state.grip.pv = state.spd; } };   // (on le replace : ce n'est pas un virage)
    const up = () => { state.fallAnim = null; camera.rotation.z = 0; if (!isMounted()) { parkedHorse.position.set(c.x, 0, c.z); parkedHorse.visible = true; remount(); } state.horseMove = null; };
    home(); up(); state.spd = 0; state.gait = 3; for (const k in keys) keys[k] = false;
    for (let i = 0; i < 30 * secs; i++) {
      if (Math.hypot(c.x - spot.x, c.z - spot.z) > 70) home();
      if (mode === 'lacets') { keys.w = false; keys.a = (i % 90) < 45; keys.d = !keys.a; state.gait = 3; }
      else if (mode === 'droit') { keys.w = true; keys.a = keys.d = false; camera.rotation.y = state.hd; state.gait = 3; }
      else { const k = i % 120; keys.w = k < 30; keys.a = keys.d = false; camera.rotation.y = state.hd; state.gait = keys.w ? 3 : 0;   // lancé au grand galop, puis arrêté net
        if (k === 0) { home(); state.spd = 14; if (state.grip) state.grip.pv = 14; } }
      const c0 = R.stats.chutes; simStep(1 / 30); state.timeRemaining = Math.max(state.timeRemaining, 3000);
      if (!isMounted() || state.fallAnim) { if (R.stats.chutes > c0) chutes++; up(); state.spd = 0; }
    }
    for (const k in keys) keys[k] = false;
    return { hard: +SNOWQ.hard.toFixed(2), glissades: R.stats.glissades, chutes, botte: +(state.botte || 0).toFixed(2) }; }, [cold, fresh, mode, secs, r1.spot]);
  const dL = await ride(1, 0, 'lacets', 120), mL = await ride(0.5, 0.9, 'lacets', 120), dD = await ride(1, 0, 'droit', 60), dA = await ride(1, 0, 'arret', 120), mA = await ride(0.5, 0.9, 'arret', 120);
  out.cheval = { dureLacets: dL, molleLacets: mL, dureDroit: dD, dureArret: dA, molleArret: mA }; console.log('  ', JSON.stringify(out.cheval));
  chk(dL.glissades >= 10 && mL.glissades <= 1, `galop en lacets, 2 min : ${dL.glissades} glissade(s) dont ${dL.chutes} chute(s) sur neige durcie, ${mL.glissades} sur neige fraîche`);
  chk(dD.glissades <= 1, `galop droit sur neige durcie, 1 min : ${dD.glissades} glissade(s)`);
  chk(dA.glissades >= 2 && mA.glissades === 0, `arrêts nets au galop, 2 min : ${dA.glissades} glissade(s) sur neige durcie (${dA.chutes} chute(s)), ${mA.glissades} sur neige fraîche`);
  chk(dL.chutes + dA.chutes < dL.glissades + dA.glissades, 'le plus souvent, il se rattrape');

  // la neige mouillée qui botte (redoux de l'après-midi)
  const rb = await p.evaluate(() => { const W = state.wx; W.snowQ = { cold: 0.05, fresh: 0 }; const h0 = state.timeRemaining; state.timeRemaining = state.dayTotal * 0.45; dayTick(); weatherTick(); const wet = SNOWQ.wet, hard = SNOWQ.hard;
    state.botte = 0; state.shove = null; state.jumpT = 0; for (let i = 0; i < 30 * 200; i++) snowGrip(1 / 30, true, 12, { x: 0, z: -1 }); const b1 = state.botte;
    for (let i = 0; i < 30 * 40; i++) snowGrip(1 / 30, true, 1, { x: 0, z: -1 }); const b2 = state.botte; state.timeRemaining = h0; dayTick();
    return { wet: +wet.toFixed(2), hard: +hard.toFixed(2), galop: +b1.toFixed(2), pas: +b2.toFixed(2), name: (weatherTick(), state.weather.name) }; });
  console.log('  ', JSON.stringify(rb)); out.botte = rb;
  chk(rb.wet > 0.5 && rb.galop > 0.6 && rb.pas < 0.2, `neige mouillée : elle botte au galop (${rb.galop}), il se débotte au pas (${rb.pas})`);

  // --- 5. les sauts : la réception glisse sur la croûte
  const r5 = await p.evaluate(() => { const c = camera.position, res = {};
    for (const [nm, cold, fresh] of [['dure', 1, 0], ['molle', 0.5, 0.9]]) { state.wx.snowQ = { cold, fresh }; state.timeRemaining = state.dayTotal; weatherTick(); let sl = 0, ch = 0, fa = 0;
      for (let i = 0; i < 2000; i++) { state.landSlip = false; state.jumpDir = null; startJump('fosse', 13, 'OK'); if (state.landSlip) { sl++; if (state.jumpFate === 'CHUTE') ch++; } if (state.jumpFate !== 'OK') fa++; state.jumpT = 0; state.jumpCd = 0; }
      res[nm] = { glisse: +(sl / 20).toFixed(1), chute: +(ch / 20).toFixed(1), rate: +(fa / 20).toFixed(1) }; }
    state.landSlip = false; return res; });
  console.log('  ', JSON.stringify(r5)); out.sauts = r5;
  chk(r5.dure.glisse > 3 && r5.molle.glisse === 0 && r5.dure.chute < r5.dure.glisse, `fossé au galop : la réception glisse ${r5.dure.glisse} % du temps sur neige durcie (chute ${r5.dure.chute} %), jamais sur neige fraîche`);

  // une glissade, vue de la selle
  await p.evaluate(() => { state.wx.snowQ = { cold: 1, fresh: 0 }; weatherTick(); const c = camera.position; if (!isMounted()) { parkedHorse.position.set(c.x, 0, c.z); remount(); }
    state.grip.e = 0.5; state.grip.cd = 0; state.horseApt = { pied: 50, solide: 1 }; state.spd = 13; snowGrip(1 / 30, true, 13, { x: Math.sin(state.hd), z: Math.cos(state.hd) }); state.isPaused = true; for (const id of ['pause-screen', 'context-prompt']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; } renderWorld(); });
  await p.waitForTimeout(400); await p.screenshot({ path: CAPT + 'neige_glisse.png' });
  fs.writeFileSync(CAPT + 'neige_glisse.json', JSON.stringify(out, null, 1));
  console.log('erreurs', errs.slice(0, 5)); chk(!errs.length, 'pas d\'erreur'); console.log(ok ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1);
})();
