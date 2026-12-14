// (v9.73) Les trois qualités de « Ma meute » notées de 1 à 5 : Lancer, Côtés, Routes — mesurées à part, toutes choses égales.
//  LANCER : la meute est posée sur la voie de la nuit, à une centaine de mètres du gîte (le lièvre n'est pas lancé, le piqueux loin) ;
//           on chronomètre jusqu'au lancer et on note qui l'a lancé (la meute, ou le lièvre parti de lui-même à 240 s).
//  CÔTÉS + ROUTES : le lièvre est lancé, la meute posée sur sa voie de fuite ; on compte pendant 4 min les crochets coupés, les surallées,
//           et sur les chemins et le goudron le temps de voie tenue et les défauts.
// Chaque essai recharge la carte avec la même graine pour toutes les notes (comparaison appariée).
// Usage : node tests/qualites_meute.js [LANCER|COURSE] [essais=3] [notes=1,3,5,-]   (« - » : chiens non notés)
//  CHIENS=6 : petite meute (on ne garde que les 6 premiers chiens) ; FROID=0.75 : voie de la nuit plus froide (sa force × 0,75)
//  (v9.75) METEO=COUVERT|SEC|BISE|VENT|BRUINE… : le temps du jour imposé ; RECUL=300 : la meute posée à 300 m du bout de la voie (avant le gagnage) au lieu de 70
//  (v9.76) SET=intel,exp : les qualités que la note donne aux chiens (par défaut route,cote,lance) ; mode QUETE : la meute découplée au rendez-vous, en quête,
//           sans être posée sur la voie (on chronomètre jusqu'au lancer : le chien intelligent lit le pays) ; en COURSE, la part du temps passée en défaut
const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.env.FILE || 'simulateur_venerie_pro.html');
const SET = (process.env.SET || 'route,cote,lance').split(','), CHIENS = +(process.env.CHIENS || 0), FROID = +(process.env.FROID || 1), DIAG = !!process.env.DIAG, METEO = process.env.METEO || '', RECUL = +(process.env.RECUL || 70);
const mode = process.argv[2] || 'LANCER', N = +(process.argv[3] || 3), NOTES = (process.argv[4] || '1,3,5,-').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const R = {};
  const ESSAI = +(process.env.ESSAI || 0);   // ESSAI=9 : ne jouer que le 9e essai (même graine)
  for (let k = ESSAI ? ESSAI - 1 : 0; k < (ESSAI || N); k++) {
    const seed = 1000 + k * 7919;
    for (const n of NOTES) {
      const p = await b.newPage({ viewport: { width: 640, height: 400 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
      // le hasard du jeu fixé par essai : la même carte, la même voie de la nuit, le même lièvre pour chaque note
      await p.addInitScript(sd => { let a = sd >>> 0; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, seed);
      await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(200);
      await p.evaluate(([s]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE', seed: s, animal: 'LIEVRE', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })), [seed]);
      await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
      await p.evaluate(() => { window.NO_FILM = true; startGame(); });
      await p.waitForFunction(() => state.gameStarted && pack.length && mainLog.length > 20, null, { timeout: 300000 }).catch(() => {});
      const out = await p.evaluate(([mode, n, CHIENS, FROID, DIAG, METEO, RECUL, SET]) => {
        if (METEO) { const w = WX_ALL.find(o => o.key === METEO); if (w) { state.weatherBase = w; state.weather = Object.assign({}, w); state.wx = null; } }
        if (CHIENS > 0) for (const h of pack.splice(CHIENS)) { if (h.mesh && h.mesh.parent) h.mesh.parent.remove(h.mesh); }   // petite meute
        if (FROID !== 1) for (let i = 0; i < mainLog.length; i++) if (mainLog[i].night) mainLog[i].factor *= FROID;   // voie froide
        state.isPaused = true; const ps = document.getElementById('pause-screen'); if (ps) ps.style.display = 'none';
        const v = n === '-' ? null : (+n - 1) / 4; const B0 = Object.assign({}, state.bstats || {});
        const far = () => { const a = animalGroup.position; for (let r = 400; r < 900; r += 50) for (let an = 0; an < 6.3; an += 0.5) { const x = a.x + Math.cos(an) * r, z = a.z + Math.sin(an) * r; if (!isBlocked(x, z)) { camera.position.x = x; camera.position.z = z; return; } } };
        const place = (log, k0) => { for (const h of pack) { const q = log[Math.max(0, k0 - Math.floor(Math.random() * 6))];
            h.mesh.position.set(q.x + (Math.random() - 0.5) * 3, groundHeight(q.x, q.z), q.z + (Math.random() - 0.5) * 3);
            if (v != null) for (const f of SET) h[f] = v; else for (const f of SET) delete h[f]; delete h.flankK; delete h.expK;
            startVoie(h, Math.max(0, k0 - 3), null, false, true); } };
        let who = null; { const f0 = launchAnimal; window.launchAnimal = launchAnimal = function (byPack, der) { if (!who) who = { byPack: !!byPack, der: !!der, t: state.elapsed }; return f0.apply(this, arguments); }; }
        const acc = {}; const tick = (k, dt) => { acc[k] = (acc[k] || 0) + dt; };
        // sur un chemin ou le goudron : le temps de voie, et les pertes de voie parce qu'elle s'efface (le chien la sentait de moins en moins depuis une demi-seconde)
        { const f0 = updateHoundVoie; window.updateHoundVoie = updateHoundVoie = (h, dt) => { const pt = houndLog(h)[h.idx], lt = h.loseTimer || 0, on = pt && !h.prey && h.dir > 0, r = on ? ptRoad(pt) : 0;
            if (on) { tick('voie', dt); if (r) tick(r === 2 ? 'goudron' : 'chemin', dt); }
            const out = f0(h, dt); if (on && h.mode === 'DEFAUT' && lt > 0.5) { const k = r === 2 ? 'perdGoudron' : r === 1 ? 'perdChemin' : 'perd'; acc[k] = (acc[k] || 0) + 1; } return out; }; }
        // la surallée : combien de mètres au-delà du crochet
        { const f0 = toDefaut; window.toDefaut = toDefaut = h => { const out = f0(h); if (h.surall) { acc.surN = (acc.surN || 0) + 1; acc.surL = (acc.surL || 0) + h.surall.len; } return out; }; }
        const t0 = state.elapsed;
        if (mode === 'LANCER' || mode === 'QUETE') {
          if (state.hasLaunched) return { skip: 'déjà lancé' };
          const L = mainLog.length; let k0 = L - 1; while (k0 > 0 && Math.hypot(mainLog[k0].x - mainLog[L - 1].x, mainLog[k0].z - mainLog[L - 1].z) < RECUL) k0--;   // à 70 m (RECUL) du bout de la voie
          if (mode === 'QUETE') { for (const h of pack) { if (v != null) for (const f of SET) h[f] = v; else for (const f of SET) delete h[f]; delete h.expK; } }   // (v9.76) en quête, au rendez-vous
          else { place(mainLog, k0); far(); }
          const dEnd = Math.hypot(mainLog[L - 1].x - mainLog[k0].x, mainLog[L - 1].z - mainLog[k0].z);
          let tB = null;   // le premier chien arrivé au bout de la voie (ses 40 derniers points) : le temps d'avant, c'est le rapprocher ; après, le lancer
          const diag = []; let nx = 0;   // DIAG=1 : toutes les 3 s, ce que fait chaque chien (mode, phase des ronds, points de voie avant le bout, distance au lièvre)
          while (!state.hasLaunched && state.elapsed - t0 < 230) { simStep(1 / 30); if (tB == null && pack.some(h => !h.prey && h.idx >= L - 40)) tB = state.elapsed;
            if (DIAG && state.elapsed - t0 >= nx) { nx += 3; const a = animalGroup.position; diag.push(Math.round(state.elapsed - t0) + 's [' + getTerrainData(animalGroup.position.x, animalGroup.position.z).key + (state.inCover > 0.5 ? ' couvert' : '') + '] ' + pack.map(h => h.mode.slice(0, 4) + (h.ev ? ':EV' : h.tg ? ':tg' : h.rb ? ':' + h.rb.ph.slice(0, 2) + h.rb.n : h.percer ? ':pe' : h.surall ? ':su' : h.plante > 0 ? ':pl' : '') + '/' + (L - 1 - h.idx) + '/' + Math.round(h.mesh.position.distanceTo(a))).join(' ')); } }
          const B = state.bstats || {}, d = k => (B[k] || 0) - (B0[k] || 0);
          return { chiens: pack.length, t: who ? +(who.t - t0).toFixed(0) : null, par: who ? (who.byPack ? 'meute' : who.der ? 'dérobé/seul' : 'piqueux') : 'non lancé', dEnd: Math.round(dEnd),
                   rappr: tB == null ? null : Math.round(tB - t0), auBout: tB == null || !who ? null : Math.round(who.t - tB),
                   ronds: d('chien-rond-barre'), retours: d('chien-retour-au-lancer'), bonds: d('chien-relève-les-bonds'), ev: d('chien-évente'), evRecri: d('chien-évente-récri'), evPerd: d('chien-perd-l-odeur'), tourGag: d('chien-tour-du-gagnage'), sortGag: d('chien-sort-du-gagnage'), nbBonds: state.nightBonds, nuit: state.nightLen, gagD: state.nightGag ? Math.round(Math.hypot(state.nightGag.x - mainLog[L - 1].x, state.nightGag.z - mainLog[L - 1].z)) : null, meteo: state.weather && state.weather.key, diag: DIAG ? diag : undefined };
        } else {
          if (!state.hasLaunched) launchAnimal(false);
          for (let i = 0; i < 30 * 40; i++) simStep(1 / 30);   // 40 s d'avance au lièvre
          const L = mainLog.length, k0 = Math.max(0, L - 1 - 120); place(mainLog, k0); far();
          const md = {}; for (let i = 0; i < 30 * 240 && !state.prise && state.animalState !== 'PRIS'; i++) { simStep(1 / 30); if (camera.position.distanceTo(animalGroup.position) < 200) far();
            if (i % 30 === 0) for (const h of pack) { const k = h.mode + (h.mode === 'VOIE' ? (h.prey ? '-autre' : h.dir < 0 ? '-contre' : '') : ''); md[k] = (md[k] || 0) + 1; } }
          const B = state.bstats || {}, d = k => (B[k] || 0) - (B0[k] || 0), r1 = x => Math.round(x || 0);
          return { defaut: md.DEFAUT || 0, total: Object.values(md).reduce((a, b) => a + b, 0), comprend: d('chien-comprend:tapi') + d('chien-comprend:chemin'), voie: r1(acc.voie), coupes: d('chien-coupe-un-vrai-crochet'), avance: d('chien-coupe-le-crochet') - d('chien-coupe-un-vrai-crochet'), surallees: acc.surN || 0, surL: r1(acc.surL), chemin: r1(acc.chemin), perdChemin: acc.perdChemin || 0, goudron: r1(acc.goudron), perdGoudron: acc.perdGoudron || 0, perd: acc.perd || 0, prise: !!state.prise, modes: md };
        }
      }, [mode, n, CHIENS, FROID, DIAG, METEO, RECUL, SET]);
      if (errs.length) out.erreurs = errs.slice(0, 3);
      { const dg = out.diag; delete out.diag; console.log(`[${mode} essai ${k + 1} graine ${seed}] note ${n} :`, JSON.stringify(out)); if (dg) console.log(dg.join('\n')); }
      (R[n] = R[n] || []).push(out);
      await p.close();
    }
  }
  console.log('— résumé —');
  for (const n of NOTES) { const L = R[n] || [];
    if (mode === 'LANCER' || mode === 'QUETE') { const ok = L.filter(o => o.par === 'meute'); console.log(`note ${n} : lancé par la meute ${ok.length}/${L.length}${ok.length ? `, en ${ok.map(o => o.t + ' s').join(', ')}, moyenne ${Math.round(ok.reduce((s, o) => s + o.t, 0) / ok.length)} s` : ''} ; rapprocher (jusqu'au bout) ${Math.round(L.filter(o => o.rappr != null).reduce((s, o) => s + o.rappr, 0) / Math.max(1, L.filter(o => o.rappr != null).length))} s, au bout avant le lancer ${ok.filter(o => o.auBout != null).map(o => o.auBout + ' s').join(', ')} (moyenne ${Math.round(ok.filter(o => o.auBout != null).reduce((s, o) => s + o.auBout, 0) / Math.max(1, ok.filter(o => o.auBout != null).length))} s) ; ronds barrés ${L.reduce((s, o) => s + (o.ronds || 0), 0)}, retours ${L.reduce((s, o) => s + (o.retours || 0), 0)}, bonds relevés ${L.reduce((s, o) => s + (o.bonds || 0), 0)} ; éventé ${L.reduce((s, o) => s + (o.ev || 0), 0)} fois (dont récri ${L.reduce((s, o) => s + (o.evRecri || 0), 0)}, odeur perdue ${L.reduce((s, o) => s + (o.evPerd || 0), 0)}), tours du gagnage ${L.reduce((s, o) => s + (o.tourGag || 0), 0)}, sorties trouvées ${L.reduce((s, o) => s + (o.sortGag || 0), 0)} ; dérobés ${L.filter(o => o.par === 'dérobé/seul').length}`); }
    else { const S = k => L.reduce((s, o) => s + (o[k] || 0), 0), pm = (a, t) => t ? (60 * a / t).toFixed(1) : '—';
      console.log(`note ${n} : en défaut ${(100 * S('defaut') / Math.max(1, S('total'))).toFixed(1)} % du temps·chien ; voie ${S('voie')} s·chien, crochets coupés ${S('coupes')} (${pm(S('coupes'), S('voie'))} par minute de voie et par chien), surallées ${S('surallees')} de ${S('surallees') ? (S('surL') / S('surallees')).toFixed(1) : '—'} m en moyenne ;`
        + ` chemin : ${S('chemin')} s de voie, ${S('perdChemin')} pertes (${pm(S('perdChemin'), S('chemin'))}/min) ; goudron : ${S('goudron')} s, ${S('perdGoudron')} pertes (${pm(S('perdGoudron'), S('goudron'))}/min) ; ailleurs : ${S('perd')} pertes (${pm(S('perd'), S('voie') - S('chemin') - S('goudron'))}/min)`); }
  }
  await b.close();
})();
