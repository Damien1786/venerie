// (v9.56) Le parcours du cerf chassé : il tire droit (vers un autre massif ou ses congénères), se fait battre un moment dans l'enceinte
// qu'il gagne (doubles, retours), puis retire droit dans une autre direction ; jamais il ne se fait lapiner en plaine.
// On lance un cerf, on laisse courir la chasse (temps simulé), et on relève les phases : droites (rectitude, longueur), enceintes (couvert au centre),
// angle entre la droite d'arrivée et celle de sortie. Usage : node tests/cerf_parcours.js (SEED=…, T=1500 s simulées, MAP=SOLOGNE ou MASSIF_VALLONNE : une carte de cerf plus ouverte)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const SEED = +(process.env.SEED || 7), T = +(process.env.T || 1500), MAP = process.env.MAP || '';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 800, height: 500 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([S, M]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M || pickMapFor('CERF'), seed: S, animal: 'CERF', level: 'INTERMEDIAIRE', autostart: true })), [SEED, MAP]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const R = await p.evaluate(async ([T, HARDE]) => { state.isPaused = true; for (let i = 0; i < 30 * 3; i++) simStep(1 / 30);
    { const a = animalGroup.position; for (const h of pack) if (h.mode !== 'CAMION') { const an = Math.random() * 6.28; h.mesh.position.set(a.x + 40 + Math.cos(an) * 4, a.y, a.z + Math.sin(an) * 4); } }   // la meute au rapproché, à 40 m de la reposée
    if (!HARDE) { state.hardes = []; state.hardeGroup = null; }   // sans harde (HARDE=1 pour la garder) : la meute ne part pas au change, le cycle se voit seul
    launchAnimal(true); const ph = [], tr = []; let cur = null;
    const key = () => { const C = state.cerfCyc; if (state.ronde && state.ronde.cerf) return 'BATTU'; if (state.ronde) return 'RONDE'; if (state.parti) return C && C.mode === 'RUN' && C.goal ? (C.goal.harde ? 'DROIT-HARDE' : 'DROIT') : 'PARTI-' + (C ? C.mode : '?'); return state.animalState; };
    for (let s = 0; s < T; s++) { for (let i = 0; i < 30; i++) simStep(1 / 30);
      if (s % 20 === 19) await new Promise(r => setTimeout(r, 0));
      const a = animalGroup.position, k = key();
      if (!cur || cur.k !== k) { if (cur) ph.push(cur); cur = { k, t0: s, pts: [], c: state.ronde ? { ...state.ronde.c } : null, r: state.ronde ? state.ronde.r : 0, endu: Math.round(state.enduAnim), pd: Math.round(threatInfo().d), why: ['changeTarget', 'pairTarget', 'hardeTarget', 'inHarde', 'waterTarget', 'refuge'].filter(n => state[n]).join('+') + (inHardeRun() ? '+hardeRun' : '') + '/' + state.animalState }; }
      cur.pts.push({ x: a.x, z: a.z, w: woodDensity(a.x, a.z) }); tr.push([Math.round(a.x), Math.round(a.z)]);
      if (['PRIS', 'MORT', 'BAYED', 'DEAD'].includes(state.animalState) || state.gameOver) break; }
    if (cur) ph.push(cur);
    return { ph: ph.map(q => { const P = q.pts, n = P.length; let L = 0; for (let i = 1; i < n; i++) L += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z);
        const net = n > 1 ? Math.hypot(P[n - 1].x - P[0].x, P[n - 1].z - P[0].z) : 0, dir = n > 1 ? Math.atan2(P[n - 1].z - P[0].z, P[n - 1].x - P[0].x) : null;
        return { k: q.k, t0: q.t0, dur: n, L: Math.round(L), net: Math.round(net), droit: L > 1 ? +(net / L).toFixed(2) : 0, dir, bois: +(P.reduce((t, u) => t + u.w, 0) / Math.max(1, n)).toFixed(2), cw: q.c ? +woodDensity(q.c.x, q.c.z).toFixed(2) : null, r: Math.round(q.r), endu: q.endu, pd: q.pd, why: q.why }; }),
      st: state.bstats, fin: state.animalState, endu: Math.round(state.enduAnim), t: state.elapsed | 0 }; }, [T, !!process.env.HARDE]);
  let ok = true; const err = m => { ok = false; console.log('  ✗ ' + m); };
  for (const q of R.ph) console.log(`${String(q.t0).padStart(5)} s  ${q.k.padEnd(12)} ${String(q.dur).padStart(4)} s  ${String(q.L).padStart(5)} m  droit ${q.droit}  bois ${q.bois}${q.cw != null ? `  centre ${q.cw} r ${q.r}` : ''}  fond ${q.endu}  meute à ${q.pd} m  ${q.why}`);
  const runs = R.ph.filter(q => /^DROIT/.test(q.k) && q.dur >= 20), bat = R.ph.filter(q => q.k === 'BATTU'), ronde = R.ph.filter(q => q.k === 'RONDE');
  console.log(`\ndroites : ${runs.length} (rectitude moyenne ${(runs.reduce((t, q) => t + q.droit, 0) / Math.max(1, runs.length)).toFixed(2)}) ; enceintes battues : ${bat.length} ; autres rondes : ${ronde.length}`);
  if (!runs.length) err('aucune droite');
  if (runs.some(q => q.droit < 0.75)) err('une droite tortueuse (rectitude < 0,75)');
  if (bat.some(q => q.cw < 0.5)) err('une enceinte battue hors du bois (couvert au centre < 0,5) : lapiner en plaine');
  // l'angle entre la droite d'arrivée et la droite de sortie d'une enceinte
  const ang = []; for (let i = 0; i < R.ph.length; i++) if (R.ph[i].k === 'BATTU') { const bef = R.ph.slice(0, i).reverse().find(q => /^DROIT/.test(q.k) && q.dur >= 15), aft = R.ph.slice(i + 1).find(q => /^DROIT/.test(q.k) && q.dur >= 15);
    if (bef && aft && bef.dir != null && aft.dir != null) { let d = Math.abs(aft.dir - bef.dir) * 180 / Math.PI; if (d > 180) d = 360 - d; ang.push(Math.round(d)); } }
  console.log(`virages à la sortie des enceintes : ${ang.join('°, ') || '—'}${ang.length ? '°' : ''}`);
  if (ang.some(d => d < 35)) err('il ressort de l\'enceinte dans la même direction');
  const bs = R.st || {}; console.log('ruses : ' + Object.entries(bs).filter(([k]) => /cerf|harde|parti|water|double|change|lapiner/.test(k)).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log(`fin : ${R.fin} à ${R.t} s, fond ${R.endu}`);
  if (errs.length) err('erreurs : ' + errs.slice(0, 3).join(' | '));
  console.log(ok ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1);
})();
