// (v9.71) La vigne pour les autres cavaliers et pour le cerf : comme le piqueux, le suiveur à cheval ne passe jamais un rang en travers
// (il longe l'inter-rang et change de rang par la tournière), et le cerf non plus (dans le sens des rangs, oui).
// (1) un suiveur à cheval au milieu d'une vigne, envoyé 40 m en travers des rangs : rangs traversés (attendu 0), et s'il arrive (par le bout des rangs) ;
// (2) le cerf : la voie qu'il se trace dans la vigne, lancée en travers des rangs (rangs coupés, attendu 0), puis ses pas, poussé droit sur un rang (attendu 0) ;
// (3) témoin : le chevreuil passe toujours sous les rangs.
// (La carte des vignes est une carte à chevreuil : le cerf y est essayé en prêtant son espèce au jeu le temps de la mesure.)
// Usage : node tests/vigne_suiveurs.js [fichier=simulateur_venerie_pro.html]
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.argv[2] || 'simulateur_venerie_pro.html');
async function run(b, animal) {
  const p = await b.newPage({ viewport: { width: 800, height: 500 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(a => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'VIGNOBLE', seed: 3, season: 'AUTOMNE', animal: 'CHEVREUIL', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })), animal);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; startGame(); });
  await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 300000 }).catch(e => { console.log('démarrage :', errs.slice(0, 3).join(' | ') || e.message); throw e; });
  await p.waitForFunction(() => !state.phase, null, { timeout: 120000 }).catch(() => {});
  const r = await p.evaluate(sp => { state.isPaused = true; const sp0 = selectedAnimal;
    const crossN = (S, x0, z0, x1, z1) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4)); let c = 0; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, cr = vineCross(S, x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * b); if (cr && cr.run) c++; } return c; };
    const W = (S, u, v) => ({ x: S.mx + u * S.ca - v * S.sa, z: S.mz + u * S.sa + v * S.ca });
    // une vigne où l'on puisse aller 40 m en travers : au moins 20 rangs, longs de 60 m
    let S = null, P = null; for (const s of VINES.values()) { const ks = [...s.runs.keys()].sort((a, b) => a - b); for (const k of ks) { const R = s.runs.get(k), L = R.reduce((m, [a, b]) => Math.max(m, b - a), 0); if (L < 60) continue;
        const [a, b] = R.find(([a, b]) => b - a === L), u = (a + b) / 2, v = -s.Rr + (k + 0.5) * s.across; let ok = true; for (let j = 1; j <= Math.ceil(40 / s.across); j++) { const R2 = s.runs.get(k + j); if (!R2 || !R2.some(([a2, b2]) => u > a2 + 10 && u < b2 - 10)) { ok = false; break; } }
        if (ok) { S = s; P = { u, v }; break; } } if (S) break; }
    if (!S) return { err: 'pas de vigne assez grande' };
    const out = { across: +S.across.toFixed(2) };
    // (1) le suiveur à cheval
    const f = followers.find(q => q.mounted); if (f) { const A = W(S, P.u, P.v), B = W(S, P.u, P.v + 40); for (const o of followers) if (o !== f) { o.x = o.mesh.position.x = 4000; o.z = o.mesh.position.z = 4000; o.mode = 'POSTE'; o.held = true; }
      f.x = A.x; f.z = A.z; f.mode = 'MOVE'; f.tx = B.x; f.tz = B.z; f.held = true; f.jump = null; const droit = () => { if (!f.path || f.path.length !== 1) { f.path = [{ x: B.x, z: B.z }]; f.pi = 0; f.pgoal = B; f.mode = 'MOVE'; } }; droit();   /* (v10.78) les suiveurs passent par les allées : on lui impose ici de traverser la vigne */ let cr = 0, moved = 0, t = 0, reach = null; state.isPaused = false;
      for (; t < 90 && f.mode === 'MOVE'; t += 1 / 30) { const x0 = f.x, z0 = f.z; f.tx = B.x; f.tz = B.z; if (Math.hypot(f.x - B.x, f.z - B.z) > 4) droit(); simStep(1 / 30); const s1 = vineSysAt(x0, z0); if (s1 === S) cr += crossN(S, x0, z0, f.x, f.z); moved += Math.hypot(f.x - x0, f.z - z0); if (Math.hypot(f.x - B.x, f.z - B.z) < 3 && reach == null) { reach = t; break; } }
      state.isPaused = true; out.suiveur = { rangs: cr, chemin: Math.round(moved), arrive: reach != null ? Math.round(reach) + ' s' : 'non', reste: Math.round(Math.hypot(f.x - B.x, f.z - B.z)) }; }
    // (2) le cerf (ou le chevreuil, témoin) : la voie tracée, lancée en travers   (la carte des vignes est une carte à chevreuil : on prête au jeu l'espèce à tester)
    selectedAnimal = sp;
    let pc = 0, inV = 0; for (let k = 0; k < 20; k++) { const A = W(S, P.u + (k - 10) * 2, P.v), d = new THREE.Vector3(-S.sa, 0, S.ca); if (k & 1) d.negate();
      pathGen = { cx: A.x, cz: A.z, dir: d.clone() }; let px = A.x, pz = A.z; for (let i = 0; i < 6; i++) { const q = nextPathPoint(pathGen, 0.8, 10, 15); if (vineSysAt(px, pz) === S || vineSysAt(q.x, q.z) === S) { inV++; pc += crossN(S, px, pz, q.x, q.z); } px = q.x; pz = q.z; } }
    out.voie = { segments: inV, rangs: pc };
    // ses pas, poussé droit sur un rang
    const a = animalGroup.position, A = W(S, P.u, P.v); let sc = 0; for (let k = 0; k < 10; k++) { a.set(A.x + (k - 5) * 3 * S.ca, a.y, A.z + (k - 5) * 3 * S.sa); state.animWireT = 0;
      for (let i = 0; i < 60; i++) { const x0 = a.x, z0 = a.z, ux = -S.sa * (k & 1 ? -1 : 1), uz = S.ca * (k & 1 ? -1 : 1); animStep(ux, uz, 30, 8 / 30); sc += crossN(S, x0, z0, a.x, a.z); } }
    out.pas = sc; selectedAnimal = sp0; return out; }, animal);
  await p.close(); return { r, errs };
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const f = [];
  const C = await run(b, 'CERF'); console.log('CERF', JSON.stringify(C.r), C.errs.length ? 'ERREURS ' + C.errs.slice(0, 3).join(' | ') : '');
  const K = await run(b, 'CHEVREUIL'); console.log('CHEVREUIL (témoin)', JSON.stringify(K.r), K.errs.length ? 'ERREURS ' + K.errs.slice(0, 3).join(' | ') : '');
  if (C.r.err) f.push(C.r.err); else {
    if (!C.r.suiveur) f.push('pas de suiveur à cheval'); else { if (C.r.suiveur.rangs) f.push(`le suiveur à cheval passe ${C.r.suiveur.rangs} rang(s) en travers`); if (C.r.suiveur.arrive === 'non') f.push(`le suiveur n'arrive pas (reste ${C.r.suiveur.reste} m)`); }
    if (C.r.voie.rangs) f.push(`la voie du cerf coupe ${C.r.voie.rangs} rang(s)`); if (C.r.pas) f.push(`le cerf passe ${C.r.pas} rang(s) en travers`); }
  if (K.r && !K.r.err && !K.r.pas) f.push('témoin : le chevreuil ne passe plus sous les rangs');
  if (C.errs.length || K.errs.length) f.push('erreurs de page');
  console.log(f.length ? 'ÉCHEC : ' + f.join(' ; ') : 'OK — suiveurs à cheval et cerf suivent les rangs ; le chevreuil passe dessous');
  await b.close(); process.exit(f.length ? 1 : 0);
})();
