// Tous les animaux contournent les bâtiments : ni au travers, ni bloqués contre un mur.
// Pour chaque bâtiment (et les groupes serrés d'un hameau), on part d'un côté et l'on vise le point opposé, de l'autre côté :
//  - un chien (obsMove, comme à la menée) ;
//  - la voie de l'animal de chasse (rebuildPathTowards, la courbe pliée comme en jeu) ;
//  - un animal de la faune qui fuit (wildPath) ;
//  - un suiveur, à cheval s'il y en a un (le pas des suiveurs).
// On compte les pas passés dans l'emprise d'un bâtiment (terrasse comprise) et ceux qui n'arrivent pas.
// Usage : node tests/contourne.js (MAP=BOCAGE ou REEL, N=40) ; FILE=autre.html pour comparer (la v9.50 : chien 901 pas dedans et 16 bloqués sur 40, faune 638 pas dedans)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const MAP = process.env.MAP || 'BOCAGE', N = +(process.env.N || 40), FILE = process.env.FILE || 'simulateur_venerie_pro.html';
let bad = 0; const chk = (ok, msg) => { console.log((ok ? 'OK   ' : 'ÉCHEC ') + msg); if (!ok) bad++; };
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  if (MAP === 'REEL') {   // le territoire réel : Nieulle-sur-Seudre (le bourg, ses maisons serrées)
    const LIEU = { id: 'C17265', name: 'Nieulle-sur-Seudre', sub: 'commune (17)', lat: 45.75073, lon: -0.997807, kind: 'commune', insee: '17265' };
    await p.evaluate((L) => { localStorage.setItem('venerie-reel-sel', JSON.stringify(L)); setMapChoice('REEL'); refreshMapChoice(); selectedAnimal = 'LIEVRE'; reelPanel(); }, LIEU);
    await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => startGame())]);
    await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  } else {
    await p.evaluate((M) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 7, animal: 'LIEVRE', level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), MAP);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); }
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate((N) => { state.isPaused = true;
    // l'emprise : le corps du bâtiment et ce qui dépasse au sol (la terrasse d'un pavillon)
    const rects = typeof bldCols === 'function' ? bldCols() : buildings;
    const inR = (B, x, z, m) => { const ca = Math.cos(B.ang), sa = Math.sin(B.ang), dx = x - B.x, dz = z - B.z; return Math.abs(dx * ca + dz * sa) < B.w / 2 - m && Math.abs(-dx * sa + dz * ca) < B.d / 2 - m; };
    const terr = buildings.filter(B => B.S && B.S.st === 'PAVILLON').map(B => { const hd = B.d / 2, f = B.front, rr = k => hsh(B.x, B.z, 120 + k), sb = B.S.garage ? -B.S.garSide * B.w / 2 * 0.25 : (rr(5) - 0.5) * B.w / 2 * 0.4;
      const gb = groundHeight(B.x - (-f * (hd + 2)) * Math.sin(B.ang), B.z + (-f * (hd + 2)) * Math.cos(B.ang)) - B.gy; if (!(B.fl0 - gb < 0.65)) return null;
      const v = -f * (hd + 1.6), ca = Math.cos(B.ang), sa = Math.sin(B.ang); return { x: B.x + sb * ca - v * sa, z: B.z + sb * sa + v * ca, w: 4.6, d: 3.2, ang: B.ang }; }).filter(Boolean);
    const all = buildings.concat(terr);
    const inside = (x, z, m = 0.05) => all.some(B => Math.hypot(B.x - x, B.z - z) < Math.max(B.w, B.d) && inR(B, x, z, m));
    // les paires de départ et d'arrivée : de part et d'autre, dans l'axe ou en travers, à 6 m du mur ; points libres
    const free = (x, z) => !inside(x, z, -1.2) && !LT[getLandId(x, z)].water && Math.abs(x) < CONFIG.pathLimit && Math.abs(z) < CONFIG.pathLimit;
    const cases = []; const bs = buildings.filter(B => B.w * B.d > 20);
    for (let i = 0; i < bs.length && cases.length < N; i += Math.max(1, Math.floor(bs.length / N))) { const B = bs[i], ca = Math.cos(B.ang), sa = Math.sin(B.ang);
      for (const [u, v] of [[0, 1], [1, 0], [0.4, 1], [1, 0.3]]) { const du = u * (B.w / 2 + 6), dv = v * (B.d / 2 + 6), ax = B.x + du * ca - dv * sa, az = B.z + du * sa + dv * ca, bx = B.x - du * ca + dv * sa, bz = B.z - du * sa - dv * ca;
        if (free(ax, az) && free(bx, bz)) { cases.push({ B, ax, az, bx, bz }); break; } } }
    const near = (c) => buildings.filter(C => C !== c.B && Math.hypot(C.x - c.B.x, C.z - c.B.z) < c.B.r + C.r + 3).length;
    const out = { n: cases.length, groupes: cases.filter(c => near(c)).length };
    // 1) le chien
    let dIn = 0, dFail = 0, dSteps = 0, dEnc = 0;
    for (const c of cases) { const P = { x: c.ax, z: c.az }, mem = {}; let ok = false;
      if (!occRoute(c.ax, c.az, c.bx, c.bz)) { dEnc++; continue; }   // (v9.51) l'arrivée enfermée (une cour d'îlot sans passage) : aucun chien n'y entre, on ne compte pas
      for (let k = 0; k < 900; k++) { state.elapsed += 1 / 30; obsMove(mem, P, c.bx, c.bz, 9 / 30, PR_DOG); dSteps++; if (inside(P.x, P.z)) dIn++; if (Math.hypot(P.x - c.bx, P.z - c.bz) < 0.5) { ok = true; break; } }
      if (!ok) dFail++; }
    out.chien = { dedans: dIn, bloque: dFail, pas: dSteps, enclos: dEnc };
    // 2) la voie de l'animal (la courbe, pliée comme en jeu)
    let aIn = 0, aPts = 0, aFail = 0;
    let aEnc = 0;
    for (const c of cases) { const rt0 = occRoute(c.ax, c.az, c.bx, c.bz); if (!rt0) { aEnc++; continue; }   // l'arrivée enfermée (une cour d'îlot) : la voie s'arrête à côté, on ne compte pas
      let rl = 0, q0 = { x: c.ax, z: c.az }; for (const q of rt0) { rl += Math.hypot(q.x - q0.x, q.z - q0.z); q0 = q; }   // la longueur du tour
      state.hareDist = 0; state.curveOffset = 0; rebuildPathTowards(c.ax, c.az, c.bx, c.bz);
      const len = mainCurve.getLength(); let reach = false, prev = null;
      for (let s = 0; s < Math.min(len, rl * 1.5 + 40); s += 0.4) { const t = mainCurve.getPointAt(s / len), l = mainCurve.getPointAt(Math.min(1, (s + 2) / len)), ux = l.x - t.x, uz = l.z - t.z, ul = Math.hypot(ux, uz) || 1;
        obsBend(t, ux / ul, uz / ul, AN_R + 0.1); const a = prev ? prev.lerp(t, 0.2) : t.clone(); obsPush(a, AN_R); prev = a; aPts++; if (inside(a.x, a.z)) aIn++;
        if (Math.hypot(a.x - c.bx, a.z - c.bz) < 3) { reach = true; break; } }
      if (!reach) aFail++; }
    out.animal = { dedans: aIn, pas: aPts, pasArrive: aFail, enclos: aEnc };
    // 3) la faune qui fuit (un chevreuil) : sa courbe, vers l'autre côté
    let wIn = 0, wPts = 0; const w = { mesh: { position: new THREE.Vector3() } };
    for (const c of cases) { w.mesh.position.set(c.ax, 0, c.az); wildPath(w, new THREE.Vector3(c.bx - c.ax, 0, c.bz - c.az), 3, 6, 0.01);
      for (let s = 0; s < w.curveLen; s += 0.4) { const t = w.curve.getPointAt(s / w.curveLen), l = w.curve.getPointAt(Math.min(1, (s + 1.5) / w.curveLen)), ux = l.x - t.x, uz = l.z - t.z, ul = Math.hypot(ux, uz) || 1;
        obsBend(t, ux / ul, uz / ul, AN_R + 0.1); wPts++; if (inside(t.x, t.z)) wIn++; } }
    out.faune = { dedans: wIn, pas: wPts };
    // 4) un cavalier suiveur (son cheval) : mené de l'autre côté
    let fIn = 0, fFail = 0, fN = 0, fEnc = 0; const F = followers.find(f => f.mounted) || followers[0];
    if (F) { const keep = followers.slice(); followers.length = 0; followers.push(F);
      for (const c of cases.filter(c => !gardenMap[cellIdx(c.ax, c.az)] && !gardenMap[cellIdx(c.bx, c.bz)] && !fenceMap[cellIdx(c.ax, c.az)] && !fenceMap[cellIdx(c.bx, c.bz)]).slice(0, 20)) { fN++;   // (on ne part pas du fond d'un jardin clos, ni posé sur une barrière)
        BOCC.fence = true; const rch = occRoute(c.ax, c.az, c.bx, c.bz); BOCC.fence = false; if (!rch) { fEnc++; fN--; continue; }   // (enfermé par des murs et des clôtures : un cheval n'y va pas)
        let rl = 0, q0 = { x: c.ax, z: c.az }; for (const q of rch) { rl += Math.hypot(q.x - q0.x, q.z - q0.z); q0 = q; } const kmax = Math.ceil((rl / Math.max(1.5, F.speed * 0.7) * 1.5 + 15) * 30);   // le temps du tour, largement
        F.x = c.ax; F.z = c.az; F.tx = c.bx; F.tz = c.bz; F.mode = 'MOVE'; F.jump = null; F.stuck = 0; F.bav = {}; F.cad = null; F.loin = 0; let ok = false; const droit = [{ x: c.ax, z: c.az }, { x: c.bx, z: c.bz }];
        for (let k = 0; k < kmax; k++) { state.elapsed += 1 / 30; F.tx = c.bx; F.tz = c.bz; if (F.mode !== 'MOVE') F.mode = 'MOVE'; if (F.path !== droit) { F.path = droit; F.pi = 1; F.plen = rl; F.pgoal = { x: c.bx, z: c.bz }; }   // (depuis la v10.78 un suiveur ne va que par un chemin : on lui en donne un tout droit)
          updateFollowers(1 / 30); if (inside(F.x, F.z)) fIn++; if (Math.hypot(F.x - c.bx, F.z - c.bz) < 2.5) { ok = true; break; } }
        if (!ok) fFail++; }
      followers.length = 0; followers.push(...keep); }
    out.cheval = { dedans: fIn, bloque: fFail, n: fN, enclos: fEnc, monte: !!(F && F.mounted) };
    return out; }, N);
  console.log(JSON.stringify(r));
  chk(r.n >= Math.min(N, 20), `${r.n} bâtiments essayés (${r.groupes} dans un groupe serré)`);
  chk(r.chien.dedans === 0, `chien : ${r.chien.dedans} pas dans un bâtiment sur ${r.chien.pas}`);
  chk(r.chien.bloque === 0, `chien : ${r.chien.bloque} bloqué(s) sur ${r.n} (n'arrive pas de l'autre côté en 30 s ; ${r.chien.enclos} arrivée(s) enfermée(s), laissées de côté)`);
  chk(r.animal.dedans === 0, `animal de chasse : ${r.animal.dedans} pas dans un bâtiment sur ${r.animal.pas}`);
  chk(r.animal.pasArrive === 0, `animal de chasse : ${r.animal.pasArrive} voie(s) qui n'arrivent pas de l'autre côté (${r.animal.enclos} arrivée(s) enfermée(s), laissées de côté)`);
  chk(r.faune.dedans === 0, `faune : ${r.faune.dedans} pas dans un bâtiment sur ${r.faune.pas}`);
  chk(r.cheval.n > 0 && r.cheval.dedans === 0 && r.cheval.bloque === 0, `suiveur (${r.cheval.monte ? 'à cheval' : 'à pied'}) : ${r.cheval.dedans} pas dans un bâtiment, ${r.cheval.bloque} bloqué(s) sur ${r.cheval.n} (${r.cheval.enclos} arrivée(s) enfermée(s))`);
  chk(errs.length === 0, `erreurs : ${JSON.stringify(errs.slice(0, 3))}`);
  await b.close(); console.log(bad ? `${bad} ÉCHEC(S)` : 'tout est bon'); process.exit(bad ? 1 : 0); })();
