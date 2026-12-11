// Le pinceau de l'éditeur de robe (v9.60) : un chien blanc à taches noires est « photographié » (gauche, droit, face) ;
// on repasse au pinceau feu une bande de son flanc gauche sur la photo, du moucheté sur le droit ; on vérifie que chaque retouche
// ne change que son flanc, qu'elle est gardée et relue, que la gomme rend la main à la lecture, et que les boutons
// « Flanc gauche » / « Flanc droit » du chien 3D montrent bien le bon flanc.
// Lancer : node tests/robe_pinceau.js [dossier de sortie]
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'robe_pinceau'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1400, height: 1000 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 300000 });
  await p.evaluate(async () => {
    const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(640, 420, false);
    const shoot = (coat, key, side) => {
      const S = new THREE.Scene(); S.background = new THREE.Color(0x4f6a3a);
      S.add(new THREE.HemisphereLight(0xe8eef4, 0x4a4a32, 0.75)); S.add(new THREE.AmbientLight(0xffffff, 0.2)); const L = new THREE.DirectionalLight(0xfff4e0, 0.85); L.position.set(2, 5, 3); S.add(L);
      const m = buildHoundMesh({ breed: 'ANGLO_TRI', coat, coatKey: key }); S.add(m); m.updateMatrixWorld(true);
      let head = null, hips = null; m.traverse(o => { if (o.isBone && /^head$/i.test(o.name)) head = o; if (o.isBone && /^hips$/i.test(o.name)) hips = o; });
      const hp = head.getWorldPosition(new THREE.Vector3()), hq = hips.getWorldPosition(new THREE.Vector3()), c = new THREE.Vector3((hp.x + hq.x) / 2, 0.36, (hp.z + hq.z) / 2), f = new THREE.Vector3(hp.x - c.x, 0, hp.z - c.z).normalize(), left = new THREE.Vector3(f.z, 0, -f.x);
      const dir = side === 'G' ? left : side === 'D' ? left.clone().negate() : f;
      const cam = new THREE.PerspectiveCamera(side === 'F' ? 24 : 32, 640 / 420, 0.05, 60), dist = side === 'F' ? 2.2 : 2.5;
      cam.position.set(c.x + dir.x * dist, side === 'F' ? hp.y : 0.42, c.z + dir.z * dist); cam.lookAt(side === 'F' ? hp.x : c.x, side === 'F' ? hp.y - 0.08 : c.y, side === 'F' ? hp.z : c.z);
      R.render(S, cam); return R.domElement.toDataURL('image/jpeg', 0.9);
    };
    const robe = 'blanc, quelques taches noires', d = { id: 'pinceau', name: 'Pinceau', robe, breed: 'ANGLO_TRI', j: {}, def: [], role: '', pick: true }; MR.dogs = [d];
    const C0 = mrCoat(robe, 'ANGLO_TRI'); Object.assign(C0, { mantle: 0, mantleK: 0, sideTan: 0, bodyTan: 0, saddleTan: 0, legTan: 0, headBlack: 1, headTan: 0, cheekTan: 1, spots: [0x161616, 2, 0.065], ticks: 0 });
    for (const v of ['G', 'D', 'F']) mrSetView(d.id, v, mrDataURLBlob(shoot(C0, 'orig-pinceau', v)));
    d.pc = await mrPhotoRobe(d); openMeute(); await new Promise(r => setTimeout(r, 300)); await openRobe(d.id);
  });
  await p.waitForFunction(() => RE.res && document.getElementById('re-cv-G'), null, { timeout: 60000 });
  const cnt = () => p.evaluate(() => { const f = (s, ch) => s ? s.g.split(ch).length - 1 : -1, pc = RE.res.pc; return { G: { T: f(pc.G, 'T'), B: f(pc.G, 'B'), K: f(pc.G, 'K') }, D: { T: f(pc.D, 'T'), B: f(pc.D, 'B'), K: f(pc.D, 'K') }, gG: pc.G.g, gD: pc.D.g }; });
  const stroke = async (v, tool, fy) => {   // un trait de pinceau, à la souris (des « pointer events » pour la page), le long du corps lu sur la photo
    await p.evaluate(t => { robeTool(t); RE.brush = 30; }, tool);
    const box = await p.evaluate(v => { const cv = document.getElementById('re-cv-' + v), r = cv.getBoundingClientRect(), bx = RE.res.keep[v].R.box; return { l: r.left, t: r.top, w: r.width, h: r.height, bx }; }, v);
    const before = await p.evaluate(() => RE.res); const X = f => box.l + box.w * (box.bx[0] + (box.bx[2] - box.bx[0]) * f), Y = f => box.t + box.h * (box.bx[1] + (box.bx[3] - box.bx[1]) * f);
    await p.mouse.move(X(0.25), Y(fy)); await p.mouse.down(); for (let k = 1; k <= 20; k++) await p.mouse.move(X(0.25 + 0.5 * k / 20), Y(fy)); await p.mouse.up();
    await p.waitForFunction(v => RE.side[v] && RE.res && document.getElementById('re-cv-' + v) && RE.res.keep[v], v, { timeout: 30000 }); await p.waitForTimeout(800);
  };
  const out = {}; out.avant = await cnt();
  await stroke('G', 2, 0.35); out.feuG = await cnt(); out.ptG = await p.evaluate(() => !!(RE.side.G.pt && RE.res.pc.G.pt));
  await p.screenshot({ path: path.join(OUT, 'pinceau_editeur.png') });
  await stroke('D', 3, 0.35); out.mouchD = await cnt();
  // les vues du chien 3D : le flanc gauche est feu en bande, le droit moucheté
  const prev = async k => { await p.evaluate(k => robeView(k), k); await p.waitForTimeout(700); return p.evaluate(() => { const cv = document.getElementById('re-prev'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); x.drawImage(cv, 0, 0); const a = x.getImageData(0, 0, c.width, c.height).data; let tan = 0; for (let i = 0; i < a.length; i += 4) { const r = a[i], g = a[i + 1], bb = a[i + 2]; if (r > 120 && r - bb > 60 && g - bb > 15 && r - g > 30) tan++; } return { tan, png: cv.toDataURL('image/png') }; }); };
  const vL = await prev('L'), vR = await prev('R'), vF = await prev('F'); out.vues = { L: vL.tan, R: vR.tan, F: vF.tan };
  for (const [n, v] of [['gauche', vL], ['droit', vR], ['face', vF]]) fs.writeFileSync(path.join(OUT, `pinceau_vue_${n}.png`), Buffer.from(v.png.split(',')[1], 'base64'));
  await p.screenshot({ path: path.join(OUT, 'pinceau_editeur_2.png') });
  // gardé, puis relu à la réouverture
  out.relu = await p.evaluate(async () => { const gG = RE.res.pc.G.g, gD = RE.res.pc.D.g; robeKeep(); const d = MR.dogs[0], kept = !!(d.pc.G.pt && d.pc.D.pt); await openRobe(d.id); await new Promise(r => setTimeout(r, 300));
    for (let k = 0; k < 100 && !(RE.res && RE.res.pc); k++) await new Promise(r => setTimeout(r, 100)); return { kept, same: RE.res.pc.G.g === gG && RE.res.pc.D.g === gD, loaded: !!(RE.side.G.pt && RE.side.D.pt) }; });
  out.gomme = await p.evaluate(async () => { robeClearPaint(); for (let k = 0; k < 100; k++) { await new Promise(r => setTimeout(r, 100)); if (RE.res && !RE.res.pc.G.pt) break; } return { ptG: !!RE.res.pc.G.pt }; }); out.apres = await cnt();
  const A = out.avant, F = out.feuG, M = out.mouchD;
  console.log('avant  : G', JSON.stringify(A.G), 'D', JSON.stringify(A.D));
  console.log('feu G  : G', JSON.stringify(F.G), 'D', JSON.stringify(F.D), 'retouche notée', out.ptG);
  console.log('mouch D: G', JSON.stringify(M.G), 'D', JSON.stringify(M.D));
  console.log('vues 3D (points feu) :', JSON.stringify(out.vues)); console.log('relu :', JSON.stringify(out.relu)); console.log('gomme :', JSON.stringify(out.gomme), 'G', JSON.stringify(out.apres.G), 'D', JSON.stringify(out.apres.D));
  const ok = F.G.T >= A.G.T + 150 && F.gD === A.gD && out.ptG && M.D.B >= A.D.B + 150 && M.gG === F.gG && out.vues.L > 3 * Math.max(20, out.vues.R) && out.relu.kept && out.relu.same && out.relu.loaded && !out.gomme.ptG && out.apres.gG === A.gG && out.apres.gD === A.gD;
  console.log('erreurs', errs); console.log(ok && !errs.length ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok && !errs.length ? 0 : 1);
})();
