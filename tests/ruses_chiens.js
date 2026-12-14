// (v9.76) Les chiens devant les ruses du lièvre SUR SES FINS, selon leur Intelligence et leur Expérience (Ma meute, notées 1 à 5, toute la meute pareil).
//  TAPI : le lièvre forcé se tape (startTapiFin) à 35-70 m devant la meute, posée sur sa voie ; pendant 120 s on note s'il est relancé par la meute
//         (et quand) — ou coiffé au gîte (v9.77) —, s'il se laisse glisser (la meute partie : souvent le défaut final), combien de fois un chien lui passe dessus sans le démarrer.
//  DOUBLE : le lièvre forcé fait un double (startDouble), la meute à 110-160 m ; temps jusqu'à ce qu'un chien reprenne la voie au-delà du saut de côté
//         (dans les 120 s), et les surallées sur la double.
// Chaque essai recharge la carte avec la même graine pour toutes les notes ; la suite diverge vite (le hasard du jeu ne reste pas apparié), d'où le nombre d'essais.
// Usage : node tests/ruses_chiens.js [TAPI|DOUBLE] [essais=4] [notes=1,3,5]   NIVEAU=INTERMEDIAIRE (par défaut) ; SET=intel,exp (les qualités notées)
const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.env.FILE || 'simulateur_venerie_pro.html');
const mode = process.argv[2] || 'TAPI', N = +(process.argv[3] || 4), NOTES = (process.argv[4] || '1,3,5').split(','), NIVEAU = process.env.NIVEAU || 'INTERMEDIAIRE', SET = (process.env.SET || 'intel,exp').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const R = {};
  for (let k = 0; k < N; k++) {
    const seed = 3000 + k * 7919;
    for (const n of NOTES) {
      const p = await b.newPage({ viewport: { width: 640, height: 400 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.addInitScript(sd => { let a = sd >>> 0; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, seed);
      await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(200);
      await p.evaluate(([s, lv]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE', seed: s, animal: 'LIEVRE', level: lv, hareMount: 'CHEVAL', autostart: true })), [seed, NIVEAU]);
      await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
      await p.evaluate(() => { window.NO_FILM = true; startGame(); });
      await p.waitForFunction(() => state.gameStarted && pack.length && mainLog.length > 20, null, { timeout: 300000 }).catch(() => {});
      const out = await p.evaluate(([mode, n, SET]) => {
        state.isPaused = true; const ps = document.getElementById('pause-screen'); if (ps) ps.style.display = 'none';
        const v = (+n - 1) / 4; for (const h of pack) { for (const f of SET) h[f] = v; delete h.expK; }
        const far = () => { const a = animalGroup.position; for (let r = 400; r < 900; r += 50) for (let an = 0; an < 6.3; an += 0.5) { const x = a.x + Math.cos(an) * r, z = a.z + Math.sin(an) * r; if (!isBlocked(x, z)) { camera.position.x = x; camera.position.z = z; return; } } };
        let relT = null; { const f0 = launchAnimal; window.launchAnimal = launchAnimal = function (byPack) { if (relT == null && state.elapsed > (window._t0 || 1e9)) relT = { t: state.elapsed, byPack: !!byPack }; return f0.apply(this, arguments); }; }
        if (!state.hasLaunched) launchAnimal(false);
        for (let i = 0; i < 30 * 40; i++) simStep(1 / 30);   // 40 s d'avance
        state.enduAnim = 14; state.animalState = 'TIRED'; state.hc = null;   // forcé
        for (let i = 0; i < 30 * 6; i++) { simStep(1 / 30); if (state.animalState !== 'TIRED') state.animalState = 'TIRED'; state.enduAnim = 14; }
        const L = mainLog.length, D = mode === 'TAPI' ? 45 + Math.random() * 20 : 120 + Math.random() * 40; let k0 = L - 1, acc = 0;
        while (k0 > 1 && acc < D) { acc += Math.hypot(mainLog[k0].x - mainLog[k0 - 1].x, mainLog[k0].z - mainLog[k0 - 1].z); k0--; }
        for (const h of pack) { const q = mainLog[Math.max(0, k0 - Math.floor(Math.random() * 6))]; h.mesh.position.set(q.x + (Math.random() - 0.5) * 3, groundHeight(q.x, q.z), q.z + (Math.random() - 0.5) * 3); startVoie(h, Math.max(0, k0 - 3), null, false, true); h.atVue = false; }
        far(); const B0 = Object.assign({}, state.bstats || {}), d = kk => ((state.bstats || {})[kk] || 0) - (B0[kk] || 0);
        let ok = false; for (let i = 0; i < 30 * 10 && !ok; i++) { if (mode === 'TAPI') startTapiFin(); else startDouble(); ok = state.animalState === 'DOUBLE'; if (!ok) { simStep(1 / 30); state.enduAnim = Math.min(state.enduAnim, 14); } }
        if (!ok) return { skip: 'ruse non faite' };
        const t0 = window._t0 = state.elapsed; let idxLand = null, tRel = null, tHide = null;
        while (state.elapsed - t0 < 120 && !state.prise) {
          simStep(1 / 30); if (camera.position.distanceTo(animalGroup.position) < 150) far();
          if (state.animalState !== 'HIDE' && state.animalState !== 'DOUBLE' && state.enduAnim > 14) state.enduAnim = 14;
          if (mode === 'TAPI' && tHide == null && state.animalState === 'HIDE') tHide = state.elapsed - t0;
          if (mode === 'TAPI' && relT) break;
          if (mode === 'DOUBLE') { if (idxLand == null && !state.dbl && state.animalState !== 'DOUBLE') idxLand = mainLog.length;
            if (idxLand != null && pack.some(h => onTrueVoie(h) && h.idx >= idxLand + 2)) { tRel = state.elapsed - t0; break; } }
        }
        const r1 = x => x == null ? null : Math.round(x);
        return mode === 'TAPI' ? { chiens: pack.length, tapi: r1(tHide), relance: relT ? r1(relT.t - t0) : null, parMeute: relT ? relT.byPack : null, glisse: d('se-laisse-glisser'), passe: d('chien-lui-passe-dessus'), compris: d('chien-comprend:tapi'), coiffe: d('coiffé-au-gîte'), etat: state.prise ? 'PRIS' : state.animalState }
          : { chiens: pack.length, releve: r1(tRel), surallees: d('chien-suralle-double'), compris: d('chien-comprend:chemin'), etat: state.animalState };
      }, [mode, n, SET]);
      if (errs.length) out.erreurs = errs.slice(0, 3);
      console.log(`[${mode} essai ${k + 1} graine ${seed}] note ${n} :`, JSON.stringify(out));
      (R[n] = R[n] || []).push(out);
      await p.close();
    }
  }
  console.log('— résumé —');
  for (const n of NOTES) { const L = (R[n] || []).filter(o => !o.skip);
    if (mode === 'TAPI') { const rel = L.filter(o => o.relance != null && o.parMeute), med = a => a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)] : '—';
      console.log(`note ${n} : ${L.length} essais — relancé par la meute ${rel.length}/${L.length} (médiane ${med(rel.map(o => o.relance))} s après la ruse) ; se laisse glisser ${L.filter(o => o.glisse).length} ; un chien lui passe dessus sans le démarrer ${L.filter(o => o.passe).length} ; chiens qui serrent leurs ronds ${L.reduce((s, o) => s + o.compris, 0)} ; coiffé au gîte ${L.filter(o => o.coiffe).length}`); }
    else { const ok = L.filter(o => o.releve != null), med = a => a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)] : '—';
      console.log(`note ${n} : ${L.length} essais — voie reprise au-delà du saut ${ok.length}/${L.length} (médiane ${med(ok.map(o => o.releve))} s) ; surallées sur la double ${L.reduce((s, o) => s + o.surallees, 0)}`); }
  }
  await b.close();
})();
