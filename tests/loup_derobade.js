// (v9.69) Le loup qui se dérobe avant l'arrivée de la meute : la chasse reste-t-elle jouable ?
// On force la dérobade (state.derobe.will) ; le joueur suit la tête de la meute sans rien faire d'autre (ni V, ni K, ni R) :
// c'est ce que fait un débutant qui ne sait pas encore. On mesure, après la dérobade : quand les rapprocheurs prennent la voie chaude,
// l'écart entre le premier chien et le loup, la distance du joueur aux chiens qui chassent, et si le relais a été donné.
// (Le départ « dérangé par les chiens qui rôdent », au bout de 4 min, est traité de même ; il arrive quand la dérobade ne s'est pas faite.)
// Attendu en Débutant : voie chaude prise en moins de 35 s, chiens à moins de 350 m du loup à +60 s (400 m à +120 s), relais donné.
// La part du temps où le robot est hors de voix des chiens est donnée pour information : elle dépend surtout de son allure.
// Usage : node tests/loup_derobade.js [niveaux=DEBUTANT,INTERMEDIAIRE,EXPERT] [chasses par niveau=2] [durée après la dérobade, s=240]
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const LV = (process.argv[2] || 'DEBUTANT,INTERMEDIAIRE,EXPERT').split(','), RUNS = +(process.argv[3] || 2), DUR = +(process.argv[4] || 240);
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0; const res = {};
  for (const lv of LV) for (let r = 0; r < RUNS; r++) {
    const p = await b.newPage({ viewport: { width: 800, height: 500 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(JEU + 'simulateur_venerie_pro.html'); await p.waitForTimeout(200);
    await p.evaluate(([l, s]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('LOUP'), seed: s, animal: 'LOUP', level: l, hareMount: 'CHEVAL', autostart: true })), [lv, 1000 + r * 7919]);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
    await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; window._ban = []; const sb = showBanner; window.showBanner = showBanner = (t, d) => { window._ban.push([Math.round(state.elapsed), t]); sb(t, d); };
      const sa = showAlert; window.showAlert = showAlert = t => { window._ban.push([Math.round(state.elapsed), '!' + t]); sa(t); }; startGame(); });
    await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 }).catch(() => {});
    const o = await p.evaluate(DUR => { state.derobe = { will: true, dist: 150 };
      const c = camera.position, rp = pack.filter(h => h.rapp).length; let t = 0, tL = null, tHot = null, gaps = {}, far = 0, n = 0, auCam0 = null;
      const hot = () => pack.filter(h => onTrueVoie(h) && h.idx >= (state.launchIdx || 1e9));
      while (state.gameStarted && t < 900) {
        // le joueur suit la tête de la meute (ou les chiens qui rapprochent) à 11 m/s (≈ 40 km/h, un bon galop), sans rien leur demander
        const act = pack.filter(h => h.mesh.visible && !['CAMION', 'REPOS', 'TENU', 'BOTTE'].includes(h.mode)), f = state.hasLaunched ? huntFront() : act.length ? act[0].mesh.position : c;
        { const dx = f.x - c.x, dz = f.z - c.z, d = Math.hypot(dx, dz); if (d > 40) { const st = Math.min(d - 40, 11 / 30); c.x += dx / d * st; c.z += dz / d * st; } camera.rotation.y = Math.atan2(-dx, -dz); }
        simStep(1 / 30); t += 1 / 30;
        if (state.hasLaunched && tL == null) { tL = t; auCam0 = pack.filter(h => h.mode === 'CAMION').length; }
        if (tL == null) { if (t > 700) break; continue; }
        const s = t - tL; if (s > DUR) break;
        if (tHot == null && hot().length) tHot = s;
        const a = animalGroup.position; let g = 1e9; for (const h of pack) if (onTrueVoie(h)) g = Math.min(g, h.mesh.position.distanceTo(a));
        for (const k of [30, 60, 120, 180, 240]) if (gaps[k] == null && s >= k) gaps[k] = Math.round(g);
        let dp = 1e9; for (const h of pack) if (onTrueVoie(h)) dp = Math.min(dp, h.mesh.position.distanceTo(c)); n++; if (dp > 300) far++;
      }
      const ban = window._ban.filter(([s, x]) => tL != null && s >= Math.round(state.elapsed - (t - tL)) - 1).map(([s, x]) => s + 's ' + x.slice(0, 160));
      return { tL: tL && Math.round(tL), rp, tHot: tHot == null ? null : Math.round(tHot), gaps, far: n ? Math.round(100 * far / n) : -1, auCam0, auCam: pack.filter(h => h.mode === 'CAMION').length,
        hot: pack.filter(h => onTrueVoie(h) && h.idx >= (state.launchIdx || 1e9)).length, n: pack.length, ban, derobe: (state.bstats || {})['dérobé-avant-la-meute'] || 0 };
    }, DUR);
    (res[lv] || (res[lv] = [])).push(o);
    console.log(`${lv} #${r + 1} : dérobé ${o.derobe ? 'oui' : 'NON'} à ${o.tL}s · ${o.rp} rapprocheurs, ${o.auCam0}→${o.auCam} au camion · voie chaude prise après ${o.tHot ?? '—'} s · écart chien→loup ${JSON.stringify(o.gaps)} · joueur hors de voix ${o.far} % · ${o.hot}/${o.n} chiens sur la voie chaude`);
    for (const x of o.ban.slice(0, 8)) console.log('     ' + x);
    if (errs.length) { console.log('   ERREURS', errs.slice(0, 3)); bad++; }
    await p.close();
  }
  // ce qu'on attend du Débutant : la voie chaude prise vite, le relais donné, la meute à portée de voix
  for (const o of res.DEBUTANT || []) if (!o.ban.some(x => /🐺 (Il s'est dérobé|Dérangé)/.test(x)) || o.ban.some(x => /K pour le donner/.test(x))) { bad++; console.log('DÉBUTANT : message de dérobade absent, ou « K pour le relais » alors que le valet le donne'); }
  for (const o of res.DEBUTANT || []) if (o.tHot == null || o.tHot > 35 || o.auCam > 0 || !(o.gaps[60] <= 350) || !(o.gaps[120] <= 400)) { bad++; console.log('DÉBUTANT : chasse encore trop dure', JSON.stringify(o.gaps), o.tHot, o.auCam, o.far); }
  console.log(bad ? `ÉCHEC (${bad})` : 'OK — le loup dérobé reste chassable en Débutant'); await b.close(); process.exit(bad ? 1 : 0); })();
