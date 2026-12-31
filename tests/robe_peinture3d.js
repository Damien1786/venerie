// (v9.68) L'éditeur de robe refait : on ne retouche plus la photo, on peint directement sur le chien 3D, à côté d'un gros plan de la photo.
// Un chien blanc à taches noires est « photographié » (gauche, droit, face). On vérifie :
//  - la photo s'affiche en gros plan, dans le sens du chien 3D, sans couleurs posées dessus ;
//  - un coup de pinceau feu sur le chien 3D vu de gauche ne peint que le flanc gauche, du moucheté vu de droite que le flanc droit ;
//  - le chien 3D montre bien le feu à gauche ; « Annuler » défait le dernier coup ; un réglage de la lecture garde la peinture ;
//  - la robe gardée est relue telle quelle à la réouverture.
// Lancer : node tests/robe_peinture3d.js [dossier de sortie]
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'robe_peinture3d'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1300, height: 1000 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 300000 });
  await p.evaluate(() => { try { renderer.render = () => {}; } catch (e) {} });   // (v10.63) l'accueil ne dessine plus : l'essai va plus vite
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
    const robe = 'blanc, quelques taches noires', d = { id: 'peint3d', name: 'Pastel', robe, breed: 'ANGLO_TRI', j: {}, def: [], role: '', pick: true }; MR.dogs = [d];
    const C0 = mrCoat(robe, 'ANGLO_TRI'); Object.assign(C0, { mantle: 0, mantleK: 0, sideTan: 0, bodyTan: 0, saddleTan: 0, legTan: 0, headBlack: 1, headTan: 0, cheekTan: 1, spots: [0x161616, 2, 0.065], ticks: 0 });
    window.__ph = {}; for (const v of ['G', 'D', 'F']) { const u = shoot(C0, 'orig-peint3d', v); window.__ph[v] = u; mrSetView(d.id, v, mrDataURLBlob(u)); }
    d.pc = await mrPhotoRobe(d); openMeute(); await new Promise(r => setTimeout(r, 300)); await openRobe(d.id);
  });
  await p.waitForFunction(() => RE.res && RE.res.pc && document.getElementById('re-ov') && RE.prev, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  const out = {}; const cnt = () => p.evaluate(() => { const f = (s, ch) => s ? s.g.split(ch).length - 1 : -1, pc = RE.res.pc; return { G: { T: f(pc.G, 'T'), B: f(pc.G, 'B'), K: f(pc.G, 'K') }, D: { T: f(pc.D, 'T'), B: f(pc.D, 'B'), K: f(pc.D, 'K') }, gG: pc.G.g, gD: pc.D.g }; });
  out.avant = await cnt();
  // la photo : gros plan, et telle quelle (aucune couleur de lecture posée dessus)
  out.photo = await p.evaluate(() => { const cv = document.getElementById('re-ph'); if (!cv) return null; const a = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0, or = 0, dark = 0;
    for (let i = 0; i < a.length; i += 4) { n++; if (a[i] > 180 && a[i + 1] > 90 && a[i + 1] < 150 && a[i + 2] < 80) or++; if (a[i] < 40 && a[i + 1] < 40 && a[i + 2] < 40) dark++; } return { w: cv.width, k: RE.ph && RE.ph.k, mir: RE.ph && RE.ph.mir, orange: or / n, noir: dark / n, pt: !!(RE.side.G && RE.side.G.pt) }; });
  // un trait de pinceau sur le chien 3D, au milieu du flanc (là où tombe le patron)
  const stroke = async (tool, y0) => {
    await p.evaluate(t => { robeTool(t); RE.brush3 = 4; }, tool); await p.waitForFunction(() => RE.prev && document.getElementById('re-ov'), null, { timeout: 30000 }); await p.waitForTimeout(800);
    const box = await p.evaluate(() => { const B = robePickBuf(), r = document.getElementById('re-ov').getBoundingClientRect(); let x0 = RE_W, x1 = -1, y0 = RE_H, y1 = -1;
      for (let i = 0; i < RE_W * RE_H; i++) if (B.buf[i * 4 + 3]) { const x = i % RE_W, y = RE_H - 1 - Math.floor(i / RE_W); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return { l: r.left, t: r.top, sw: r.width / RE_W, sh: r.height / RE_H, x0, x1, y0, y1 }; });
    const X = f => box.l + (box.x0 + (box.x1 - box.x0) * f) * box.sw, Y = f => box.t + (box.y0 + (box.y1 - box.y0) * f) * box.sh;
    await p.mouse.move(X(0.35), Y(y0)); await p.mouse.down(); for (let k = 1; k <= 14; k++) await p.mouse.move(X(0.35 + 0.3 * k / 14), Y(y0), { steps: 2 }); await p.mouse.up();
    await p.waitForTimeout(1500); return box; };
  out.boxL = await stroke(2, 0.32); out.feuG = await cnt();
  await p.screenshot({ path: path.join(OUT, 'peinture3d_editeur.png') });
  await p.evaluate(() => robeView('R')); await p.waitForTimeout(1200);
  await stroke(3, 0.32); out.mouchD = await cnt();
  // le chien 3D : du feu vu de gauche, pas vu de droite
  const prev = async k => { await p.evaluate(k => robeView(k), k); await p.waitForTimeout(1200); return p.evaluate(() => { const cv = document.getElementById('re-prev'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); x.drawImage(cv, 0, 0);
    const a = x.getImageData(0, 0, c.width, c.height).data; let tan = 0; for (let i = 0; i < a.length; i += 4) if (a[i] > 150 && a[i] - a[i + 2] > 70 && a[i + 1] > 70 && a[i + 1] < a[i] - 25) tan++; return { tan, png: c.toDataURL() }; }); };
  const vL = await prev('L'), vR = await prev('R'); out.vues = { L: vL.tan, R: vR.tan };
  for (const [n, v] of [['gauche', vL], ['droit', vR]]) fs.writeFileSync(path.join(OUT, `peinture3d_vue_${n}.png`), Buffer.from(v.png.split(',')[1], 'base64'));
  await p.screenshot({ path: path.join(OUT, 'peinture3d_editeur_droit.png') });
  // annuler : le moucheté du flanc droit s'en va, le feu du gauche reste
  out.undo = await p.evaluate(async () => { robeUndo(); await new Promise(r => setTimeout(r, 600)); const pc = RE.res.pc; return { B: pc.D.g.split('B').length - 1, T: pc.G.g.split('T').length - 1 }; });
  // un réglage de la lecture : la peinture reste
  out.seuil = await p.evaluate(async () => { robeTh('k', 34); for (let k = 0; k < 100; k++) { await new Promise(r => setTimeout(r, 100)); if (RE.res && RE.res.pc && RE.th.k === 34 && RE.prev) break; } await new Promise(r => setTimeout(r, 500)); return { T: RE.res.pc.G.g.split('T').length - 1 }; });
  // gardé, puis relu à la réouverture
  out.relu = await p.evaluate(async () => { const gG = RE.res.pc.G.g; robeKeep(); const d = MR.dogs[0], kept = !!(d.pc.G.p3 && /T/.test(d.pc.G.p3)); await openRobe(d.id);
    for (let k = 0; k < 100 && !(RE.res && RE.res.pc); k++) await new Promise(r => setTimeout(r, 100)); return { kept, same: RE.res.pc.G.g === gG, side: !!(RE.side.G && RE.side.G.p3), photoIntacte: MR.dogs[0].pc.G.pt == null }; });
  const A = out.avant, F = out.feuG, M = out.mouchD;
  console.log('photo :', JSON.stringify(out.photo));
  console.log('avant  : G', JSON.stringify(A.G), 'D', JSON.stringify(A.D));
  console.log('feu G  : G', JSON.stringify(F.G), 'D', JSON.stringify(F.D), 'D inchangé', F.gD === A.gD);
  console.log('mouch D: G', JSON.stringify(M.G), 'D', JSON.stringify(M.D), 'G inchangé', M.gG === F.gG);
  console.log('vues 3D (points feu) :', JSON.stringify(out.vues), 'annuler :', JSON.stringify(out.undo), 'seuil :', JSON.stringify(out.seuil), 'relu :', JSON.stringify(out.relu));
  const ok = out.photo && out.photo.orange < 0.01 && !out.photo.pt && F.G.T >= A.G.T + 40 && F.gD === A.gD && M.D.B >= A.D.B + 40 && M.gG === F.gG && out.vues.L > 3 * Math.max(20, out.vues.R)
    && out.undo.B === A.D.B && out.undo.T === F.G.T && out.seuil.T >= F.G.T - 2 && out.relu.kept && out.relu.same && out.relu.side && out.relu.photoIntacte;
  console.log('erreurs', errs); console.log(ok && !errs.length ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok && !errs.length ? 0 : 1);
})();
