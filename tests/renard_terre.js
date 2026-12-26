// (v10.04) Le renard terré, de bout en bout : Pirate sous terre, l'oreille au sol (le son le plus fort à la verticale du chien), la tranchée à la bêche,
// le chien retiré à la main, puis 1) le silence (il gicle seul), 2) les pinces (pris par le cou, relâché plus loin), 3) l'impossible (le rocher) → on rattaque,
// 4) le pailler (petites bottes à la main, grosses balles avec Pirate). Usage : node tests/renard_terre.js (MAP=…, SEED=…) ; captures : captures/terre_*.png
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
require('fs').mkdirSync(CAPT, { recursive: true });
const MAP = process.env.MAP || 'BOCAGE', SEED = +(process.env.SEED || 5), DSF = +(process.env.DSF || 1);
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 520 }, deviceScaleFactor: DSF }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' '))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([M, S]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: S, animal: 'RENARD', level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), [MAP, SEED]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 60; i++) simStep(1 / 30);
    const W = window.TW = {};
    W.step = s => { for (let i = 0; i < Math.round(s * 30); i++) { if (!state.gameStarted) break; simStep(1 / 30); } };
    W.put = (x, z, lx, lz, pitch) => { const c = camera.position; if (isMounted()) dismount(); c.set(x, groundHeight(x, z) + CONFIG.foot.eye, z); camera.rotation.set(pitch || 0, Math.atan2(-(lx - x), -(lz - z)), 0, 'YXZ'); };
    W.hide = on => { for (const el of document.body.children) if (el.id !== 'canvas-container' && el.tagName !== 'SCRIPT') el.style.visibility = on ? 'hidden' : ''; };
    W.shot = () => { camera.updateMatrixWorld(); streamWorld(true); applySky(); renderWorld(); W.hide(true); };
    W.terre = (t, dog) => {   // l'animal se terre ici ; la meute arrive aux abois de la gueule
      state.hasLaunched = true; state.terrierTarget = t; state.terrierUsed = true; goToGround(); const T = state.terre; T.spont = null; T.fresh = null;
      if (dog) T.dog = dog; T.accidente = false; T.rock = null; T.root = null;
      for (const h of pack.filter(q => !['CAMION', 'REPOS'].includes(q.mode)).slice(0, 14)) { h.mesh.visible = true; h.mesh.position.set(t.hx + (Math.random() - 0.5) * 8, 0, t.hz + (Math.random() - 0.5) * 8); setHoundAbois(h); }
      if (terrierDog) { terrierDog.mode = 'HEEL'; terrierDog.mesh.visible = true; terrierDog.mesh.position.set(t.hx + 2, 0, t.hz + 1); }
      return T; };
    W.digTo = (T) => { let n = 0; while (state.terre === T && T.phase === "DIG" && n < 600) { if (!state.terreStroke) terreAction(); W.step(0.2); n++; body().fond = 90; } return n; };
    W.terrier = () => { const c = camera.position; return terriers.slice().sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)).find(t => !t.used && !getTerrainData(t.x, t.z).water); };
  });
  const out = []; const log = s => { out.push(s); console.log(s); };
  // 1) l'écoute, la tranchée, le chien retiré, puis le silence
  log(await p.evaluate(() => { const W = TW, t = W.terrier(); t.used = 1; W.put(t.hx + 3, t.hz + 1, t.hx, t.hz); const T = W.terre(t, 'ACCULE');
    sendTerrierDog(); W.step(16); const r = [`terré ${T.kind}, chien ${terrierDog.mode}, phase ${T.phase}`];
    const lv = []; for (const d of [5, 3.5, 2, 1, 0.3]) { const an = Math.random() * 6.28; W.put(T.spot.x + Math.cos(an) * d, T.spot.z + Math.sin(an) * d, T.spot.x, T.spot.z); terreEar(); W.step(3.4); lv.push(`${d} m → ${T.earLvl == null ? '?' : T.earLvl.toFixed(2)}`); terreEar(); W.step(1.2); }
    r.push('oreille au sol : ' + lv.join(', ') + ` (genou ${state.earK.toFixed(2)}, tête ${camera.rotation.z.toFixed(2)})`);
    const ox = T.spot.x - t.x, oz = T.spot.z - t.z, ol = Math.hypot(ox, oz) || 1; W.put(T.spot.x - ox / ol * 1.15, T.spot.z - oz / ol * 1.15, T.spot.x, T.spot.z);
    terreShiftF(); r.push(`tranchée : phase ${T.phase}, écart au chien ${T.off.toFixed(2)} m, il faut ${Math.round(T.deep)} cm`);
    return r.join('\n'); }));
  // la bêche en plein geste, la motte sur le fer
  await p.evaluate(() => { for (let i = 0; i < 6; i++) { terreAction(); TW.step(1.4); } });
  for (const f of [0.22, 0.5, 0.66, 0.86]) { await p.evaluate((f) => { TW.hide(false); terreAction(); TW.step(1.3 * f); TW.shot(); }, f);
    await p.waitForTimeout(200); await p.screenshot({ path: CAPT + 'terre_beche_' + Math.round(f * 100) + '.png' }); await p.evaluate((f) => TW.step(1.3 * (1 - f) + 0.1), f); }
  log(await p.evaluate(() => { TW.hide(false); const T = state.terre; TW.step(1); const n = TW.digTo(T); return `coups de bêche : ${n + 7}, profondeur ${Math.round(T.depth)} cm, phase ${T.phase}, chien ${terrierDog.mode}, déblai ${T.pit ? T.pit.heap.scale.y.toFixed(2) : '-'}`; }));
  // la tranchée vue du bord : Pirate au fond, la tête dans la galerie
  await p.evaluate(() => { const T = state.terre, P = T.pit; if (!P) return; const sx = P.x + P.az * 2.0 - P.ax * 0.9, sz = P.z - P.ax * 2.0 - P.az * 0.9; TW.put(sx, sz, P.x + P.ax * 0.5, P.z + P.az * 0.5, -0.62); TW.step(0.1); TW.shot(); });
  await p.waitForTimeout(250); await p.screenshot({ path: CAPT + 'terre_tranchee.png' });
  log(await p.evaluate(() => { TW.hide(false); const T = state.terre, P = T.pit; if (!P || T.phase !== 'GALERIE') return 'PAS DE GALERIE : ' + T.phase;
    TW.put(P.x + P.ax * (P.hl - 0.6), P.z + P.az * (P.hl - 0.6), P.x + P.ax * 5, P.z + P.az * 5); TW.step(1.2); const yIn = (camera.position.y - groundHeight(camera.position.x, camera.position.z)).toFixed(2);
    terreAction(); TW.step(2.2); return `dans la tranchée : œil à ${yIn} m du sol ; chien retiré → ${terrierDog.mode}, phase ${T.phase}, renard visible ${animalGroup.visible}`; }));
  await p.evaluate(() => { const P = state.terre && state.terre.pit; if (!P) return; TW.put(P.x - P.ax * 0.2, P.z - P.az * 0.2, P.x + P.ax * 5, P.z + P.az * 5, -0.62); TW.step(0.6); TW.shot(); });
  await p.waitForTimeout(250); await p.screenshot({ path: CAPT + 'terre_galerie.png' });
  log(await p.evaluate(() => { TW.hide(false); const T = state.terre; if (!T || T.phase !== 'DEGAGE') return 'pas de DEGAGE'; const P = T.pit; T.willBolt = true; T.boltWait = 25;
    botteKey(); const nb = pack.filter(h => h.mode === 'BOTTE').length; TW.step(1); const H = T.holdPt; TW.put(P.x + (P.x - (H ? H.x : P.x - 1)) * 0.7, P.z + (P.z - (H ? H.z : P.z)) * 0.7, P.x, P.z);
    let t = 0; while (state.terre === T && t < 120) { TW.step(1); t++; }
    const a = animalGroup.position; return `silence : ${nb} chiens à la botte, tenus à ${H ? Math.round(Math.hypot(H.x - P.x, H.z - P.z)) : '?'} m ; il gicle après ${t} s → ${state.animalState}, à ${Math.hypot(a.x - P.x, a.z - P.z).toFixed(1)} m de la tranchée`; }));
  // 2) les pinces
  log(await p.evaluate(() => { const W = TW; for (const h of pack) if (h.mode !== 'CAMION') h.mode = 'QUETE'; state.holdTimer = 0; const t = W.terrier(); t.used = 1; W.put(t.hx + 3, t.hz + 1, t.hx, t.hz); const T = W.terre(t, 'ACCULE');
    sendTerrierDog(); W.step(16); const ox = T.spot.x - t.x, oz = T.spot.z - t.z, ol = Math.hypot(ox, oz) || 1; W.put(T.spot.x - ox / ol * 1.15, T.spot.z - oz / ol * 1.15, T.spot.x, T.spot.z); terreShiftF(); W.digTo(T);
    const P = T.pit; if (T.phase !== 'GALERIE') return 'pinces : pas de galerie (' + T.phase + ')';
    W.put(P.x + P.ax * (P.hl - 0.6), P.z + P.az * (P.hl - 0.6), P.x + P.ax * 5, P.z + P.az * 5); W.step(1); terreAction(); W.step(2.2);
    const refus = (terreShiftF(), T.phase); botteKey(); W.step(6); for (const h of pack) if (h.mode !== 'BOTTE' && h.mode !== 'CAMION') { h.mode = 'REPOS'; h.mesh.visible = false; } terreShiftF(); let tries = 0;
    while (T.phase === 'PINCES' && tries < 400) { W.step(1 / 15); if (!T.pinGrab && Math.sin(T.pinPh) > 0.85) { terreAction(); tries++; W.step(0.4); } }
    return `pinces : sans botte → ${refus} ; avec la meute à l'écart → ${T.phase} après ${tries} essai(s), ${T.pinFail} raté(s)`; }));
  await p.evaluate(() => { const T = state.terre; if (!T || T.phase !== 'PORTE') return; const P = T.pit; TW.put(P.x - P.ax * 3, P.z - P.az * 3, P.x - P.ax * 9, P.z - P.az * 9, -0.25); TW.step(0.5); TW.shot(); });
  await p.waitForTimeout(250); await p.screenshot({ path: CAPT + 'terre_pinces.png' });
  log(await p.evaluate(() => { TW.hide(false); const T = state.terre; if (!T || T.phase !== 'PORTE') return 'pas de PORTE'; const P = T.pit, H = T.holdPt || { x: P.x - 1, z: P.z };
    const dx = P.x - H.x, dz = P.z - H.z, dl = Math.hypot(dx, dz) || 1; TW.put(P.x + dx / dl * 12, P.z + dz / dl * 12, P.x + dx / dl * 50, P.z + dz / dl * 50); terreAction(); const early = state.terre ? state.terre.phase : 'parti';
    TW.put(P.x + dx / dl * 48, P.z + dz / dl * 48, P.x + dx / dl * 90, P.z + dz / dl * 90); TW.step(0.2); const c = camera.position; terreAction(); TW.step(0.5); const a = animalGroup.position;
    return `relâcher : à 12 m → ${early} ; à 48 m → ${state.animalState}, renard à ${Math.hypot(a.x - c.x, a.z - c.z).toFixed(1)} m de vous, debout (rot.x ${animalGroup.rotation.x.toFixed(2)}), chiens tenus ${pack.filter(h => h.mode === 'TENU').length}`; }));
  // 3) l'impossible : le rocher → on rattaque un autre renard
  log(await p.evaluate(() => { const W = TW; for (const h of pack) if (h.mode !== 'CAMION') h.mode = 'QUETE'; state.holdTimer = 0; const t = W.terrier(); t.used = 1; W.put(t.hx + 3, t.hz + 1, t.hx, t.hz); const T = W.terre(t, 'ACCULE'); T.rock = 35;
    sendTerrierDog(); W.step(16); W.put(T.spot.x + 1.2, T.spot.z, T.spot.x, T.spot.z); terreShiftF(); W.digTo(T);
    const ph = T.phase, why = T.why, p0 = state.profile.label || state.profile.name; W.step(1); sendTerrierDog(); W.step(1);
    return `rocher : phase ${ph} (« ${why} ») → T : rattaques ${state.rattaque}, état ${state.animalState}, lancé ${state.hasLaunched}, voie ${mainLog.length} pts, nouveau renard à ${Math.round(Math.hypot(animalGroup.position.x - t.x, animalGroup.position.z - t.z))} m, chiens en quête ${pack.filter(h => h.mode === 'QUETE').length}, fin de partie ${!state.gameStarted}`; }));
  // 4) le pailler
  log(await p.evaluate(() => { const W = TW, r = []; for (const small of [true, false]) { const s = shelters.find(o => o.kind === 'PAILLER' && !!o.g.userData.small === small && !o.used);
      if (!s) { r.push(`pailler ${small ? 'petites bottes' : 'balles rondes'} : aucun sur cette carte`); continue; } s.used = 1; for (const h of pack) if (h.mode !== 'CAMION') h.mode = 'QUETE'; state.holdTimer = 0; state.animalState = 'FLUSH';
      W.put(s.hx + 1.5, s.hz + 0.5, s.hx, s.hz); const T = W.terre(s); if (!small) T.dog = 'TIENT'; let n = 0;
      if (small) while (state.terre === T && n < 40) { terreAction(); n++; W.step(0.3); }
      else { terreAction(); sendTerrierDog(); W.step(25); }
      r.push(`pailler ${small ? 'petites bottes' : 'balles rondes'} : ${small ? n + ' botte(s) enlevée(s) → ' + (state.terre ? state.terre.phase + ' ' + (state.terre.why || '') : state.animalState) : 'Pirate dedans → ' + (state.terre ? state.terre.phase + ' (' + state.terre.why + ')' : state.animalState)}`);
      if (state.terre && state.terre.phase === 'IMPOSSIBLE') { sendTerrierDog(); W.step(1); r.push(`  → T : rattaques ${state.rattaque}, ${state.animalState}`); } }
    return r.join('\n'); }));
  // 5) (v10.05) le tas de bois et la ruine : on enlève les bûches ou les pierres une à une, du côté de la gueule
  log(await p.evaluate(() => { const W = TW, r = []; for (const kind of ['TAS', 'RUINE']) { const s = shelters.find(o => o.kind === kind && !o.used);
      if (!s) { r.push(`${kind} : aucun sur cette carte`); continue; } s.used = 1; for (const h of pack) if (h.mode !== 'CAMION') h.mode = 'QUETE'; state.holdTimer = 0; state.animalState = 'FLUSH';
      W.put(s.hx + 1.2, s.hz + 0.4, s.hx, s.hz); const T = W.terre(s); let n = 0; const L = s.g.userData[kind === 'TAS' ? 'logs' : 'stones'], d0 = L[0].getWorldPosition(new THREE.Vector3());
      while (state.terre === T && n < 40) { terreAction(); n++; W.step(0.3); }
      r.push(`${kind} : ${L.length} pièces mobiles, la 1re à ${Math.hypot(d0.x - s.hx, d0.z - s.hz).toFixed(1)} m de la gueule ; ${n} enlevée(s) → ${state.terre ? state.terre.phase + ' ' + (state.terre.why || '') : state.animalState}`); }
    return r.join('\n'); }));
  console.log('erreurs', errs.slice(0, 8)); require('fs').writeFileSync(CAPT + 'terre_resultats.txt', out.join('\n')); await b.close(); })();
