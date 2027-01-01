// Les honneurs du pied et la curée jouée : après l'hallali, choisir à qui présenter le pied ; puis tenir la meute à la nappe, découvrir la curée, « Ensemble ! ».
// Un robot la joue : MODE=bon (il tient la meute au fouet, lève la nappe à la fin de la fanfare), MODE=passif (il ne fait rien), MODE=echap (il passe la curée).
// Usage : node tests/curee.js   (FILE=autre.html, ANIMAL=CERF, MODE=passif) ; captures : captures/cu_*.png
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'CHEVREUIL', MODE = process.env.MODE || 'bon';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 31, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name) => { const d = await p.evaluate(() => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(900, 560); R.outputEncoding = renderer.outputEncoding; R.localClippingEnabled = true;
      const cam = new THREE.PerspectiveCamera(camera.fov, 900 / 560, 0.05, 600); cam.position.copy(camera.position); cam.quaternion.copy(camera.quaternion); R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  const log = [];
  log.push(await p.evaluate(() => {
    state.isPaused = true; for (let i = 0; i < 30 * 10; i++) simStep(1 / 30);
    // l'animal pris, en clairière près du piqueux
    const c = camera.position, a = animalGroup.position; let best = null;
    for (let k = 0; k < 400 && !best; k++) { const x = c.x + (Math.random() - 0.5) * 120, z = c.z + (Math.random() - 0.5) * 120, t = getTerrainData(x, z); if (!t.water && obsFree(x, z, 6) && t.cover < 0.4) best = { x, z }; }
    best = best || { x: c.x + 12, z: c.z }; a.set(best.x, 0, best.z); a.y = groundHeight(a.x, a.z); c.x = a.x + 10; c.z = a.z + 3; streamWorld(true);
    state.hasLaunched = true; animalGroup.visible = true;
    startHallaliScene(true, `${pack[0].name} et la meute ont pris ${GAME_TYPES[selectedAnimal].le} ! (Pris)`);
    for (let i = 0; i < 30 * 3; i++) simStep(1 / 30);
    state.isPaused = true;   // (la scène de l'hallali remet le jeu en marche : on le garde en pause, le test mène le temps)
    halKey('Space');   // on passe l'hallali par terre : les honneurs du pied
    const O = HAL.hon; return `honneurs : ${O ? O.st : 'non'} — candidats : ${O ? O.cands.map((c, i) => (i + 1) + '. ' + c.who + ' (' + c.why + ')').join(' ; ') : '-'}`;
  }));
  await p.evaluate(() => { for (let i = 0; i < 30 * 2; i++) simStep(1 / 30); }); await shot('cu_choix.png');
  await p.screenshot({ path: CAPT + 'cu_choix_ecran.png' });   // l'écran du choix, avec ses boutons
  log.push(await p.evaluate(() => { state.isPaused = true; halKey('Digit2'); let t = 0; while (HAL.hon && HAL.hon.st !== 'PRESENTE' && t < 20) { simStep(1 / 30); t += 1 / 30; }
    for (let i = 0; i < 30 * 1.5; i++) simStep(1 / 30); const O = HAL.hon; return `choisi : ${O && O.c.who} ; présentation après ${t.toFixed(1)} s : ${O && O.st}`; }));
  await shot('cu_honneurs.png');
  if (process.env.DEBUG_BOMBE) {  console.log('DEBUG positions', await p.evaluate(() => { const O = HAL.hon; if (!O || !O.hat) return '-'; O.hat.updateMatrixWorld(true); const h = O.hat.getWorldPosition(new THREE.Vector3()), pg = O.pied.getWorldPosition(new THREE.Vector3()); const bb = new THREE.Box3(); O.pied.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) { o.geometry.computeBoundingBox(); bb.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } }); const f = (v) => v.toArray().map(x => x.toFixed(2)).join(','); return `bombe ${f(h)} ; pied (origine) ${f(pg)} ; tresse ${f(bb.min)} → ${f(bb.max)} ; piqueux ${f(O.pq.position)} ; honoré ${f(O.c.g.position)}`; }));
    console.log('DEBUG présentation', await p.evaluate(() => HAL.hon ? `st=${HAL.hon.st} depuis ${(HAL.hon.t - (HAL.hon.t1 || 0)).toFixed(1)} s, fin à ${((HAL.hon.endAt || 0) - (HAL.hon.t1 || 0)).toFixed(1)} s, pied sur la bombe=${HAL.hon.pied && HAL.hon.pied.parent === HAL.hon.hat}, PH=${!!HAL.hon.PH}` : 'finie'));
    const info = await p.evaluate(() => HAL.hon ? '' : `honneurs finis : cur=${!!HAL.cur} on=${HAL.on} honneurs=${JSON.stringify(state.honneurs && state.honneurs.c.who)} verdict=${state.honneurs && state.honneurs.txt}`); if (info) console.log('DEBUG', info); else { const d = await p.evaluate(() => { const O = HAL.hon, h = O.hat.getWorldPosition(new THREE.Vector3()), R = window._R; const cam = new THREE.PerspectiveCamera(40, 900 / 560, 0.02, 50);
      const q = O.pq.position, fx = h.x - q.x, fz = h.z - q.z, fl = Math.hypot(fx, fz) || 1; cam.position.set(h.x - fz / fl * 1.1, h.y + 0.75, h.z + fx / fl * 1.1); cam.lookAt(h); R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
    fs.writeFileSync(CAPT + 'cu_bombe.png', Buffer.from(d.split(',')[1], 'base64')); } }
  await p.evaluate(() => { let t = 0; while (HAL.hon && !(HAL.honored && HAL.honored.pied) && t < 15) { simStep(1 / 30); t += 1 / 30; } for (let i = 0; i < 20; i++) simStep(1 / 30); }); await shot('cu_recu.png');
  log.push(await p.evaluate(() => { const O = HAL.hon; if (!O || !O.hat) return 'pas de bombe'; const P = O.pq.position, h = O.hat.position; let n = 0; O.hat.traverse(o => { if (o.isMesh) n++; }); return `bombe : (${(h.x - P.x).toFixed(2)}, ${(h.y - P.y).toFixed(2)}, ${(h.z - P.z).toFixed(2)}) du piqueux, ${n} pièces, visible=${O.hat.visible}, dans la scène=${!!O.hat.parent}`; }));
  log.push(await p.evaluate(() => { let t = 0; while (HAL.on && !HAL.cur && t < 75) { simStep(1 / 30); t += 1 / 30; }
    return `curée commencée ${t.toFixed(1)} s plus tard : ${!!HAL.cur}, tête sur la nappe : ${!!(HAL.cur && HAL.cur.tete)}, chiens : ${HAL.hounds.length}, honneurs=${JSON.stringify(state.honneurs && state.honneurs.who)}`; }));
  await p.evaluate(() => { window._jf = []; const pf = playFanfare; playFanfare = function (k, ...a) { const d = pf(k, ...a); _jf.push(k + (d ? '' : ' (refusée)')); return d; }; });
  // le robot
  await p.evaluate((MODE) => { window._bot = (sec) => { for (let i = 0; i < sec * 30 && HAL.on; i++) { const C = HAL.cur;
      if (C && MODE === 'echap' && C.t > 4) { halKey('Escape'); break; }
      if (C && C.st === 'TENIR' && MODE === 'bon') { const m = Math.max(...HAL.hounds.map(o => o.broke ? 9 : o.push / o.reach)); if (m > 0.55) cureeFouet(); }
      if (C && C.st === 'TENIR' && C.fanEnd != null && C.t > C.fanEnd + 0.5) cureeEntree();
      if (C && C.st === 'MANGE' && C.t - C.liftT > 8) cureeEntree();
      simStep(1 / 30); if (C && C.piq && C.liftT != null && C.t - C.liftT > 1.15 && C.t - C.liftT < 4) { const M = window._mains || (window._mains = [0, 0]); ['l', 'r'].forEach((s, i) => { const q = poing(C.piq.g.userData.anim, s); if (q) M[i] = Math.max(M[i], q.c.distanceTo(C.tete.pr[i].clone().applyQuaternion(C.tete.holder.quaternion).add(C.tete.holder.position))); }); } } }; }, MODE);
  await p.evaluate(() => _bot(5)); await shot('cu_tenir.png');
  if (MODE !== 'echap') { const d = await p.evaluate(() => { const C = HAL.cur, a = HAL.a, gy = groundHeight(a.x, a.z), R = window._R, cam = new THREE.PerspectiveCamera(42, 900 / 560, 0.02, 300), an = HAL.ang + Math.PI / 2;   // la tête sur la nappe, de près
      cam.position.set(a.x + Math.cos(an) * 2.4, gy + 2.3, a.z + Math.sin(an) * 2.4); cam.lookAt(a.x + C.dir.x * 0.4, gy + 0.2, a.z + C.dir.z * 0.4); R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
    fs.writeFileSync(CAPT + 'cu_tete.png', Buffer.from(d.split(',')[1], 'base64')); }
  await p.evaluate(() => { const a = HAL.a, c = camera.position; window._camSave = c.clone(); }); 
  if (MODE === 'echap') { console.log(log.concat(await p.evaluate(() => `passée : HAL.on=${HAL.on}, curée=${JSON.stringify(state.curee)} ; rapport : ${(document.querySelector('#start-screen p') || {}).textContent}`)).join('\n')); console.log('erreurs', errs.slice(0, 5)); await b.close(); return; }
  log.push(await p.evaluate(() => { const C = HAL.cur; return `à la nappe (5 s) : ${C.st}, fanfare jusqu'à ${C.fanEnd && C.fanEnd.toFixed(1)} s, ${HAL.hounds.filter(o => o.broke).length} sur la nappe, ${C.whips} coups de fouet`; }));
  await p.evaluate(() => { for (let k = 0; k < 40 && HAL.cur && HAL.cur.st === 'TENIR'; k++) _bot(0.5); window._cs = hornNodes.length > 0 && audioCtx.currentTime < hornBusyUntil; _bot(4); }); await shot('cu_mange.png');
  // (v10.13) la nappe : tirée par le piqueux ; la peau a quitté la curée, rien d'invalide dans le tissu ; ses mains sur les prises pendant qu'il tire (cf. window._tire)
  log.push(await p.evaluate(() => { const C = HAL.cur, D = C.drap, Z = C.piq; if (!D || !Z) return 'PAS DE DRAP'; let bad = 0, d = 0; for (let i = 0; i < D.n * 3; i += 3) { if (!isFinite(D.P[i]) || !isFinite(D.P[i + 1])) bad++; d += Math.hypot(D.P[i] - HAL.a.x, D.P[i + 2] - HAL.a.z) / D.n; } return `la peau : tenue par ${C.tete.quoi}, à ${d.toFixed(1)} m de la curée, ${bad} point invalide ; mains à ${(window._mains || [9]).map(x => (x * 100).toFixed(0)).join('/')} cm des prises au plus`; }));
  log.push(await p.evaluate(() => { const C = HAL.cur; return `nappe levée à ${C.liftT && C.liftT.toFixed(1)} s (${C.byValet ? 'sans attendre l’ordre' : C.volee ? 'forcée par la meute' : 'par le piqueux'}) ; voleurs : ${[...C.voleurs].join(', ') || 'aucun'} ; ${C.whips} coups de fouet (${C.vides} à vide)`; }));
  await p.evaluate(() => { for (let k = 0; k < 40 && HAL.cur && HAL.cur.st === 'MANGE'; k++) _bot(0.5); _bot(2); }); await shot('cu_ensemble.png');
  log.push(await p.evaluate(() => `la Curée, la nappe levée : ${window._cs ? 'sonne encore' : 'tue'}`));
  log.push(await p.evaluate(() => { _bot(40); const log_f = 'fanfares : ' + _jf.join(', '); return log_f + ' ; ' + `fin : HAL.on=${HAL.on}, curée=${JSON.stringify(state.curee)}`; }));
  log.push(await p.evaluate(() => 'rapport : ' + (document.querySelector('#start-screen p') || {}).textContent));
  console.log(log.join('\n')); console.log('erreurs', errs.slice(0, 5)); await b.close();
})();
