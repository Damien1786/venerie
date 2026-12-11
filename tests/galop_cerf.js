// (v9.56, v9.57 : tous les animaux) Le galop, de profil : une planche de 12 images par vitesse (trot, galop de chasse, pleine vitesse), pour juger le jeu des membres.
// Usage : node tests/galop_cerf.js (ANIMAL=CERF) ; captures : captures/galop_cerf_<v>.png (planche)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const ANIMAL = process.env.ANIMAL || 'CERF';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 4, animal: A, level: 'INTERMEDIAIRE', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log(await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30);
    const c = camera.position; let best = null; for (let k = 0; k < 4000 && !best; k++) { const x = c.x + (Math.random() - 0.5) * 1500, z = c.z + (Math.random() - 0.5) * 1500, t = getTerrainData(x, z); if (!t.water && t.cover < 0.3 && obsFree(x, z, 25) && woodDensity(x, z) < 0.1) best = { x, z }; }
    window._C = best; c.x = best.x; c.z = best.z + 30; streamWorld(true); for (const h of pack) h.mesh.visible = false; for (const f of followers) if (f.mesh) f.mesh.visible = false;
    window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); _R.setSize(720, 480); _R.outputEncoding = renderer.outputEncoding;
    const G = animObj.mesh.userData.gltf; return `modèle ${G ? G.tpl?.embed || Object.keys(G).slice(0, 8).join(',') : 'procédural'} ; clips ${G && G.actions ? Object.keys(G.actions).join(',') : '?'}`; }));
  for (const v of (process.env.V || '5,9,14').split(',').map(Number)) {
    const imgs = await p.evaluate((v) => { const wrap = animalGroup; wrap.visible = true; state.hasLaunched = true; state.animalState = 'FLUSH'; const out = [], dt = 1 / 60;
      // sur fond neutre : un sol plat quadrillé (1 m), deux lumières
      const sc = new THREE.Scene(); sc.background = new THREE.Color(0xdfe6ea); sc.add(new THREE.HemisphereLight(0xffffff, 0x887766, 0.9)); const dl = new THREE.DirectionalLight(0xffffff, 0.8); dl.position.set(-3, 8, 6); sc.add(dl);
      const gr = new THREE.GridHelper(400, 400, 0x889088, 0xaab0aa); sc.add(gr);
      const par = wrap.parent; par.remove(wrap); sc.add(wrap);
      let x = 0, z = 0; const cam = new THREE.PerspectiveCamera(30, 720 / 480, 0.05, 300);
      const TAILLE = { LAPIN: [0.4, 0.25], LIEVRE: [0.6, 0.35], RENARD: [0.9, 0.4], CHEVREUIL: [1.2, 0.75], SANGLIER: [1.4, 0.8], CERF: [2.2, 1.3], LOUP: [2.0, 1.15] }, [L, H] = TAILLE[selectedAnimal] || [1.5, 1], D = L * 3;   // (v9.57) la caméra à la taille de l'espèce
      for (let i = 0; i < 420; i++) { x += v * dt; wrap.position.set(x, 0, z); lookFlat(wrap, x + 1, z); wrap.position.y += animateGait(animObj, v, dt, null);
        if (i >= 300 && i % 3 === 0 && out.length < 12) { cam.position.set(x, H * 0.55, z + D); cam.lookAt(x, H * 0.5, z); _R.render(sc, cam); out.push(_R.domElement.toDataURL('image/png')); } }
      sc.remove(wrap); par.add(wrap);
      const G = animObj.mesh.userData.gltf; return { out, cur: G && G.cur }; }, v);
    imgs.out.forEach((d, i) => fs.writeFileSync(CAPT + `_gc_${v}_${i}.png`, Buffer.from(d.split(',')[1], 'base64')));
    console.log(`v=${v} m/s : clip ${imgs.cur}`);
    await p.evaluate(() => 0);
  }
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
