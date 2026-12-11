// (v9.59) La meute à la botte, vue de près : on mène les chiens derrière le cheval au trot, on s'arrête (ils s'assoient, se couchent), puis on repart
// au trot et au galop — et l'on photographie les chiens qui suivent. Avant la v9.59, ceux qui s'étaient assis ou couchés repartaient désarticulés
// (l'échine tordue, les membres en tous sens). Mesure aussi, sur toute la sortie, la pire position d'un pied par rapport au corps.
// Usage : node tests/botte_vue.js (FILE= pour une autre version, OUT= préfixe des captures) ; captures : captures/botte_vue_<n>.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const OUT = process.env.OUT || path.resolve(__dirname, '..', 'captures') + '/botte_vue_';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('CHEVREUIL'), seed: 5, animal: 'CHEVREUIL', level: 'INTERMEDIAIRE', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; window.NO_PERDU = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => { state.isPaused = true; const cam = camera.position, out = { shots: [] }, V = new THREE.Vector3();
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(320, 240); R.outputEncoding = renderer.outputEncoding; const C = new THREE.PerspectiveCamera(40, 4 / 3, 0.05, 400);
    let worst = 0, wTxt = '';
    const check = tag => { for (const h of pack) { if (h.mode !== 'BOTTE' || !h.mesh.visible) continue; const G = h.mesh.userData.gltf; if (!G) continue; h.mesh.updateMatrixWorld(true);
        const loc = re => { const o = boneOf(G.root, re); return o ? h.mesh.worldToLocal(o.getWorldPosition(V).clone()) : null; }, ch = loc(/^Chest$/), hi = loc(/^Hips$/); if (!ch || !hi) continue; const len = ch.distanceTo(hi);
        for (const [re, ref] of [[/^PawL$/, ch], [/^PawR$/, ch], [/^FootL$/, hi], [/^FootR$/, hi]]) { const q = loc(re); if (!q) continue; const d = Math.max(Math.max(0, q.y - ref.y), Math.abs(q.x - ref.x) - 0.45 * len, 0) / len;
          if (d > worst) { worst = d; wTxt = `${h.name} ${tag} ${G.cur}`; } } } };
    const ride = (tx, tz, v, maxT, tag, shoot) => { let t = 0, ns = 0; while (t < maxT) { const dx = tx - cam.x, dz = tz - cam.z, d = Math.hypot(dx, dz); if (d < 2) break; const st = Math.min(d, v / 30);
        cam.x += dx / d * st; cam.z += dz / d * st; cam.y = groundHeight(cam.x, cam.z) + 2.6; camera.rotation.set(0, Math.atan2(-dx, -dz), 0); state.playerSpeed = v; simStep(1 / 30); t += 1 / 30; check(tag);
        if (shoot && t > 1.5 && ns < shoot && Math.round(t * 30) % 12 === 0) { const hs = pack.filter(h => h.mode === 'BOTTE' && h.mesh.visible).sort((a, b) => a.mesh.position.distanceTo(cam) - b.mesh.position.distanceTo(cam)).slice(0, 2);
            for (const h of hs) { const q = h.mesh.position, ux = dx / d, uz = dz / d; C.position.set(q.x - uz * 3.2 + ux * 0.8, q.y + 0.9, q.z + ux * 3.2 + uz * 0.8); C.lookAt(q.x, q.y + 0.35, q.z); R.render(scene, C);
              out.shots.push({ tag: tag + ' ' + h.name + ' ' + h.mesh.userData.gltf.cur, img: R.domElement.toDataURL('image/png') }); } ns++; } } return t; };
    const wait = (s, tag) => { for (let i = 0; i < s * 30; i++) { state.playerSpeed = 0; simStep(1 / 30); check(tag); } };
    for (let i = 0; i < 30 * 60 * 6 && !(state.hasLaunched && pack.filter(h => huntingAhead(h)).length >= 4 && state.elapsed - (state.launchT || 0) > 60); i++) simStep(1 / 30);
    let lead = pack.find(h => huntingAhead(h)); for (let i = 0; i < 30 * 600 && !lead; i++) { simStep(1 / 30); lead = pack.find(h => huntingAhead(h)); } if (!lead) return { err: 'pas de menée' };
    cam.set(lead.mesh.position.x + 6, 0, lead.mesh.position.z); cam.y = groundHeight(cam.x, cam.z) + 2.6; botteKey(); out.n = pack.filter(h => h.mode === 'BOTTE').length;
    ride(cam.x + 150, cam.z + 60, 5, 40, 'trot'); wait(50, 'arrêt');
    out.assis = pack.filter(h => h.mode === 'BOTTE' && h.mesh.userData.gltf && /sit|lie/.test(h.mesh.userData.gltf.cur)).length;
    ride(cam.x + 60, cam.z + 120, 5, 20, 'reprise au trot', 3); ride(cam.x - 120, cam.z + 160, 12, 30, 'galop', 3);
    out.worst = worst.toFixed(2) + ' (' + wTxt + ')'; return out; });
  if (r.err) { console.log(r.err); await b.close(); return; }
  r.shots.forEach((s, i) => fs.writeFileSync(OUT + i + '.png', Buffer.from(s.img.split(',')[1], 'base64')));
  console.log(`${r.n} chiens à la botte ; ${r.assis} assis ou couchés à l'arrêt ; pire écart d'un pied (en longueurs de dos, hors extension du galop) : ${r.worst}`);
  console.log('vues : ' + r.shots.map((s, i) => i + ' ' + s.tag).join(' | ')); console.log('erreurs', errs.slice(0, 6)); await b.close(); })();
