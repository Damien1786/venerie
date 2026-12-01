// Les sauts d'obstacle : un chien et le lièvre sautent une haie ; on relève la hauteur et l'inclinaison en trois temps (montée, suspension, descente) et on photographie de profil.
// Usage : node tests/sauts.js ; captures : captures/saut_*.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'BOCAGE', seed: 6, animal: 'LIEVRE', level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30);
    // une haie : on cherche une case « haie » avec du dégagé de part et d'autre
    let H = null; for (let k = 0; k < 60000 && !H; k++) { const x = (Math.random() - 0.5) * 2000, z = (Math.random() - 0.5) * 2000; if (jumpKindAt(x, z) !== 'haie') continue;
      for (let a = 0; a < 8 && !H; a++) { const ux = Math.cos(a * 0.785), uz = Math.sin(a * 0.785); if (!jumpKindAt(x - ux * 6, z - uz * 6) && !jumpKindAt(x + ux * 6, z + uz * 6) && !jumpKindAt(x - ux * 3, z - uz * 3) && !jumpKindAt(x + ux * 3, z + uz * 3) && obsFree(x - ux * 8, z - uz * 8, 2) && obsFree(x + ux * 6, z + uz * 6, 2) && [7, 9].some(d => obsFree(x + uz * d, z - ux * d, 1.6) && !getTerrainData(x + uz * d, z - ux * d).wood && obsSegFree(x + uz * d, z - ux * d, x, z, 0.8))) H = { x, z, ux, uz }; } }
    if (!H) return { err: 'pas de haie' };
    const c = camera.position; c.x = H.x + H.uz * 9; c.z = H.z - H.ux * 9; streamWorld(true);
    window._H = H; return { ok: `haie en ${Math.round(H.x)}, ${Math.round(H.z)}` }; });
  console.log(r.err || r.ok); if (r.err) { await b.close(); return; }
  for (const who of ['chien', 'lievre']) {
    const res = await p.evaluate((who) => { const H = _H, out = [], frames = [], R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(700, 420); R.outputEncoding = renderer.outputEncoding;
      const cam = new THREE.PerspectiveCamera(40, 700 / 420, 0.05, 300), gy = groundHeight(H.x, H.z); let cp = null;
      for (const d of [7, 9, 11, 5]) for (const sd of [1, -1]) { if (cp) break; const cx = H.x + sd * H.uz * d, cz = H.z - sd * H.ux * d, t = getTerrainData(cx, cz); if (obsFree(cx, cz, 1.6) && obsSegFree(cx, cz, H.x, H.z, 0.8) && !t.wood && t.cover < 0.3 && !jumpKindAt(cx, cz)) cp = { x: cx, z: cz }; }
      cp = cp || { x: H.x + H.uz * 7, z: H.z - H.ux * 7 }; cam.position.set(cp.x, Math.max(gy, groundHeight(cp.x, cp.z)) + 1.0, cp.z); cam.lookAt(H.x, gy + 0.7, H.z);
      const isD = who === 'chien', h = pack[0], mesh = isD ? h.mesh : animalGroup, v = isD ? 9 : 10; mesh.visible = true; if (!isD) { state.hasLaunched = true; state.animalState = 'FLUSH'; }
      let x = H.x - H.ux * 7, z = H.z - H.uz * 7; mesh.position.set(x, groundHeight(x, z), z); mesh.lookAt(x + H.ux, mesh.position.y, z + H.uz);
      if (isD) { h.jp = { x, z }; h.speedNow = v; h.hj = null; h.hjCd = 0; } else { state.aj = { x, z, j: null, cd: 0 }; state.animSpeed = v; state.dbl = null; }
      let shotK = [0.15, 0.5, 0.85], si = 0;
      for (let i = 0; i < 60; i++) { const dt = 1 / 30; x += H.ux * v * dt; z += H.uz * v * dt; mesh.position.x = x; mesh.position.z = z; mesh.lookAt(x + H.ux, mesh.position.y, z + H.uz);
        let y; if (isD) { y = groundHeight(x, z) + animateGait(h, v, dt, null) + houndJump(h, mesh.position, dt); } else { y = groundHeight(x, z) + (animateGait(animObj, v, dt, null) || 0) + animalJump(mesh.position, dt); }
        mesh.position.y = y; const J = isD ? h.hj : state.aj.j, root = isD ? mesh.children[0] : animObj.mesh.children[0];
        if (J && J.t >= 0) { const k = J.t / J.dur; out.push(`k=${k.toFixed(2)} h=${(y - groundHeight(x, z)).toFixed(2)} incl=${root.rotation.x.toFixed(2)}`);
          if (si < 3 && k >= shotK[si]) { si++; scene.updateMatrixWorld(true); const gb = guideBeacon.visible; guideBeacon.visible = false; R.render(scene, cam); guideBeacon.visible = gb; frames.push(R.domElement.toDataURL('image/png')); } } }
      return { out: out.join(' | '), frames }; }, who);
    console.log(who, ':', res.out);
    res.frames.forEach((f, i) => fs.writeFileSync(CAPT + `saut_${who}_${i}.png`, Buffer.from(f.split(',')[1], 'base64')));
  }
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
