// (v9.82) Le chevreuil MIS BAS PAR LES CHIENS : coiffé en plaine, il est saisi au flanc, plie et bascule sur le flanc (0,65 s) ;
// le film rejoue la bascule (avant : le film le montrait debout au milieu des chiens).
// Mesure : l'inclinaison du corps (0° debout, 90° sur le flanc) en jeu pendant la chute, puis la même dans le film (filmPose sur l'enregistrement).
// Usage : node tests/chevreuil_bas.js   (FILE=autre.html, ANIMAL=CHEVREUIL, SEED=77, MAP=VIGNOBLE par défaut au chevreuil) ; captures : captures/cb_*.png
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'CHEVREUIL', SEED = +(process.env.SEED || 77);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, S, M]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M || (A === 'CHEVREUIL' ? 'VIGNOBLE' : pickMapFor(A)), seed: S, animal: A, level: 'INTERMEDIAIRE', autostart: true })), [ANIMAL, SEED, process.env.MAP || '']);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name, dist, hgt) => { const d = await p.evaluate(([dist, hgt]) => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(800, 500); R.outputEncoding = renderer.outputEncoding;
      const a = animalGroup.position, cam = new THREE.PerspectiveCamera(45, 1.6, 0.05, 400);
      // (le côté d'où aucun chien ne cache l'animal ; sans la colonne du guide, que le film masque aussi)
      let ang = 0, bn = 1e9; for (let k = 0; k < 16; k++) { const an = k * Math.PI / 8, cx = a.x + Math.cos(an) * dist, cz = a.z + Math.sin(an) * dist; let n = 0;
        for (const h of pack) { if (!h.mesh.visible) continue; const p = h.mesh.position, ux = cx - a.x, uz = cz - a.z, L2 = ux * ux + uz * uz, t = Math.max(0, Math.min(1, ((p.x - a.x) * ux + (p.z - a.z) * uz) / L2)); if (Math.hypot(a.x + ux * t - p.x, a.z + uz * t - p.z) < 1.3) n++; }
        const g0 = groundHeight(a.x, a.z); if (!obsFree(cx, cz, 0.8) || filmClear({ x: a.x, y: g0 + 0.3, z: a.z }, { x: cx, y: groundHeight(cx, cz) + hgt, z: cz }, 0.05) < 1) n += 5; if (n < bn) { bn = n; ang = an; } }
      const gv = guideBeacon.visible; guideBeacon.visible = false;
      cam.position.set(a.x + Math.cos(ang) * dist, groundHeight(a.x, a.z) + hgt, a.z + Math.sin(ang) * dist); cam.lookAt(a.x, groundHeight(a.x, a.z) + 0.35, a.z); R.render(scene, cam); guideBeacon.visible = gv; return R.domElement.toDataURL('image/png'); }, [dist, hgt]);
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  const r = await p.evaluate(() => {
    state.isPaused = true; window.NO_HALLALI_SCENE = false;
    for (let i = 0; i < 30 * 5; i++) simStep(1 / 30);
    // un endroit dégagé (pas de bois, pas d'eau) près du départ
    const c = camera.position; let B = null;
    for (let r = 20; r < 500 && !B; r += 20) for (let an = 0; an < 6.28 && !B; an += 0.4) { const x = c.x + Math.cos(an) * r, z = c.z + Math.sin(an) * r; let ok = true;
      for (let dx = -20; dx <= 20; dx += 5) for (let dz = -20; dz <= 20; dz += 5) { const T = getTerrainData(x + dx, z + dz); if (T.water || woodDensity(x + dx, z + dz) > 0.1 || isBlocked(x + dx, z + dz, 0.5, false, false, true)) ok = false; }
      if (ok) B = { x, z }; }
    const a = animalGroup.position; a.set(B.x, 0, B.z); a.y = groundHeight(a.x, a.z); lookFlat(animalGroup, a.x + 1, a.z); animalGroup.visible = true;
    state.hasLaunched = true; state.animalState = 'TIRED';
    const L = pack[0]; L.mesh.visible = true; L.mesh.position.set(a.x - 1.5, 0, a.z);
    pack.slice(1, 10).forEach((h, i) => { h.mesh.visible = true; h.mode = 'VOIE'; h.mesh.position.set(a.x - 6 - i, 0, a.z + (i % 3 - 1) * 2); });
    c.x = a.x - 25; c.z = a.z + 8;
    FILM.rec = null; filmRec();
    startPrise(L, `${L.name} et la meute ont pris l'animal ! (Pris)`);
    window._camAng = Math.PI / 2 + 0.5;
    window._tilt = () => { animalGroup.updateMatrixWorld(true); const up = new THREE.Vector3(0, 1, 0).applyQuaternion(animalGroup.quaternion); return Math.round(Math.acos(Math.max(-1, Math.min(1, up.y))) * 180 / Math.PI); };
    window._run = (sec) => { for (let i = 0; i < sec * 30 && state.prise; i++) { simStep(1 / 30); if (i % 3 === 0) filmRec(); } };
    return 'dégagé : ' + B.x.toFixed(0) + ',' + B.z.toFixed(0);
  });
  const log = [r];
  // jusqu'à la mise bas
  const tb = await p.evaluate(() => { for (let i = 0; i < 30 * 12 && state.prise && state.prise.stage !== 'BAS'; i++) { simStep(1 / 30); if (i % 3 === 0) filmRec(); } return state.prise ? state.prise.stage + ' à ' + state.prise.t.toFixed(1) + ' s, bascule ' + _tilt() + '°' : 'plus de prise'; });
  log.push('mis bas : ' + tb);
  const fall = [];
  for (let k = 0; k < 4; k++) { await p.evaluate(() => _run(0.2)); fall.push(await p.evaluate(() => _tilt() + '°')); if (k === 1) await shot('cb_chute.png', 4.5, 1.6); }
  await p.evaluate(() => _run(2)); await shot('cb_terre.png', 5.5, 5.5);
  log.push('en jeu, toutes les 0,2 s : ' + fall.join(' → ') + ' ; à terre : ' + await p.evaluate(() => _tilt() + '°, dos à ' + (animalGroup.position.y - groundHeight(animalGroup.position.x, animalGroup.position.z)).toFixed(2) + ' m'));
  // le film : la même chute, rejouée d'après l'enregistrement
  const fl = await p.evaluate(() => { const S = FILM.rec.S, P = state.prise, tB = S.find(s => s[16] > 0); if (!tB) return 'pas de bascule enregistrée';
    const t0 = tB[0], out = []; const m = animObj.mesh, y0 = m.position.y; FILM.q0y = P.q0 ? P.q0.y : y0; FILM.bay = new Float32Array(FILM.rec.H.length); FILM.plan = null;
    for (const dt of [-0.5, 0, 0.3, 0.6, 1.5, 2.5, 3.5]) { filmPose(t0 + dt, 0.02); out.push(`${dt >= 0 ? '+' : ''}${dt} s : ${_tilt()}°`); }
    return out.join(' ; '); });
  log.push('film : ' + fl);
  await shot('cb_film.png', 5.5, 5.5);
  console.log(log.join('\n')); console.log('erreurs', errs.slice(0, 5)); await b.close();
})();
