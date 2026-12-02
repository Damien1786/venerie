// La démarche des gens à pied : 8 images par foulée, de profil, à la marche (1,4 m/s) et à la course (4 m/s) ; un suiveur en civil et le piqueux.
// Usage : node tests/marche.js (FILE=…, PREFIX=…) ; captures : captures/marche_*.png (planches)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const PRE = process.env.PREFIX || 'marche';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE', seed: 4, animal: 'LIEVRE', level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 20; i++) simStep(1 / 30);
    const st = window._ST = new THREE.Scene(); st.background = new THREE.Color(0xb9b4a8); st.add(new THREE.HemisphereLight(0xffffff, 0x6a5a40, 0.75)); const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(3, 6, 5); st.add(dl);
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x8a7a5a })); gr.rotation.x = -Math.PI / 2; st.add(gr);
    window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); _R.setSize(300, 420); _R.outputEncoding = renderer.outputEncoding; });
  for (const [who, v] of [['suiveur', 1.4], ['suiveur', 4.0], ['piqueux', 1.4], ['piqueux', 4.0]]) {
    const imgs = await p.evaluate(([who, v]) => { const g = who === 'piqueux' ? buildPerson('TENUE', false, { body: 'piqueux', trompe: false }) : buildPerson(0x4a4a32, false, { body: 'jeune' });
      _ST.add(g); g.position.set(0, 0, 0); g.rotation.y = Math.PI / 2;   // il marche vers +x
      for (let i = 0; i < 90; i++) humanAnim(g, v, 1 / 30);
      const A = g.userData.anim, out = [], cam = new THREE.PerspectiveCamera(28, 300 / 420, 0.05, 100); cam.position.set(0, 1.0, 5.2); cam.lookAt(0, 0.92, 0);
      const ph0 = A.ph; let n = 0; for (let i = 0; i < 400 && n < 8; i++) { humanAnim(g, v, 1 / 120); const k = ((A.ph - ph0) % 1 + 1) % 1; if (k >= n / 8) { _R.render(_ST, cam); out.push(_R.domElement.toDataURL('image/png')); n++; } }
      _ST.remove(g); return out; }, [who, v]);
    const { createCanvas } = (() => { try { return require('canvas'); } catch (e) { return {}; } })();
    imgs.forEach((d, i) => fs.writeFileSync(CAPT + `${PRE}_${who}_${v}_${i}.png`, Buffer.from(d.split(',')[1], 'base64')));
  }
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
