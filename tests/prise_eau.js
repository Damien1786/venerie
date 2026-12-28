// (v10.36) L'animal pris dans l'eau profonde (retour d'un joueur : chiens et renard sous l'eau, impossible à relever à pied) : tout le monde nage en surface,
// le chien de tête ramène l'animal à la berge, le piqueux l'y relève à pied, et l'hallali se fait au sec.
// Usage : node tests/prise_eau.js   (ANIMAL=RENARD par défaut ; LIEVRE, LAPIN, CHEVREUIL ; MAP=…, SEED=…) ; image : captures/prise_eau_<ANIMAL>.png
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'RENARD', MAP = process.env.MAP, SEED = +(process.env.SEED || 5);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 700, height: 450 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  const cartes = MAP ? [MAP] : await p.evaluate(A => mapsFor(A), ANIMAL);
  for (const M of cartes) {   // la première carte de cet animal où il y a une eau profonde assez large
  await p.evaluate(o => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: o.M, seed: o.S, animal: o.A, level: 'DEBUTANT', hareMount: 'PIED', autostart: true })), { A: ANIMAL, M, S: SEED });
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  if (await p.evaluate(() => { let n = 0; for (let x = -HALF + 120; x < HALF - 120; x += 7) for (let z = -HALF + 120; z < HALF - 120; z += 7) { let w = true; for (let i = 0; i < 12 && w; i++) if (LT[getLandId(x + Math.cos(i / 1.91) * 7, z + Math.sin(i / 1.91) * 7)].water !== 2) w = false; if (w) n++; } return n; }) > 3) { console.log('carte', M); break; } }
  const r = await p.evaluate(ANIMAL => {
    state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30);
    const V3 = THREE.Vector3, c = camera.position, a = animalGroup.position, eau = (x, z) => LT[getLandId(x, z)].water, L = [], ok = (n, v, q) => L.push((q ? 'OK   ' : 'FAUX ') + n + ' : ' + v);
    // une eau profonde, assez large : le bord à 7 m au moins
    let P0 = null; const R0 = mulberry32(3); for (let k = 0; k < 400000 && !P0; k++) { const x = (R0() - 0.5) * 2 * (HALF - 120), z = (R0() - 0.5) * 2 * (HALF - 120); if (eau(x, z) !== 2) continue; let w = true; for (let i = 0; i < 12 && w; i++) for (const q of [4, 7]) if (eau(x + Math.cos(i / 1.91) * q, z + Math.sin(i / 1.91) * q) !== 2) w = false; if (w) P0 = { x, z }; }
    if (!P0) return { L: ['FAUX pas d\'eau profonde sur cette carte'] };
    if (isMounted()) { toggleMount(); for (let i = 0; i < 240; i++) simStep(1 / 30); state.isPaused = true; } state.hasLaunched = true; state.animalState = 'TIRED'; animalGroup.visible = true;
    a.set(P0.x, 0, P0.z); a.y = priseY(a.x, a.z, gibierH()); animalGroup.rotation.set(0, 1, 0);
    { const B = priseBerge(P0.x, P0.z, null, 200); c.x = B.x + (B.x - P0.x) / B.r * 4; c.z = B.z + (B.z - P0.z) / B.r * 4; c.y = playerEyeY(c.x, c.z); ok('la berge trouvée, à (m)', B.r, B.r < 200); } streamWorld(true);
    const H = pack.slice(0, 20); H.forEach((h, i) => { h.mesh.visible = true; h.mode = 'VOIE'; h.mesh.position.set(a.x - 1.5 - i * 0.5, 0, a.z + (i % 5) - 2); h.mesh.position.y = priseY(h.mesh.position.x, h.mesh.position.z, chienH(h)); });
    const W = 420, Ht = 270, SH = [], R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(W, Ht); R.outputEncoding = renderer.outputEncoding;
    const vue = (t, d, h) => { const cam = new THREE.PerspectiveCamera(42, W / Ht, 0.05, 600), an = Math.atan2(c.z - a.z, c.x - a.x) + 0.9; cam.position.set(a.x + Math.cos(an) * d, Math.max(groundHeight(a.x + Math.cos(an) * d, a.z + Math.sin(an) * d), waterLevel(a.x, a.z)) + h, a.z + Math.sin(an) * d); cam.lookAt(a.x, a.y + 0.15, a.z); R.render(scene, cam);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = Ht; const x = cv.getContext('2d'); x.drawImage(R.domElement, 0, 0); x.font = '14px sans-serif'; x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(0, 0, W, 22); x.fillStyle = '#fff'; x.fillText(t, 6, 16); SH.push(cv); };
    startPrise(H[0], 'pris ! (Pris)'); const P = state.prise;
    // sous l'eau : le dos du chien (ses pieds + sa hauteur), la gueule du chien de tête, le milieu de l'animal, par rapport à la surface
    let dos = 9, gueule = 9, corps = 9, haut = -9, ecart = 0, t = 0, tR = null, tB = null, vmax = 0, px = null; const box = new THREE.Box3(), nus = new Set();
    FILM.rec = null; filmRec(); while (t < 150 && P.stage !== 'BAS') { simStep(1 / 30); state.isPaused = true; t += 1 / 30; filmRec();
      for (const h of H) { const q = h.mesh.position; if (waterDepth(q.x, q.z) > chienH(h)) { const e = q.y + chienH(h) - waterLevel(q.x, q.z); dos = Math.min(dos, e); haut = Math.max(haut, e); if (e < 0) nus.add(h.name); } }
      if (waterDepth(a.x, a.z) > 0.8 && P.t > 0.2) { animalGroup.updateMatrixWorld(true); const k = preyBody(), q = k.V.map(i => skinnedWorld(k.sk, i, new V3())); corps = Math.min(corps, Math.max(...q.map(v => v.y)) - waterLevel(a.x, a.z)); }
      if (P.stage === 'RAMENE') { if (tR == null) { tR = t; } const m = biteW(P.lead), A = skinPt(P.vi); if (P.rt > 0.5) ecart = Math.max(ecart, m.distanceTo(A)); if (waterDepth(m.x, m.z) > 0.5) gueule = Math.min(gueule, m.y - waterLevel(m.x, m.z)); if (px) vmax = Math.max(vmax, Math.hypot(a.x - px.x, a.z - px.z) * 30); px = { x: a.x, z: a.z }; }
      const f = Math.round(t * 30); if (f === 66) vue('coiffé à la nage', 3.4, 1.3); if (tR != null && Math.round((t - tR) * 30) === 60) { vue('il le ramène', 3, 1.2); vue('la meute l\'escorte', 7, 3); } if (tR != null && !P.vuB && waterDepth(a.x, a.z) < 0.4) { P.vuB = 1; vue('il prend pied', 3.4, 1.4); } }
    ok('ramené puis mis à terre au bout de (s)', t.toFixed(0) + ' (' + P.stage + ', berge à ' + (P.d0 || 0).toFixed(0) + ' m)', P.stage === 'BAS');
    ok('le dos des chiens qui nagent, au-dessus de l\'eau (cm, au plus bas / au plus haut)', (dos * 100).toFixed(0) + ' / ' + (haut * 100).toFixed(0), dos > 0 && haut < 0.3);
    ok('la gueule du chien de tête, par rapport à l\'eau (cm au plus bas)', (gueule * 100).toFixed(0), gueule > -0.06); ok('le haut du corps de l\'animal, par rapport à l\'eau (cm au plus bas)', (corps * 100).toFixed(0), corps > -0.06);
    ok('l\'animal dans la gueule (écart, cm au plus)', (ecart * 100).toFixed(1), ecart < 0.12); ok('pas de saut (m/s au plus)', vmax.toFixed(1), vmax < 5);
    ok('à terre : au sec', waterDepth(a.x, a.z).toFixed(2), !eau(a.x, a.z)); ok('le piqueux peut y aller à pied', !isBlocked(a.x, a.z, PLAYER_R2, false, false), !isBlocked(a.x, a.z, PLAYER_R2, false, false));
    // le film : la même prise rejouée, la meute et l'animal en surface aussi
    { const pos = H.map(h => h.mesh.position.clone()), p0 = a.clone(), S = FILM.rec.S, R = S.filter(s => s[4] !== undefined); let er = '', dF = 9, cF = 9, n = 0; FILM.plan = { P: [], t1: S[S.length - 1][0] }; FILM.q0y = P.q0 ? P.q0.y : animObj.mesh.position.y; FILM.bay = FILM.rec.H.map(() => 0);
      const F0 = R[0][0]; try { for (let x = F0 + 0.5; x < FILM.plan.t1 - 0.3; x += 1 / 30) { filmPose(x, 1 / 30); if (++n % 4) continue; for (const h of H) { const q = h.mesh.position; if (waterDepth(q.x, q.z) > chienH(h) + 0.05) dF = Math.min(dF, q.y + chienH(h) - waterLevel(q.x, q.z)); }
          if (waterDepth(a.x, a.z) > 0.8) { animalGroup.updateMatrixWorld(true); const k = preyBody(), q = k.V.map(i => skinnedWorld(k.sk, i, new V3())); cF = Math.min(cF, Math.max(...q.map(v => v.y)) - waterLevel(a.x, a.z)); } if (n === 160) vue('le film', 3.4, 1.3); } } catch (e) { er = e.message; }
      ok('dans le film : images, dos des chiens, haut de l\'animal au-dessus de l\'eau (cm au plus bas)', n + ', ' + (dF * 100).toFixed(0) + ', ' + (cF * 100).toFixed(0) + ' ' + er, !er && n > 60 && dF > -0.05 && cF > -0.08); H.forEach((h, i) => h.mesh.position.copy(pos[i])); a.copy(p0); FILM.plan = null; }
    // il y va, écarte les chiens, relève l'animal
    for (let i = 0; i < 90; i++) { simStep(1 / 30); state.isPaused = true; } vue('à la berge, tenu par la meute', 3.6, 1.5);
    { let k = 0; while (Math.hypot(c.x - a.x, c.z - a.z) > 1.9 && k++ < 900) { const d = Math.hypot(a.x - c.x, a.z - c.z), nx = c.x + (a.x - c.x) / d * 0.08, nz = c.z + (a.z - c.z) / d * 0.08; if (footBlocked(nx, nz)) { const q = slideMove(c.x, c.z, nx, nz, PLAYER_R2); c.x = q[0]; c.z = q[1]; } else { c.x = nx; c.z = nz; } if (k % 3 === 0) { simStep(1 / 30); state.isPaused = true; } } ok('il arrive jusqu\'à l\'animal (m)', Math.hypot(c.x - a.x, c.z - a.z).toFixed(1), Math.hypot(c.x - a.x, c.z - a.z) < 2.2); }
    for (let k = 0; k < 12 && P.stage !== 'TENIR' && P.stage !== 'MEUTE'; k++) { prisePress(); const n = P.stage === 'LEVE' ? 60 : 8; for (let i = 0; i < n; i++) { simStep(1 / 30); state.isPaused = true; } }
    ok('relevé', P.stage, P.stage === 'TENIR' || P.stage === 'MEUTE');
    // l'hallali, au sec, même pris au milieu de l'eau
    state.prise = null; priseArmHide(); for (const h of pack) h.pr = null; a.set(P0.x, 0, P0.z); state.priseHeld = false; startHallaliScene(true, 'pris ! (Pris)');
    const G = HAL.people.concat([HAL.valet]), nE = G.filter(g => eau(g.position.x, g.position.z)).length, nH = HAL.hounds.filter(o => eau(o.h.mesh.position.x, o.h.mesh.position.z)).length; ok('à l\'hallali, dans l\'eau : gens, chiens', nE + ', ' + nH, nE === 0 && nH <= 2 && !eau(HAL.a.x, HAL.a.z));
    const n = 3, c2 = document.createElement('canvas'); c2.width = n * W; c2.height = Math.ceil(SH.length / n) * Ht; const x2 = c2.getContext('2d'); SH.forEach((s, i) => x2.drawImage(s, (i % n) * W, Math.floor(i / n) * Ht)); return { L, img: c2.toDataURL('image/png') };
  }, ANIMAL);
  console.log(ANIMAL); for (const l of r.L) console.log(l); if (r.img) fs.writeFileSync(CAPT + 'prise_eau_' + ANIMAL + '.png', Buffer.from(r.img.split(',')[1], 'base64'));
  if (errs.length) console.log('ERREURS', errs.slice(0, 5)); console.log(errs.length || r.L.some(l => l.startsWith('FAUX')) ? 'ÉCHEC' : 'OK'); await b.close(); process.exit(errs.length || r.L.some(l => l.startsWith('FAUX')) ? 1 : 0);
})();
