// Le passage de l'eau (v9.44) : plus personne ne marche sur l'eau. Selon la profondeur et la largeur à franchir :
// un ruisseau étroit se saute (gibier, chiens), un ruisseau plus large se passe les pieds dans l'eau, une eau profonde à la nage
// (le dos à fleur d'eau) ; le cheval patauge jusqu'au poitrail et nage au-delà.
// v9.45 : la vitesse dans l'eau selon profondeur / hauteur du corps ; v9.46 : l'allure de nage (cycle diagonal, corps cabré pour le chien, à plat pour le cheval).
// Usage : node tests/eau.js   (MAP=GRANDE_FORET)   captures : captures/eau_*.png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
fs.mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; let bad = 0;
  const ok = (c, t) => { console.log((c ? '✔ ' : '✘ ') + t); if (!c) bad++; };
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(M => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 5, animal: 'CERF', level: 'INTERMEDIAIRE', autostart: true })), process.env.MAP || 'GRANDE_FORET');
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => {
    state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30);
    const out = {}, W = waterways;
    // un ruisseau (une seule bande d'eau peu profonde) et la rivière là où elle est large (eau profonde au milieu)
    const seg = ww => { for (let i = 3; i < ww.pts.length - 3; i += 2) { const q = ww.pts[i], q1 = ww.pts[i + 1], tx = q1.x - q.x, tz = q1.z - q.z, L = Math.hypot(tx, tz) || 1;
        if (Math.abs(q.x) > HALF - 150 || Math.abs(q.z) > HALF - 150) continue; const nx = -tz / L, nz = tx / L, t = LT[getLandId(q.x, q.z)];
        if (getLandId(q.x, q.z) === T_.GOUDRON.id) continue; return { x: q.x, z: q.z, nx, nz, w: q.w, t: t.water }; } return null; };
    const st = W.filter(w => /ruisseau|\bru\b/.test(w.name)).map(seg).find(q => q && q.t === 1);
    const rv = W.filter(w => /rivi/.test(w.name)).flatMap(w => w.pts.filter(q => q.w > 9 && LT[getLandId(q.x, q.z)].water === 2 && Math.abs(q.x) < HALF - 200 && Math.abs(q.z) < HALF - 200).map(q => ({ x: q.x, z: q.z, w: q.w, t: 2 })))[0];
    out.st = st && { w: st.w }; out.rv = rv && { w: rv.w };
    const h = pack[0], hb = h.mesh.userData.baseY || 0.5, ab = animObj.mesh.userData.baseY;
    out.hb = hb; out.ab = ab;
    if (st) { const g = groundHeight(st.x, st.z), wl = waterLevel(st.x, st.z), Wh = {}, yh = wetY(st.x, st.z, g, hb, Wh), Wc = {}, yc = wetY(st.x, st.z, g, 1.3, Wc);
      out.stream = { depth: +waterDepth(st.x, st.z).toFixed(2), ground_minus_surface: +(g - wl).toFixed(2), hound: { m: Wh.m, below: +(wl - yh).toFixed(2) }, horse: { m: Wc.m, below: +(wl - yc).toFixed(2) } };
      // un chien lancé au galop vers le ruisseau, perpendiculairement : il le saute
      const jumpTest = (fn, setup) => { const d0 = 3.4, sx = st.x + st.nx * d0, sz = st.z + st.nz * d0; let tries = 0, res = null;
        for (let s = -1; s <= 1 && !res; s += 2) { const ux = -st.nx * s, uz = -st.nz * s, x0 = st.x - ux * d0, z0 = st.z - uz * d0; if (jumpKindAt(x0, z0)) continue; tries++;
          res = setup(x0, z0, ux, uz); } return res; };
      out.houndJump = jumpTest(null, (x0, z0, ux, uz) => { h.hj = null; h.hjCd = 0; h.speedNow = 7; h.mode = 'VOIE'; h.jp = { x: x0 - ux * 0.25, z: z0 - uz * 0.25 }; const hp = { x: x0, z: z0 };
        let maxY = 0, inWaterLow = 0, x = x0, z = z0; const R0 = Math.random; Math.random = () => 0.5; houndJump(h, hp, 1 / 30); const J = h.hj && { dur: +h.hj.dur.toFixed(2), hgt: +h.hj.hgt.toFixed(2) };
        for (let i = 0; i < 40; i++) { x += ux * 7 / 30; z += uz * 7 / 30; const y = houndJump(h, { x, z }, 1 / 30); maxY = Math.max(maxY, y); if (LT[getLandId(x, z)].water && y < 0.05) inWaterLow++; }
        Math.random = R0; h.hj = null; return { J, maxY: +maxY.toFixed(2), wetSteps: inWaterLow }; });
      out.animalJump = jumpTest(null, (x0, z0, ux, uz) => { state.aj = { x: x0 - ux * 0.27, z: z0 - uz * 0.27, j: null, cd: 0 }; state.animSpeed = 8; state.dbl = false; const a = { x: x0, z: z0 };
        animalJump(a, 1 / 30); const J = state.aj.j && { dur: +state.aj.j.dur.toFixed(2), hgt: +state.aj.j.hgt.toFixed(2) }; let maxY = 0, low = 0, x = x0, z = z0;
        for (let i = 0; i < 40; i++) { x += ux * 8 / 30; z += uz * 8 / 30; a.x = x; a.z = z; const y = animalJump(a, 1 / 30); maxY = Math.max(maxY, y); if (LT[getLandId(x, z)].water && y < 0.05) low++; }
        state.aj = null; return { J, maxY: +maxY.toFixed(2), wetSteps: low }; }); }
    if (rv) { const g = groundHeight(rv.x, rv.z), wl = waterLevel(rv.x, rv.z), Wh = {}, yh = wetY(rv.x, rv.z, g, hb, Wh), Wc = {}, yc = wetY(rv.x, rv.z, g, 1.3, Wc);
      out.river = { depth: +waterDepth(rv.x, rv.z).toFixed(2), hound: { m: Wh.m, below: +(wl - yh).toFixed(2) }, horse: { m: Wc.m, below: +(wl - yc).toFixed(2) } };
      // le piqueux à cheval au milieu de la rivière : le cheval nage (ou patauge jusqu'au poitrail), l'œil près de l'eau
      camera.position.set(rv.x, wl + 3, rv.z); state.isPaused = false; for (let i = 0; i < 6; i++) simStep(1 / 30); state.isPaused = true;
      const cx = camera.position.x, cz = camera.position.z, wl2 = waterLevel(cx, cz);
      out.player = { mounted: isMounted(), m: state.wetP && state.wetP.m, feetBelow: +(wl2 - state.footBase).toFixed(2), eyeAbove: +(camera.position.y - wl2).toFixed(2), terrain: LT[getLandId(cx, cz)].key }; }
      { camera.rotation.y = Math.atan2(-1, 0); keys.w = true; state.gait = 3; state.spd = 10; state.isPaused = false; let mn = 99, rr = 0;
        for (let i = 0; i < 45; i++) { camera.position.x = rv.x; camera.position.z = rv.z; simStep(1 / 30); mn = Math.min(mn, state.spd); rr = state.wadeP ? state.wadeP.r : 0; }
        keys.w = false; state.isPaused = true; out.playerRiver = { spd: +state.spd.toFixed(2), r: +rr.toFixed(2) }; }
      if (st) { camera.position.set(st.x, 3, st.z); keys.w = true; state.gait = 3; state.spd = 10; state.isPaused = false; let rr = 0;
        for (let i = 0; i < 45; i++) { camera.position.x = st.x; camera.position.z = st.z; simStep(1 / 30); rr = state.wadeP ? state.wadeP.r : 0; }
        keys.w = false; state.isPaused = true; out.playerStream = { spd: +state.spd.toFixed(2), r: +rr.toFixed(2) }; }
    // v9.45 : la vitesse dans l'eau selon le rapport profondeur / hauteur du corps — 60 cm d'eau : le cheval, le cerf, le chien, le lapin
    { const wd0 = waterDepth; waterDepth = () => 0.6; const V = (h, v, sw, vf) => +wadeV(0, 0, h, v, sw, vf).toFixed(2);
      out.at60 = { chevalGalop: V(1.3, 12, SWIM_V.CHEVAL, 14), chevalTrot: V(1.3, 4, SWIM_V.CHEVAL, 14), cerf: V(1.06, 13.5, SWIM_V.CERF, 13.5), chien: V(0.47, 13, SWIM_V.CHIEN, 13), lievre: V(0.255, 19, SWIM_V.LIEVRE, 19), lapin: V(0.16, 11, SWIM_V.LAPIN, 11) };
      waterDepth = () => 0.1; out.at10 = { chien: V(0.47, 13, SWIM_V.CHIEN, 13), lapin: V(0.16, 11, SWIM_V.LAPIN, 11) }; waterDepth = wd0; }
    // un chien au galop (13 m/s) : sa vitesse au milieu du ruisseau et au milieu de la rivière, et sur le pré
    { const h = pack[1], hp = h.mesh.position, sp = {}; h.hj = null; h.stunT = 0; h.fatigueMul = 1; h.sniffT = 0; h.windT = 0; h.wireT = 0;
      for (const [k, q] of [['ruisseau', st], ['riviere', rv]]) if (q) { hp.set(q.x, 0, q.z); moveDog(h, q.x + 30, q.z + 30, 13, 1 / 30); sp[k] = +h.speedNow.toFixed(2); }
      if (st) { for (let d = 20; d < 200; d += 10) { const x = st.x + st.nx * d, z = st.z + st.nz * d; if (!LT[getLandId(x, z)].water && !isBlocked(x, z, 0.5)) { hp.set(x, 0, z); moveDog(h, x + st.nx * 30, z + st.nz * 30, 13, 1 / 30); sp.sec = +h.speedNow.toFixed(2); break; } } }
      out.dog = sp; }
    // v9.46 : l'allure de nage — chien, cerf et cheval dans la rivière (et le chien revenu au sec)
    if (rv) { const sw = {}, v3 = new THREE.Vector3(), wd0 = waterDepth; waterDepth = (x, z, g) => LT[getLandId(x, z)].water ? 1.6 : wd0(x, z, g);   // une eau de 1,60 m, où le cheval lui-même nage
      const tryOne = (k, wrap, anim, v) => { wrap.visible = true; wrap.position.set(rv.x, 0, rv.z); wrap.position.y = wetY(rv.x, rv.z, groundHeight(rv.x, rv.z), wrap.userData.baseY || (animObj.mesh === wrap ? 1 : 0.5)); wrap.updateMatrixWorld(true);
        const G = wrap.userData.gltf; let zmin = 9, zmax = -9, ymin = 9, ymax = -9;
        for (let i = 0; i < 70; i++) { animateGait(anim, v, 1 / 30, null); wrap.updateMatrixWorld(true);
          if (i >= 30 && G.swB && G.swB.PawL) { G.swB.PawL.getWorldPosition(v3); wrap.worldToLocal(v3); const sc = wrap.userData.baseY || 1; zmin = Math.min(zmin, v3.z / sc); zmax = Math.max(zmax, v3.z / sc); ymin = Math.min(ymin, v3.y / sc); ymax = Math.max(ymax, v3.y / sc); } }
        sw[k] = { sw: +(G.sw || 0).toFixed(2), clip: G.cur, cabre: +(G.root ? G.root.rotation.x : 0).toFixed(2), patteAvAr: +(zmax - zmin).toFixed(2), patteHaut: +(ymax - ymin).toFixed(2) }; };
      tryOne('chien', pack[2].mesh, pack[2], 1.1);
      if (animObj.mesh) { animalGroup.position.set(rv.x, 0, rv.z); animalGroup.position.y = wetY(rv.x, rv.z, groundHeight(rv.x, rv.z), animObj.mesh.userData.baseY || 1); animalGroup.updateMatrixWorld(true);
        const G = animObj.mesh.userData.gltf; for (let i = 0; i < 40; i++) animateGait(animObj, 2.2, 1 / 30, null); sw.cerf = { sw: +(G.sw || 0).toFixed(2), clip: G.cur, cabre: +(G.root ? G.root.rotation.x : 0).toFixed(2) }; }
      { const hz = buildHorseFull(0x6b3e1f); scene.add(hz); tryOne('cheval', hz, { mesh: hz, phase: 0 }, 1.5); scene.remove(hz); }
      waterDepth = wd0;
      if (st) { const h = pack[2], hp = h.mesh.position; for (let d = 20; d < 200; d += 10) { const x = st.x + st.nx * d, z = st.z + st.nz * d; if (!LT[getLandId(x, z)].water) { hp.set(x, groundHeight(x, z), z); break; } }
        h.mesh.updateMatrixWorld(true); for (let i = 0; i < 40; i++) animateGait(h, 3, 1 / 30, null); const G = h.mesh.userData.gltf; sw.chienAuSec = { sw: +(G.sw || 0).toFixed(2), clip: G.cur, cabre: +(G.root ? G.root.rotation.x : 0).toFixed(2) }; }
      out.nage = sw; }
    // un pont : la chaussée, pas l'eau
    const br = (typeof bridges !== 'undefined' ? bridges : []).find(q => q && q.x != null); if (br) out.bridge = +waterDepth(br.x, br.z).toFixed(2);
    return out; });
  console.log(JSON.stringify(r));
  ok(r.stream, 'un ruisseau trouvé (largeur ' + (r.stream ? r.st.w : '-') + ' m)');
  if (r.stream) {
    ok(r.stream.depth >= 0.15 && r.stream.depth <= 0.45, `ruisseau : ${r.stream.depth} m d'eau au milieu (le relief y est à ${r.stream.ground_minus_surface} m de la surface)`);
    ok(r.stream.hound.m >= 1 && r.stream.hound.below >= 0.15, `un chien dans le ruisseau a les pieds ${r.stream.hound.below} m sous la surface (${['à sec', 'pieds dans l\'eau', 'à la nage'][r.stream.hound.m]})`);
    ok(r.stream.horse.m === 1 && r.stream.horse.below >= 0.15, `le cheval y patauge, les sabots ${r.stream.horse.below} m sous la surface`);
    ok(r.houndJump && r.houndJump.maxY > 0.2 && r.houndJump.wetSteps <= 1, 'un chien au galop saute le ruisseau : ' + JSON.stringify(r.houndJump));
    ok(r.animalJump && r.animalJump.J && r.animalJump.maxY > 0.2 && r.animalJump.wetSteps <= 1, 'le cerf le franchit d\'un bond : ' + JSON.stringify(r.animalJump));
  }
  ok(r.river, 'la rivière, large, trouvée (' + (r.river ? r.rv.w + ' m' : '-') + ')');
  if (r.river) {
    ok(r.river.hound.m === 2 && Math.abs(r.river.hound.below - 0.85 * r.hb) < 0.05, `dans la rivière (${r.river.depth} m) le chien nage, le dos à fleur d'eau`);
    ok(r.river.horse.below > 0.8, `le cheval y est dans l'eau jusqu'au poitrail ou nage (${['', 'patauge', 'nage'][r.river.horse.m]}, sabots ${r.river.horse.below} m sous la surface)`);
    ok(r.player && r.player.mounted && r.player.feetBelow > 0.5 && r.player.eyeAbove < 2.3, 'le piqueux à cheval dans la rivière : ' + JSON.stringify(r.player));
  }
  ok(r.at60 && r.at60.chevalGalop > 4 && r.at60.chevalGalop > 2.5 * r.at60.lapin, `60 cm d'eau (m/s) : ${JSON.stringify(r.at60)} — le cheval y passe vite, le lapin nage`);
  ok(r.at60 && r.at60.chevalTrot >= 3 && r.at60.chien < r.at60.cerf && Math.abs(r.at60.lievre - r.at60.chien) < 0.05 && Math.abs(r.at60.lapin - r.at60.chien) < 0.05, 'au trot, le cheval garde presque son allure ; le chien est plus freiné que le cerf ; (v10.44) le lièvre et le lapin nagent du même train que les chiens');
  ok(r.at10 && r.at10.chien > 5 && r.at10.lapin < r.at10.chien, `10 cm d'eau : chien ${r.at10 && r.at10.chien} m/s, lapin ${r.at10 && r.at10.lapin} m/s`);
  ok(r.dog && r.dog.sec > 9 && r.dog.ruisseau < r.dog.sec * 0.7 && r.dog.riviere <= 1.5, 'un chien lancé à 13 m/s (v10.44 : il nage à 1,5 m/s, comme tout le gibier, et passe le gué un peu plus vite, < 70 % du sec : 64 % déjà en v10.43) : ' + JSON.stringify(r.dog) + ' (pré, ruisseau, rivière)');
  ok(r.playerRiver && r.playerRiver.spd < 2.5 && r.playerStream && r.playerStream.spd > r.playerRiver.spd * 2, 'le piqueux au galop : dans la rivière ' + JSON.stringify(r.playerRiver) + ', dans le ruisseau ' + JSON.stringify(r.playerStream));
  const N = r.nage || {};
  ok(N.chien && N.chien.sw > 0.9 && N.chien.clip === 'idle' && N.chien.cabre < 0 && N.chien.cabre > -0.2 && N.chien.patteAvAr > 1 && N.chien.patteHaut > 0.15, 'le chien nage (v10.44 : allongé, l\'antérieur porté loin devant) : ' + JSON.stringify(N.chien));
  ok(N.cerf && N.cerf.sw > 0.9, 'le cerf nage : ' + JSON.stringify(N.cerf));
  ok(N.cheval && N.cheval.sw > 0.9 && Math.abs(N.cheval.cabre) < 0.05 && N.cheval.patteAvAr > 0.3, 'le cheval nage, à plat : ' + JSON.stringify(N.cheval));
  ok(N.chienAuSec && N.chienAuSec.sw < 0.05 && N.chienAuSec.clip !== 'idle' && Math.abs(N.chienAuSec.cabre) < 0.01, 'revenu au sec, le chien reprend son allure : ' + JSON.stringify(N.chienAuSec));
  if (r.bridge != null) ok(r.bridge === 0, 'sur un pont : pas d\'eau sous les pieds');
  // les images : chiens et cerf dans le ruisseau et la rivière
  await p.evaluate(() => { const shot = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); shot.setSize(1000, 600); shot.outputEncoding = renderer.outputEncoding; });
  for (const where of ['rv', 'st']) {
    const d = await p.evaluate(where => {
      const W = waterways, nb = q => { for (let d = -25; d <= 25; d += 2) for (let e = -6; e <= 6; e += 2) if (getLandId(q.x + d, q.z + e) === T_.GOUDRON.id) return false; return true; }, q = where === 'rv' ? W.filter(w => /rivi/.test(w.name)).flatMap(w => w.pts.filter(q => q.w > 9 && LT[getLandId(q.x, q.z)].water === 2 && Math.abs(q.x) < HALF - 200 && Math.abs(q.z) < HALF - 200 && nb(q)))[0]
        : W.filter(w => /ruisseau|\bru\b/.test(w.name)).flatMap(w => w.pts.filter((q, i) => i > 3 && LT[getLandId(q.x, q.z)].water === 1 && getLandId(q.x, q.z) !== T_.GOUDRON.id && Math.abs(q.x) < HALF - 200 && Math.abs(q.z) < HALF - 200 && nb(q)))[0];
      if (!q) return null; const k = W.find(w => w.pts.includes(q)).pts, i = k.indexOf(q), t = k[Math.min(k.length - 1, i + 1)], tx = t.x - q.x, tz = t.z - q.z, L = Math.hypot(tx, tz) || 1, nx = -tz / L, nz = tx / L;
      state.isPaused = true; const hs = pack.slice(0, 6);
      hs.forEach((h, j) => { const o = (j - 2.5) * 1.6, hp = h.mesh.position; hp.x = q.x + tx / L * o + nx * (where === 'rv' ? (j % 2 ? 1.5 : -1.5) : (j % 3 - 1) * 0.7); hp.z = q.z + tz / L * o + nz * (where === 'rv' ? (j % 2 ? 1.5 : -1.5) : (j % 3 - 1) * 0.7); h.mesh.visible = true; h.mode = 'VOIE'; h.speedNow = 2;
        h.mesh.rotation.y = Math.atan2(nx, nz); const Wh = {}; hp.y = wetY(hp.x, hp.z, groundHeight(hp.x, hp.z), h.mesh.userData.baseY || 0.5, Wh); if (Wh.m === 2 && h.mesh.children[0]) h.mesh.children[0].rotation.x = -0.2; });
      const a = animalGroup.position; a.x = q.x + tx / L * 6; a.z = q.z + tz / L * 6; a.y = wetY(a.x, a.z, groundHeight(a.x, a.z), animObj.mesh.userData.baseY || 0.8); animalGroup.visible = true; animalGroup.rotation.y = Math.atan2(nx, nz);
      const cam = camera.clone(); cam.aspect = 1000 / 600; cam.updateProjectionMatrix(); const sd = where === 'rv' ? 9 : 5.5, ex = q.x + nx * sd - tx / L * sd * 0.6, ez = q.z + nz * sd - tz / L * sd * 0.6; cam.position.set(ex, Math.max(groundHeight(ex, ez), waterLevel(q.x, q.z)) + (where === 'rv' ? 2.6 : 1.9), ez); cam.lookAt(q.x + tx / L * 1, waterLevel(q.x, q.z) - 0.2, q.z + tz / L * 1);
      camera.position.set(ex, cam.position.y, ez); streamWorld(true); for (let n = 0; n < 4; n++) streamWorld(true);
      window._R.render(scene, cam); return window._R.domElement.toDataURL('image/png'); }, where);
    if (d) fs.writeFileSync(CAPT + `eau_${where === 'rv' ? 'riviere' : 'ruisseau'}.png`, Buffer.from(d.split(',')[1], 'base64'));
  }
  console.log('erreurs :', errs.slice(0, 5)); ok(!errs.length, 'pas d\'erreur JS');
  console.log(bad ? 'ÉCHEC' : 'TOUT BON'); await b.close(); process.exit(bad ? 1 : 0);
})();
