// La menée au bois : l'animal lancé au cœur d'une futaie, la meute sur sa voie.
// On mesure, pendant une minute, le temps passé « dans » un tronc (animal, chiens), et si la meute garde la voie et suit l'animal.
// Usage : node tests/meneebois.js   (FILE=autre.html, ANIMAL=CHEVREUIL, SEED=77, DUREE=60)
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'CHEVREUIL', SEED = +(process.env.SEED || 77), DUREE = +(process.env.DUREE || 60);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, S]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: S, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), [ANIMAL, SEED]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name) => { const d = await p.evaluate(() => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(800, 500); R.outputEncoding = renderer.outputEncoding;
      const a = animalGroup.position, hd = headingOf(animalGroup), cam = new THREE.PerspectiveCamera(50, 1.6, 0.05, 400);
      const ref = (window._hs || []).reduce((m, h) => h.mesh.position.distanceTo(a) < m.mesh.position.distanceTo(a) ? h : m, (window._hs || [])[0]); const q = ref ? ref.mesh.position : a;
      cam.position.set(q.x - hd.x * 10 + hd.z * 7, groundHeight(q.x, q.z) + 3.5, q.z - hd.z * 10 - hd.x * 7); cam.lookAt(q.x + hd.x * 3, groundHeight(q.x, q.z) + 0.6, q.z + hd.z * 3); R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  const r = await p.evaluate((DUREE) => {
    state.isPaused = true; window.NO_HALLALI_SCENE = true; window.NO_PRISE = true;
    for (let i = 0; i < 30 * 10; i++) simStep(1 / 30);
    // le cœur de la plus grande futaie : l'obstacle (un tronc) qui a le plus de voisins à moins de 20 m
    const trees = obs.filter(o => o.r < 1.5 && Math.abs(o.x) < CONFIG.pathLimit - 300 && Math.abs(o.z) < CONFIG.pathLimit - 300);
    let best = null, bn = -1;
    for (let i = 0; i < trees.length; i += 13) { const o = trees[i]; let n = 0; for (const q of trees) if (Math.abs(q.x - o.x) < 20 && Math.abs(q.z - o.z) < 20) n++; if (n > bn) { bn = n; best = o; } }
    const a = animalGroup.position, c = camera.position;
    a.set(best.x + best.r + 1, 0, best.z); a.y = groundHeight(a.x, a.z); animalGroup.visible = true;
    // lancé : il fuit, sa voie part de là
    mainLog.reset(); state.hareDist = 0; state.lastEmitPos.copy(a); state.enduAnim = 80;
    const ang = Math.random() * 6.283; rebuildPathFrom(a.x, a.z, new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)));
    state.animalState = 'FLUSH'; state.hasLaunched = true; state.launchT = state.elapsed; state.launchIdx = 0;
    c.x = a.x - Math.cos(ang) * 40; c.z = a.z - Math.sin(ang) * 40;
    for (let i = 0; i < 30 * 3; i++) simStep(1 / 30);
    const hs = pack.filter(h => !['CAMION', 'REPOS', 'TENU'].includes(h.mode)).slice(0, 14);
    hs.forEach((h, i) => { h.mesh.visible = true; h.mesh.position.set(best.x + best.r + 1 + (i % 4) - 1.5, 0, best.z + ((i / 4) | 0) - 1.5); startVoie(h, 0, null, false, true); });
    window._hs = hs;
    const pen = (x, z, r) => { let e = 0; const gi = (x + GOFF) / 8 | 0, gj = (z + GOFF) / 8 | 0;
      for (let i = gi - 1; i <= gi + 1; i++) for (let j = gj - 1; j <= gj + 1; j++) for (const o of obsGrid.get(i * 4096 + j) || []) e = Math.max(e, o.r + r - Math.hypot(x - o.x, z - o.z)); return e; };
    window._S = { n: 0, an: 0, anIn: 0, aMax: 0, dn: 0, dIn: 0, dMax: 0, voie: 0, lead: 0, bois: 0, ms: 0 };
    window._run = (sec) => { const S = _S;
      for (let i = 0; i < sec * 30 && state.gameStarted; i++) { const t0 = performance.now(); simStep(1 / 30); S.ms += performance.now() - t0; S.n++;
        if (state.animSpeed > 0.5) { S.an++; const e = pen(a.x, a.z, 0.2); if (e > 0.15) { S.anIn++; (S.wa = S.wa || {})[state.animalState + (state.dbl && state.dbl.jumpT >= 0 ? '-saut' : '')] = ((S.wa || {})[state.animalState + (state.dbl && state.dbl.jumpT >= 0 ? '-saut' : '')] || 0) + 1; } S.aMax = Math.max(S.aMax, e); }
        if (woodDensity(a.x, a.z) > 0.4) S.bois++;
        let ld = 1e9;
        for (const h of _hs) { if (h.mode === 'VOIE' && !h.prey) S.voie++; ld = Math.min(ld, h.mesh.position.distanceTo(a));
          if ((h.speedNow || 0) > 1) { S.dn++; const e = pen(h.mesh.position.x, h.mesh.position.z, 0.2); if (e > 0.15) { S.dIn++; const k = h.mode + (h.atVue ? '-vue' : '') + (h.overT > state.elapsed ? '-elan' : ''); (S.wd = S.wd || {})[k] = (S.wd[k] || 0) + 1; } S.dMax = Math.max(S.dMax, e); } }
        S.lead += ld;
        if (S.n <= 30 * 12) { (S.pa = S.pa || []).push([a.x, a.z]); _hs.slice(0, 6).forEach((h, k) => ((S.ph = S.ph || [])[k] = S.ph[k] || []).push([h.mesh.position.x, h.mesh.position.z])); } } };
    // le plan vu de dessus : les troncs (cercles de collision), la voie de l'animal (rouge), les chiens (blanc)
    window._plan = () => { const S = _S, pts = S.pa.concat(...S.ph); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const m = 6, W = 900, k = Math.min(W / (x1 - x0 + 2 * m), W / (z1 - z0 + 2 * m)), cv = document.createElement('canvas'); cv.width = Math.ceil((x1 - x0 + 2 * m) * k); cv.height = Math.ceil((z1 - z0 + 2 * m) * k);
      const g = cv.getContext('2d'), X = x => (x - x0 + m) * k, Z = z => (z - z0 + m) * k; g.fillStyle = '#5d6b3a'; g.fillRect(0, 0, cv.width, cv.height);
      for (const o of obs) if (o.x > x0 - m - 4 && o.x < x1 + m + 4 && o.z > z0 - m - 4 && o.z < z1 + m + 4) { g.fillStyle = '#3b2a1c'; g.beginPath(); g.arc(X(o.x), Z(o.z), o.r * k, 0, 6.3); g.fill(); }
      const line = (P, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); P.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); };
      S.ph.forEach(P => line(P, 'rgba(255,255,255,0.75)', 1.5)); line(S.pa, '#e33', 3);
      g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.fillText('Troncs (brun), voie de l\'animal (rouge), chiens (blanc) — 12 premières secondes', 10, 22);
      return cv.toDataURL('image/png'); };
    return `futaie : ${bn} troncs à 20 m ; animal lancé vers ${Math.round(ang * 57.3)}°`;
  }, DUREE);
  const log = [r];
  // la capture : au bout de 12 s, la meute dans la futaie ; le piqueux tout près (la végétation n'est construite qu'autour de lui)
  await p.evaluate(() => { _run(12); const a = animalGroup.position, hd = headingOf(animalGroup), c = camera.position; c.x = a.x - hd.x * 20; c.z = a.z - hd.z * 20; streamWorld(true); for (let i = 0; i < 3; i++) simStep(1 / 30); });
  await shot('mb_menee.png');
  { const d = await p.evaluate(() => _plan()); fs.writeFileSync(CAPT + 'mb_plan.png', Buffer.from(d.split(',')[1], 'base64')); }
  await p.evaluate((d) => _run(d / 2 - 12), DUREE);
  await p.evaluate((d) => _run(d / 2), DUREE);
  log.push(await p.evaluate(() => { const S = _S, k = _hs.length;
    return `${S.n} pas (${(S.ms / S.n).toFixed(1)} ms/pas) ; animal au bois ${(100 * S.bois / S.n).toFixed(0)} % du temps ; état final ${state.animalState}\n` +
      `animal en course dans un tronc : ${S.anIn}/${S.an} pas (pire ${S.aMax.toFixed(2)} m)\n` +
      `chiens en mouvement dans un tronc : ${S.dIn}/${S.dn} (pire ${S.dMax.toFixed(2)} m)\n` +
      `causes : animal ${JSON.stringify(S.wa || {})} chiens ${JSON.stringify(S.wd || {})}\n` + `meute sur la voie : ${(100 * S.voie / (S.n * k)).toFixed(0)} % ; chien de tête à ${(S.lead / S.n).toFixed(0)} m de l'animal en moyenne ; voie : ${(state.hareDist).toFixed(0)} m`; }));
  console.log(log.join('\n')); console.log('erreurs', errs.slice(0, 5)); await b.close();
})();
