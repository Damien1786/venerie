// (v10.66) Les articulations du chien trouvées sur la photo (pcPose) : un chien 3D de robe connue, photographié des deux côtés sur un pré ;
// chaque point est comparé à l'os du modèle, projeté sur l'image. Puis la même photo de gauche avec une photo « de droite » prise de face :
// le flanc droit doit être repris du gauche (mir), signalé par une note, et la robe peinte quand même.
// node tests/robe_articulations.js   → captures/robe_articulations_*.png
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const CAP = path.join(__dirname, '..', 'captures'); fs.mkdirSync(CAP, { recursive: true });
const FILE = path.join(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 700 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + FILE, { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 300000 });
  const r = await p.evaluate(async () => {
    renderer.render = () => {}; const W = 640, H = 420, R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(W, H, false); R.setClearColor(0, 0);
    const C0 = mrCoat('tricolore, grand manteau noir, tête feu', 'ARIEGEOIS'), load = u => new Promise(k => { const i = new Image(); i.onload = () => k(i); i.src = u; });
    const photo = async side => {
      const S = new THREE.Scene(); S.add(new THREE.HemisphereLight(0xe8eef4, 0x4a4a32, 0.75)); S.add(new THREE.AmbientLight(0xffffff, 0.2)); const L = new THREE.DirectionalLight(0xfff4e0, 0.85); L.position.set(2, 5, 3); S.add(L);
      const m = buildHoundMesh({ breed: 'ARIEGEOIS', coat: C0, coatKey: 'art' }); S.add(m); m.updateMatrixWorld(true); const os = {}; m.traverse(o => { if (o.isBone) os[o.name] = o.getWorldPosition(new THREE.Vector3()); });
      const a = os[Object.keys(os).find(n => /^head$/i.test(n))], q = os[Object.keys(os).find(n => /^hips$/i.test(n))], f = new THREE.Vector3(a.x - q.x, 0, a.z - q.z).normalize(), g = new THREE.Vector3(f.z, 0, -f.x), d = side === 'G' ? g : side === 'D' ? g.clone().negate() : f;
      const c = new THREE.Vector3((a.x + q.x) / 2, 0.36, (a.z + q.z) / 2), cam = new THREE.PerspectiveCamera(32, W / H, 0.05, 60); cam.position.set(c.x + d.x * 2.3, 0.5, c.z + d.z * 2.3); cam.lookAt(c); R.render(S, cam); cam.updateMatrixWorld(true);
      const pr = {}; for (const n in os) { const v = os[n].clone().project(cam); pr[n] = [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#b9c4cc'); gr.addColorStop(0.42, '#d6dbde'); gr.addColorStop(0.43, '#4f6a3a'); gr.addColorStop(1, '#6f8a4a'); x.fillStyle = gr; x.fillRect(0, 0, W, H); const im0 = await load(R.domElement.toDataURL());
      { const z = document.createElement('canvas'); z.width = W; z.height = H; const zx = z.getContext('2d'); zx.drawImage(im0, 0, 0); const A = zx.getImageData(0, 0, W, H).data, s = side === 'G' ? -1 : 1; let b = null; for (let j = 0; j < H * 0.42; j++) for (let i = 0; i < W; i++) if (A[(j * W + i) * 4 + 3] > 128 && (!b || s * i > s * b[0])) b = [i, j]; pr.NEZ = b; }   // la pointe du nez : le bout de la silhouette, côté tête
      x.drawImage(im0, 0, 0);
      return { cv, pr, url: cv.toDataURL('image/jpeg', 0.9) }; };
    const out = { noms: null, v: {} }, ph = {}; for (const v of ['G', 'D', 'F']) ph[v] = await photo(v); out.noms = Object.keys(ph.G.pr);
    for (const v of ['G', 'D']) { const P = pcPixels(await load(ph[v].url), 640), N = await pcDog(P, null).catch(() => null), t0 = performance.now(), K = await pcPose(P, N, null), x = ph[v].cv.getContext('2d'); out.v[v] = { K, ms: Math.round(performance.now() - t0), pr: ph[v].pr, w: P.w };
      if (K) K.forEach((k, i) => { x.fillStyle = k[2] > 0.3 ? '#ff0' : '#f00'; x.fillRect(k[0] / P.w * W - 2, k[1] / P.w * W - 2, 5, 5); x.fillText(i, k[0] / P.w * W + 4, k[1] / P.w * W); }); out.v[v].img = ph[v].cv.toDataURL(); }
    const d = { id: 'tart', name: 'Essai', robe: 'tricolore', breed: 'ARIEGEOIS', j: {}, def: [], role: '', pick: true }; MR.dogs = [d]; mrSetView(d.id, 'G', mrDataURLBlob(ph.G.url)); mrSetView(d.id, 'D', mrDataURLBlob(ph.F.url));
    
    const pc = await mrPhotoRobe(d); out.face = pc && { mir: pc.D && pc.D.mir, note: pc.note, doubt: pc.doubt, on: pc.on, pareil: pc.D && pc.G.g === pc.D.g }; return out; });
  await b.close(); const bad = [];
  // l'os du modèle le plus proche du point du réseau : genou, jarret, pied, tête, attache du fouet
  const PTS = { 6: /^Hips$|^Tail1$/, 7: /^Neck$|^Chest$/, 12: /^Forearm|^Paw/, 14: /^Shin|^Foot/, 16: /^Paw/, 18: /^Foot/, 4: /^NEZ$/ };
  for (const v of ['G', 'D']) { const q = r.v[v]; fs.writeFileSync(path.join(CAP, `robe_articulations_${v}.png`), Buffer.from(q.img.split(',')[1], 'base64')); if (!q.K) { bad.push(v + ' : aucune articulation'); continue; }
    const s = 640 / q.w, lg = Math.hypot(q.K[6][0] - q.K[7][0], q.K[6][1] - q.K[7][1]) * s, e = {}; for (const k in PTS) { let m = 1e9; for (const n in q.pr) if (PTS[k].test(n)) m = Math.min(m, Math.hypot(q.pr[n][0] - q.K[k][0] * s, q.pr[n][1] - q.K[k][1] * s)); e[k] = +(m / lg).toFixed(2); }
    const sens = (q.K[4][0] < q.K[6][0]) === (v === 'G'); console.log(v, 'écart à l\'os / longueur du tronc', JSON.stringify(e), 'score', (q.K.reduce((t, k) => t + k[2], 0) / 20).toFixed(2), q.ms + ' ms', sens ? 'tête du bon côté' : 'TÊTE DU MAUVAIS CÔTÉ');
    if (!sens) bad.push(v + ' : sens'); for (const k in e) if (!(e[k] < 0.3)) bad.push(`${v} point ${k} : ${e[k]}`); }
  console.log('photo de face au lieu du profil droit :', JSON.stringify(r.face)); if (!r.face || !r.face.mir || !r.face.note || r.face.doubt || r.face.on === false || !r.face.pareil) bad.push('photo de face');
  if (process.env.OS) console.log(r.noms.join(' ')); if (bad.length || errs.length) { console.log('ÉCHEC', bad, errs.slice(0, 3)); process.exit(1); } console.log('OK');
})();
