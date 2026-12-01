// Le corps humain de près : un piqueux en tenue et un suiveur, debout, vus de face, de profil et de trois quarts ; un cavalier en selle.
// Sert à comparer deux corps (FILE=autre.html). Usage : node tests/corps.js ; captures : captures/corps_*.png (PREFIX=… pour les nommer ; ANIMAL=LIEVRE ou LAPIN : la tenue de petite vénerie à pied)
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', PRE = process.env.PREFIX || 'corps', ANIMAL = process.env.ANIMAL || 'CHEVREUIL';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  p.on('console', m => { if (/humain|erreur|error/i.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 5, animal: A, level: 'DEBUTANT', hareMount: 'PIED', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log(await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30);
    const c = camera.position; let best = null; for (let k = 0; k < 400 && !best; k++) { const x = c.x + (Math.random() - 0.5) * 200, z = c.z + (Math.random() - 0.5) * 200, t = getTerrainData(x, z); if (!t.water && obsFree(x, z, 8) && t.cover < 0.3) best = { x, z }; }
    window._P = best; const y = groundHeight(best.x, best.z); const G = window._G = [];
    const a = buildHumanPerson('TENUE', false, {}); a.position.set(best.x, y, best.z); a.rotation.y = 0; scene.add(a); G.push(a);
    const s = buildHumanPerson(0x3a4a3a, false, {}); s.position.set(best.x + 1.1, y, best.z + 0.2); s.rotation.y = -0.3; scene.add(s); G.push(s);
    c.x = best.x + 4; c.z = best.z + 4; streamWorld(true); for (let i = 0; i < 10; i++) simStep(1 / 30);
    const I = HUMAN.poses.STAND.info, f = b => b.min.toArray().map(x => x.toFixed(3)) + ' → ' + b.max.toArray().map(x => x.toFixed(3));
    return `tête ${f(I.head)} ; cou ${f(I.neck)} ; poitrine ${f(I.chest)} ; tout ${f(I.all)}\ncorps : ${HUMAN.ready ? 'prêt' : 'ABSENT'}, ${HUMAN.sm && HUMAN.sm.geometry.attributes.position.count} sommets, texture ${HUMAN.img && HUMAN.img.width} ; hauteur du piqueux ${new THREE.Box3().setFromObject(a).getSize(new THREE.Vector3()).y.toFixed(2)} m`; }));
  const shot = async (name, ang, dist, h, at, fov) => { const d = await p.evaluate(([ang, dist, h, at, fov]) => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(700, 800); R.outputEncoding = renderer.outputEncoding; R.shadowMap.enabled = renderer.shadowMap.enabled;
      if (!window._ST) { const st = window._ST = new THREE.Scene(); st.background = new THREE.Color(0xb9b4a8); st.add(new THREE.HemisphereLight(0xffffff, 0x6a5a40, 0.75)); const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(3, 6, 5); st.add(dl);
        const gr = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshStandardMaterial({ color: 0x8a7a5a })); gr.rotation.x = -Math.PI / 2; gr.position.copy(_G[0].position); gr.position.y += 0.005; st.add(gr); }
      for (const g of _G) _ST.add(g);
      const P = _G[0].position, top = new THREE.Box3().setFromObject(_G[0]).max.y - P.y, cam = new THREE.PerspectiveCamera(fov || 30, 700 / 800, 0.05, 300), fx = Math.cos(ang), fz = Math.sin(ang);   // ang : 0 = de face (le personnage regarde vers +z)
      cam.position.set(P.x + fz * dist + 0.5, P.y + h, P.z + fx * dist); if (at < 0) { cam.position.set(P.x + fz * dist, P.y + top - 0.12, P.z + fx * dist); cam.lookAt(P.x, P.y + top - 0.16, P.z); } else cam.lookAt(P.x + 0.5, P.y + at, P.z); R.render(_ST, cam); for (const g of _G) scene.add(g); return R.domElement.toDataURL('image/png'); }, [ang, dist, h, at, fov]);
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  // de quel côté regarde-t-il ? on cadre de face d'après sa direction réelle
  await p.evaluate(() => { const g = _G[0]; g.updateMatrixWorld(true); });
  await shot(PRE + '_face.png', 0, 4.2, 1.1, 0.95);
  await shot(PRE + '_profil.png', Math.PI / 2, 4.2, 1.1, 0.95);
  await shot(PRE + '_tete.png', 0.45, 1.1, 0, -1, 24);
  await shot(PRE + '_tete_profil.png', -1.25, 1.1, 0, -1, 24);
  await shot(PRE + '_buste.png', 0.35, 2.0, 1.35, 1.25, 30);   // la poitrine sous la redingote, en lumière rasante
  // la marche : quelques pas
  await p.evaluate(() => { for (let i = 0; i < 20; i++) { for (const g of _G) humanAnim(g, 1.4, 1 / 30); } });
  await shot(PRE + '_marche.png', Math.PI / 2, 4.2, 1.1, 0.95);

  // il sonne de la trompe, à pied (de profil, de dos)
  console.log(await p.evaluate(() => { for (const g of _G) humanAnim(g, 0, 1); const g = _G[0]; lifeGesture(g, 'SONNE', null, 30); for (let i = 0; i < 60; i++) { humanAnim(g, 0, 1 / 30); lifeTick(g, 1 / 30, {}); } const L = g.userData.life; return 'sonne : geste ' + (L.gest && L.gest.k) + ', trompe ' + !!g.userData.trompeObj + ', cal ' + !!lifeCal(false); }));
  await p.evaluate(() => { _G[1].visible = false; }); await shot(PRE + '_sonne_profil.png', Math.PI / 2, 3.2, 1.3, 1.2); await p.evaluate(() => { _G[1].visible = true; });
  await shot(PRE + '_sonne_dos.png', Math.PI * 0.82, 3.2, 1.5, 1.3);
  // à cheval : en selle, puis il sonne debout dans ses étriers
  console.log(await p.evaluate(() => { const P = _G[0].position; const grp = new THREE.Group(); const horse = buildHorseFull(0, {}); grp.add(horse); const rider = buildPerson('TENUE', true); mountRider(horse, rider, grp);
    grp.position.set(P.x - 3.2, P.y, P.z - 0.5); grp.rotation.y = 0; scene.add(grp); window._H = { grp, horse, rider }; const G = horse.userData.gltf;
    const step = n => { for (let i = 0; i < n; i++) { if (G) gltfGait(G, 0, 1 / 30); } }; step(30);
    return `cavalier : ${rider.userData.anim ? 'animé' : 'figé'}, trompe ${!!rider.userData.trompeObj}, gltf ${!!G}`; }));
  const shotH = async (name, ang, dist, h, at) => { const d = await p.evaluate(([ang, dist, h, at]) => { const R = window._R, Hg = _H.grp, P = Hg.position; _ST.add(Hg);
      const cam = new THREE.PerspectiveCamera(32, 700 / 800, 0.05, 300); cam.position.set(P.x + Math.sin(ang) * dist, P.y + h, P.z + Math.cos(ang) * dist); cam.lookAt(P.x, P.y + at, P.z); R.render(_ST, cam); scene.add(Hg); return R.domElement.toDataURL('image/png'); }, [ang, dist, h, at]);
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  await shotH(PRE + '_cheval.png', Math.PI / 2 + 0.25, 5.5, 2.0, 1.6);
  await p.evaluate(() => { const G = _H.horse.userData.gltf, r = _H.rider; lifeGesture(r, 'SONNE', null, 30); for (let i = 0; i < 60; i++) { if (G) gltfGait(G, 0, 1 / 30); lifeTick(r, 1 / 30, { arms: true }); } });
  await shotH(PRE + '_cheval_sonne.png', Math.PI / 2 + 0.25, 5.5, 2.0, 1.7);
  await shotH(PRE + '_cheval_sonne_dos.png', Math.PI + 0.9, 5.0, 2.6, 1.9);

  // les corps : le piqueux, l'ancien, le jeune, la cavalière — en tenue devant, en civil derrière ; puis les visages
  console.log(await p.evaluate(() => { const P = _G[0].position, y = P.y, F = window._F = [], keys = Object.keys(HUMANS);
    keys.forEach((k, i) => { const a = buildPerson('TENUE', false, { body: k, trompe: false }); a.position.set(P.x - 2.4 + i * 1.0, y, P.z + 6); scene.add(a); F.push(a);
      const c = buildPerson([0x3a4a3a, 0x4a4a32, 0x3a3f4a, 0x5a4a32][i], false, { body: k }); c.position.set(P.x - 2.0 + i * 1.0, y, P.z + 4.8); scene.add(c); F.push(c); });
    return 'corps : ' + keys.map(k => `${k} (${HUMANS[k].femme ? 'femme, ' : ''}${(0.98 * HUMANS[k].S).toFixed(2)} m)`).join(', ') + ' ; tailles réelles : ' + F.filter((f, i) => i % 2 === 0).map(f => new THREE.Box3().setFromObject(f).getSize(new THREE.Vector3()).y.toFixed(2)).join(' / '); }));
  const shotF = async (name, cx, cz, cy, tx, tz, ty, fov, W, H) => { const d = await p.evaluate(([cx, cz, cy, tx, tz, ty, fov, W, H]) => { const R = window._R, P = _G[0].position; R.setSize(W, H);
      for (const g of _F) _ST.add(g); const cam = new THREE.PerspectiveCamera(fov, W / H, 0.05, 300); cam.position.set(P.x + cx, P.y + cy, P.z + cz); cam.lookAt(P.x + tx, P.y + ty, P.z + tz);
      R.render(_ST, cam); const url = R.domElement.toDataURL('image/png'); for (const g of _F) scene.add(g); R.setSize(700, 800); return url; }, [cx, cz, cy, tx, tz, ty, fov, W, H]);
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  await shotF(PRE + '_famille.png', -0.4, 12.5, 1.3, -0.4, 5.3, 0.95, 30, 1100, 700);
  for (let i = 0; i < 4; i++) await shotF(PRE + '_visage' + i + '.png', -2.4 + i * 1.0 + 0.25, 7.05, 1.62, -2.4 + i * 1.0, 6, 1.6, 26, 400, 460);
  console.log('erreurs', errs.slice(0, 6)); await b.close();
})();
