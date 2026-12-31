// La robe lue sur des photos difficiles (v9.42) : un chien 3D de robe connue posé sur un pré, du gravier (chien qui remplit le cadre),
// tenu à la main (jean, mains, laisse rouge), sous une ombre portée, devant un chenil (mur blanc, barreaux).
// On compare le détourage du jeu à la vraie silhouette (IoU, le rendu sans fond) : ≥ 65 % sur chaque profil (l’ancien lecteur, v9.41 : 0 à 40 % sur gravier, ombre, chenil et mains).
// node tests/robe_photos_dures.js   (DOGS=all pour les trois robes ; SC=pre,gravier pour choisir les scènes)  → captures/robe_dures_*.png
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const OUT = path.join(__dirname, '..', 'captures') + '/robe_dures_'; fs.mkdirSync(path.join(__dirname, '..', 'captures'), { recursive: true });
const FILE = process.argv[2] || path.join(__dirname, '..', 'simulateur_venerie_pro.html');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1400, height: 950 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); p.on('console', m => { if (/robe|Error/.test(m.text())) console.log('console:', m.text().slice(0, 200)); });
  await p.goto('file://' + FILE, { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 300000 });
  await p.evaluate(() => { try { renderer.render = () => {}; } catch (e) {} });   // (v10.63) l'accueil ne dessine plus : l'essai va plus vite
  const res = await p.evaluate(async ([SC, ALL]) => {
    const W = 640, H = 420, rnd = mulberry32(7);
    const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(W, H, false); R.setClearColor(0x000000, 0);
    const render = (coat, key, side, dist, camY, plain) => {
      const S = new THREE.Scene(); S.background = plain ? new THREE.Color(0x3060ff) : null;
      S.add(new THREE.HemisphereLight(0xe8eef4, 0x4a4a32, 0.75)); S.add(new THREE.AmbientLight(0xffffff, 0.2)); const L = new THREE.DirectionalLight(0xfff4e0, 0.85); L.position.set(2, 5, 3); S.add(L);
      const m = buildHoundMesh({ breed: 'ARIEGEOIS', coat, coatKey: key }); S.add(m); m.updateMatrixWorld(true);
      let head = null, hips = null; m.traverse(o => { if (o.isBone && /^head$/i.test(o.name)) head = o; if (o.isBone && /^hips$/i.test(o.name)) hips = o; });
      const hp = head.getWorldPosition(new THREE.Vector3()), hq = hips.getWorldPosition(new THREE.Vector3()), c = new THREE.Vector3((hp.x + hq.x) / 2, 0.36, (hp.z + hq.z) / 2), f = new THREE.Vector3(hp.x - c.x, 0, hp.z - c.z).normalize(), left = new THREE.Vector3(f.z, 0, -f.x);
      const dir = side === 'G' ? left : side === 'D' ? left.clone().negate() : side === 'F' ? f : left.clone().add(f).normalize();
      const cam = new THREE.PerspectiveCamera(side === 'F' ? 24 : 32, W / H, 0.05, 60), ds = side === 'F' ? 2.2 : dist;
      cam.position.set(c.x + dir.x * ds, side === 'F' ? hp.y : camY, c.z + dir.z * ds); cam.lookAt(side === 'F' ? hp.x : c.x, side === 'F' ? hp.y - 0.08 : c.y, side === 'F' ? hp.z : c.z);
      R.render(S, cam); return R.domElement.toDataURL('image/png');
    };
    const load = u => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = u; });
    const noise = (g, x0, y0, w, h, n, col) => { for (let k = 0; k < n; k++) { g.fillStyle = col(); g.fillRect(x0 + rnd() * w, y0 + rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } };
    const BG = {
      pre: g => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#b9c4cc'); gr.addColorStop(0.42, '#d6dbde'); gr.addColorStop(0.43, '#4f6a3a'); gr.addColorStop(1, '#6f8a4a'); g.fillStyle = gr; g.fillRect(0, 0, W, H); noise(g, 0, 180, W, 240, 6000, () => `rgba(${40 + rnd() * 60},${70 + rnd() * 60},${30 + rnd() * 30},0.5)`); },
      gravier: g => { g.fillStyle = '#9a8a72'; g.fillRect(0, 0, W, H); noise(g, 0, 0, W, H, 30000, () => { const v = 90 + rnd() * 110; return `rgb(${v + 12},${v},${v - 22})`; }); },
      chenil: g => { g.fillStyle = '#e4e0d8'; g.fillRect(0, 0, W, 230); g.fillStyle = '#4a4744'; g.fillRect(0, 230, W, 190); noise(g, 0, 230, W, 190, 8000, () => `rgba(30,30,30,0.4)`); g.fillStyle = '#b8b0a4'; for (let x = 40; x < W; x += 120) g.fillRect(x, 0, 6, 230); },
      mains: g => { g.fillStyle = '#8c8c88'; g.fillRect(0, 0, W, H); noise(g, 0, 0, W, H, 12000, () => `rgba(${60 + rnd() * 80},${60 + rnd() * 80},${60 + rnd() * 80},0.5)`);
        g.fillStyle = '#2e4a78'; g.fillRect(250, 0, 70, 260); g.fillRect(340, 0, 70, 250); g.fillStyle = '#5b4030'; g.fillRect(245, 250, 80, 30); g.fillRect(335, 240, 80, 30); },
      ombre: g => BG.pre(g),
    };
    const OVER = {
      mains: g => { g.fillStyle = '#d9a48a'; for (const [x, y, rx, ry, a] of [[200, 210, 46, 26, 0.3], [440, 200, 44, 24, -0.4]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 6.283); g.fill(); g.restore(); }
        g.strokeStyle = '#c0302a'; g.lineWidth = 9; g.beginPath(); g.moveTo(470, 150); g.lineTo(520, 0); g.stroke(); },
      ombre: g => { g.fillStyle = 'rgba(0,0,20,0.5)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(380, 0); g.lineTo(220, H); g.lineTo(0, H); g.fill(); },
    };
    const GTS = {};
    const compose = async (scene, dogPng, tag) => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); BG[scene](g); const dim = await load(dogPng); g.drawImage(dim, 0, 0); if (OVER[scene]) OVER[scene](g);
      const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g2 = c2.getContext('2d'); g2.drawImage(dim, 0, 0); if (OVER[scene] && scene !== 'ombre') { g2.globalCompositeOperation = 'destination-out'; OVER[scene](g2); } GTS[tag] = c2;
      return cv.toDataURL('image/jpeg', 0.85); };
    const iou = (tag, P, M) => { const c = document.createElement('canvas'); c.width = P.w; c.height = P.h; const x = c.getContext('2d'); x.drawImage(GTS[tag], 0, 0, P.w, P.h); const a = x.getImageData(0, 0, P.w, P.h).data; let I = 0, Un = 0; for (let i = 0; i < P.w * P.h; i++) { const g = a[i * 4 + 3] > 128, m = !!M[i]; if (g && m) I++; if (g || m) Un++; } return Math.round(100 * I / Math.max(1, Un)); };
    const cls = u => new Promise(res => { const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.drawImage(im, 0, 0); const a = x.getImageData(0, 0, W, H).data, K = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) { const r = a[i * 4], gg = a[i * 4 + 1], bb = a[i * 4 + 2]; if (bb > 150 && r < 120 && gg < 150) { K[i] = 9; continue; } const l = pcLab(r, gg, bb), ch = Math.hypot(l[1], l[2]), hu = Math.atan2(l[2], l[1]) * 57.3; K[i] = ch > 16 && hu > 20 && hu < 105 ? 2 : l[0] < 36 ? 1 : 0; } res(K); }; im.src = u; });
    let DOGS = [['Ariegeois', 'blanc et noir, tête noire, feu pâle aux joues'], ['Manteau', 'tricolore, grand manteau noir, tête feu'], ['Blanc', 'blanc et noir, peu marqué, petites taches']];
    if (!ALL) DOGS = DOGS.filter(x => x[0] === 'Blanc');   // par défaut, un chien : le plus dur (peu marqué, blanc sur fonds clairs)
    const out = []; MR.dogs = [];
    for (const [nm, robe] of DOGS) for (const scene of SC) {
      const C0 = mrCoat(robe, 'ARIEGEOIS'), k0 = 'o-' + nm, d = { id: 't' + nm + scene, name: nm, robe, breed: 'ARIEGEOIS', j: {}, def: [], role: '', pick: true }; MR.dogs.push(d);
      const close = scene === 'gravier' || scene === 'mains', dist = close ? 1.5 : 2.5, camY = close ? 0.5 : 0.42, ph = {};
      for (const v of ['G', 'D', 'F']) { ph[v] = await compose(scene, render(C0, k0, v, dist, camY, false), v); mrSetView(d.id, v, mrDataURLBlob(ph[v])); }
      let pc = null, dbg = {}, IOU = {}; let K0 = null; try { const K = await mrPhotoRobe(d, { cls: true }); pc = K && K.pc; if (K) K0 = ['G', 'D', 'F'].map(v => K.keep[v] && K.keep[v].P.segScore && K.keep[v].P.segScore.map(x => +x.toFixed(2))); if (K) for (const v of ['G', 'D', 'F']) { const kk = K.keep[v]; if (!kk) continue; const { P, M, R } = kk; IOU[v] = iou(v, P, M); const cv = document.createElement('canvas'); cv.width = P.w; cv.height = P.h; const x = cv.getContext('2d'); x.drawImage(P.cv, 0, 0); const im = x.getImageData(0, 0, P.w, P.h), a = im.data, COL = [[255, 255, 255], [0, 0, 0], [230, 140, 40], [90, 120, 200]];
        for (let i = 0; i < P.w * P.h; i++) { if (!M[i]) { a[i * 4] *= 0.3; a[i * 4 + 1] *= 0.3; a[i * 4 + 2] = a[i * 4 + 2] * 0.3 + 90; continue; } const k = R.cls ? R.cls[i] : 255; if (k < 4) { a[i * 4] = COL[k][0]; a[i * 4 + 1] = COL[k][1]; a[i * 4 + 2] = COL[k][2]; } else if (k === 254) { a[i * 4] = 255; a[i * 4 + 1] = 0; a[i * 4 + 2] = 255; } }
        x.putImageData(im, 0, 0); dbg[v] = cv.toDataURL(); } } catch (e) { out.push({ nm, scene, err: e.message }); continue; }
      d.pc = pc; const agree = {};
      if (pc) { const { coat, key } = mrDogCoat(d); for (const v of ['G', 'D']) { const A = await cls(render(C0, k0, v, 2.5, 0.42, true)), B = await cls(render(coat, key, v, 2.5, 0.42, true)); let n = 0, ok = 0; for (let i = 0; i < A.length; i++) if (A[i] !== 9 && B[i] !== 9) { n++; if (A[i] === B[i]) ok++; } agree[v] = Math.round(100 * ok / Math.max(1, n)); } }
      // la part de chaque couleur sur le patron, et la palette
      const frac = pc ? (s => { const n = {}; for (const ch of s) n[ch] = (n[ch] || 0) + 1; return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, Math.round(100 * v / s.length)])); })((pc.G || pc.D).g) : null;
      out.push({ nm, scene, agree, frac, pal: pc && pc.pal, doubt: pc && pc.doubt, on: pc && pc.on, thumb: pc ? pcThumb(pc) : '', photos: ph, dbg, IOU, seg: K0 });
    }
    return out;
  }, [(process.env.SC || 'pre,gravier,mains,ombre,chenil').split(','), process.env.DOGS === 'all']);
  const save = (u, n) => fs.writeFileSync(OUT + n, Buffer.from(u.split(',')[1], 'base64'));
  let sum = 0, n = 0, si = 0, ni = 0; const bad = [];
  for (const r of res) { if (r.err) { console.log(r.nm, r.scene, 'ERREUR', r.err); bad.push(r.err); continue; }
    if (r.thumb) save(r.thumb, `${r.nm}_${r.scene}_patron.png`); for (const v in r.dbg) save(r.dbg[v], `${r.nm}_${r.scene}_${v}.png`);
    for (const v of ['G', 'D']) if (!(r.IOU[v] >= 65)) bad.push(`${r.nm} ${r.scene} ${v} : IoU ${r.IOU[v]}`);
    const a = r.agree.G != null ? (r.agree.G + r.agree.D) / 2 : 0; sum += a; n++; for (const v of ['G', 'D', 'F']) { si += r.IOU[v] || 0; ni++; }
    console.log(`${r.nm.padEnd(10)} ${r.scene.padEnd(8)} IoU ${['G','D','F'].map(v => r.IOU[v] ?? '-').join('/')} ${JSON.stringify(r.seg)} accord G ${r.agree.G} D ${r.agree.D}  patron ${JSON.stringify(r.frac)}  ${r.doubt ? '⚠ ' + r.doubt : ''}${r.on === false ? ' (non appliquée)' : ''}  feu ${r.pal && r.pal.T}`); }
  console.log('IoU moyen', (si / ni).toFixed(1), 'accord moyen', (sum / n).toFixed(1), 'erreurs', errs.slice(0, 3)); await b.close();
  if (bad.length || errs.length || res.some(r => r.err)) { console.log('ÉCHEC', bad); process.exit(1); } console.log('OK');
})();
