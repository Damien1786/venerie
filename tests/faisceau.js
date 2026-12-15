// (v9.80) node tests/faisceau.js ANIMAL GRAINE [NOF] (env. MAP, LEVEL) : la voie de la nuit, son gagnage lu dans le pays, le faisceau d'indices de la nuit.
// Sortie : la longueur de la voie, le sol du gagnage (pays : choisi dans le pays), la part de la retirée à couvert, les indices posés par sorte (G: au gagnage, R: sur la retirée),
// leur écart à la voie, le texte de la loupe ; puis, sur le même pays, la même brisée et la même remise, six voies avec et six sans (NO_FAISCEAU).
const { chromium } = require('playwright'); const path = require('path');
const AN = process.argv[2] || 'CERF', SEED = +(process.argv[3] || 4242), NOF = process.argv[4] === 'NOF', LV = process.env.LEVEL || 'DEBUTANT';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/faisceau/i.test(m.text())) console.log('LOG', m.text().slice(0, 300)); });
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html')); await p.waitForTimeout(300);
  await p.evaluate(([a, sd, lv, m]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: m || pickMapFor(a), seed: sd, animal: a, level: lv, autostart: true })), [AN, SEED, LV, process.env.MAP || null]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
  await p.evaluate(nof => { window.NO_FILM = true; if (nof) window.NO_FAISCEAU = true; window.NO_BOIS = true; startGame(); }, NOF); await p.waitForFunction(() => state.gameStarted && !state.phase, null, { timeout: 200000 }).catch(() => console.log('phase', 'pas démarré'));
  await p.waitForTimeout(5000);
  console.log(AN, SEED, NOF ? 'SANS' : 'AVEC', await p.evaluate(() => { const T = state.nightTrail || [], G = state.nightGag, R = T.filter(q => q.r), cov = q => { const t = getTerrainData(q.x, q.z); return woodDensity(q.x, q.z) > 0.3 || t.key === 'HAIE' || (t.cover || 0) > 0.3; };
    const F = IND.dyn.filter(s => s.nuit), dmin = s => Math.min(...T.map(q => Math.hypot(q.x - s.x, q.z - s.z)));
    const by = {}; for (const s of F) { const k = s.fz + ':' + s.kind; by[k] = (by[k] || 0) + 1; }
    return JSON.stringify({ map: MAP.key || MAP.name, phase: state.phase, n: T.length, lenM: T.length * 2, gag: G && { key: G.key, pays: G.pays, r: Math.round(G.r) }, retN: R.length, retCouvert: R.length ? +(R.filter(cov).length / R.length).toFixed(2) : null, retGoudron: R.filter(q => getTerrainData(q.x, q.z) === T_.GOUDRON).length, retEau: R.filter(q => getTerrainData(q.x, q.z).water).length,
      fais: state.faisceauN, by, ecartMax: F.length ? +Math.max(...F.map(dmin)).toFixed(1) : null, sansObj: F.filter(s => !IND_CROTTE.has(s.kind) && !s.obj).length, dynTot: IND.dyn.length,
      txt: F[0] ? indNuitTxt(F[0], 'DEBUTANT').replace(/<[^>]+>/g, '').slice(0, 160) : null, txtR: (F.find(s => s.fz === 'R') ? indNuitTxt(F.find(s => s.fz === 'R'), 'DEBUTANT').replace(/<[^>]+>/g, '').slice(0, 160) : null), cls: F.slice(0, 3).map(s => indAgeCls(s) + ':' + indStage(s)) }); }));
  // sur le même pays, la même brisée et la même remise : six voies de la nuit avec, six sans
  console.log('  comparaison', await p.evaluate(() => { const a = animalGroup.position, from = state.nightFrom, out = {}; if (!from) return 'pas de brisée';
    const cov = q => { const t = getTerrainData(q.x, q.z); return woodDensity(q.x, q.z) > 0.3 || t.key === 'HAIE' || (t.cover || 0) > 0.3; };
    for (const nof of [false, true]) { window.NO_FAISCEAU = nof; const L = [], C = [], K = {}; let pays = 0, gou = 0, eau = 0;
      for (let i = 0; i < 6; i++) { layNightTrail(from, a.x, a.z); const T = state.nightTrail, R = T.filter(q => q.r), G = state.nightGag; L.push(T.length * 2); if (R.length) C.push(R.filter(cov).length / R.length);
        if (G) { K[G.key] = (K[G.key] || 0) + 1; if (G.pays) pays++; } gou += R.filter(q => getTerrainData(q.x, q.z) === T_.GOUDRON).length; eau += T.filter(q => getTerrainData(q.x, q.z).water).length; }
      out[nof ? 'sans' : 'avec'] = { lenMoy: Math.round(L.reduce((x, y) => x + y, 0) / 6), retCouvert: C.length ? +(C.reduce((x, y) => x + y, 0) / C.length).toFixed(2) : null, gag: K, pays, goudron: gou, eau }; }
    window.NO_FAISCEAU = false; return JSON.stringify({ D: Math.round(Math.hypot(a.x - from.x, a.z - from.z)), ...out }); }));
  console.log('ERR', errs.slice(0, 3)); await b.close(); })();
