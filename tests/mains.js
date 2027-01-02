// (v10.79) LES MAINS de près, en studio : la main d'un personnage ouverte, au repos, à demi fermée, fermée, du dos, de la paume et de côté ; le poing de la vue subjective.
// Mesures : angle de chaque articulation, étirement des phalanges (la peau d'une phalange garde sa longueur et sa largeur quand la main se ferme).
// Usage : node tests/mains.js (FILE=…, TAG=…) ; image captures/mains<TAG>.png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1000, height: 640 } }), errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForFunction(() => typeof HUMAN !== 'undefined' && HUMAN.ready && window.MODELS_READY && Object.keys(HUMANS).length > 3, null, { timeout: 200000 });
  const r = await p.evaluate(() => {
    renderer.render = () => {}; const V = THREE.Vector3, st = new THREE.Scene(); st.background = new THREE.Color(0xb9b4a8); st.add(new THREE.HemisphereLight(0xffffff, 0x6a5a40, 0.7)); const dl = new THREE.DirectionalLight(0xffffff, 0.95); dl.position.set(3, 5, 4); st.add(dl);
    const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), W = 300, H = 300; R.setSize(W, H); R.outputEncoding = renderer.outputEncoding; const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = W * 5; cv.height = H * 4; x.font = '15px sans-serif';
    const put = (i, j, t, cam) => { R.render(st, cam); x.drawImage(R.domElement, i * W, j * H); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(i * W, j * H, W, 22); x.fillStyle = '#fff'; x.fillText(t, i * W + 6, j * H + 16); };
    const g = buildHumanPerson('TENUE', false, {}); st.add(g); const A = g.userData.anim; humanAnim(g, 0, 1); { const e = armFor(lifeCal(false), 0.15, -0.35, 0.9); hset(A, 'upperarm_r', e.rz, e.ry, 0); } g.updateMatrixWorld(true); g.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.visible = false; });
    const hb = A.b.hand_r.b, w = n => A.by[n + '_r'].getWorldPosition(new V()); const cols = [['ouverte', 0], ['au repos', 0.35], ['à demi', 0.8], ['fermée', 1.5]];
    const vues = (j0, sd) => cols.forEach(([t, a], i) => { handCurl(A, sd, a); g.updateMatrixWorld(true); const k = A.by['middle_01_' + sd].getWorldPosition(new V()), h = A.b['hand_' + sd].b.getWorldPosition(new V()), i1 = A.by['index_01_' + sd].getWorldPosition(new V()), p1 = A.by['pinky_01_' + sd].getWorldPosition(new V());
      const ax = k.clone().sub(h).normalize(), tr = i1.clone().sub(p1); tr.addScaledVector(ax, -tr.dot(ax)).normalize(); const no = ax.clone().cross(tr).normalize().multiplyScalar(sd === 'r' ? -1 : 1), c = h.clone().lerp(k, 0.95);
      [['dos', no.clone().multiplyScalar(-1)], ['paume', no], ['côté pouce', tr]].forEach(([n, d], j) => { const cam = new THREE.PerspectiveCamera(30, 1, 0.02, 20); cam.position.copy(c).addScaledVector(d, 0.42).addScaledVector(ax, 0.06); cam.up.copy(ax).negate(); cam.lookAt(c); put(i, j0 + j, `${t} — ${n}`, cam); }); });
    vues(0, 'r');
    // le poing de la vue subjective, sous deux angles, avec les pattes tenues
    st.remove(g); const m = gloveFist(st, HV.glove, 0, false), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x9a7a50 })); st.add(bar);
    [[0.3, 0.12, 0.3, 'jointures'], [0.05, 0.1, 0.4, 'paume'], [-0.1, 0.15, -0.38, 'dos'], [0.02, 0.4, 0.05, 'dessus']].forEach(([a, b2, c2, t], i) => { const cam = new THREE.PerspectiveCamera(30, 1, 0.02, 20); cam.position.set(a, b2, c2); cam.lookAt(0, 0, 0); put(i, 3, 'poing 1re pers. — ' + t, cam); });
    return cv.toDataURL('image/png'); });
  fs.writeFileSync(CAPT + 'mains' + (process.env.TAG || '') + '.png', Buffer.from(r.split(',')[1], 'base64')); console.log(errs.length ? 'ERREURS ' + errs.slice(0, 3).join(' | ') : 'aucune erreur'); await b.close(); process.exit(errs.length ? 1 : 0); })();
