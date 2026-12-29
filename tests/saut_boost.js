// (v9.95) L'élan d'un saut bien emmené. Le piqueux galope vers une haie ou un fossé et demande le saut (!) à un moment donné de la jauge :
//  au cœur de la zone verte (appel parfait), au bord du vert, hors du vert (trop tôt), très tôt. On relève refus, chutes, l'élan donné (durée)
//  et la vitesse moyenne de 0,5 à 3,5 s après la réception, rapportée au galop établi sur ce sol.
// Attendu : appel parfait → élan de 4 à 5 s, le plus vite après la réception ; bord du vert → élan court, un peu moins vite ; hors du vert → nettement plus lent, refus possible ; très tôt → refus fréquents (au galop, souvent la chute).
// Usage : node tests/saut_boost.js   (N=12 essais par cas, FILE=… pour une autre copie du jeu)
const { chromium } = require('playwright'); const path = require('path'), RACINE = path.resolve(__dirname, '..'), JEU = 'file://' + RACINE + '/' + (process.env.FILE || 'simulateur_venerie_pro.html');
const N = +(process.env.N || 12);
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 800, height: 500 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(AN => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'BOCAGE', seed: 6, animal: AN, level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })), process.env.ANIMAL || 'LIEVRE');   // (v10.44) ANIMAL=RENARD : ses haies font 4 m de large
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate((N) => {
    state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30); state.animalState = 'HIDE';
    const L = CONFIG.mapLimit - 150, ok = (x, z) => { const t = getTerrainData(x, z); return !jumpKindAt(x, z) && !t.water && !t.wood && t.horse >= 0.85 && !isRoadAt(x, z) && !isBlocked(x, z, 1.2, true, false, true); };
    let S = null;
    for (let n = 0; n < 200000 && !S; n++) { const x = (Math.random() * 2 - 1) * L, z = (Math.random() * 2 - 1) * L, k = jumpKindAt(x, z); if (k !== 'haie' && k !== 'fosse') continue;
      for (let a = 0; a < 16 && !S; a++) { const dx = Math.sin(a * 0.3927), dz = Math.cos(a * 0.3927); let good = true;
        for (let s = 3; s <= 60 && good; s += 2.5) if (!ok(x - dx * s, z - dz * s)) good = false;
        for (let s = 3; s <= 45 && good; s += 2.5) if (!ok(x + dx * s, z + dz * s)) good = false;
        if (good) S = { x, z, dx, dz, k }; } }
    if (!S) return { err: "pas d'obstacle dégagé" };
    const W = JUMP_WIN.INTERMEDIAIRE, c = camera.position, out = {}, tc = (W[0] + W[1]) / 2;
    const CAS = { parfait: tc, bord: W[1] - 0.02, tot: W[1] + 0.2, tres_tot: W[1] + 0.38 };
    state.riderTech = 0.6; if (state.horseRide) state.horseRide.fougue = 0.3;
    // son train de galop établi sur ce sol : on le tient sur place huit secondes (il garde son allure, sans avancer)
    if (!isMounted()) remount(); const sx = S.x - S.dx * 58, sz = S.z - S.dz * 58; state.spd = 0; state.gait = 3;
    for (let i = 0; i < 30 * 8; i++) { keys.w = true; c.x = sx; c.z = sz; camera.rotation.y = Math.atan2(-S.dx, -S.dz); simStep(1 / 30); state.body.horse.fond = 100; }
    const vSt = state.spd; keys.w = false;
    for (const [nom, tAsk] of Object.entries(CAS)) {
      const R = { n: 0, refus: 0, chutes: 0, fautes: 0, ok: 0, boost: [], vk: [] };
      for (let e = 0; e < N; e++) {
        if (!isMounted()) remount(); state.fallAnim = null; state.jumpT = 0; state.jumpCd = 0; state.jumpBoost = null; state.jumpAsk = 0;
        c.x = S.x - S.dx * 58; c.z = S.z - S.dz * 58; camera.rotation.set(0, Math.atan2(-S.dx, -S.dz), 0); state.hd = camera.rotation.y; state.autoRide = false;
        state.spd = vSt; state.gait = 3; const B = state.body.horse; B.fond = 100; B.anaer = B.anaerMax;
        const rf0 = state.horseRide ? state.horseRide.stats.refus : 0; let asked = false, jumped = false, landT = null, v0 = 0, vs = 0, nv = 0, fate = null, fall = false, boost = 0;
        for (let i = 0; i < 30 * 16; i++) { keys.w = true; keys.shift = false;
          camera.rotation.y = Math.atan2(-S.dx, -S.dz);
          if (!asked && !jumped && state.moveDir && state.playerSpeed > 2.5) { const ob = obstacleAheadDist(state.moveDir, 14); if (ob) { const tti = ob.d / state.playerSpeed; if (tti <= tAsk) { asked = true; v0 = state.playerSpeed; jumpKey(); } } }
          const wasJ = state.jumpT > 0; simStep(1 / 30);
          if (state.jumpT > 0) { jumped = true; fate = state.jumpFate; }
          if (wasJ && !(state.jumpT > 0)) { landT = i / 30; boost = state.jumpBoost ? state.jumpBoost.dur : 0; }
          if (state.fallAnim) { fall = true; break; }
          if (landT != null) { const dt = i / 30 - landT; if (dt > 0.5 && dt < 3.5) { vs += state.playerSpeed; nv++; } if (dt >= 3.5) break; }
          if (!jumped && asked && state.horseRide && state.horseRide.stats.refus > rf0) break;
        }
        keys.w = false; R.n++;
        if (fall) R.chutes++; else if (state.horseRide && state.horseRide.stats.refus > rf0) R.refus++;
        else if (landT != null) { if (fate === 'FAUTE') R.fautes++; else { R.ok++; R.boost.push(+boost.toFixed(1)); R.vk.push(+(vs / Math.max(1, nv) / vSt).toFixed(3)); } }
      }
      const moy = a => a.length ? +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(3) : null;
      out[nom] = { tAsk: +tAsk.toFixed(2), n: R.n, refus: R.refus, chutes: R.chutes, fautes: R.fautes, ok: R.ok, elan: moy(R.boost), vitesse: moy(R.vk) };
    }
    return { obstacle: S.k, vGalop: +vSt.toFixed(2), out };
  }, N);
  console.log(JSON.stringify(r, null, 1));
  let bad = !!r.err; const o = r.out || {};
  if (!bad) {
    const P = o.parfait, Bd = o.bord, T = o.tot, TT = o.tres_tot;
    if (!(P.elan >= 3.5)) { bad = true; console.log('✘ appel parfait : élan trop court'); }
    if (!(Bd.elan != null && Bd.elan < P.elan)) { bad = true; console.log("✘ bord du vert : l'élan devrait être plus court"); }
    if (!(P.vitesse > Bd.vitesse && Bd.vitesse > T.vitesse)) { bad = true; console.log('✘ la vitesse après le saut devrait suivre la précision de l’appel'); }
    if (!(T.vitesse < 0.92 * P.vitesse)) { bad = true; console.log("✘ hors du vert : il devrait perdre son train"); }
    if (!(TT.refus + TT.chutes >= TT.n * 0.25)) { bad = true; console.log('✘ très tôt : il devrait refuser souvent'); }
    if (P.refus + P.chutes > 1) { bad = true; console.log('✘ appel parfait : refus ou chute'); }
  }
  console.log('erreurs', errs.slice(0, 3)); console.log(bad || errs.length ? 'ÉCHEC' : 'OK'); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
