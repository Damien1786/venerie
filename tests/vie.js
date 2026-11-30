// La vie des gens : au rendez-vous on cause deux à deux ; en chasse, les suiveurs regardent passer l'animal et les chiens,
// le montrent du bras, saluent le piqueux qui passe, causent par deux ; les valets postés aussi.
// Usage : node tests/vie.js   (FILE=autre.html, ANIMAL=CHEVREUIL) ; captures : captures/vie_*.png
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'CHEVREUIL';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 12, animal: A, level: 'DEBUTANT', hareMount: 'PIED', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name, from, at) => { const d = await p.evaluate(([from, at]) => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(900, 560); R.outputEncoding = renderer.outputEncoding;
      const cam = new THREE.PerspectiveCamera(45, 900 / 560, 0.05, 600); let back = null; if (from) { cam.position.set(from.x, from.y, from.z); cam.lookAt(at.x, at.y, at.z); back = camera.position.clone(); camera.position.set(from.x, from.y, from.z); streamWorld(true); } else { cam.position.copy(camera.position); cam.quaternion.copy(camera.quaternion); }
      R.render(scene, cam); if (back) { camera.position.copy(back); streamWorld(true); } return R.domElement.toDataURL('image/png'); }, [from, at]);   // (la végétation n'est détaillée qu'autour du piqueux : on l'amène au point de vue le temps de la photo)
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  const log = [];
  // 1. le rendez-vous
  // un point de vue dégagé sur (x, z) : ni tronc ni basses branches entre la caméra et le sujet
  await p.evaluate(() => { window._view = (x, z, h, dist, hy) => { const gy = groundHeight(x, z); let best = null;
      for (let k = 0; k < 16 && !best; k++) { const an = k * 0.39, cx = x + Math.cos(an) * dist, cz = z + Math.sin(an) * dist; if (obsSegFree(cx, cz, x, z, 1.4) && obsFree(cx, cz, 2.2)) best = { x: cx, z: cz }; }
      best = best || { x: x + dist, z: z }; return [{ x: best.x, y: Math.max(gy, groundHeight(best.x, best.z)) + h, z: best.z }, { x, y: gy + hy, z }]; }; });
  log.push(await p.evaluate(() => { state.isPaused = true; BOIS = BOIS || { mode: 'VALETS', sector: Object.keys(SECTORS)[0], reports: [], valets: [], seen: {}, t: 0, limit: 900 }; try { showAssemblee(); } catch (e) { return 'assemblée impossible : ' + e.message; } const ph = state.phase; for (let i = 0; i < 30 * 6; i++) simStep(1 / 30);
    const P = assemblyGroup ? assemblyGroup.userData.persons || [] : [], L = P.map(g => g.userData.life || {});
    return `rendez-vous (${ph}) : ${P.length} personnages animés, têtes tournées : ${L.filter(l => Math.abs(l.hy || 0) > 0.15).length}, qui parlent : ${L.filter(l => (l.cw || 0) > 0.5).length}`; }));
  await shot('vie_rdv.png');
  // 2. en chasse : le suiveur le plus proche (de préférence à deux) ; on passe à côté
  const s2 = await p.evaluate(() => { if (state.phase === 'ASSEMBLEE') { try { showBriseeMap(); } catch (e) {} } state.phase = null; for (let i = 0; i < 30 * 2; i++) simStep(1 / 30);
    const c = camera.position, F = followers.slice().sort((u, v) => ((v.persons || personsOf(v.mesh)).length - (u.persons || personsOf(u.mesh)).length) || Math.hypot(u.x - c.x, u.z - c.z) - Math.hypot(v.x - c.x, v.z - c.z));
    const f = F.find(q => !q.mounted) || F[0]; window._f = f; f.held = true; f.mode = 'POSTE';
    c.x = f.x + 25; c.z = f.z + 4; streamWorld(true); for (let i = 0; i < 30 * 3; i++) simStep(1 / 30);
    const P = f.persons || personsOf(f.mesh), L0 = P.map(g => Object.assign({}, g.userData.life || {}));
    c.x = f.x + 9; c.z = f.z + 3; for (let i = 0; i < 30 * 0.6; i++) simStep(1 / 30);
    const L = P[0].userData.life || {};
    return { txt: `suiveur ${f.name} (${f.mounted ? 'à cheval' : 'à pied'}, ${P.length} personne${P.length > 1 ? 's' : ''}) — avant : ${P.length > 1 ? 'ils causent : ' + L0.map(l => (l.cw || 0).toFixed(1)).join('/') : 'regard ' + (L0[0].hy || 0).toFixed(2)} ; le piqueux à 9 m : geste ${L.gest ? L.gest.k : 'aucun'}`, x: f.x, z: f.z }; });
  log.push(s2.txt);
  await p.evaluate(() => { for (let i = 0; i < 12; i++) simStep(1 / 30); });
  const [from, at] = await p.evaluate(() => _view(_f.x, _f.z, 1.7, 5, 1.2));
  await shot('vie_salue.png', from, at);
  // 3. il voit l'animal et le montre du bras
  log.push(await p.evaluate(() => { const f = window._f, c = camera.position; c.x = f.x + 60; c.z = f.z + 40; for (let i = 0; i < 30 * 3; i++) simStep(1 / 30);
    const x = f.x - 30, z = f.z + 25; followerSignal(f, x, z, 'LUI', null); for (let i = 0; i < 30 * 1.2; i++) simStep(1 / 30);
    const P = f.persons || [], L = P[0] && P[0].userData.life || {}; return `il montre l'animal : geste ${L.gest ? L.gest.k : 'aucun'}, tête ${(L.hy || 0).toFixed(2)} rad, mode ${f.mode}, il se tourne : ${(f.mesh.rotation.y).toFixed(2)}`; }));
  await shot('vie_montre.png', from, at);
  // 4. les cavaliers : un suiveur à cheval regarde passer la chasse
  log.push(await p.evaluate(() => { const m = followers.find(q => q.mounted); if (!m) return 'pas de cavalier'; window._m = m; const c = camera.position; c.x = m.x + 20; c.z = m.z;
    const a = animalGroup.position; a.set(m.x - 25, 0, m.z + 10); a.y = groundHeight(a.x, a.z); animalGroup.visible = true; state.hasLaunched = true; state.animalState = 'FLUSH';
    for (let i = 0; i < 30 * 1.5; i++) simStep(1 / 30); const P = m.persons || personsOf(m.mesh), L = P[0] && P[0].userData.life || {};
    return `cavalier ${m.name} : regarde l'animal, tête ${(L.hy || 0).toFixed(2)} rad`; }));
  const V = await p.evaluate(() => window._m ? _view(_m.x, _m.z, 2.6, 7, 1.8) : null);
  if (V) await shot('vie_cavalier.png', V[0], V[1]);
  console.log(log.join('\n')); console.log('erreurs', errs.slice(0, 5)); await b.close();
})();
