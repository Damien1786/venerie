// (v9.58) Le loup de près, sur fond neutre : la tête de profil, de trois-quarts, de face, et le corps entier (de profil, et de trois-quarts avant depuis la v9.59) — pour juger le museau, la truffe, les yeux et la robe.
// Usage : node tests/tete_loup.js (FILE= pour une autre version, OUT= préfixe des captures) ; captures : captures/tete_loup_<vue>.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const OUT = process.env.OUT || path.resolve(__dirname, '..', 'captures') + '/tete_loup_';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('LOUP'), seed: 4, animal: 'LOUP', level: 'INTERMEDIAIRE', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => { state.isPaused = true; const wrap = animalGroup; wrap.visible = true;
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(640, 480); R.outputEncoding = renderer.outputEncoding;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0xdfe6ea); sc.add(new THREE.HemisphereLight(0xffffff, 0x887766, 0.9)); const dl = new THREE.DirectionalLight(0xffffff, 0.8); dl.position.set(-3, 8, 6); sc.add(dl);
    const par = wrap.parent; par.remove(wrap); sc.add(wrap); wrap.position.set(0, 0, 0); wrap.rotation.set(0, 0, 0);
    for (let i = 0; i < 30; i++) animateGait(animObj, 0, 1 / 30, null);
    wrap.updateMatrixWorld(true); const hd = boneOf(animObj.mesh.userData.gltf.root, /^Head$/), H = hd.getWorldPosition(new THREE.Vector3());
    const out = {}, cam = new THREE.PerspectiveCamera(30, 640 / 480, 0.02, 50);
    const shot = (k, dx, dy, dz, D) => { cam.position.set(H.x + dx * D, H.y + dy * D, H.z + 0.12 + dz * D); cam.lookAt(H.x, H.y - 0.02, H.z + 0.12); R.render(sc, cam); out[k] = R.domElement.toDataURL('image/png'); };
    shot('profil', 1, 0.05, 0, 1.1); shot('troisquarts', 0.7, 0.2, 0.7, 1.1); shot('face', 0, 0.1, 1, 1.1);
    cam.position.set(2.6, 0.6, 0.3); cam.lookAt(0, 0.45, 0.1); R.render(sc, cam); out.corps = R.domElement.toDataURL('image/png');
    cam.position.set(1.9, 0.75, 2.0); cam.lookAt(0, 0.42, 0.15); R.render(sc, cam); out.corps_face = R.domElement.toDataURL('image/png');   // (v9.59) de trois-quarts avant, comme sur les photos de référence
    return out; });
  for (const k in r) fs.writeFileSync(OUT + k + '.png', Buffer.from(r[k].split(',')[1], 'base64'));
  console.log('erreurs', errs.slice(0, 3)); await b.close(); })();
