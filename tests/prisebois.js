// La prise au bois : les chiens et l'animal contournent-ils les troncs ?
// On place la prise au plus serré d'une futaie, on la joue de bout en bout, et l'on mesure à chaque pas
// combien de fois un chien (ou l'animal) se trouve « dans » un tronc, un rocher, un mur.
// Usage : node tests/prisebois.js   (FILE=autre.html, ANIMAL=CHEVREUIL, SEED=77)
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'LIEVRE', SEED = +(process.env.SEED || 77);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, S]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: S, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), [ANIMAL, SEED]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const shot = async (name, dist, hgt) => { const d = await p.evaluate(([dist, hgt]) => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(800, 500); R.outputEncoding = renderer.outputEncoding;
      const a = animalGroup.position, ang = window._camAng || 0, cam = new THREE.PerspectiveCamera(45, 1.6, 0.05, 400);
      cam.position.set(a.x + Math.cos(ang) * dist, groundHeight(a.x, a.z) + hgt, a.z + Math.sin(ang) * dist); cam.lookAt(a.x, groundHeight(a.x, a.z) + 0.3, a.z); R.render(scene, cam); return R.domElement.toDataURL('image/png'); }, [dist, hgt]);
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  const r = await p.evaluate(() => {
    state.isPaused = true; window.NO_HALLALI_SCENE = false;
    for (let i = 0; i < 30 * 15; i++) simStep(1 / 30);
    // le coin de futaie le plus serré (des troncs, pas des murs) : l'obstacle qui a le plus de voisins à moins de 7 m
    const trees = obs.filter(o => o.r < 1.5 && Math.abs(o.x) < CONFIG.pathLimit - 50 && Math.abs(o.z) < CONFIG.pathLimit - 50);
    let best = null, bn = -1;
    for (let i = 0; i < trees.length; i += 7) { const o = trees[i]; let n = 0; for (const q of trees) if (Math.abs(q.x - o.x) < 7 && Math.abs(q.z - o.z) < 7) n++; if (n > bn) { bn = n; best = o; } }
    window._near = (x, z, r) => { let pen = 0; for (const o of obs) { const d = Math.hypot(x - o.x, z - o.z), e = o.r + r - d; if (e > pen) pen = e; } return pen; };
    // l'animal à côté du tronc, lancé vers un autre tronc voisin
    let tgt = null, td = 1e9; for (const q of trees) { const d = Math.hypot(q.x - best.x, q.z - best.z); if (q !== best && d > 3 && d < td) { td = d; tgt = q; } }
    const a = animalGroup.position, c = camera.position; const ox = best.x + (best.x - tgt.x) / td * (best.r + 1.2), oz = best.z + (best.z - tgt.z) / td * (best.r + 1.2);
    a.set(ox, 0, oz); a.y = groundHeight(a.x, a.z); lookFlat(animalGroup, tgt.x, tgt.z); animalGroup.visible = true;
    state.hasLaunched = true; state.animalState = 'TIRED';
    const hd = { x: tgt.x - ox, z: tgt.z - oz }, hl = Math.hypot(hd.x, hd.z); hd.x /= hl; hd.z /= hl;
    const L = pack[0]; L.mesh.visible = true; L.mesh.position.set(a.x - hd.x * 1.5, 0, a.z - hd.z * 1.5);
    // des chiens derrière, de l'autre côté des troncs
    pack.slice(1, 13).forEach((h, i) => { h.mesh.visible = true; h.mode = 'VOIE'; const an = Math.atan2(-hd.x, -hd.z) + (i - 6) * 0.22, rr = 10 + (i % 4) * 3;
      h.mesh.position.set(a.x + Math.sin(an) * rr, 0, a.z + Math.cos(an) * rr); });
    c.x = a.x - hd.x * 30; c.z = a.z - hd.z * 30;
    startPrise(L, `${L.name} et la meute ont pris l'animal ! (Pris)`);
    window._camAng = Math.atan2(-hd.z, -hd.x) + 1.1;
    window._st = { frames: 0, dogIn: 0, dogMax: 0, animIn: 0, animMax: 0, inside: {} };
    window._run = (sec) => { const S = window._st;
      for (let i = 0; i < sec * 30 && state.prise; i++) { simStep(1 / 30); S.frames++;
        for (const h of pack) if (h.pr) { const e = _near(h.mesh.position.x, h.mesh.position.z, 0.2); if (e > 0.15) { S.dogIn++; S.inside[h.name] = 1; if ((S.why || (S.why = [])).length < 6) S.why.push(`${h.name} ${state.prise.stage} ${h.pr.role}${h.pr.back > 0 ? ' écarté' : ''} ${e.toFixed(2)}`); } S.dogMax = Math.max(S.dogMax, e); }
        if (state.prise && ['COIFFE', 'TENU', 'BAS', 'RELEVER'].includes(state.prise.stage)) { const e = _near(a.x, a.z, 0.2); if (e > 0.15) S.animIn++; S.animMax = Math.max(S.animMax, e); } } };
    return `futaie : ${bn} troncs à 7 m ; animal à ${best.r.toFixed(2)}+1,2 m d'un tronc`;
  });
  const log = [r];
  await p.evaluate(() => _run(1.5)); await shot('pb_coiffe.png', 6, 2.2);
  await p.evaluate(() => _run(6)); log.push(await p.evaluate(() => `après 7,5 s : ${state.prise && state.prise.stage}, ${state.prise.ring.length} chiens sur la prise`));
  await p.evaluate(() => _run(6)); await shot('pb_bas.png', 5, 2.6);
  log.push(await p.evaluate(() => { const P = state.prise, a = animalGroup.position, rs = P.ring.concat(P.lead);
    const on = rs.filter(h => Math.hypot(h.mesh.position.x - a.x, h.mesh.position.z - a.z) < P.r + h.pr.ml + 0.9).length;
    const off = rs.filter(h => Math.hypot(h.mesh.position.x - a.x, h.mesh.position.z - a.z) >= P.r + h.pr.ml + 0.9).map(h => `${h.name} à ${Math.hypot(h.mesh.position.x - a.x, h.mesh.position.z - a.z).toFixed(1)} m${h.pr.av && h.pr.av.o ? ' (contourne)' : ''}`);
    return `à terre : ${on}/${rs.length} chiens sur l'animal` + (off.length ? ' — loin : ' + off.join(', ') : ''); }));
  log.push(await p.evaluate(() => { const out = [], a = animalGroup.position, c = camera.position;
    c.x = a.x + 2.5; c.z = a.z + 0.5; if (isMounted()) toggleMount();
    for (let k = 0; k < 12 && state.prise && state.prise.stage !== 'RELEVER'; k++) { prisePress(); _run(0.2); }
    out.push('fouet → ' + state.prise.stage); c.x = a.x + 1.0; c.z = a.z + 0.4; prisePress(); _run(0.3); out.push('ramassé → ' + state.prise.stage);
    priseMeute(); _run(30); out.push('fin : prise=' + !!state.prise); return out.join(' | '); }));
  log.push(await p.evaluate(() => { const S = _st; return `${S.frames} pas ; chiens dans un obstacle : ${S.dogIn} chien×pas (${Object.keys(S.inside).length} chiens), pire ${S.dogMax.toFixed(2)} m ; animal : ${S.animIn} pas, pire ${S.animMax.toFixed(2)} m` + (S.why ? '\n  ' + S.why.join('\n  ') : ''); }));
  console.log(log.join('\n')); console.log('erreurs', errs.slice(0, 5)); await b.close();
})();
