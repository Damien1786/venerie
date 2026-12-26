// La prise de près : la gueule du chien de tête sur le dos de l'animal en course, puis chaque chien à tour de rôle sur l'animal à terre ; la distance réelle
// gueule-animal ; puis le piqueux relève l'animal et le porte par les quatre pattes, tête en bas. Usage : node tests/crocs.js (ANIMAL=LIEVRE) ; captures/crocs_*.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const ANIMAL = process.env.ANIMAL || 'LIEVRE';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 8, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name, dist, h, ang) => { const d = await p.evaluate(([dist, h, ang]) => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(800, 520); R.outputEncoding = renderer.outputEncoding;
      const a = animalGroup.position, A = (state.prise ? state.prise.ang : 0) + ang, cam = new THREE.PerspectiveCamera(40, 800 / 520, 0.02, 300), gy = groundHeight(a.x, a.z);
      cam.position.set(a.x + Math.sin(A) * dist, gy + h, a.z + Math.cos(A) * dist); cam.lookAt(a.x, gy + 0.2, a.z); const gb = guideBeacon.visible; guideBeacon.visible = false; R.render(scene, cam); guideBeacon.visible = gb; return R.domElement.toDataURL('image/png'); }, [dist, h, ang]);
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30 * 5; i++) simStep(1 / 30);
    const c = camera.position; let best = null; for (let k = 0; k < 3000 && !best; k++) { const x = c.x + (Math.random() - 0.5) * 900, z = c.z + (Math.random() - 0.5) * 900, t = getTerrainData(x, z); if (!t.water && obsFree(x, z, 10) && t.cover < 0.2 && !t.wood && (t.bare || t.key === 'LABOUR') && getTerrainData(x + 6, z).bare && getTerrainData(x - 6, z).bare) best = { x, z }; }
    const a = animalGroup.position; a.set(best.x, 0, best.z); a.y = groundHeight(a.x, a.z); animalGroup.visible = true; state.hasLaunched = true; state.animalState = 'TIRED';
    const L = pack[0], hd = headingOf(animalGroup); L.mesh.visible = true; L.mesh.position.set(a.x - hd.x * 1.5, 0, a.z - hd.z * 1.5);
    pack.slice(1, 11).forEach((h, i) => { h.mesh.visible = true; h.mode = 'VOIE'; const an = i * 0.6; h.mesh.position.set(a.x - hd.x * 8 + Math.sin(an) * 4, 0, a.z - hd.z * 8 + Math.cos(an) * 4); });
    c.x = a.x + 30; c.z = a.z; streamWorld(true); startPrise(L, `${L.name} et la meute ont pris l'animal ! (Pris)`);
    window._dist = () => { const P = state.prise, out = []; for (const h of P.ring.concat(P.lead)) { const m = biteW(h); if (!m || !(h.pr && (h.pr.bit || h === P.lead))) continue; const B = h === P.lead && (P.stage === 'COIFFE' || P.stage === 'TENU') ? null : (animalGroup.updateMatrixWorld(true), skinPt(h.pr.vi));
        if (B) out.push(`${h.name} ${Math.hypot(m.x - B.x, m.y - B.y, m.z - B.z).toFixed(2)}`); } return out.join(', '); };
    window._run = s => { for (let i = 0; i < s * 30 && state.prise; i++) simStep(1 / 30); }; });
  console.log(await p.evaluate(() => { const P = state.prise; return 'mesures ' + [P.len, P.hgt, P.wid, P.r, P.size].map(x => String(x)).join(' ') + ' look ' + JSON.stringify(state.profile && state.profile.look); }));
  await p.evaluate(() => _run(2.4)); await shot('crocs_coiffe.png', 1.6, 0.5, 1.5);
  console.log(await p.evaluate(() => { const P = state.prise, L = P.lead, m = mouthW(L), a = animalGroup.position; return `coiffe : ${P.stage}, gueule du chien de tête à ${(m.y - groundHeight(a.x, a.z)).toFixed(2)} m du sol (cible ${(P.hgt * 0.82).toFixed(2)}) (animal ${P.hgt.toFixed(2)} m de haut), à ${Math.hypot(m.x - a.x, m.z - a.z).toFixed(2)} m de son centre ; dip ${(L.mesh.userData.gltf.dip || 0).toFixed(2)} ; mâchoire ${L.pr.jaw.toFixed(2)}`; }));
  await p.evaluate(() => _run(3)); const order = [];
  for (let s = 0; s < 10; s++) { order.push(await p.evaluate(() => `${state.prise.stage} ${state.prise.t.toFixed(1)} s : crocs posés ${state.prise.ring.concat(state.prise.lead).filter(h => h.pr.bit).length} — distances ${_dist()}`)); await p.evaluate(() => _run(1)); }
  console.log(order.join('\n'));
  await shot('crocs_terre.png', 1.6, 0.9, 0.9); await shot('crocs_terre2.png', 1.4, 0.45, -1.6);
  console.log(await p.evaluate(() => { const a = animalGroup.position, c = camera.position; c.x = a.x + 2; c.z = a.z + 0.5; if (isMounted()) toggleMount();
    for (let k = 0; k < 14 && state.prise && state.prise.stage !== 'RELEVER'; k++) { prisePress(); _run(0.2); } c.x = a.x + 1; c.z = a.z + 0.3; prisePress(); _run(0.4); return 'relevé : ' + state.prise.stage; }));
  const dd = await p.evaluate(() => { const R = window._R, c = camera.position, yaw = camera.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), cam = new THREE.PerspectiveCamera(45, 800 / 520, 0.02, 200), gy = groundHeight(c.x, c.z);
    cam.position.set(c.x + fx * 2.2 + fz * 0.8, gy + 1.0, c.z + fz * 2.2 - fx * 0.8); cam.lookAt(c.x, gy + 0.65, c.z); if (VIEW && VIEW.g) VIEW.g.visible = true; R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
  fs.writeFileSync(CAPT + 'crocs_porte.png', Buffer.from(dd.split(',')[1], 'base64'));
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
