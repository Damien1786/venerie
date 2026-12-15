// (v9.79) LA QUÊTE À CHEVAL, au lièvre : on ne découple plus sur la voie de la nuit ; les chiens quêtent autour du piqueux, à lui de les mener au gagnage.
//  Pour chaque essai (une carte neuve) :
//   0) la géométrie : distance du rendez-vous au gagnage, au gîte, au point de voie de la nuit le plus proche ; le sol du gagnage ;
//   A) le piqueux ne bouge pas pendant 90 s : aucun chien ne doit prendre la voie de la nuit ; où sont les chiens autour de lui (médiane, 9e décile, plus loin) ;
//   B) il mène la meute au gagnage, au trot : où sont les chiens autour de lui pendant le trajet, en combien de temps un premier chien prend la voie,
//      puis il suit les chiens : en combien de temps le lièvre est lancé (10 min au plus).
//  Trace (captures/quete_cheval_trace.json) : le trajet du piqueux, les chiens toutes les 2 s, la voie de la nuit — pour l'aperçu.
// Usage : node tests/quete_cheval.js [essais=3] [NIVEAU=INTERMEDIAIRE] [carte=PLAINE]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.env.FILE || 'simulateur_venerie_pro.html'), CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const N = +(process.argv[2] || 3), NIVEAU = process.argv[3] || 'INTERMEDIAIRE', CARTE = process.argv[4] || 'PLAINE';
fs.mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const all = [];
  for (let k = +(process.env.K0 || 0); k < N + +(process.env.K0 || 0); k++) {
    const p = await b.newPage({ viewport: { width: 640, height: 400 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(200);
    await p.evaluate(([lv, mp, sd]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: mp, seed: sd, animal: 'LIEVRE', level: lv, hareMount: 'CHEVAL', autostart: true })), [NIVEAU, CARTE, 5100 + k * 7919 + (+process.env.SEED || 0)]);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
    await p.evaluate(() => { window.NO_FILM = true; startGame(); });
    await p.waitForFunction(() => state.gameStarted && pack.length && mainLog.length > 20, null, { timeout: 300000 }).catch(() => {});
    const out = await p.evaluate(() => {
      state.isPaused = true; const ps = document.getElementById('pause-screen'); if (ps) ps.style.display = 'none';
      const Q = state.quete; if (!Q) return { skip: 'pas de quête (pas de gagnage trouvé, ou autre mode)' };
      const c = camera.position, a = animalGroup.position, P0 = { x: c.x, z: c.z }, r1 = v => Math.round(v);
      let dTrail = 1e9; for (const q of mainLog) if (q.night) dTrail = Math.min(dTrail, Math.hypot(q.x - P0.x, q.z - P0.z));
      const geo = { gagnage: r1(Math.hypot(Q.x - P0.x, Q.z - P0.z)), gite: r1(Math.hypot(a.x - P0.x, a.z - P0.z)), voie: r1(dTrail), sol: Q.key, temps: state.weather && state.weather.key, gagQ: (L => L.length ? +(L.filter(m => trailQuality(m) > CONFIG.houndMinQuality).length / L.length).toFixed(2) : 0)(mainLog.filter(m => m.gag)), retQ: (L => L.length ? +(L.filter(m => trailQuality(m) > CONFIG.houndMinQuality).length / L.length).toFixed(2) : 0)(mainLog.filter(m => m.ret)), retiree: r1(Math.hypot(a.x - Q.x, a.z - Q.z)), monte: isMounted() };
      const face = (x, z) => { camera.rotation.y = Math.atan2(-(x - c.x), -(z - c.z)); };
      const act = () => pack.filter(h => !['REPOS', 'TENU', 'CAMION', 'BOTTE'].includes(h.mode));
      const dist = () => act().map(h => Math.hypot(h.mesh.position.x - c.x, h.mesh.position.z - c.z)).sort((x, y) => x - y);
      const q = (S, f) => S.length ? S[Math.min(S.length - 1, Math.floor(f * S.length))] : 0;
      const stat = L => { const S = L.slice().sort((x, y) => x - y); return { med: r1(q(S, 0.5)), d9: r1(q(S, 0.9)), max: r1(S[S.length - 1] || 0) }; };
      const tr = { P0, Q: { x: Q.x, z: Q.z }, G: { x: a.x, z: a.z }, night: mainLog.filter(m => m.night).map(m => [r1(m.x), r1(m.z), m.gag ? 1 : m.ret ? 2 : 0]), rider: [], dogs: [] };
      const snap = t => { tr.rider.push([+t.toFixed(0), r1(c.x), r1(c.z)]); tr.dogs.push(act().map(h => [r1(h.mesh.position.x), r1(h.mesh.position.z), h.mode === 'VOIE' && !h.prey ? 1 : 0])); };
      // A) immobile
      let A = [], onA = 0, t = 0, n = 0;
      for (; t < 90; t += 1 / 30, n++) { for (const kk of ['w', 's', 'a', 'd', 'shift']) keys[kk] = false; simStep(1 / 30); if (n % 30 === 0) A.push(...dist()); if (n % 60 === 0) snap(t); if (pack.some(h => onTrueVoie(h))) onA++; }
      const resA = Object.assign(stat(A), { voie: onA > 0, lance: state.hasLaunched });
      // B) au gagnage, au trot ; puis derrière les chiens
      const suivi = []; let maxI = -1, tV = 0, cast = false, casts = 0; let B = [], tVoie = null, tLance = null, tArr = null, lastV = null; const t0 = t;
      for (; t - t0 < 600 && !state.hasLaunched; t += 1 / 30, n++) {
        for (const kk of ['w', 's', 'a', 'd', 'shift']) keys[kk] = false;
        const onV = pack.filter(h => h.mode === 'VOIE' && !h.prey); let tx, tz;
        if (onV.length) { tx = onV.reduce((s, h) => s + h.mesh.position.x, 0) / onV.length; tz = onV.reduce((s, h) => s + h.mesh.position.z, 0) / onV.length; lastV = { x: tx, z: tz }; if (tVoie == null) tVoie = t - t0; }
        // la voie perdue depuis plus de 8 s : le piqueux porte ses chiens en avant, une cinquantaine de mètres plus loin dans le sens de la voie
        const iV = pack.filter(h => onTrueVoie(h)).map(h => h.idx); if (iV.length) { maxI = Math.max(maxI, ...iV); tV = t; }
        if (onV.length) { }
        else if (lastV && t - tV > 8 && maxI > 0) { const m = mainLog[Math.min(maxI + 25, (state.nightLen || mainLog.length) - 1)]; tx = m.x; tz = m.z; if (!cast) { cast = true; casts++; } }
        else if (lastV) { tx = lastV.x; tz = lastV.z; } else { tx = Q.x; tz = Q.z; }
        if (onV.length) cast = false;
        const d = Math.hypot(tx - c.x, tz - c.z); face(tx, tz); keys.w = d > (cast ? 6 : onV.length || lastV ? 25 : 6); activeBody().effort = 62;
        if (tArr == null && d < 40) tArr = t - t0;
        simStep(1 / 30);
        if (n % 30 === 0 && tVoie == null) B.push(...dist()); if (n % 60 === 0) snap(t);
        if (tVoie != null && n % 450 === 0) { const V = pack.filter(h => onTrueVoie(h)), mi = V.length ? Math.max(...V.map(h => h.idx)) : -1, md = {}; for (const h of act()) md[h.mode] = (md[h.mode] || 0) + 1;
          suivi.push(`${r1(t - t0)}s voie:${V.length} idx:${mi}/${state.nightLen} (gagnage ${mainLog.findIndex(m => m.gag)}-${state.nightRetIdx}) meute→gîte ${r1(Math.min(...act().map(h => h.mesh.position.distanceTo(a))))} m ${JSON.stringify(md).replace(/"/g, '')}`); }
      }
      if (state.hasLaunched) tLance = t - t0;
      // s'il n'est jamais arrivé : où il est resté, et ce qu'il y avait sur la ligne droite du rendez-vous au gagnage
      let bloque = null; if (tArr == null && tVoie == null) { const L = []; const D = Math.hypot(Q.x - P0.x, Q.z - P0.z);
        for (let s = 0; s <= D; s += 6) { const nm = getTerrainData(P0.x + (Q.x - P0.x) * s / D, P0.z + (Q.z - P0.z) * s / D).name; if (!L.length || L[L.length - 1][0] !== nm) L.push([nm, 6]); else L[L.length - 1][1] += 6; }
        bloque = `resté à ${r1(Math.hypot(Q.x - c.x, Q.z - c.z))} m du gagnage, sur ${getTerrainData(c.x, c.z).name}, à ${r1(Math.hypot(c.x - P0.x, c.z - P0.z))} m du rendez-vous ; sur la ligne : ` + L.map(e => e[0] + ' ' + e[1] + ' m').join(' › '); }
      const bs = state.bstats || {};
      return { geo, A: resA, B: Object.assign(stat(B), { arrive: tArr == null ? null : r1(tArr), voie: tVoie == null ? null : r1(tVoie), lance: tLance == null ? null : r1(tLance), aide: bs['quête:aide'] || 0, casts, parti: (document.getElementById('fanfare-banner') || {}).textContent || '', derobe: bs['dérobé-avant-la-meute'] || 0, evente: bs['chien-évente'] || 0, bs: Object.keys(bs).filter(k => /lanc|évent|dérob|gagnage|quête/.test(k)).map(k => k + ':' + bs[k]).join(' '), vitesse: +(state.playerSpeed || 0).toFixed(1) }), tr, suivi, bloque };
    });
    if (out.bloque) console.log('   BLOQUÉ : ' + out.bloque);
    if (process.env.SUIVI && out.suivi) console.log('   SUIVI ' + out.suivi.join('\n         '));
    if (out.skip) console.log(`essai ${k + 1} : ${out.skip}`);
    else { const { geo: g, A, B } = out;
      console.log(`essai ${k + 1} (${NIVEAU}, ${CARTE}) : gagnage à ${g.gagnage} m (${g.sol}), voie de la nuit au plus près à ${g.voie} m, gîte à ${g.gite} m, retirée ${g.retiree} m${g.monte ? '' : ' — À PIED'} ; temps ${g.temps} ; points de voie sensibles aux chiens : gagnage ${Math.round(g.gagQ * 100)} %, retirée ${Math.round(g.retQ * 100)} %`);
      console.log(`   immobile 90 s : chiens à ${A.med} m (médiane), ${A.d9} m (9e décile), ${A.max} m (le plus loin) ; voie prise : ${A.voie ? 'OUI' : 'non'}${A.lance ? ' ; LANCÉ' : ''}`);
      console.log(`   mené au gagnage : chiens à ${B.med} m (médiane), ${B.d9} m (9e décile), ${B.max} m ; à 40 m du gagnage en ${B.arrive ?? '-'} s ; voie prise à ${B.voie ?? '-'} s ; lancé à ${B.lance ?? '-'} s ; aides ${B.aide} ; chiens portés en avant ${B.casts} fois${/de lui-même/.test(B.parti) && !B.derobe ? ' ; PARTI DE LUI-MÊME' : ''}${B.derobe ? ' ; il s\'est dérobé avant la meute' : ''} [${B.bs}]`);
      all.push(out); if (k === 0 || process.env.TRACE == k) fs.writeFileSync(CAPT + 'quete_cheval_trace.json', JSON.stringify(out.tr)); }
    if (errs.length) console.log('   ERREURS', errs.slice(0, 3));
    await p.close();
  }
  const ok = all.filter(o => !o.skip);
  if (ok.length) console.log(`BILAN ${NIVEAU} : ${ok.length} essais — voie prise sans bouger ${ok.filter(o => o.A.voie).length} ; voie prise en menant ${ok.filter(o => o.B.voie != null).length} ; lancé ${ok.filter(o => o.B.lance != null).length} ; gagnage à ${ok.map(o => o.geo.gagnage).join(', ')} m ; voie au plus près à ${ok.map(o => o.geo.voie).join(', ')} m`);
  await b.close();
})();
