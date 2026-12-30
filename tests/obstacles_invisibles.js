// (v9.68) Les obstacles invisibles : clôtures, haies et fossés dont on ne dessine rien (au bord des chemins et des routes) restaient des obstacles
// pour le jeu — le piéton s'y bloquait, le cheval « sautait » sur la route. On mesure, carte par carte, avec et sans la correction (NO_OBST_FIX) :
//  - les cases de clôture loin de tout fil dessiné, de haie sans haie dessinée, de fossé sans fossé dessiné ;
//  - les points de route ou de chemin d'où un obstacle à sauter coupe le passage vers un autre point de route à moins de 4 m (un débouché de chemin
//    barré par un fossé ou une haie : le cheval qui tourne « saute ») — il en reste, entre deux voies parallèles séparées d'une haie ou d'une clôture bien dessinées ;
//  - les points de route ou de chemin d'où un piéton ne peut aller nulle part (8 directions, 1 m) ;
//  - debout sur une clôture (un saut qui y retombe) : peut-on en sortir à pied ?
// Usage : node tests/obstacles_invisibles.js (CARTES=BOCAGE:LIEVRE,PLAINE:LIEVRE,FORET:CHEVREUIL,GRANDE_FORET:CERF ; AVANT=1 pour mesurer aussi sans la correction)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const CARTES = (process.env.CARTES || 'BOCAGE:LIEVRE,PLAINE:LIEVRE,FORET:CHEVREUIL,GRANDE_FORET:CERF').split(',').map(s => s.split(':'));
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const ko = [], res = {};
  for (const [MAP, A] of CARTES) for (const fix of process.env.AVANT ? [false, true] : [true]) {
    const p = await b.newPage({ viewport: { width: 800, height: 500 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    if (!fix) await p.addInitScript(() => { window.NO_OBST_FIX = true; });
    await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
    await p.evaluate(([A, M]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 7, animal: A, level: 'DEBUTANT', hareMount: 'PIED', autostart: true, season: 'AUTOMNE' })), [A, MAP]);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
    await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
    const r = await p.evaluate(() => {
      const out = { carte: MAP_KEY, st: OBST_DRAWN.st }, N = MAPN, H = MAPN / 2;
      // ce qui est dessiné
      const M = new Uint8Array(N * N), mark = (x, z, r, bit) => { for (let dz = -r; dz <= r + 1e-6; dz += 0.5) for (let dx = -r; dx <= r + 1e-6; dx += 0.5) if (dx * dx + dz * dz <= r * r) M[cellIdx(x + dx, z + dz)] |= bit; };
      for (const p of OBST_DRAWN.hedge || []) mark(p[0], p[1], 1.7, 1);
      for (const p of OBST_DRAWN.ditch || []) mark(p.x, p.z, Math.max(1.9, p.f ? p.f.w / 2 + 1.2 : 0), 2);   // (v10.55) chaque fossé a sa largeur
      for (const [x, z, a, l] of (OBST_DRAWN.wires || []).concat(OBST_DRAWN.gates || [])) { const ca = Math.cos(a), sa = Math.sin(a), hl = (l || 4) / 2 + 0.3; for (let u = -hl; u <= hl; u += 0.5) mark(x + ca * u, z + sa * u, 0.8, 4); }
      let fI = 0, hI = 0, dI = 0;
      for (let k = 0; k < N * N; k++) { if (fenceMap[k] && !(M[k] & 4)) fI++; const L = LT[landMap[k]]; if (L === T_.HAIE && !(M[k] & 1)) hI++; if (L.ditch && !(M[k] & 2)) dI++; }
      out.invisibles = { cloture: fI, haie: hI, fosse: dI };
      // sur les routes et les chemins
      let n = 0, saut = 0, coince = 0; const exSaut = [], exCoince = [], D8 = [...Array(8)].map((_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
      for (let z = -H + 6; z < H - 6; z += 3) for (let x = -H + 6; x < H - 6; x += 3) { const id = landMap[cellIdx(x, z)]; if (id !== T_.GOUDRON.id && id !== T_.CHEMIN.id) continue; n++;
        // un obstacle qui coupe la route : entre ce point et un autre point de la même route, à moins de 4 m (le cheval qui la suit le sauterait)
        const isRoad = (a, c) => { const q = landMap[cellIdx(a, c)]; return q === T_.GOUDRON.id || q === T_.CHEMIN.id; };
        let s = null; for (const [dx, dz] of D8) { if (s) break; let k = null, d = 0.5; for (; d <= 4; d += 0.5) { const j = jumpKindAt(x + dx * d, z + dz * d); if (j) { k = j; break; } if (!isRoad(x + dx * d, z + dz * d)) break; }
          if (!k) continue; let e = d; while (e <= 6 && jumpKindAt(x + dx * e, z + dz * e)) e += 0.5; if (e <= 6 && isRoad(x + dx * e, z + dz * e) && isRoad(x + dx * (e + 1), z + dz * (e + 1))) s = k; }
        if (s) { saut++; if (exSaut.length < 4) exSaut.push([Math.round(x), Math.round(z), s]); }
        if (!isBlocked(x, z, 1.5, false, false)) { let free = 0; for (const [dx, dz] of D8) if (!isBlocked(x + dx, z + dz, 1.5, false, false)) free++;
          if (!free) { coince++; if (exCoince.length < 4) exCoince.push([Math.round(x), Math.round(z), fenceMap[cellIdx(x, z)] ? 'clôture' : gardenMap[cellIdx(x, z)] ? 'jardin' : 'autre']); } } }
      out.routes = { points: n, obstacleASauter: saut, pietonCoince: coince, exSaut, exCoince };
      // debout sur une clôture (un saut qui retombe dessus) : peut-on en sortir à pied ? on simule un pas d'un mètre dans 8 directions
      let surCl = 0, prison = 0; const exPrison = [];
      for (let k = 0; k < N * N; k += 7) { if (!fenceMap[k]) continue; const x = (k % N) - H + 0.5, z = Math.floor(k / N) - H + 0.5; if (Math.abs(x) > CONFIG.mapLimit - 3 || Math.abs(z) > CONFIG.mapLimit - 3) continue; surCl++;
        let ok = false; for (const [dx, dz] of D8) { let px = x, pz = z; for (let i = 0; i < 6; i++) [px, pz] = slideMove(px, pz, px + dx * 0.4, pz + dz * 0.4, 1.5); if (Math.hypot(px - x, pz - z) > 1) { ok = true; break; } }
        if (!ok) { prison++; if (exPrison.length < 4) exPrison.push([Math.round(x), Math.round(z)]); } }
      out.surCloture = { essais: surCl, prisonnier: prison, exPrison };
      return out; });
    r.fix = fix; r.erreurs = errs.slice(0, 3); res[MAP + (fix ? '' : ' (sans correction)')] = r; console.log(JSON.stringify(r));
    if (fix) { if (r.invisibles.cloture || r.invisibles.haie > 50 || r.invisibles.fosse > 50) ko.push(MAP + ' : obstacles invisibles ' + JSON.stringify(r.invisibles));
      if (r.routes.obstacleASauter > r.routes.points * 0.005) ko.push(MAP + ' : obstacles à sauter près des routes ' + r.routes.obstacleASauter + '/' + r.routes.points);
      if (r.surCloture.prisonnier) ko.push(MAP + ' : piéton prisonnier d\'une clôture ' + JSON.stringify(r.surCloture.exPrison));
      if (r.routes.pietonCoince) ko.push(MAP + ' : piéton coincé sur la route ' + JSON.stringify(r.routes.exCoince));
      if (errs.length) ko.push(MAP + ' : erreurs ' + errs.slice(0, 2).join(' | ')); }
    await p.close(); }
  await b.close();
  if (ko.length) { console.log('ÉCHECS :\n - ' + ko.join('\n - ')); process.exit(1); }
  console.log('OK — pas d\'obstacle invisible sur ' + CARTES.map(c => c[0]).join(', '));
})().catch(e => { console.error(e); process.exit(2); });
