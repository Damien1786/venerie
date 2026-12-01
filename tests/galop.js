// Le galop et les courbes : un chien et le lièvre courent en cercle (rayon R, vitesse v) ; penchent-ils vers l'intérieur, et de combien ? Puis le galop en ligne droite, de profil.
// Usage : node tests/galop.js ; captures : captures/galop_*.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE', seed: 4, animal: 'LIEVRE', level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30);
    const c = camera.position; let best = null; for (let k = 0; k < 3000 && !best; k++) { const x = c.x + (Math.random() - 0.5) * 1200, z = c.z + (Math.random() - 0.5) * 1200, t = getTerrainData(x, z); if (t.bare && obsFree(x, z, 25) && getTerrainData(x + 15, z).bare && getTerrainData(x - 15, z).bare && getTerrainData(x, z + 15).bare && getTerrainData(x, z - 15).bare) best = { x, z }; }
    window._C = best; c.x = best.x + 14; c.z = best.z + 14; streamWorld(true);
    window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); _R.setSize(640, 420); _R.outputEncoding = renderer.outputEncoding; });
  for (const who of ['chien', 'lievre']) for (const [R, v] of [[12, 6], [8, 11], [5, 13]]) {
    console.log(await p.evaluate(([who, R, v]) => { const C = _C, isD = who === 'chien', h = pack[0], wrap = isD ? h.mesh : animalGroup, root = isD ? h.mesh.children[0] : animObj.mesh.children[0], S = isD ? h : animObj;
      wrap.visible = true; bankReset(S, root); if (!isD) { state.hasLaunched = true; state.animalState = 'FLUSH'; animalGroup.visible = true; }
      let th = 0, lean = 0, n = 0; const dt = 1 / 30, w = v / R;
      for (let i = 0; i < 90; i++) { th += w * dt; const x = C.x + Math.cos(th) * R, z = C.z + Math.sin(th) * R; wrap.position.set(x, groundHeight(x, z), z); lookFlat(wrap, x - Math.sin(th), z + Math.cos(th));
        if (isD) { h.speedNow = v; animateGait(h, v, dt, null); } else { animateGait(animObj, v, dt, null); } bankTick(S, wrap, root, dt);
        if (i > 45) { root.updateMatrixWorld(true); const up = new THREE.Vector3(0, 1, 0).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())), cx = C.x - x, cz = C.z - z, cl = Math.hypot(cx, cz); lean += Math.atan2(up.x * cx / cl + up.z * cz / cl, up.y); n++; } }
      const th2 = Math.atan(v * v / R / 9.81) * 180 / Math.PI;
      if (R === 8) { const cam = new THREE.PerspectiveCamera(45, 640 / 420, 0.05, 200), x = wrap.position.x, z = wrap.position.z, fx = -Math.sin(th), fz = Math.cos(th); cam.position.set(x + fx * 4, groundHeight(x, z) + 0.5, z + fz * 4); cam.lookAt(x, groundHeight(x, z) + 0.3, z); _R.render(scene, cam); window['_img_' + who] = _R.domElement.toDataURL('image/png'); }
      return `${who} — cercle R=${R} m à ${v} m/s : penché vers l'intérieur de ${(lean / n * 180 / Math.PI).toFixed(0)}° (moto : ${th2.toFixed(0)}°, plafonné à 29°)`; }, [who, R, v]));
  }
  for (const who of ['chien', 'lievre']) { const d = await p.evaluate((w) => window['_img_' + w], who); if (d) fs.writeFileSync(CAPT + `galop_virage_${who}.png`, Buffer.from(d.split(',')[1], 'base64')); }
  // le galop de profil, à deux vitesses : 4 images par foulée
  for (const [v, tag] of [[8, 'chasse'], [14, 'pleine']]) {
    const imgs = await p.evaluate((v) => { const C = _C, h = pack[0], wrap = h.mesh, root = wrap.children[0]; bankReset(h, root); const out = [], dt = 1 / 60;
      let x = C.x - 10, z = C.z; const cam = new THREE.PerspectiveCamera(30, 640 / 420, 0.05, 200);
      for (let i = 0; i < 240; i++) { x += v * dt; wrap.position.set(x, groundHeight(x, z), z); lookFlat(wrap, x + 1, z); h.speedNow = v; wrap.position.y += animateGait(h, v, dt, null);
        if (i >= 180 && i % 5 === 0 && out.length < 8) { cam.position.set(x, groundHeight(x, z) + 0.45, z + 3.2); cam.lookAt(x, groundHeight(x, z) + 0.35, z); _R.render(scene, cam); out.push(_R.domElement.toDataURL('image/png')); } }
      return out; }, v);
    imgs.forEach((d, i) => fs.writeFileSync(CAPT + `galop_${tag}_${i}.png`, Buffer.from(d.split(',')[1], 'base64')));
  }
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
