// (v10.34) Les gestes de la curée : le fouet dans le poing du valet, mené par le bras (balayage, « Derrière ! ») ; le piqueux qui attend les mains libres, la tête à terre,
// et ne saisit les oreilles ou les bois qu'à « Allez, mes beaux ! ».
// Usage : node tests/curee_gestes.js   (ANIMAL=LIEVRE par défaut, relevé et tenu haut avant, comme en chasse ; CERF, SANGLIER…) ; image : captures/curee_gestes_<ANIMAL>.png
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'LIEVRE';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 700, height: 450 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(A => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 31, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(ANIMAL => {
    state.isPaused = true; for (let i = 0; i < 60; i++) simStep(1 / 30);
    const c = camera.position, a = animalGroup.position; let best = null; const V3 = THREE.Vector3;
    for (let k = 0; k < 900 && !best; k++) { const x = c.x + (Math.random() - 0.5) * 200, z = c.z + (Math.random() - 0.5) * 200, t = getTerrainData(x, z); if (!t.water && obsFree(x, z, 7) && t.cover < 0.3) best = { x, z }; }
    best = best || { x: c.x + 12, z: c.z }; a.set(best.x, 0, best.z); a.y = groundHeight(a.x, a.z); c.x = a.x + 10; c.z = a.z + 3; streamWorld(true); state.hasLaunched = true; animalGroup.visible = true; state.priseHeld = ['LIEVRE', 'LAPIN', 'RENARD'].includes(ANIMAL);
    startHallaliScene(true, 'pris ! (Pris)');
    const W = 330, H = 300, SH = [], R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(W, H); R.outputEncoding = renderer.outputEncoding; R.localClippingEnabled = true;
    const vue = (g, az, d, h, lbl, fy) => { const cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 400), q = g.position, f = g.getWorldDirection(new V3()), an = Math.atan2(f.z, f.x) + az; cam.position.set(q.x + Math.cos(an) * d, q.y + h, q.z + Math.sin(an) * d); cam.lookAt(q.x + f.x * 0.3, q.y + (fy || 1), q.z + f.z * 0.3);
      const cache = HAL.people.concat(HAL.spect, HAL.candsG, [HAL.valet]).filter(o => o !== g && o.visible && o.position.distanceTo(cam.position) < 2.4); cache.forEach(o => o.visible = false); R.render(scene, cam); cache.forEach(o => o.visible = true);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.drawImage(R.domElement, 0, 0); x.font = '14px sans-serif'; x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(0, 0, W, 22); x.fillStyle = '#fff'; x.fillText(lbl, 6, 16); SH.push(cv); };
    const L = [], ok = (n, v, b) => L.push((b ? 'OK   ' : 'FAUX ') + n + ' : ' + v), sol = q => q.y - groundHeight(q.x, q.z);
    // un pas de temps, la meute tenue (on ne juge que les gestes) ; la main du valet, le fouet, son épaule
    let ecart = 0; const main = [], pas = () => { if (HAL.cur && HAL.cur.st === 'TENIR') HAL.hounds.forEach(o => { if (o.push > 0.3) o.push = 0.3; o.broke = false; }); simStep(1 / 30); state.isPaused = true; const f = poing(HAL.valet.userData.anim, 'r'); if (f && HAL.whip.hand && HAL.whip.group.visible) { ecart = Math.max(ecart, f.c.distanceTo(HAL.whip.hand), Math.max(0, HAL.whip.handle.position.distanceTo(f.c) - 0.14)); main.push(f.c.clone().sub(HAL.valet.position)); } }, go = s => { for (let i = 0; i < Math.round(s * 30); i++) pas(); };
    const et = A => { let m = 0; for (const u of A) for (const v of A) m = Math.max(m, u.distanceTo(v)); return m; };
    if (!HAL.held) { go(1.5); vue(HAL.valet, 0.9, 3, 1.5, "hallali : il tient la meute"); }
    halKey('Space'); let t = 0; while (HAL.on && !HAL.cur && t < 90) { if (HAL.hon && HAL.hon.st === 'CHOIX') halKey('Digit2'); simStep(1 / 30); state.isPaused = true; t += 1 / 30; }
    if (!HAL.cur || !HAL.cur.piq) return { L: ['FAUX pas de curée'], img: null };
    const C = HAL.cur, Va = HAL.valet, g = C.piq.g, A = g.userData.anim, prises = () => C.tete.pr.map(q => q.clone().applyQuaternion(C.tete.holder.quaternion).add(C.tete.holder.position)), ec = () => { const P = prises(); return Math.max(...['l', 'r'].map((s, i) => poing(A, s).c.distanceTo(P[i]))); }, hTete = () => sol(C.tete.holder.position);
    go(1.2); vue(Va, 0.9, 3, 1.5, 'curée : le fouet en main'); main.length = 0; let mn = 9; const h0 = hTete(); for (let i = 0; i < 150; i++) { pas(); mn = Math.min(mn, ec()); if (i === 70) vue(Va, 0.9, 3, 1.5, 'il balaie devant la meute'); }
    ok('le bras du valet balaie (cm)', (et(main) * 100).toFixed(0), et(main) > 0.2);
    main.length = 0; cureeFouet(); for (let i = 0; i < 24; i++) { pas(); if (i === 8) vue(Va, 0.9, 3, 1.7, '« Derrière ! » : il arme', 1.3); if (i === 13) vue(Va, 0.9, 3, 1.5, 'il lance la flotte'); }
    { const hm = Math.max(...main.map(q => q.y)); ok('« Derrière ! » : la main monte (m)', hm.toFixed(2), hm > 1.6); }
    vue(g, 0.8, 3, 1.6, 'le piqueux attend', 0.8);
    ok('avant : les mains loin de la tête (cm au moins)', (mn * 100).toFixed(0), mn > 0.5); ok('avant : la tête à terre (hauteur du cou, m)', h0.toFixed(2), h0 < 0.25 && Math.abs(hTete() - h0) < 0.02);
    C.fanEnd = C.t; cureeEntree(); let mx = 0, mg = 0, tp = null; const NOM = { 15: 'il se baisse', 31: 'il saisit', 45: 'il lève', 75: 'il tire la nappe', 150: 'il la pose' };
    for (let i = 1; i <= 190; i++) { pas(); const e = ec(), tt = i / 30; if (e < 0.05 && tp == null) tp = tt; if (tt > 1.15 && tt < 4) mx = Math.max(mx, e); if (tt < 1) mg = Math.max(mg, Math.abs(hTete() - h0)); if (NOM[i]) vue(g, 0.8, 3, 1.6, NOM[i] + ' (+' + tt.toFixed(1) + ' s)', 0.8); }
    ok('la prise, après ENTRÉE (s)', tp && tp.toFixed(1), tp > 0.6 && tp < 1.4); ok('la tête ne bouge pas avant la prise (cm)', (mg * 100).toFixed(0), mg < 0.03); ok('les mains sur ' + C.tete.quoi + ' pendant qu\'il tire (cm au plus)', (mx * 100).toFixed(1), mx < 0.06);
    go(4); cureeEntree(); go(1); vue(Va, 0.9, 3.2, 1.5, '« Ensemble ! »'); go(2);
    ok('le fouet dans le poing, du début à la fin (cm au plus)', (ecart * 100).toFixed(1), ecart < 0.02);
    const n = 4, c2 = document.createElement('canvas'); c2.width = n * W; c2.height = Math.ceil(SH.length / n) * H; const x = c2.getContext('2d'); SH.forEach((s, i) => x.drawImage(s, (i % n) * W, Math.floor(i / n) * H)); return { L, img: c2.toDataURL('image/png') };
  }, ANIMAL);
  if (r.img) fs.writeFileSync(CAPT + `curee_gestes_${ANIMAL}.png`, Buffer.from(r.img.split(',')[1], 'base64'));
  console.log(ANIMAL + '\n' + r.L.join('\n')); console.log('erreurs', errs.slice(0, 5)); const bad = errs.length || r.L.some(l => l.startsWith('FAUX')); console.log(bad ? 'À REVOIR' : 'TOUT EST BON'); await b.close(); process.exit(bad ? 1 : 0);
})();
