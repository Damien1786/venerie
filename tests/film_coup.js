// (v9.80) node tests/film_coup.js MODE(EPIEU|DAGUE|RECU) [ANIMAL] [nom] : le film de l'hallali d'un animal servi à l'arme blanche.
// Un enregistrement fabriqué (15 s de chasse, puis 35 s d'abois : la meute en arc, le piqueux à pied qui prend le flanc, son cap enregistré étant celui de sa marche),
// puis le film ; au dernier plan, sept instants (de 3 s avant le coup à 3,3 s après) : la vue du film, une vue de près de côté, une vue de l'autre côté.
// FOUG=1 : en pleines hautes fougères ; MAP=clé du territoire. Aucune étiquette de chien ne doit rester sur le film.
// Sortie : la distance piqueux-animal, l'abaissement du corps (la fente), l'arme visible ; les images dans captures/film_coup_*.png
const { chromium } = require('playwright'); const path = require('path');
const MODE = process.argv[2] || 'EPIEU', AN = process.argv[3] || 'SANGLIER', OUT = path.join(__dirname, '..', 'captures', 'film_coup_' + (process.argv[4] || MODE + '_' + AN) + '_');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/film|étalonnage/i.test(m.text())) console.log('LOG', m.text().slice(0, 300)); });
  require('fs').mkdirSync(path.join(__dirname, '..', 'captures'), { recursive: true });
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html')); await p.waitForTimeout(300);
  if (process.env.MAP) await p.evaluate(m => localStorage.setItem('venerie-map', m), process.env.MAP); await p.evaluate(([a, m]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: m || pickMapFor(a), seed: 4242, animal: a, level: 'DEBUTANT', autostart: true })), [AN, process.env.MAP]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
  await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => { try { return state.gameStarted; } catch (e) { return false; } }, null, { timeout: 200000 });
  await p.waitForTimeout(3000); await p.evaluate(f => { window.NO_FILM = true; window.__foug = f; }, !!process.env.FOUG);
  const r = await p.evaluate(mode => {
    window.__fs = filmStep; window.filmStep = () => {};
    // un endroit dégagé près du départ
    const c = camera.position; let B = null;
    for (let r = 20; r < 400 && !B; r += 20) for (let a = 0; a < 6.28; a += 0.4) { const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; let ok = true;
      for (let dx = -100; dx <= 12; dx += 6) for (let dz = -10; dz <= 24; dz += 6) { const T = getTerrainData(x + dx, z + dz); if (T.water || woodDensity(x + dx, z + dz) > 0.15 || (T.cover || 0) > 0.3 || !obsFree(x + dx, z + dz, 1)) ok = false; }
      if (ok) { B = { x, z }; break; } }
    if (window.__foug) { B = null; let bh = 0; for (let x = -900; x < 900; x += 15) for (let z = -900; z < 900; z += 15) { let m = 9; for (const [u, v] of [[0, 0], [3, 0], [-3, 0], [0, 4], [0, -4], [5, 5]]) m = Math.min(m, fougAt(x + u, z + v) > 0.25 && obsFree(x + u, z + v, 0.8) ? fougH(x + u, z + v) : 0); if (m > bh) { bh = m; B = { x, z }; } } console.log('LOG film : fougères de', bh.toFixed(2), 'm'); }
    if (!B) B = { x: c.x, z: c.z - 30 };
    state.elapsed = 300; state.hasLaunched = true; const H = pack.slice(0, 12), N = 200, S = [], iB = FILM_ST.indexOf('BAYED');
    for (let i = 0; i < N; i++) { const t = 300 - (N - 1 - i) * 0.25, u = i * 0.25, s = new Float32Array(FILM_HD + H.length * 5); s[17] = s[18] = s[19] = NaN;
      const run = u < 15, ax = run ? B.x - 90 + u * 6 : B.x, az = B.z;
      s[0] = t; s[1] = ax; s[2] = az; s[3] = 0; s[4] = run ? Math.PI / 2 : -Math.PI / 2; s[5] = run ? 6 : 0; s[6] = 1; s[7] = run ? 0 : iB;
      // le piqueux, à pied : il arrive, puis tourne autour pour prendre le flanc ; le cap enregistré est celui de sa marche (pas vers l'animal)
      let px, pz, pv, ph;
      if (u < 30) { const k = u / 30; px = B.x - 80 + k * 80.5; pz = B.z + 20 - k * 13; pv = 2.8; ph = Math.atan2(-80.5, 13); }
      else if (u < 44) { const k = (u - 30) / 14; px = B.x + 0.5 - k * 0.2; pz = B.z + 7 - k * 3.6; pv = 0.3; ph = Math.atan2(0.2, 3.6); }
      else { const k = (u - 44) / 6; px = B.x + 0.3 + k * 0.8; pz = B.z + 3.4; pv = 0.5; ph = Math.atan2(-1, 0); }
      if (mode === 'RECU' && u >= 44) { const k = (u - 44) / 6; px = B.x - 5.5 + k * 0.3; pz = B.z + 0.4; pv = 0.1; ph = Math.atan2(-1, 0); if (u > 49.2) { s[1] = B.x - (u - 49.2) * 3; s[5] = 6; } }
      else if (mode === 'RECU' && u >= 30) { const k = (u - 30) / 14; px = B.x + 0.5 - k * 6; pz = B.z + 7 - k * 6.6; pv = 0.6; ph = Math.atan2(6, 6.6); }
      s[8] = px; s[9] = pz; s[10] = 0; s[11] = pv; s[12] = ph; s[13] = 0.4; s[14] = 0;
      for (let j = 0; j < H.length; j++) { const o = FILM_HD + j * 5, an = Math.PI + (j - 5.5) * 0.16, rr = 2.6 + (j % 3) * 0.7;
        if (run || u < 17) { s[o] = ax - 14 - (j % 4) * 1.5; s[o + 1] = az + (j - 6) * 0.8; s[o + 3] = Math.PI / 2; }
        else { s[o] = B.x + Math.cos(an) * rr * (mode === 'RECU' ? 1.6 : 1); s[o + 1] = B.z + Math.sin(an) * rr * (mode === 'RECU' ? 1.6 : 1) - (mode === 'RECU' ? 3 : 0); s[o + 3] = Math.atan2(B.x - s[o], B.z - s[o + 1]); }
        s[o + 2] = 0; s[o + 4] = 8; }
      S.push(s); }
    FILM.rec = { st: state, S, dt: 0.25, last: 300, H, tPrise: null };
    state.chron = [{ k: 'lance', t: S[10][0], x: S[10][1], z: S[10][2], txt: 'lancé' }, { k: 'abois', t: S[100][0], x: B.x, z: B.z, txt: 'aux abois' }];
    const le = GAME_TYPES[selectedAnimal].le, msg = mode === 'RECU' ? "Reçu à l'épieu ! Il s'est enferré dans sa charge, l'arrêt a tenu. HALLALI !" : `Servi ! Vous avez servi ${le} ${mode === 'EPIEU' ? "à l'épieu" : 'à la dague'}, au défaut de l'épaule. HALLALI !`;
    const ok = filmStart(true, msg, false, true);
    return JSON.stringify({ ok, B, plan: ok && FILM.plan.P.map(s => [s.k, s.title, +(s.ta - FILM.plan.t1).toFixed(1), +(s.tb - FILM.plan.t1).toFixed(1), s.rig, !!s.serve]), cls: state.profile && state.profile.cls });
  }, MODE);
  console.log(r);
  // avancer jusqu'au dernier plan, puis image par image
  const adv = async cond => { await p.evaluate(c => { const f = new Function('return ' + c); let n = 0; while (!f() && FILM.on && n++ < 4000) window.__fs(0.05); }, cond); await p.waitForTimeout(700); };
  const shot = async (tag, close) => { if (close) await p.evaluate(k => { const a = animalGroup.position, v = VIEW.g.position, mx = (a.x + v.x) / 2, mz = (a.z + v.z) / 2, dx = a.x - v.x, dz = a.z - v.z, l = Math.hypot(dx, dz) || 1; camera.position.set(mx - dz / l * k, groundHeight(mx, mz) + 1.5, mz + dx / l * k); camera.lookAt(mx, groundHeight(mx, mz) + 0.8, mz); camera.fov = 40; camera.near = 0.3; camera.updateProjectionMatrix(); }, close);
    await p.waitForTimeout(600); await p.screenshot({ path: OUT + tag + '.png' }); };
  for (const [tag, e] of [['a_garde', -3], ['b_garde2', -0.5], ['c_avance', 0.45], ['d_coup', 0.84], ['e_tient', 1.4], ['f_retire', 2.3], ['g_fin', 3.3]]) {
    await adv(`FILM.cur && FILM.cur.serve && (FILM.cur.ta + FILM.tau * FILM.cur.sp - FILM.plan.t1) >= ${e}`);
    await shot(tag); { const n = await p.evaluate(() => [...document.querySelectorAll('#etiquettes .etq')].filter(e => e.style.display !== 'none' && e.style.visibility !== 'hidden').length); if (n) console.log('ÉCHEC', n, 'étiquettes figées sur le film'); } await shot(tag + '_pres', tag === 'a_garde' ? 5 : 4.2); await shot(tag + '_dos', -4.2);
    console.log(tag, await p.evaluate(() => JSON.stringify({ on: FILM.on, i: FILM.i, e: FILM.cur && +(FILM.cur.ta + FILM.tau * FILM.cur.sp - FILM.plan.t1).toFixed(2), w: +FARM.w.toFixed(2), d: +Math.hypot(animalGroup.position.x - VIEW.g.position.x, animalGroup.position.z - VIEW.g.position.z).toFixed(2), vy: +(VIEW.g.position.y - groundHeight(VIEW.g.position.x, VIEW.g.position.z)).toFixed(2), wv: FARM.g && [FARM.g.EPIEU.visible, FARM.g.DAGUE.visible], err: FARM.err })));
  }
  console.log('cal', await p.evaluate(() => JSON.stringify(FARM.cal, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v)));
  console.log('ERR', errs.slice(0, 4)); await b.close(); })();
