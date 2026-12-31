// Robe d'après les photos (v9.33) : un chien 3D de robe connue est « photographié » de profil (gauche, droit) et de face
// sur un fond de pré et de haie ; le jeu lit ces photos, et le chien repeint d'après elles est comparé à l'original.
// Lancer : node tests/robe_photos.js [dossier de sortie]
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'robe_photos'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1400, height: 950 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 300000 });
  await p.evaluate(() => { try { renderer.render = () => {}; } catch (e) {} });   // (v10.63) l'accueil ne dessine plus : l'essai va plus vite
  const res = await p.evaluate(async () => {
    const out = {};
    // --- la scène « photo » : un pré, une haie, un ciel gris ---
    const bgc = document.createElement('canvas'); bgc.width = 512; bgc.height = 512; const g = bgc.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#b9c4cc'); gr.addColorStop(0.42, '#d6dbde'); gr.addColorStop(0.43, '#4f6a3a'); gr.addColorStop(0.62, '#36502a'); gr.addColorStop(1, '#6f8a4a'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    const rnd = mulberry32(5); for (let k = 0; k < 9000; k++) { const y = 220 + rnd() * 292; g.fillStyle = `rgba(${40 + rnd() * 60},${70 + rnd() * 60},${30 + rnd() * 30},0.5)`; g.fillRect(rnd() * 512, y, 2, 3 + rnd() * 4); }
    const bgTex = new THREE.CanvasTexture(bgc);
    const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(640, 420, false);
    const shoot = (coat, key, side, plain) => {   // side : 'G' (le flanc gauche, tête à gauche), 'D', 'F' (face), 'T' (trois-quarts)
      const S = new THREE.Scene(); S.background = plain ? new THREE.Color(0x3060ff) : bgTex;
      S.add(new THREE.HemisphereLight(0xe8eef4, 0x4a4a32, 0.75)); S.add(new THREE.AmbientLight(0xffffff, 0.2)); const L = new THREE.DirectionalLight(0xfff4e0, 0.85); L.position.set(2, 5, 3); S.add(L);
      if (!plain) { const gm = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshLambertMaterial({ color: 0x5d7a40 })); gm.rotation.x = -Math.PI / 2; S.add(gm); }
      const m = buildHoundMesh({ breed: 'ANGLO_TRI', coat, coatKey: key }); S.add(m); m.updateMatrixWorld(true);
      let head = null, hips = null; m.traverse(o => { if (o.isBone && /^head$/i.test(o.name)) head = o; if (o.isBone && /^hips$/i.test(o.name)) hips = o; });   // (la boîte englobante d'un modèle quantifié est fausse : on se cale sur les os)
      const hp = head.getWorldPosition(new THREE.Vector3()), hq = hips.getWorldPosition(new THREE.Vector3()), c = new THREE.Vector3((hp.x + hq.x) / 2, 0.36, (hp.z + hq.z) / 2), f = new THREE.Vector3(hp.x - c.x, 0, hp.z - c.z).normalize(), left = new THREE.Vector3(f.z, 0, -f.x);
      const dir = side === 'G' ? left : side === 'D' ? left.clone().negate() : side === 'F' ? f : left.clone().add(f).normalize();
      const cam = new THREE.PerspectiveCamera(side === 'F' ? 24 : 32, 640 / 420, 0.05, 60), dist = side === 'F' ? 2.2 : 2.5;
      cam.position.set(c.x + dir.x * dist, side === 'F' ? hp.y : 0.42, c.z + dir.z * dist); cam.lookAt(side === 'F' ? hp.x : c.x, side === 'F' ? hp.y - 0.08 : c.y, side === 'F' ? hp.z : c.z);
      R.render(S, cam); return R.domElement.toDataURL('image/jpeg', 0.88);
    };
    const toBlob = u => mrDataURLBlob(u);
    // --- les chiens de robe connue ---
    const CASES = [['Tricolore', 'tricolore, grand manteau noir, tête feu'], ['Blancnoir', 'blanc et noir, très marqué, tête noire, feu pâle aux joues'], ['Orange', 'blanc et orange, taches'], ['Taches', 'blanc, quelques taches noires']];   // (v9.53) presque blanc, quelques taches noires : comme la plupart des chiens d'une meute réelle
    MR.dogs = []; out.cases = [];
    for (const [nm, robe] of CASES) {
      const d = { id: 'test' + nm, name: nm, robe, breed: 'ANGLO_TRI', j: {}, def: [], role: '', pick: true }; MR.dogs.push(d);
      const C0 = mrCoat(robe, 'ANGLO_TRI'), k0 = 'orig-' + nm;
      if (nm === 'Taches') Object.assign(C0, { mantle: 0, mantleK: 0, sideTan: 0, bodyTan: 0, saddleTan: 0, legTan: 0, headBlack: 1, headTan: 0, cheekTan: 1, spots: [0x161616, 2, 0.065], ticks: 0 });   // (v9.53) fixée ici, pour comparer les versions sur la même robe
      for (const v of ['G', 'D', 'F']) mrSetView(d.id, v, toBlob(shoot(C0, k0, v, false)));
      const pc = await mrPhotoRobe(d); d.pc = pc;
      const { coat, key } = mrDogCoat(d);
      // comparaison : le chien original et le chien repeint, rendus sur fond bleu uni, classés pixel à pixel (blanc, noir, feu)
      const cls = u => new Promise(res => { const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 420; const x = cv.getContext('2d'); x.drawImage(im, 0, 0); const a = x.getImageData(0, 0, 640, 420).data, K = new Uint8Array(640 * 420);
        for (let i = 0; i < 640 * 420; i++) { const r = a[i * 4], gg = a[i * 4 + 1], bb = a[i * 4 + 2]; if (bb > 150 && r < 120 && gg < 150) { K[i] = 9; continue; } const l = pcLab(r, gg, bb), ch = Math.hypot(l[1], l[2]), hu = Math.atan2(l[2], l[1]) * 57.3; K[i] = ch > 16 && hu > 20 && hu < 105 ? 2 : l[0] < 36 ? 1 : 0; } res(K); }; im.src = u; });
      const agree = {};
      for (const v of ['G', 'D', 'T']) { const A = await cls(shoot(C0, k0, v, true)), B = await cls(shoot(coat, key, v, true)); let n = 0, ok = 0, ki = 0, ku = 0; for (let i = 0; i < A.length; i++) if (A[i] !== 9 && B[i] !== 9) { n++; if (A[i] === B[i]) ok++; if (A[i] === 1 && B[i] === 1) ki++; if (A[i] === 1 || B[i] === 1) ku++; } agree[v] = Math.round(100 * ok / Math.max(1, n)); agree['noir' + v] = ku ? Math.round(100 * ki / ku) : null; }   // (v9.53) le noir seul : recouvrement des taches noires (intersection / union)
      // la même robe écrite, sans les photos (pour comparer : ce que donnait la robe écrite)
      out.cases.push({ nm, robe, sides: Object.keys(pc).filter(k => /^[GDF]$/.test(k)), heads: [pc.G && pc.G.head, pc.D && pc.D.head], face: pc.F, pal: pc.pal, agree, thumb: pcThumb(pc),
        photos: ['G', 'D', 'F'].map(v => shoot(C0, k0, v, false)), repaint: ['G', 'D', 'T'].map(v => shoot(coat, key, v, false)), orig: shoot(C0, k0, 'T', false) });
    }
    // --- l'orientation : flanc gauche tout feu, flanc droit tout noir ---
    const T = { G: { g: 'T'.repeat(PC_W * PC_H), ear: 'T', tail: 'T', head: 'L' }, D: { g: 'K'.repeat(PC_W * PC_H), ear: 'K', tail: 'K', head: 'R' }, pal: pcPalette([]), on: true, v: 'orient' };
    const dO = { id: 'orient', name: 'Orient', robe: '', breed: 'ANGLO_TRI', pc: T }, cO = mrDogCoat(dO);
    const px = u => new Promise(res => { const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 420; const x = cv.getContext('2d'); x.drawImage(im, 0, 0); const a = x.getImageData(0, 0, 640, 420).data; let tan = 0, blk = 0; for (let i = 0; i < 640 * 420; i++) { const r = a[i * 4], gg = a[i * 4 + 1], bb = a[i * 4 + 2]; if (bb > 150 && r < 120) continue; if (r > gg + 25 && r > 90) tan++; else if (r + gg + bb < 150) blk++; } res({ tan, blk }); }; im.src = u; });
    out.orient = { G: await px(shoot(cO.coat, cO.key, 'G', true)), D: await px(shoot(cO.coat, cO.key, 'D', true)) };
    out.orientImg = [shoot(cO.coat, cO.key, 'G', false), shoot(cO.coat, cO.key, 'D', false)];
    // --- l'import du carnet : photos légendées ---
    const one = out.cases[0].photos; MR.dogs = []; for (const k in MRPV) delete MRPV[k];
    const r = mrImportRows([{ id: 1, name: 'Carnet', sex: 'male', robe: 'tricolore', photo: one[2], photos: [{ id: 'a', data: one[1], label: 'Profil droit' }, { id: 'b', data: one[0], label: 'Profil gauche' }, { id: 'c', data: one[2], label: 'Face' }, { id: 'e', data: one[2], label: 'Action chasse' }] }]);
    const dc = MR.dogs[0]; out.carnet = { nPv: r.nPv, views: Object.keys(MRPV[dc.id] || {}).sort().join(''), main: !!MRP[dc.id] };
    const pr = await mrPaintRobes(false); out.carnet.painted = pr; out.carnet.pc = !!(dc.pc && dc.pc.G && dc.pc.D);
    // --- les fichiers « Nom_G.jpg » ---
    const f = (n, u) => new File([toBlob(u)], n, { type: 'image/jpeg' });
    MR.dogs.push({ id: 'fic', name: 'Fichier', robe: '', j: {}, def: [], role: '', pick: true });
    await mrImportPhotos([f('Fichier_D.JPG', one[1]), f('Fichier_G.JPG', one[0]), f('Fichier_F.JPG', one[2]), f('Fichier_F2.JPG', one[0])]);
    out.files = { views: Object.keys(MRPV.fic || {}).sort().join(''), pc: !!(MR.dogs.find(x => x.id === 'fic').pc || {}).G, msg: document.getElementById('meute-msg').textContent };
    // --- l'éditeur ---
    openMeute(); await new Promise(r => setTimeout(r, 300)); await openRobe(dc.id); await new Promise(r => setTimeout(r, 600));
    out.editor = { canv: document.querySelectorAll('#robe-ed canvas.re-cv').length, shown: document.getElementById('robe-ed').style.display };
    return out;
  });
  const save = (u, n) => fs.writeFileSync(path.join(OUT, n), Buffer.from(u.split(',')[1], 'base64'));
  for (const c of res.cases) { c.photos.forEach((u, i) => save(u, `robe_${c.nm}_photo_${'GDF'[i]}.jpg`)); c.repaint.forEach((u, i) => save(u, `robe_${c.nm}_repeint_${'GDT'[i]}.jpg`)); save(c.orig, `robe_${c.nm}_original_T.jpg`); save(c.thumb, `robe_${c.nm}_patron.png`);
    console.log(`${c.nm} (« ${c.robe} ») : vues ${c.sides.join('')}, têtes ${c.heads.join('/')}, face ${JSON.stringify(c.face && { blaze: c.face.blaze, brow: c.face.brow })}, accord G ${c.agree.G} % · D ${c.agree.D} % · 3/4 ${c.agree.T} % ; taches noires (recouvrement) G ${c.agree.noirG} % · D ${c.agree.noirD} % · 3/4 ${c.agree.noirT} %`); }
  res.orientImg.forEach((u, i) => save(u, `robe_orientation_${'GD'[i]}.jpg`));
  console.log('orientation (flanc gauche feu, droit noir) :', JSON.stringify(res.orient));
  console.log('carnet :', JSON.stringify(res.carnet)); console.log('fichiers :', JSON.stringify(res.files)); console.log('éditeur :', JSON.stringify(res.editor));
  await p.screenshot({ path: path.join(OUT, 'robe_editeur.png') });
  const ok = res.orient.G.tan > res.orient.G.blk && res.orient.D.blk > res.orient.D.tan && res.cases.every(c => c.agree.G >= 75 && c.agree.D >= 75) && res.carnet.views === 'DFG' && res.carnet.pc && res.files.views === 'DFG' && res.editor.canv === 3;
  console.log('erreurs', errs); console.log(ok && !errs.length ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok && !errs.length ? 0 : 1);
})();
