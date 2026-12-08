// v9.39 : la vigne — rangs palissés (piquets, fils, ceps), culées au bout des rangs, et ce qu'on y fait.
// (1) à cheval, on ne traverse jamais un rang : on longe l'inter-rang, on change de rang par la tournière ;
// (2) la culée (le fil d'ancrage oblique au bout du rang) : la serrer au galop, c'est s'y prendre les pieds ; la passer au large, rien ;
// (3) chiens et gibier passent sous les rangs, un peu ralentis ; les fils les font parfois trébucher — plus l'hiver, quand les releveurs traînent au sol ; rarement pris pour de bon, plus rarement boiteux, jamais couchés pour la journée.
// Lancer : node tests/vigne.js   (deux chargements : AUTOMNE puis HIVER ; sortie : captures/vigne.json, captures/vigne_*.png)
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
fs.mkdirSync(CAPT, { recursive: true });
let ok = true; const chk = (c, m) => { console.log((c ? '  ok  ' : '  ÉCHEC ') + m); if (!c) ok = false; }; const out = {}, errs = [];
async function boot(b, season) {
  const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
  p.on('pageerror', e => errs.push(season + ' ' + e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { let a = 4242; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });   // (un hasard reproductible)
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(300);
  await p.evaluate(S => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'VIGNOBLE', seed: 3, season: S, animal: 'CHEVREUIL', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })), season);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 300000 });
  await p.waitForFunction(() => !state.phase, null, { timeout: 120000 }).catch(() => {});
  // un long rang près du départ ; des outils de mesure (indépendants du jeu : on recompte nous-mêmes rangs et bouts)
  await p.evaluate(() => {
    const c = camera.position; let best = null;
    for (const [id, S] of VINES) for (const [k, R] of S.runs) for (const [a, bb] of R) { if (bb - a < 80) continue; const um = (a + bb) / 2, vk = -S.Rr + k * S.across, x = S.mx + um * S.ca - vk * S.sa, z = S.mz + um * S.sa + vk * S.ca, d = Math.hypot(x - c.x, z - c.z);
      if (S.runs.get(k - 1) && S.runs.get(k + 1) && (!best || d < best.d)) best = { d, id, S, k, a, bb }; }
    const S = best.S; window.__B = best;
    window.__P = (u, v) => [S.mx + u * S.ca - v * S.sa, S.mz + u * S.sa + v * S.ca];
    window.__L = (x, z) => { const dx = x - S.mx, dz = z - S.mz; return [dx * S.ca + dz * S.sa, -dx * S.sa + dz * S.ca]; };
    // un pas (x0,z0)→(x1,z1) a-t-il franchi la ligne d'un rang, là où le rang existe (entre ses deux bouts) ?
    window.__bout = (x0, z0, x1, z1) => { const [u0, v0] = __L(x0, z0), [u1, v1] = __L(x1, z1), c0 = Math.floor((v0 + S.Rr) / S.across), c1 = Math.floor((v1 + S.Rr) / S.across); return c0 !== c1 && !__thru(x0, z0, x1, z1); };   // changé de rang par le bout
    window.__thru = (x0, z0, x1, z1) => { const [u0, v0] = __L(x0, z0), [u1, v1] = __L(x1, z1), c0 = Math.floor((v0 + S.Rr) / S.across), c1 = Math.floor((v1 + S.Rr) / S.across); if (c0 === c1) return null;
      const k = Math.max(c0, c1), vk = -S.Rr + k * S.across, f = (vk - v0) / ((v1 - v0) || 1e-9), u = u0 + (u1 - u0) * f, R = S.runs.get(k) || []; for (const [a, b] of R) if (u > a + 0.05 && u < b - 0.05) return { k, u: +u.toFixed(1) }; return null; };
    state.horseRide = state.horseRide || { name: 'Gamin', age: 8, fougue: 0.3, metier: { haie: 0.8, fosse: 0.8, eau: 0.8 }, dressage: { chiens: 0.8, trompe: 0.8, fouet: 0.8 }, stats: { chutes: 0, passed: {} } };
    window.__HC = state.body.horse.C;   // le cheval sain (une chute peut le laisser boiteux : chaque essai repart d'un cheval sain)
    window.__sain = () => { state.body.horse.C = __HC; const R = state.horseRide; if (R) { R.stats.horseInjury = null; R.stats.piqInjury = null; } };
    window.__up = () => { const c = camera.position; state.fallAnim = null; camera.rotation.z = 0; if (!isMounted()) { parkedHorse.position.set(c.x, 0, c.z); parkedHorse.visible = true; remount(); } state.horseMove = null; state.shove = null; };
  });
  return p;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  let p = await boot(b, 'AUTOMNE');

  // --- 0. la vigne construite : des rangs, des culées à chaque bout, le rang calé sur la bande de sol nu
  const r0 = await p.evaluate(() => { let runs = 0, long = 0, n3 = 0; for (const S of VINES.values()) for (const R of S.runs.values()) for (const [a, b] of R) { runs++; if (b - a > 3) n3++; long += b - a; }
    const B = __B, S = B.S, vk = -S.Rr + B.k * S.across, P = TERRAINS.VIGNE.rows, [x, z] = __P((B.a + B.bb) / 2, vk), b = blocks.find(q => q.id === B.id), al = -x * Math.sin(b.ang) + z * Math.cos(b.ang);
    const ph = ((al % P[0]) + P[0]) % P[0];
    return { parcelles: VINES.size, rangs: runs, km: +(long / 1000).toFixed(1), culees: V.culee.length, culeesAttendues: 2 * n3, panneaux: V.vine.length, ecart: S.across, bande: +ph.toFixed(2), bandeLarg: +(P[0] * P[1]).toFixed(2), saison: SEASON_KEY, releveursAuSol: VINE_LOW }; });
  console.log('  ', JSON.stringify(r0)); out.vigne = r0;
  chk(r0.parcelles > 0 && r0.rangs > 50 && r0.culees === r0.culeesAttendues, `${r0.parcelles} parcelles de vigne, ${r0.rangs} rangs (${r0.km} km de rang), une culée à chaque bout (${r0.culees})`);
  chk(Math.abs(r0.ecart - 2.6) < 1e-6 && r0.bande < r0.bandeLarg + 0.05, `rangs à ${r0.ecart} m, posés sur la bande de sol nu peinte au sol (phase ${r0.bande} m dans une bande de ${r0.bandeLarg} m)`);

  // --- 1. à cheval dans la vigne : poussé en travers, en lacets, le long — jamais au travers d'un rang
  const ride = (mode, secs, gait) => p.evaluate(([mode, secs, gait]) => {
    const B = __B, S = B.S, c = camera.position, vk = -S.Rr + B.k * S.across, um = (B.a + B.bb) / 2, R = state.horseRide; R.stats.culees = 0; R.stats.chutes = 0; __sain();
    const home = () => { const u = mode === 'travers' ? (Math.random() < 0.5 ? B.a + 5 + Math.random() * 15 : B.bb - 5 - Math.random() * 15) : um + (Math.random() - 0.5) * (B.bb - B.a) * 0.6, [x, z] = __P(u, vk + S.across / 2); c.x = x; c.z = z; __up();   // (en travers : à 5–20 m d'un bout de rang)
     
      const along = Math.atan2(-S.ca, -S.sa), across = Math.atan2(S.sa, -S.ca); state.hd = mode === 'long' ? along : across + (mode === 'travers' ? (Math.random() - 0.5) * 0.3 : 0); camera.rotation.y = state.hd; state.spd = 0; };
    home(); for (const k in keys) keys[k] = false; state.gait = gait; let lastHint = ''; window.__hk = window.__hk || (() => { let v = null; Object.defineProperty(state, 'hint', { get: () => v, set: x => { v = x; if (x) window.__lastHint = x; }, configurable: true }); return 1; })();
    let thru = [], dist = 0, du = 0, falls = 0, hint = 0, tours = 0, rangs = new Set(), bouts = 0, homes = 0, vmax = 0; const u00 = __L(c.x, c.z)[0];
    for (let i = 0; i < 30 * secs; i++) {
      if (mode === 'lacets') { keys.w = true; keys.a = (i % 140) < 70; keys.d = !keys.a; }
      else { keys.w = true; keys.a = keys.d = false; if (mode === 'travers') state.hd = Math.atan2(S.sa, -S.ca); }   // en travers : il pousse droit sur les rangs, tout le temps
      if (mode === 'travers' && i % 600 === 0 && i) { home(); state.gait = gait; homes++; }
      camera.rotation.y = state.hd; const x0 = c.x, z0 = c.z, f0 = R.stats.chutes; window.__lastHint = '';
      simStep(1 / 30); state.timeRemaining = Math.max(state.timeRemaining, 3000); state.isPaused = false;
      if (!isMounted() || state.fallAnim) { if (R.stats.chutes > f0) falls++; __up(); }
      const s = Math.hypot(c.x - x0, c.z - z0); if (s < 3) { dist += s; const t = __thru(x0, z0, c.x, c.z); if (t) thru.push(t); else if (__bout(x0, z0, c.x, c.z)) bouts++; } vmax = Math.max(vmax, state.spd);
      if (/tournière/.test(window.__lastHint || '')) hint++;
      const [u, v] = __L(c.x, c.z); rangs.add(Math.floor((v + S.Rr) / S.across)); if (u < B.a - 1 || u > B.bb + 1) tours++;
      if (Math.abs(u - um) > (B.bb - B.a) / 2 + 30 || Math.abs(v - vk) > 40) { home(); state.gait = gait; homes++; }
    }
    for (const k in keys) keys[k] = false;
    return { mode, secs, metres: Math.round(dist), auTravers: thru.length, exemple: thru[0] || null, interRangs: rangs.size, enTourniere: +(tours / 30).toFixed(1), indice: +(hint / 30).toFixed(1), parLeBout: bouts, replaces: homes, vmax: +vmax.toFixed(1), culees: R.stats.culees, chutes: falls }; }, [mode, secs, gait]);
  const rT = await ride('travers', 90, 3), rL = await ride('lacets', 120, 3), rG = await ride('long', 30, 3), rP = await ride('travers', 40, 1);
  out.cheval = { travers: rT, lacets: rL, long: rG, pasTravers: rP }; for (const r of [rT, rL, rG, rP]) console.log('  ', JSON.stringify(r));
  chk(rT.auTravers === 0 && rP.auTravers === 0, `poussé droit sur les rangs (galop ${rT.metres} m, pas ${rP.metres} m) : jamais au travers d'un rang${rT.exemple ? ' — passé en ' + JSON.stringify(rT.exemple) : ''}`);
  chk(rT.parLeBout >= 3 && rT.interRangs >= 3, `… il longe le rang jusqu'au bout et change de rang par la tournière (${rT.parLeBout} fois, ${rT.interRangs} inter-rangs visités)`);
  chk(rT.indice > 0, `le joueur est prévenu : « à cheval, on ne traverse pas les rangs » (${rT.indice} s)`);
  chk(rL.auTravers === 0 && rL.metres > 400, `en lacets au galop pendant ${rL.secs} s (${rL.metres} m) : jamais au travers d'un rang`);
  chk(rG.auTravers === 0 && rG.metres > 150 && rG.interRangs <= 2, `le long de l'inter-rang au galop : il file (${rG.metres} m en ${rG.secs} s)`);

  // --- 2. la culée : couper au ras du bout de rang (à travers le fil d'ancrage), ou tourner au large
  const cul = (gap, gait, n) => p.evaluate(([gap, gait, n]) => {
    const B = __B, S = B.S, c = camera.position, vk = -S.Rr + B.k * S.across, R = state.horseRide, across = Math.atan2(S.sa, -S.ca); let trips = 0, falls = 0, slow = 0, said = 0;
    for (let t = 0; t < n; t++) { R.stats.culees = 0; R.stats.chutes = 0; __up(); __sain(); state.vineG = null;
      const [x, z] = __P(B.bb + gap, vk - 1.2); c.x = x; c.z = z; state.hd = across; camera.rotation.y = across; state.gait = gait; state.spd = gait === 3 ? 12 : gait === 1 ? 1.6 : 6; keys.w = true;
      for (let i = 0; i < 30 * 3; i++) { camera.rotation.y = state.hd = across; simStep(1 / 30); state.timeRemaining = Math.max(state.timeRemaining, 3000); state.isPaused = false; if (!isMounted() || state.fallAnim || __L(c.x, c.z)[1] > vk + 1) break; }   // (jusqu'à ce que la ligne de ce rang-là soit passée : pas les culées des rangs voisins)
      trips += R.stats.culees ? 1 : 0; falls += R.stats.chutes ? 1 : 0; }
    keys.w = false; __up(); return { ecart: gap, allure: gait, essais: n, pris: trips, chutes: falls }; }, [gap, gait, n]);
  const cG = await cul(0.9, 3, 40), cW = await cul(0.9, 1, 40), cL = await cul(3.5, 3, 40);
  out.culee = { serreeGalop: cG, serreePas: cW, largeGalop: cL }; for (const r of [cG, cW, cL]) console.log('  ', JSON.stringify(r));
  chk(cG.pris >= 10 && cG.chutes >= 1 && cG.chutes < cG.pris, `bout de rang serré au galop : le cheval se prend dans la culée ${cG.pris} fois sur ${cG.essais} (dont ${cG.chutes} chutes)`);
  chk(cW.pris < cG.pris / 2 && cW.chutes === 0, `… au pas, il l'enjambe presque toujours (${cW.pris} fois sur ${cW.essais}, aucune chute)`);
  chk(cL.pris === 0, `tourner au large (à 3,5 m du piquet de tête) : rien (${cL.pris})`);

  // --- 3. chiens : ils passent sous les rangs, un peu ralentis, et s'y prennent quelquefois
  const dogs = () => p.evaluate(() => {
    const B = __B, S = B.S, vk = -S.Rr + B.k * S.across, um = (B.a + B.bb) / 2, h = pack[0], q = h.mesh.position, res = {};
    for (const [nm, du, dv] of [['travers', 0, 1], ['long', 1, 0]]) { let d = 0, thru = 0; h.wireT = 0;
      for (let t = 0; t < 30; t++) { const [x, z] = __P(um - 10 * du + (Math.random() - 0.5) * 40, vk + S.across / 2 - 10 * dv); q.x = x; q.z = z; h.wireT = 0; h.stunT = 0; h.sniffT = 0; h.windT = 0;
        const [tx, tz] = __P(um + 30 * du + (Math.random() - 0.5) * 40 * dv, vk + S.across / 2 + 30 * dv); const s0 = __L(q.x, q.z);
        for (let i = 0; i < 30; i++) { const x0 = q.x, z0 = q.z; moveDog(h, tx, tz, 10, 1 / 30); if (__thru(x0, z0, q.x, q.z)) thru++; h.wireT = 0; }
        const s1 = __L(q.x, q.z); d += Math.hypot(s1[0] - s0[0], s1[1] - s0[1]); }
      res[nm] = { mps: +(d / 30).toFixed(2), rangsPasses: thru }; }
    // la chance de s'y prendre, à chaque rang passé (dans le rang, et à travers une culée)
    // (v9.49) : il bute et trébuche (ralenti un instant) ; rarement pris pour de bon (debout, quelques secondes) ; plus rarement encore, il boite ; jamais « coupé » ni couché pour la journée
    const N = 20000, x0 = __P(um, vk - 0.4), x1 = __P(um, vk + 0.4), y0 = __P(B.bb + 0.8, vk - 0.4), y1 = __P(B.bb + 0.8, vk + 0.4), keep = { injured: h.injured, mode: h.mode, lame: h.lame };
    const said = state.vineHoundSaid; state.vineHoundSaid = 1e9; const sb = window.showBanner; window.showBanner = () => {};
    const cnt = (a, b) => { let ral = 0, pris = 0, boite = 0, repos = 0, wmax = 0; for (let i = 0; i < N; i++) { h.wireT = 0; h.stunT = 0; h.lame = null; h.injured = null; h.mode = 'VOIE'; q.x = b[0]; q.z = b[1]; vineHoundStep(h, a[0], a[1]);
        if (h.stunT > 0) ral++; if (h.wireT > 0) pris++; wmax = Math.max(wmax, h.wireT || 0); if (h.lame) boite++; if (h.injured || h.mode === 'REPOS') repos++; } return { ral, pris, boite, repos, wmax }; };
    const R1 = cnt(x0, x1), R2 = cnt(y0, y1); window.showBanner = sb;
    h.wireT = 0; h.stunT = 0; h.injured = keep.injured; h.mode = keep.mode; h.lame = keep.lame; state.vineHoundSaid = said;
    const pc = (n, d) => +(100 * n / N).toFixed(d);
    res.prisRang = pc(R1.ral, 2); res.prisCulee = pc(R2.ral, 1); res.vraiPrisRang = pc(R1.pris, 3); res.vraiPrisCulee = pc(R2.pris, 3); res.boiteRang = pc(R1.boite, 3); res.boiteCulee = pc(R2.boite, 3);
    res.couche = R1.repos + R2.repos; res.prisMax = +Math.max(R1.wmax, R2.wmax).toFixed(1);
    // pris : il se débat sur place ; le piqueux à pied le dégage
    h.wireT = 8; const p0 = [q.x, q.z]; for (let i = 0; i < 30; i++) moveDog(h, q.x + 20, q.z, 10, 1 / 30); res.bougePris = +Math.hypot(q.x - p0[0], q.z - p0[1]).toFixed(2);
    const c = camera.position; if (isMounted()) dismount(); c.x = q.x + 1; c.z = q.z; moveDog(h, q.x + 20, q.z, 10, 1 / 30); res.degage = h.wireT === 0; __up();
    return res; });
  const dA = await dogs(); out.chiensAutomne = dA; console.log('  ', JSON.stringify(dA));
  chk(dA.travers.rangsPasses > 20 && dA.travers.mps > 0.6 * dA.long.mps && dA.travers.mps < 0.97 * dA.long.mps, `le chien passe sous les rangs (${dA.travers.rangsPasses} rangs passés), un peu ralenti en travers (${dA.travers.mps} m/s contre ${dA.long.mps} le long)`);
  chk(dA.bougePris < 0.05 && dA.degage, `pris dans les fils, il se débat sur place ; le piqueux à pied le dégage`);

  // une capture : au bout des rangs, la culée et la tournière
  const shot = async (nm) => { await p.evaluate(() => { const B = __B, S = B.S, vk = -S.Rr + B.k * S.across, c = camera.position; state.isPaused = true;
      for (const id of ['pause-screen', 'context-prompt', 'lost-warning', 'event-alert', 'fanfare-banner']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
      const [x, z] = __P(B.bb + 7, vk - S.across * 1.4), [tx, tz] = __P(B.bb - 3, vk + S.across * 0.4); c.set(x, groundHeight(x, z) + 2.3, z); camera.lookAt(tx, groundHeight(tx, tz) + 0.8, tz); streamWorld(true); renderWorld(); });
    await p.waitForTimeout(400); await p.screenshot({ path: CAPT + `vigne_${nm}.png` }); };
  await shot('automne'); await p.close();

  // --- 4. l'hiver : les releveurs sont décrochés, au ras du sol — les chiens s'y prennent davantage
  p = await boot(b, 'HIVER');
  const r4 = await p.evaluate(() => ({ saison: SEASON_KEY, releveursAuSol: VINE_LOW })); const dH = await dogs(); out.chiensHiver = dH; console.log('  ', JSON.stringify(r4), JSON.stringify(dH));
  chk(r4.releveursAuSol && !r0.releveursAuSol, `l'hiver, les fils releveurs traînent au sol (pas à l'automne)`);
  chk(dH.prisRang > 2.5 * dA.prisRang && dA.prisRang > 0 && dH.prisRang < 4, `un chien trébuche dans un rang ${dA.prisRang} % des passages à l'automne, ${dH.prisRang} % l'hiver (releveurs au sol)`);
  chk(dA.prisCulee > 2 && dH.prisCulee > 2 && dA.prisCulee > 3 * dA.prisRang, `il trébuche à travers une culée : ${dA.prisCulee} % (automne), ${dH.prisCulee} % (hiver) — le fil d'ancrage est le vrai piège`);
  chk(dA.vraiPrisCulee < 1 && dH.vraiPrisRang < 0.2 && dA.vraiPrisCulee + dH.vraiPrisCulee > 0 && dA.prisMax <= 6 && dH.prisMax <= 6, `le plus souvent il trébuche et repart : vraiment pris (debout, au plus ${Math.max(dA.prisMax, dH.prisMax)} s) dans ${dA.vraiPrisCulee} % / ${dH.vraiPrisCulee} % des culées, ${dA.vraiPrisRang} % / ${dH.vraiPrisRang} % des rangs (automne / hiver)`);
  chk(dA.couche + dH.couche === 0 && dA.boiteCulee < 0.3 && dH.boiteRang < 0.05 && dA.boiteRang <= dA.boiteCulee, `jamais couché ni « coupé » pour la journée ; il boite à la marge : ${dA.boiteCulee} % / ${dH.boiteCulee} % des culées, ${dA.boiteRang} % / ${dH.boiteRang} % des rangs`);
  chk(dH.travers.mps > dA.travers.mps, `l'hiver, sans feuilles, il passe les rangs plus vite (${dH.travers.mps} contre ${dA.travers.mps} m/s)`);
  const rH = await ride('lacets', 60, 3); out.chevalHiver = rH; console.log('  ', JSON.stringify(rH));
  chk(rH.auTravers === 0 && rH.metres > 150, `l'hiver aussi, à cheval en lacets (${rH.metres} m) : jamais au travers d'un rang`);
  await shot('hiver');

  fs.writeFileSync(CAPT + 'vigne.json', JSON.stringify(out, null, 1));
  console.log('erreurs', errs.slice(0, 5)); chk(!errs.length, 'pas d\'erreur'); console.log(ok ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1);
})();
