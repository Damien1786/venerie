// (v10.80) Une bande de fourré pas plus large qu'une haie : le cheval la saute ; plus large, elle reste impénétrable.
//  On peint sur un pré nu une bande de 1, 2, 3, 4, 7 et 12 m, droite puis de biais ; on arrive au galop, on demande le saut dans la zone verte ; on fait pareil au pas (il ne passe pas, mais ne reste pas prisonnier : il recule).
//  Puis un cavalier de l'équipage (npcJumpCheck) devant 2 m et 12 m.
// Usage : node tests/cheval_bande.js   (FILE=… pour une autre copie du jeu)
const { chromium } = require('playwright'); const path = require('path');
const JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.env.FILE || 'simulateur_venerie_pro.html');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 800, height: 500 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU, { timeout: 240000 });
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE', seed: 5, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'CHEVAL', autostart: true, season: 'AUTOMNE' })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted && !START_BUSY, null, { timeout: 300000 });
  const r = await p.evaluate(() => { renderer.render = () => {}; state.isPaused = false; const c = camera.position, L = CONFIG.mapLimit - 200, out = []; let S = null;
    for (let n = 0; n < 200000 && !S; n++) { const x = (Math.random() * 2 - 1) * L, z = (Math.random() * 2 - 1) * L; let ok = true; for (let a = -45; a <= 30 && ok; a += 3) for (let e = -12; e <= 12 && ok; e += 3) { const t = getTerrainData(x + e, z + a); if (t.water || t === T_.FOURRE || t.horse < 0.6 || jumpKindAt(x + e, z + a) || isBlocked(x + e, z + a, 2, true) || VINES.size && vineSysAt(x + e, z + a)) ok = false; } if (ok) S = { x, z }; }
    if (!S) return { err: 'pas de pré' }; if (!isMounted()) remount(); const M = Math.random;
    for (const [w, biais, allure] of [[1, 0, 3], [2, 0, 3], [3, 0, 3], [4, 0, 3], [2, 0.5, 3], [3, 0.5, 2], [7, 0, 3], [12, 0, 3], [2, 0, 1]]) { const sv = [];
      for (let a = 0; a < w; a++) for (let e = -25; e <= 25; e++) { const k = cellIdx(S.x + e, Math.floor(S.z) + a + 0.5); sv.push([k, landMap[k]]); landMap[k] = T_.FOURRE.id; }
      const yaw = Math.PI + biais, ux = -Math.sin(yaw), uz = -Math.cos(yaw); c.x = S.x - ux * 35; c.z = S.z - uz * 35; camera.rotation.set(0, yaw, 0); state.hd = yaw; state.spd = 0; state.gait = allure; state.jumpCd = 0; state.fallAnim = null; state.autoRide = false; state.horseRide && (state.horseRide.metier.haie = 1);
      let saute = false, dem = 0, t = 0; Math.random = () => 0.999; for (; t < 30 * 14; t++) { keys.w = true; camera.rotation.y = yaw; const v = state.playerSpeed || 0; if (!(state.jumpT > 0) && v > 3 && state.moveDir) { const ob = obstacleAheadDist(state.moveDir, 14), W = JUMP_WIN.DEBUTANT; if (ob && !(state.jumpAsk > 0) && ob.d / v < (W[0] + W[1]) / 2) { jumpKey(); dem++; } } simStep(1 / 30); if (state.jumpT > 0) saute = true; if (c.z > Math.floor(S.z) + w + 4) break; }
      keys.w = false; const passe = c.z > Math.floor(S.z) + w + 1, hint = state.hint || ''; Math.random = M; for (const [k, v] of sv) landMap[k] = v; out.push({ w, biais, allure, passe, saute, t: +(t / 30).toFixed(1), hint: passe ? '' : hint.slice(0, 40) }); state.jumpT = 0; state.isPaused = false; }
    const npc = [2, 12].map(w => { const sv = []; for (let a = 0; a < w; a++) for (let e = -5; e <= 5; e++) { const k = cellIdx(S.x + e, Math.floor(S.z) + a + 0.5); sv.push([k, landMap[k]]); landMap[k] = T_.FOURRE.id; } const o = { x: S.x, z: Math.floor(S.z) - 2 }, j = npcJumpCheck(o, 0, 1, 9); for (const [k, v] of sv) landMap[k] = v; return [w, j, o.jump && o.jump.kind]; });
    return { out, npc }; });
  let bad = !!r.err || errs.length > 0; console.log(r.err || ''); for (const o of r.out || []) { const veut = o.allure > 1 && o.w <= 4, ok = o.passe === veut && (!veut || o.saute); if (!ok) bad = true; console.log(ok ? '✔' : '✘', `bande de ${o.w} m${o.biais ? ', de biais' : ''}, ${['', 'pas', 'trot', 'galop'][o.allure]} : ${o.passe ? 'passée' : 'arrêté'}${o.saute ? ' (saut)' : ''} en ${o.t} s ${o.hint}`); }
  if (r.npc) { const ok = r.npc[0][1] && !r.npc[1][1]; if (!ok) bad = true; console.log(ok ? '✔' : '✘', 'cavalier de l\'équipage', JSON.stringify(r.npc)); }
  console.log('erreurs', errs.slice(0, 3)); console.log(bad ? 'ÉCHEC' : 'OK'); await b.close(); process.exit(bad ? 1 : 0); })();
