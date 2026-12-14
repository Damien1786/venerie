// (v9.78) Le lièvre COIFFÉ AU RELANCER : relancé au milieu des chiens, il démarre mal et le plus près le happe.
//  1) La probabilité, configuration par configuration : le lièvre de chasse est remis (HIDE) au bout de sa voie, des chiens sont posés autour de lui
//     (en cercle, d'un seul côté, à une distance donnée), on le relance (launchAnimal) et on note s'il part mal (state.relCoiffe) — sans faire tourner le jeu,
//     plusieurs centaines de fois par configuration ; le lièvre est las (fond 15) ou frais (fond 70).
//  2) Le déroulé, une fois : coiffeGite forcé, la meute en cercle ; on fait tourner le jeu jusqu'à la prise (COIFFE → TENU → BAS).
// Usage : node tests/coiffe_relancer.js [essais=300]   NIVEAU=INTERMEDIAIRE (par défaut)
const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.env.FILE || 'simulateur_venerie_pro.html');
const N = +(process.argv[2] || 300), NIVEAU = process.env.NIVEAU || 'INTERMEDIAIRE';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const boot = async () => {
    const p = await b.newPage({ viewport: { width: 900, height: 560 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(200);
    await p.evaluate(lv => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE', seed: 4242, animal: 'LIEVRE', level: lv, hareMount: 'CHEVAL', autostart: true })), NIVEAU);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
    await p.evaluate(() => { window.NO_FILM = true; startGame(); });
    await p.waitForFunction(() => state.gameStarted && pack.length && mainLog.length > 20, null, { timeout: 300000 }).catch(() => {});
    await p.evaluate(() => {
      state.isPaused = true; const ps = document.getElementById('pause-screen'); if (ps) ps.style.display = 'none';
      if (!state.hasLaunched) launchAnimal(false);
      for (let i = 0; i < 30 * 40; i++) simStep(1 / 30);
      window._noop = () => {}; playFanfare = () => {}; showAlert = () => {}; showBanner = () => {}; chron = () => {};
      // poser la scène : lièvre remis au bout de sa voie, k chiens autour (arc = l'angle qu'ils couvrent), à r m
      window._scene = (k, r, arc, endu) => {
        const a = animalGroup.position, L = mainLog.length;
        state.animalState = 'HIDE'; state.hasLaunched = true; state.tapiFin = null; state.prise = null; state.relCoiffe = null; state.enduAnim = endu; state.hc = null; state.hcBurst = 0;
        const used = [];
        for (let i = 0; i < pack.length; i++) { const h = pack[i];
          if (i < k) { const g = 0.4 + (k === 1 ? 0 : arc * (i / (k - 1) - 0.5)), rr = r * (0.85 + 0.3 * Math.random()), x = a.x + Math.cos(g) * rr, z = a.z + Math.sin(g) * rr;
            h.mesh.position.set(x, groundHeight(x, z), z); h.prey = null; h.mode = 'DEFAUT'; h.idx = h.lastIdx = Math.max(0, L - 2); used.push(h); }
          else { const x = a.x + 300 + i, z = a.z + 300; h.mesh.position.set(x, groundHeight(x, z), z); h.mode = 'REPOS'; }
        }
        return used;
      };
    });
    return { p, errs };
  };
  // 1) la probabilité
  const { p, errs } = await boot();
  const CONF = [
    ['1 chien à 3 m', 1, 3, 0], ['2 chiens d\'un côté, 4 m', 2, 4, 0.4], ['3 chiens d\'un côté, 3 m', 3, 3, 0.5],
    ['4 chiens sur un demi-cercle, 4 m', 4, 4, Math.PI], ['6 chiens tout autour, 4 m', 6, 4, 2 * Math.PI * 5 / 6], ['6 chiens tout autour, 2 m', 6, 2, 2 * Math.PI * 5 / 6],
  ];
  const res = await p.evaluate(([CONF, N]) => {
    const pf = state.profile || {}, out = { ruse: pf.ruse, age: pf.age, legende: !!pf.legende, rows: [] };
    const sv = { pos: animalGroup.position.clone() };
    for (const [nom, k, r, arc] of CONF) for (const endu of [15, 70]) {
      let n = 0; for (let t = 0; t < N; t++) { animalGroup.position.copy(sv.pos); _scene(k, r, arc, endu); launchAnimal(true); if (state.relCoiffe) n++; state.relCoiffe = null; }
      out.rows.push({ nom, endu, p: n / N });
    }
    return out;
  }, [CONF, N]);
  console.log(`lièvre : ruse ${res.ruse && res.ruse.toFixed(2)}, ${res.age}${res.legende ? ' (légende : jamais coiffé)' : ''} ; niveau ${NIVEAU} ; ${N} relancers par configuration`);
  for (const r of res.rows) console.log(`  ${r.nom.padEnd(36)} fond ${String(r.endu).padStart(2)} : part mal ${(100 * r.p).toFixed(1)} %`);
  console.log('PROBA', JSON.stringify(res));
  // 2) le déroulé
  const flow = await p.evaluate(() => {
    for (const L of Object.values(LEVELS)) L.coiffeGite = 40;
    const P0 = animalGroup.position.clone(); let essais = 0;   // plafonné à 70 % : on recommence jusqu'à ce qu'il parte mal
    do { animalGroup.position.copy(P0); _scene(6, 3, 2 * Math.PI * 5 / 6, 15); launchAnimal(true); essais++; } while (!state.relCoiffe && essais < 20);
    const ok = !!state.relCoiffe, t0 = state.elapsed, st = []; let last = null;
    while (state.elapsed - t0 < 12) { simStep(1 / 30); const s = state.prise ? state.prise.stage : state.animalState; if (s !== last) { st.push(s + '@' + (state.elapsed - t0).toFixed(1)); last = s; } if (state.prise && state.prise.stage === 'BAS') break; }
    return { ok, essais, st, coiffe: (state.bstats || {})['coiffé-au-relancer'] || 0, msg: state.prise && state.prise.msg };
  });
  console.log('DÉROULÉ', JSON.stringify(flow));
  if (errs.length) console.log('ERREURS', errs.slice(0, 5));
  await b.close();
})();
