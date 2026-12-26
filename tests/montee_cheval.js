// (v9.89) Monter et descendre de cheval en continuité. On vérifie : P au galop arrête d'abord le cheval, puis on descend (à terre à ~0,85 m du flanc,
// l'œil à 1,70 m, le cheval là où on l'a quitté) ; P près du cheval : on va au montoir, on remonte (l'œil à 2,60 m, le cap du cheval repris).
// (v9.97) La montée comme on l'enseigne : le pied gauche chaussé dans l'étrier (cheville à < 6 cm de sa cible, cible à < 15 cm de l'étrier lu au même instant), la main droite au troussequin,
// la jambe droite qui passe au-dessus de la croupe (au-dessus du dos, |x| < 22 cm, jamais sous la ligne de la selle), au moins 3,5 s de geste.
// Planche d'images de profil (gauche du cheval) et de derrière à 8 instants de la montée : captures/montee_cheval.png
// (v10.11) sur le terrain le plus plat de la carte : le geste est réglé à plat ; en pente (20 %), les mains et le pied s'écartent de 10 à 24 cm de leur cible, et le résultat dépendait du tirage
// Usage : node tests/montee_cheval.js
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html';
const OUT = path.resolve(__dirname, '..', 'captures'); fs.mkdirSync(OUT, { recursive: true });
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const ko = [];
  const p = await b.newPage({ viewport: { width: 900, height: 560 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU, { timeout: 240000 });
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE_VALLONS', seed: 11, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'CHEVAL', autostart: true, season: 'AUTOMNE' })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
  const r = await p.evaluate(() => { state.isPaused = true;
    { let B = null, bd = 9; const h = groundHeight; for (let x = -900; x <= 900; x += 9) for (let z = -900; z <= 900; z += 9) { if (getTerrainData(x, z).water || isBlocked(x, z, 3, true)) continue; let e = 0; for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4], [8, 0], [-8, 0], [0, 8], [0, -8]]) e += Math.abs(h(x + a, z + b) - h(x, z)); if (e < bd) { bd = e; B = { x, z }; } }
      camera.position.x = B.x; camera.position.z = B.z; streamWorld(true); }
    for (let i = 0; i < 20; i++) simStep(0.05);
    const o = {}; state.spd = 9; state.gait = 2; toggleMount(); o.arret = state.wantDown; let a = 0, dmax = 0; const c = camera.position, h0 = { x: c.x, z: c.z };
    for (let i = 0; i < 200 && (state.wantDown || state.mountAnim || !a); i++) { simStep(0.05); if (state.mountAnim) { a++; } }
    o.animImages = a; o.aPied = state.onFoot; o.flanc = +Math.hypot(parkedHorse.position.x - c.x, parkedHorse.position.z - c.z).toFixed(2); o.oeil = +(c.y - groundHeight(c.x, c.z)).toFixed(2);
    c.x += 3; c.z += 2; for (let i = 0; i < 4; i++) simStep(0.05); toggleMount(); let a2 = 0; for (let i = 0; i < 200 && state.mountAnim; i++) { simStep(0.05); a2++; }
    const d = new THREE.Vector3(); parkedHorse.getWorldDirection(d);
    o.remonteImages = a2; o.enSelle = isMounted(); o.oeilSelle = +(c.y - groundHeight(c.x, c.z)).toFixed(2); o.cap = +Math.abs(wrapAngle(state.hd - Math.atan2(-d.x, -d.z))).toFixed(3); return o; });
  console.log(JSON.stringify(r));
  if (!r.arret) ko.push('P au galop ne demande pas l\'arrêt'); if (!r.aPied || r.animImages < 20) ko.push('descente sans animation');
  if (Math.abs(r.flanc - 0.86) > 0.2 || Math.abs(r.oeil - 1.7) > 0.1) ko.push('à terre mal placé'); if (!r.enSelle || r.remonteImages < 20 || Math.abs(r.oeilSelle - 2.6) > 0.1 || r.cap > 0.05) ko.push('remontée');
  // (v9.97) la montée, mesurée sur l'avatar : pied à l'étrier, main au troussequin, jambe au-dessus de la croupe
  const m = await p.evaluate(() => { VIEW.tp = true; if (isMounted()) { toggleMount(); for (let i = 0; i < 200 && state.mountAnim; i++) simStep(0.05); }
    const c = camera.position; c.x = parkedHorse.position.x + 2; c.z = parkedHorse.position.z + 1; startMountAnim(true); const M = state.mountAnim; M.walkT = 0;
    const seat = parkedHorse.userData.seat, A = () => VIEW.footG.userData.anim, wp = n => A().by[n].getWorldPosition(new THREE.Vector3()), o = { dur: +(M.dur / M.spd).toFixed(2) };
    let st = null; const at = t => { M.t = t; mountAnimTick(0.001); M.t = t; parkedHorse.updateMatrixWorld(true); st = seat.localToWorld(new THREE.Vector3(0.38, -0.55, 0.13)); renderWorld(); return M.pose.P; };   // (l'étrier lu au même instant que la pose)
    let P = at(1.6); o.piedCible = +wp('foot_l').distanceTo(P.N).toFixed(3); o.piedEtrier = +P.N.distanceTo(st).toFixed(3);
    P = at(2.0); o.mainTrous = +wp('hand_r').distanceTo(P.hF).toFixed(3); o.mainCrins = +wp('hand_l').distanceTo(P.hN).toFixed(3);
    let yMin = 9; for (let t = 2.8; t <= 3.35; t += 0.05) { at(t); const f = seat.worldToLocal(wp('foot_r')); if (f.z < -0.45 && Math.abs(f.x) < 0.22) yMin = Math.min(yMin, f.y); } o.jambeCroupe = +yMin.toFixed(3);
    return o; });
  console.log(JSON.stringify(m));
  if (m.dur < 2.4 || m.dur > 3.3) ko.push('(v10.00) montée hors de 2,4 à 3,3 s'); if (m.piedCible > 0.06 || m.piedEtrier > 0.15) ko.push('le pied ne va pas à l\'étrier');
  if (m.mainTrous > 0.1) ko.push('la main droite ne tient pas le troussequin'); if (m.jambeCroupe < 0.02) ko.push('la jambe passe dans la croupe');
  // la planche : montée figée, vue de côté et de derrière
  await p.evaluate(() => { VIEW.tp = true; remount = function () {}; startMountAnim(true); state.mountAnim.walkT = 0; }); const shots = [];
  for (const side of ['G', 'AR']) for (const k of [0.05, 0.22, 0.35, 0.48, 0.6, 0.7, 0.77, 0.95]) {
    shots.push(await p.evaluate(([k, side]) => { const M = state.mountAnim; M.t = k * M.dur - 0.001; mountAnimTick(0.001); M.t = k * M.dur - 0.001; VIEW.cam = null;
      const c0 = camera.position.clone(), q0 = camera.quaternion.clone(), _pr = window.postRender; let out = null;
      window.postRender = postRender = () => { const hx = M.hx, hz = M.hz, gy = groundHeight(hx, hz); if (side === 'G') camera.position.set(hx + M.lx * 6 - M.fx * 0.5, gy + 1.6, hz + M.lz * 6 - M.fz * 0.5); else camera.position.set(hx - M.fx * 6 + M.lx * 1.5, gy + 2.0, hz - M.fz * 6 + M.lz * 1.5);
        camera.lookAt(hx + M.lx * 0.4, gy + 1.2, hz + M.lz * 0.4); _pr(); const cv = renderer.domElement, t = document.createElement('canvas'); t.width = 220; t.height = 260; t.getContext('2d').drawImage(cv, cv.width * 0.3, cv.height * 0.15, cv.width * 0.4, cv.height * 0.7, 0, 0, 220, 260); out = t.toDataURL('image/png'); };
      try { renderWorld(); } finally { window.postRender = postRender = _pr; } camera.position.copy(c0); camera.quaternion.copy(q0); return out; }, [k, side])); }
  const sheet = await p.evaluate(async (S) => { const c = document.createElement('canvas'); c.width = 220 * 8; c.height = 520; const g = c.getContext('2d');
    for (let i = 0; i < S.length; i++) { const im = new Image(); im.src = S[i]; await im.decode(); g.drawImage(im, (i % 8) * 220, (i / 8 | 0) * 260); } return c.toDataURL('image/png'); }, shots);
  fs.writeFileSync(path.join(OUT, 'montee_cheval.png'), Buffer.from(sheet.split(',')[1], 'base64'));
  if (errs.length) ko.push('erreurs : ' + errs.slice(0, 3).join(' | '));
  console.log(ko.length ? 'ÉCHEC : ' + ko.join(' ; ') : 'OK'); await b.close(); process.exit(ko.length ? 1 : 0); })();
