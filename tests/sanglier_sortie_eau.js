// (v9.95) Le sanglier tient le ferme dans l'étang, puis rompt et sort de l'eau par la berge d'en face.
// L'eau ne garde pas la voie : la dernière voie est à la berge d'entrée, derrière les chiens. Avant v9.95, les chiens remis « sur la voie »
// faisaient demi-tour vers cette berge (ils « reculaient »), butaient sur le trou de la voie et tombaient en défaut, sans voix.
// Désormais ceux qui l'avaient à vue nagent droit là où il prend pied et reprennent la voie à la sortie.
// Usage : node tests/sanglier_sortie_eau.js   (ESSAIS=4, FILE=… pour une autre copie du jeu)   capture : captures/sanglier_sortie_eau.png
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const RACINE = path.resolve(__dirname, '..'), JEU = 'file://' + RACINE + '/' + (process.env.FILE || 'simulateur_venerie_pro.html'), CAPT = RACINE + '/captures/';
const ESSAIS = +(process.env.ESSAIS || 4), VUE = +(process.env.VUE || 12);   // VUE : la portée de vue des chiens sur la berge d'en face (couverte : roseaux, fourré) fs.mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  const res = [];
  for (let essai = 0; essai < ESSAIS; essai++) {
    await p.goto(JEU, { timeout: 240000 });
    await p.evaluate(s => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'FORET_SANGLIER', seed: 30 + s, animal: 'SANGLIER', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })), essai);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
    await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
    const r = await p.evaluate(([essai, VUE]) => {
      state.isPaused = true; for (let i = 0; i < 30 * 400 && !(state.hasLaunched && state.animalState === 'FLUSH'); i++) simStep(1 / 30);
      if (!state.hasLaunched) return { err: 'pas lancé' };
      const PL = ponds.filter(P => Math.min(P.rx, P.rz) > 10 && LT[getLandId(P.x, P.z)].water > 0).sort((p, q) => Math.max(q.rx, q.rz) - Math.max(p.rx, p.rz)); const P = PL[essai % Math.max(1, PL.length)]; if (!P) return { err: "pas d'étang", n: ponds.length };
      const a = animalGroup.position, R = Math.max(P.rx, P.rz);
      // il arrive à l'étang par une berge (la voie y entre) et va tenir au milieu
      let ang = 0, best = -1; for (let k = 0; k < 16; k++) { const t = k / 16 * 6.283, x = P.x + Math.cos(t) * (R + 40), z = P.z + Math.sin(t) * (R + 40), x2 = P.x - Math.cos(t) * (R + 40), z2 = P.z - Math.sin(t) * (R + 40);
        const sc = (LT[getLandId(x, z)].water ? 0 : 1) + (LT[getLandId(x2, z2)].water ? 0 : 1) + getTerrainData(x2, z2).cover * 0.5; if (sc > best) { best = sc; ang = t; } }
      const sx = P.x + Math.cos(ang) * (R + 40), sz = P.z + Math.sin(ang) * (R + 40);
      a.set(sx, groundHeight(sx, sz), sz); state.animalState = 'FLUSH'; rebuildPathFrom(sx, sz, new THREE.Vector3(-Math.cos(ang), 0, -Math.sin(ang)));
      // il se met à l'eau près de la berge d'entrée et y tient le ferme : pour rompre, il traverse tout l'étang vers la berge couverte d'en face
      let tw = 1; for (let t = 0; t <= 1; t += 0.005) if (LT[getLandId(sx + (P.x - sx) * t, sz + (P.z - sz) * t)].water > 0) { tw = t; break; }
      const L0 = Math.hypot(P.x - sx, P.z - sz), tB = 1;   // au milieu de l'étang
      for (let k = 0; k <= 60; k++) { const t = k / 60 * tB, x = sx + (P.x - sx) * t, z = sz + (P.z - sz) * t; a.x = x; a.z = z; a.y = groundHeight(x, z); simStep(1 / 30); state.animalState = 'FLUSH'; }
      state.animalState = 'BAT_EAU'; state.batT = 0; state.eauFin = true; state.enduAnim = 60;
      // le piqueux reste sur la berge d'entrée : il repartira vers l'autre rive
      camera.position.set(sx, groundHeight(sx, sz) + 2.4, sz);
      let entry = null; for (let i = mainLog.length - 1; i >= 0; i--) { const q = mainLog[i]; if (!LT[getLandId(q.x, q.z)].water) { entry = { x: q.x, z: q.z }; break; } }
      const act = pack.filter(h => !h.injured).slice(0, 10);
      for (const h of act) { const t = tB - (2 + Math.random() * 5) / L0, x = sx + (P.x - sx) * t + (Math.random() - 0.5) * 6, z = sz + (P.z - sz) * t + (Math.random() - 0.5) * 6; h.mesh.position.set(x, groundHeight(x, z), z); startVoie(h, mainLog.length - 1, null, false, true); }
      const app = []; for (let i = 0; i < 30 * 15 && state.animalState !== 'BAYED'; i++) { simStep(1 / 30); if (i % 30 === 29) app.push(state.animalState + ' ' + act.map(h => h.mode[0] + Math.round(h.mesh.position.distanceTo(a))).join(' ')); }
      if (state.animalState !== 'BAYED') return { err: 'pas au ferme : ' + state.animalState, app };
      const sr0 = sightRangeAt; sightRangeAt = q => LT[getLandId(q.x, q.z)].water ? sr0(q) : Math.min(VUE, sr0(q));   // la berge est couverte : on ne le voit plus dès qu'il a pris pied
      const kind = essai % 2 ? 'ROULANT' : 'RELANCE'; breakBay(kind);
      const nAb = act.filter(h => h.mode === 'VOIE').length;
      let recul = 0, defEau = 0, vue = 0; const back = new Set(), dD = [], track = [];
      const d0 = new Map(act.map(h => [h, Math.hypot(h.mesh.position.x - entry.x, h.mesh.position.z - entry.z)]));
      let sortie = null;
      for (let i = 0; i < 30 * 25; i++) { simStep(1 / 30);
        const aw = LT[getLandId(a.x, a.z)].water > 0; if (!aw && sortie == null) sortie = i / 30;
        for (const h of act) { const hp = h.mesh.position, de = Math.hypot(hp.x - entry.x, hp.z - entry.z);
          if (de < d0.get(h) - 6 && Math.hypot(hp.x - a.x, hp.z - a.z) > Math.hypot(a.x - entry.x, a.z - entry.z) * 0.5) back.add(h);   // il revient vers la berge d'entrée alors que l'animal s'en éloigne
          if (h.mode === 'DEFAUT' && h.water) h.defW = true; if (h.atVue) h.vu = true; }
        if (i % 60 === 59) track.push(`${(i + 1) / 30 | 0}s ${state.animalState} ${aw ? 'eau' : 'terre'} ` + act.map(h => h.mode[0] + Math.round(h.mesh.position.distanceTo(a))).join(' ')); }
      sightRangeAt = sr0; recul = back.size; defEau = act.filter(h => h.defW).length; vue = act.filter(h => h.vu).length;
      const dist = act.map(h => h.mesh.position.distanceTo(a)).sort((x, y) => x - y), med = dist[dist.length >> 1];
      const voie = act.filter(h => h.mode === 'VOIE' || h.mode === 'ABOIS').length;
      return { kind, chiens: act.length, nAb, sortie, recul, defEau, vue, voie, med: Math.round(med), track };
    }, [essai, VUE]);
    console.log('essai', essai, JSON.stringify({ ...r, track: undefined })); if (r.track) console.log('   ' + r.track.join('\n   '));
    res.push(r);
    if (essai === 0 && !r.err) { await p.evaluate(() => { const a = animalGroup.position; camera.position.set(a.x - 12, groundHeight(a.x, a.z) + 6, a.z - 12); camera.lookAt(a.x, a.y, a.z); state.isPaused = true; simStep(1 / 30); renderer.render(scene, camera); });
      await p.screenshot({ path: CAPT + 'sanglier_sortie_eau.png' }); }
  }
  const ok = res.filter(r => !r.err);
  const tot = k => ok.reduce((s, r) => s + r[k], 0), n = tot('chiens');
  console.log(`bilan : ${ok.length} sorties d'eau, ${n} chiens ; reculent vers la berge d'entrée ${tot('recul')}, défaut au bord de l'eau ${tot('defEau')}, encore sur la voie au bout de 25 s ${tot('voie')}, médiane des distances ${ok.map(r => r.med).join('/')} m`);
  const bad = !ok.length || tot('recul') > n * 0.15 || tot('defEau') > n * 0.15 || tot('voie') < n * 0.6;
  console.log('erreurs', errs.slice(0, 3)); console.log(bad || errs.length ? 'ÉCHEC' : 'OK'); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
