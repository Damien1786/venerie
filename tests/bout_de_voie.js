// (v9.77) Ce que font les chiens au BOUT DE LA VOIE : à chaque défaut d'un chien (toDefaut), on suit sa course pendant 8 s.
//  - surallée : de combien il s'emporte au-delà du point où il a perdu la voie (dans le sens de la voie), et s'il revient ensuite sur ses pas (à moins de 5 m du point) ;
//  - planté : temps immobile (< 0,4 m/s) dans les 6 premières secondes ; au pas : temps à moins de 1,6 m/s (hors immobile) ;
//  - tourne sur place : temps passé à moins de 5 m du point, au pas, dans les 6 premières secondes ;
//  - entassement : 5 s après le début d'un défaut collectif (au moins 4 chiens en défaut), distance médiane de chaque chien en défaut à son plus proche voisin en défaut.
// Les traces de 15 défauts par partie (pris à intervalles réguliers) sont écrites dans captures/bout_de_voie_traces_<fichier>.json (pour un dessin).
//  - bloqués au bout de la voie : chiens « en voie » sur l'un des deux derniers points, à moins de 1 m/s (le lièvre remis ou tapi tout près).
// LANCER=1 : le lièvre n'est pas lancé d'office ; la meute est posée sur la voie de la nuit à 70 m du bout (le gîte), et la chasse suit.
// Usage : node tests/bout_de_voie.js [parties=2] [minutes=12] [fichier]   NIVEAU=INTERMEDIAIRE  LANCER=1
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const N = +(process.argv[2] || 2), MIN = +(process.argv[3] || 12), FILE = process.argv[4] || 'simulateur_venerie_pro.html', NIVEAU = process.env.NIVEAU || 'INTERMEDIAIRE', LANCER = !!process.env.LANCER;
const JEU = 'file://' + path.resolve(__dirname, '..') + '/' + FILE;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ALL = [], CLUMP = [], TR = [], STK = [];
  for (let k = 0; k < N; k++) {
    const seed = 4100 + k * 7919;
    const p = await b.newPage({ viewport: { width: 640, height: 400 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(sd => { let a = sd >>> 0; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, seed);
    await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(200);
    await p.evaluate(([s, lv]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE', seed: s, animal: 'LIEVRE', level: lv, hareMount: 'CHEVAL', autostart: true })), [seed, NIVEAU]);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
    await p.evaluate(() => { window.NO_FILM = true; window.NO_PRISE = true; startGame(); });
    await p.waitForFunction(() => state.gameStarted && pack.length && mainLog.length > 20, null, { timeout: 300000 }).catch(() => {});
    const out = await p.evaluate(async ([MIN, LANCER]) => {
      state.isPaused = true; const ps = document.getElementById('pause-screen'); if (ps) ps.style.display = 'none';
      const EV = [], CL = [], live = new Map(); let lastClump = -99; const ST = { t: 0, ep: [], cur: 0, n3: 0 };
      const BY = {}; const f0 = toDefaut; window.toDefaut = toDefaut = function (h) {
        if (h.mode === 'VOIE' && state.hasLaunched) { const k = state.animalState + (animalGroup.position.distanceTo(h.mesh.position) < 25 ? '<25m' : ''); BY[k] = (BY[k] || 0) + 1; }
        const lg = houndLog(h), i = h.idx, pt = lg[i], p0 = lg[Math.max(0, i - 12)] || pt;
        const was = h.mode;
        f0.apply(this, arguments);
        if (!pt || was !== 'VOIE' || !state.hasLaunched || live.has(h)) return;
        let fx = pt.x - p0.x, fz = pt.z - p0.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
        live.set(h, { t0: state.elapsed, x: pt.x, z: pt.z, fx, fz, tr: [], name: h.name });
      };
      if (!LANCER) { if (!state.hasLaunched) launchAnimal(false); }
      else if (!state.hasLaunched) {   // LANCER=1 : la meute posée sur la voie de la nuit, à 70 m du bout : le rapprocher, le bout de la voie au gîte, le lancer
        const L = mainLog.length; let k0 = L - 1; while (k0 > 0 && Math.hypot(mainLog[k0].x - mainLog[L - 1].x, mainLog[k0].z - mainLog[L - 1].z) < 70) k0--;
        for (const h of pack) { const q = mainLog[Math.max(0, k0 - Math.floor(Math.random() * 6))]; h.mesh.position.set(q.x + (Math.random() - 0.5) * 3, groundHeight(q.x, q.z), q.z + (Math.random() - 0.5) * 3); startVoie(h, Math.max(0, k0 - 3), null, false, true); }
        const a = animalGroup.position; for (let r = 400; r < 900; r += 50) { let ok = false; for (let an = 0; an < 6.3 && !ok; an += 0.5) { const x = a.x + Math.cos(an) * r, z = a.z + Math.sin(an) * r; if (!isBlocked(x, z)) { camera.position.x = x; camera.position.z = z; ok = true; } } if (ok) break; }
      }
      const T = MIN * 60; let last = 0;
      for (let s = 0; s < T * 30 && !state.prise && !state.gameOver; s++) {
        simStep(1 / 30);
        if (s % 3) continue;
        { // bloqués au bout de la voie : en voie, sur l'un des deux derniers points, à moins de 1 m/s
          const stk = pack.filter(h => onTrueVoie(h) && h.idx >= mainLog.length - 2 && (h.speedNow || 0) < 1);
          ST.t += stk.length * 0.1; if (stk.length >= 3) ST.n3 += 0.1;
          if (stk.length) { if (!ST.cur) ST.info = { st: state.animalState, d: +stk[0].mesh.position.distanceTo(animalGroup.position).toFixed(1), v: +(state.animSpeed || 0).toFixed(1), x: animalGroup.position.x, z: animalGroup.position.z }; ST.cur += 0.1; }
          else if (ST.cur > 0) { const I = ST.info; ST.ep.push([+ST.cur.toFixed(1), I.st + ' à ' + I.d + ' m, v=' + I.v + ', bougé ' + Math.hypot(animalGroup.position.x - I.x, animalGroup.position.z - I.z).toFixed(0) + ' m']); ST.cur = 0; } }
        for (const [h, e] of live) {
          const hp = h.mesh.position, t = state.elapsed - e.t0;
          e.tr.push([+t.toFixed(2), +(hp.x - e.x).toFixed(2), +(hp.z - e.z).toFixed(2), +(h.speedNow || 0).toFixed(2), h.mode[0] + (h.surall ? 's' : h.percer ? 'p' : '')]);
          if (t > 8) { live.delete(h); EV.push(e); }
        }
        const inD = pack.filter(h => h.mode === 'DEFAUT');
        if (inD.length >= 4 && state.elapsed - lastClump > 20) { lastClump = state.elapsed; const t1 = state.elapsed;
          // 5 s plus tard : distance de chaque chien en défaut à son plus proche voisin
          CL.push({ at: t1, pending: true }); }
        for (const c of CL) if (c.pending && state.elapsed - c.at >= 5) { c.pending = false;
          const D = pack.filter(h => h.mode === 'DEFAUT'); c.n = D.length;
          c.nn = D.map(h => Math.min(...D.filter(o => o !== h).map(o => o.mesh.position.distanceTo(h.mesh.position)))).filter(isFinite).sort((a, b) => a - b);
          c.med = c.nn.length ? c.nn[Math.floor(c.nn.length / 2)] : null; c.lt2 = c.nn.filter(x => x < 2).length; delete c.nn; }
      }
      return { EV, ST, BY, CL: CL.filter(c => !c.pending && c.n >= 3), fin: Math.round(state.elapsed) };
    }, [MIN, LANCER]);
    const ev = out.EV.map(e => {
      let fwd = 0, back = false, still = 0, slow = 0, spin = 0, whirl = 0, maxFwdT = 0, halt = false;
      for (let j = 1; j < e.tr.length; j++) { const [t, x, z, v] = e.tr[j], dt = t - e.tr[j - 1][0]; const f = x * e.fx + z * e.fz, d = Math.hypot(x, z);
        if (t <= 4 && f > fwd) { fwd = f; maxFwdT = t; }
        if (t <= 5 && fwd >= 2.5 && v < 0.4) halt = true;
        if (fwd > 6 && t > maxFwdT && d < 5) back = true;
        if (t <= 6) { if (v < 0.4) still += dt; else if (v < 1.6) slow += dt; if (d < 5 && v < 1.6) spin += dt; }
        if (t >= 1 && t <= 7 && d < 6 && v >= 1.6) whirl += dt; }
      return { fwd, back, halt, still, slow, spin, whirl, tr: e.tr, fx: e.fx, fz: e.fz };
    });
    ALL.push(...ev); CLUMP.push(...out.CL); STK.push(out.ST);
    { const st = Math.max(1, Math.floor(ev.length / 15)); TR.push(...ev.filter((e, i) => i % st === 0).slice(0, 15).map(e => ({ fx: e.fx, fz: e.fz, tr: e.tr }))); }   // réparties sur toute la partie
    console.log(`[partie ${k + 1} graine ${seed}] ${out.fin} s, ${ev.length} défauts suivis ${JSON.stringify(out.BY)}, ${out.CL.length} défauts collectifs${errs.length ? ' ERREURS ' + errs.slice(0, 2).join(' | ') : ''}`);
    await p.close();
  }
  await b.close();
  const med = a => a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)] : NaN, pc = (a, f) => Math.round(100 * a.filter(f).length / Math.max(1, a.length));
  console.log('— résumé —', FILE, NIVEAU, LANCER ? '(depuis le rapprocher)' : '');
  console.log(`défauts suivis : ${ALL.length}`);
  console.log(`surallée (m au-delà du point, 4 premières s) : médiane ${med(ALL.map(e => e.fwd)).toFixed(1)} ; ≥ 3 m : ${pc(ALL, e => e.fwd >= 3)} % ; ≥ 10 m : ${pc(ALL, e => e.fwd >= 10)} % ; ≥ 25 m : ${pc(ALL, e => e.fwd >= 25)} %`);
  console.log(`revient sur ses pas (après ≥ 6 m) : ${pc(ALL.filter(e => e.fwd > 6), e => e.back)} % des surallées ; s'arrête un instant au bout (après ≥ 2,5 m) : ${pc(ALL.filter(e => e.fwd >= 2.5), e => e.halt)} %`);
  console.log(`planté (6 premières s) : médiane ${med(ALL.map(e => e.still)).toFixed(1)} s ; au pas : ${med(ALL.map(e => e.slow)).toFixed(1)} s ; tourne au pas à moins de 5 m du point : ${med(ALL.map(e => e.spin)).toFixed(1)} s (≥ 3 s : ${pc(ALL, e => e.spin >= 3)} %)`);
  console.log(`tourne vite en petits ronds (à moins de 6 m du point, de 1 à 7 s, ≥ 1,6 m/s) : médiane ${med(ALL.map(e => e.whirl)).toFixed(1)} s ; ≥ 3 s : ${pc(ALL, e => e.whirl >= 3)} %`);
  console.log(`entassement 5 s après un défaut collectif : ${CLUMP.length} cas, plus proche voisin médian ${med(CLUMP.map(c => c.med)).toFixed(1)} m ; chiens à moins de 2 m d'un autre : ${CLUMP.reduce((s, c) => s + c.lt2, 0)} sur ${CLUMP.reduce((s, c) => s + c.n, 0)}`);
  { const ep = STK.flatMap(x => x.ep), long = ep.filter(e => e[0] >= 2);
    console.log(`bloqués au bout de la voie (en voie, au dernier point, < 1 m/s) : ${STK.reduce((s, x) => s + x.t, 0).toFixed(0)} chien·s ; 3 chiens ou plus à la fois : ${STK.reduce((s, x) => s + x.n3, 0).toFixed(0)} s ; épisodes ≥ 2 s : ${long.length}`); for (const e of long) console.log(`   ${e[0]} s — lièvre ${e[1]}`); }
  try { fs.mkdirSync(path.resolve(__dirname, '..', 'captures'), { recursive: true }); fs.writeFileSync(path.resolve(__dirname, '..', 'captures', 'bout_de_voie_traces_' + path.basename(FILE, '.html') + '.json'), JSON.stringify(TR)); } catch (e) {}
})();
