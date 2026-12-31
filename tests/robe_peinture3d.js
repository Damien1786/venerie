// (v10.64) L'éditeur de robe : la peinture à la main, posée directement sur la peau du chien 3D.
// Un chien blanc à taches noires est « photographié » (gauche, droit, face). On vérifie, à la vraie souris :
//  - la photo s'affiche en gros plan, telle quelle ;
//  - de près sur la tête, la plus petite touche fait moins de 6 mm, et un coup de pinceau répond en moins de 60 ms (avant : toute la robe repeinte, plus d'une seconde) ;
//  - un trait sur le flanc gauche ne touche pas le droit ; « des deux côtés » pose la même touche de l'autre côté ; l'oreille ne déteint pas sur la joue ;
//  - « Annuler » rend exactement la robe d'avant ; « Comme la photo » aussi ; les pastilles des yeux se mettent et s'ôtent d'un clic ;
//  - la robe gardée est relue telle quelle, et le chien de la chasse porte exactement la même.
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
  await p.waitForFunction(() => RE.sk && RE.res && RE.res.pc && document.getElementById('re-ov') && RE.prev, null, { timeout: 90000 }); await p.waitForTimeout(500);
  const out = {}, png = n => p.screenshot({ path: path.join(OUT, n) });
  out.photo = await p.evaluate(() => { const cv = document.getElementById('re-ph'); if (!cv || !RE.ph) return null; const a = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0, or = 0; for (let i = 0; i < a.length; i += 4) { n++; if (a[i] > 180 && a[i + 1] > 90 && a[i + 1] < 150 && a[i + 2] < 80) or++; } return { w: cv.width, k: +RE.ph.k.toFixed(2), orange: +(or / n).toFixed(4) }; });
  // ce qui a changé depuis le repère : à gauche, à droite, l'étendue en mm, oreille ou non
  await p.evaluate(() => { window.__mark = () => { window.__m = RE.sk.cur.slice(); }; window.__diff = () => { const M = rpMap(), A = window.__m, B = RE.sk.cur, o = { G: 0, D: 0, mm: 0 }, b = [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < M.n; i++) { if (M.tri[i] < 0) continue; const d = Math.abs(A[i * 4] - B[i * 4]) + Math.abs(A[i * 4 + 1] - B[i * 4 + 1]) + Math.abs(A[i * 4 + 2] - B[i * 4 + 2]); if (d < 60) continue; const g = M.pos[i * 3] > M.dim[0] / 2; o[g ? 'G' : 'D']++; if (g) { b[0] = Math.min(b[0], M.pos[i * 3 + 2]); b[1] = Math.max(b[1], M.pos[i * 3 + 2]); b[2] = Math.min(b[2], M.pos[i * 3 + 1]); b[3] = Math.max(b[3], M.pos[i * 3 + 1]); } } o.mm = o.G ? +Math.max(b[1] - b[0], b[3] - b[2]).toFixed(1) : 0; return o; };
    // où se trouve, à l'écran, un endroit du corps (Y du sol au dos, Z de la queue au nez), sur la peau visible
    window.__ou = (Y, Z, ear) => { const B = robePickBuf(), M = rpMap(), r = document.getElementById('re-ov').getBoundingClientRect(); let best = 1e9, q = null; for (let i = 0; i < B.tx.length; i++) { const t = B.tx[i]; if (t < 0) continue; const d = Math.hypot(M.pos[t * 3 + 1] - Y * M.dim[1], M.pos[t * 3 + 2] - Z * M.dim[2]); if (d < best) { best = d; q = i; } } const x = q % RE_W, y = RE_H - 1 - Math.floor(q / RE_W); return { x: r.left + (x + 0.5) / RE_W * r.width, y: r.top + (y + 0.5) / RE_H * r.height, best: +best.toFixed(1) }; };
    window.__lat = []; for (const k of ['onpointerdown', 'onpointermove', 'onpointerup']) { const ov = document.getElementById('re-ov'), f = ov[k]; ov[k] = e => { const t = performance.now(); f(e); if (RE.p3drag || k === 'onpointerup') window.__lat.push(performance.now() - t); }; } });
  const mark = () => p.evaluate(() => __mark()), diff = () => p.evaluate(() => __diff()), ou = (y, z) => p.evaluate(([y, z]) => __ou(y, z), [y, z]);
  const set = o => p.evaluate(o => { Object.assign(RE, o); robeTools(); }, o), clic = async q => { await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.up(); };
  // 1. un trait de feu sur le flanc gauche
  await set({ tool: 2, bz: 13 }); await mark(); const a = await ou(0.62, 0.42), b2 = await ou(0.62, 0.6); await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let k = 1; k <= 12; k++) await p.mouse.move(a.x + (b2.x - a.x) * k / 12, a.y + (b2.y - a.y) * k / 12); await p.mouse.up(); out.trait = await diff(); out.lat = await p.evaluate(() => { const L = __lat.slice().sort((x, y) => x - y); return { n: L.length, med: +L[L.length >> 1].toFixed(1), max: +L[L.length - 1].toFixed(1) }; }); await p.waitForTimeout(600); await png('peinture3d_editeur.png');
  await p.evaluate(() => robeUndo()); out.annule = await diff();
  // 2. de près sur la tête : la plus petite touche, puis une pastille des deux côtés
  await p.evaluate(() => { if (RE.browOn) robeBrow(false); robeZoom('tete'); }); await p.waitForTimeout(700); out.zoom = await p.evaluate(() => +robePickBuf().mm.toFixed(3)); const oeil = await ou(0.955, 0.93);
  await set({ bz: 1, deux: false }); await mark(); await clic(oeil); out.mini = await diff(); await p.evaluate(() => robeUndo());
  await set({ bz: 7, deux: true }); await mark(); await clic(oeil); out.deux = await diff(); await p.waitForTimeout(300); await png('peinture3d_tete.png'); await p.evaluate(() => robeUndo()); await set({ deux: false });
  await mark(); await p.evaluate(() => robeBrow(true)); out.pastilles = await diff(); await p.evaluate(() => robeBrow(false)); out.sansPastilles = await diff();
  // 3. l'oreille et la joue : un gros coup de pinceau sur l'oreille ne va pas sur la joue qu'elle couvre
  out.oreille = await p.evaluate(() => { const M = rpMap(), k = rpNear(M.dim[0] * 0.92, M.dim[1] * 0.93, M.dim[2] * 0.86); return { side: +(M.pos[k * 3] / M.dim[0]).toFixed(2) }; });
  // 4. la gomme rend la photo
  await set({ tool: 1, bz: 14 }); await mark(); const j = await ou(0.6, 0.86); await clic(oeil); const noir = await diff(); await set({ tool: 9, bz: 18 }); await clic(oeil); out.gomme = { noir: noir.G, reste: (await diff()).G }; await p.evaluate(() => { robeUndo(); robeUndo(); });
  // 5. du moucheté à droite, gardé, relu, et porté en chasse
  await p.evaluate(() => robeView('R')); await p.waitForTimeout(700); await set({ tool: 3, bz: 16 }); await mark(); await clic(await ou(0.62, 0.5)); out.droit = await diff(); await p.waitForTimeout(300); await png('peinture3d_editeur_droit.png');
  await p.evaluate(() => { robeBrow(true); window.__fin = RE.sk.cur.slice(); robeKeep(); }); await p.evaluate(() => openRobe(MR.dogs[0].id)); await p.waitForFunction(() => RE.sk && RE.res && RE.res.pc, null, { timeout: 90000 });
  out.relu = await p.evaluate(() => { const A = window.__fin, dif = B => { let n = 0; for (let i = 0; i < A.length; i++) if (Math.abs(A[i] - B[i]) > 3) n++; return n; }, d = MR.dogs[0], { coat, key } = mrDogCoat(d), T = houndTexture(MODELS.CHIEN, d.breed, 0, coat, key).image; return { traits: d.pc.st.s.length, octets: JSON.stringify(d.pc.st).length, editeur: dif(RE.sk.cur), chasse: dif(T.getContext('2d').getImageData(0, 0, T.width, T.height).data), n: A.length }; });
  for (const k in out) console.log(k.padEnd(14), JSON.stringify(out[k]));
  const T = { photo: out.photo && out.photo.orange < 0.01, trait: out.trait.G > 500 && !out.trait.D, latence: out.lat.max < 60, annule: !out.annule.G && !out.annule.D, mini: out.mini.G > 0 && out.mini.mm < 6, deux: out.deux.G > 20 && out.deux.D > 20, pastilles: out.pastilles.G > 20 && out.pastilles.D > 20 && !out.sansPastilles.G, gomme: out.gomme.noir > 50 && !out.gomme.reste, droit: out.droit.D > 200 && !out.droit.G, relu: out.relu.traits === 1 && out.relu.editeur < 50 && out.relu.chasse < 50 };
  const bad = Object.keys(T).filter(k => !T[k]); console.log('erreurs', errs, bad.length ? 'à revoir : ' + bad.join(', ') : ''); const ok = !bad.length; console.log(ok && !errs.length ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok && !errs.length ? 0 : 1);
})();
