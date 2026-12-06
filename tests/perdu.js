// Le chien perdu : un chien égaré hurle au perdu ; la voix (R) ne porte qu'à ≈ 400 m, la pibole à ≈ 1 km ; à la retraite, on compte les chiens,
// on part le chercher le soir (en camion), on revient le lendemain matin (il a erré, ou il est à l'abri dans une ferme).
// Usage : node tests/perdu.js (ANIMAL=LIEVRE, MAP=BOCAGE) ; captures : captures/perdu_*.png
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const A = process.env.ANIMAL || 'LIEVRE', MAP = process.env.MAP || 'BOCAGE';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, M]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 5, animal: A, level: 'DEBUTANT', hareMount: 'PIED', autostart: true })), [A, MAP]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  await p.evaluate(() => { if (audioCtx.state !== 'running') audioCtx.resume(); window._howl = 0; const o = window.playHoundVoice; window.playHoundVoice = function (pos, v, i, m, r, k) { if (k === 'HURLE') window._howl++; return o.apply(this, arguments); }; });
  const run = (sec) => p.evaluate((sec) => { state.isPaused = false; for (let i = 0; i < sec * 30 && state.gameStarted; i++) simStep(1 / 30); state.isPaused = true; }, sec);
  console.log(await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30 * 60 && !state.hasLaunched; i++) simStep(1 / 30); for (let i = 0; i < 30 * 30; i++) simStep(1 / 30);
    return `lancé : ${state.hasLaunched}, meute ${pack.length}`; }));
  // 1) un chien égaré, à 700 m
  const lose = (d) => p.evaluate((d) => { const c = camera.position, h = pack.filter(o => o.mode !== 'PERDU' && o.mode !== 'CAMION').slice(-1)[0], a = Math.random() * 6.283;
    let x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; for (let k = 0; k < 40 && (Math.abs(x) > CONFIG.pathLimit || Math.abs(z) > CONFIG.pathLimit || LT[getLandId(x, z)].water); k++) { const b = Math.random() * 6.283; x = c.x + Math.cos(b) * d; z = c.z + Math.sin(b) * d; }
    h.mesh.position.set(x, groundHeight(x, z), z); perduStart(h, 'riot'); window._lost = h; state.wind.set(0, 0, 0); return `${h.name} égaré à ${Math.round(Math.hypot(x - c.x, z - c.z))} m (mode ${h.mode})`; }, d);
  console.log(await lose(700));
  await run(70); console.log(await p.evaluate(() => `après 70 s : ${window._howl} hurlements ; sur la carte de la meute ? ${(() => { packMapKey(); const on = PMAP.open; closePackMap(); return on ? 'carte ouverte' : '-'; })()}, mode ${window._lost.mode}, à ${Math.round(window._lost.mesh.position.distanceTo(camera.position))} m`));
  console.log(await p.evaluate(() => { callPack(); return `R (la voix) à ${Math.round(window._lost.mesh.position.distanceTo(camera.position))} m : vient ? ${!!(window._lost.perdu && window._lost.perdu.come)}`; }));
  console.log(await p.evaluate(() => { piboler(); return `pibole : vient ? ${!!(window._lost.perdu && window._lost.perdu.come)}`; }));
  await run(150); console.log(await p.evaluate(() => `150 s plus tard : mode ${window._lost.mode}, retrouvés ${JSON.stringify(state.perdusFound)}`));
  // 2) un autre, à 1800 m : la retraite, le soir
  console.log(await lose(1800));
  console.log(await p.evaluate(() => { endGame(false, 'Test : la retraite'); const ui = document.getElementById('rech-ui'); return `à la retraite : panneau ${!!ui} — ${ui ? ui.innerText.slice(0, 160).replace(/\n/g, ' ') : ''}`; }));
  console.log(await p.evaluate(() => { rechercheStart('SOIR'); return `recherche ${state.recherche.kind}, au camion ${pack.filter(h => h.mode === 'CAMION').length}, égarés ${perdusList().length}, heure ${state.recherche.hour.toFixed(2)}`; }));
  if (process.env.MATIN) {   // la nuit tombe sans qu'on l'ait retrouvé : on revient le lendemain matin
    console.log(await p.evaluate(() => { const h0 = window._lost.mesh.position.clone(); rechercheEnd('nuit'); const ui = document.getElementById('rech-ui').innerText.slice(0, 120).replace(/\n/g, ' ');
      rechercheStart('MATIN'); const P = window._lost.perdu; return `nuit : « ${ui} » — matin : heure ${state.recherche.hour.toFixed(2)}, le chien a erré de ${Math.round(window._lost.mesh.position.distanceTo(h0))} m${P.ferme ? ', il est à l\'abri dans une ferme' : ''}`; }));
    console.log(await p.evaluate(() => { const h = window._lost.mesh.position, P = window._lost.perdu; camera.position.set(h.x + 20, groundHeight(h.x + 20, h.z) + 1.7, h.z); if (!P.ferme) piboler(); return `on s'approche à 20 m${P.ferme ? ' (la ferme)' : ', pibole'}`; }));
    await run(60); console.log(await p.evaluate(() => `1 min : mode ${window._lost.mode}, retrouvés ${JSON.stringify(state.perdusFound)}`)); await p.waitForTimeout(3000);
    console.log(await p.evaluate(() => { rechercheFin(); const s = document.getElementById('start-screen'); return `rapport : ${(s.innerText.match(/[^.\n]*(retrouvé|égaré|manque|ferme)[^.\n]*/g) || []).join(' | ')}`; }));
    console.log('erreurs', errs.slice(0, 6)); await b.close(); return; }
  await run(240); console.log(await p.evaluate(() => `4 min : heure ${state.recherche.hour.toFixed(2)}, crépuscule ${DUSK.e.toFixed(2)}, hurlements ${window._howl}, ${document.getElementById('timer-val').textContent}`));
  { const d = await p.evaluate(() => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(1100, 650); R.outputEncoding = renderer.outputEncoding; applySky();
      const cam = camera.clone(); cam.aspect = 1100 / 650; cam.updateProjectionMatrix(); R.render(scene, cam); return R.domElement.toDataURL('image/png'); }); require('fs').writeFileSync(CAPT + 'perdu_soir.png', Buffer.from(d.split(',')[1], 'base64')); }
  console.log(await p.evaluate(() => { piboler(); return `pibole de loin (${Math.round(window._lost.mesh.position.distanceTo(camera.position))} m) : vient ? ${!!window._lost.perdu.come}`; }));
  console.log(await p.evaluate(() => { const h = window._lost.mesh.position; rechTruckGo(h.x + 250, h.z + 150); return `le camion vous mène à ${Math.round(h.distanceTo(camera.position))} m du chien ; ${document.getElementById('timer-val').textContent}`; }));
  console.log(await p.evaluate(() => { piboler(); return `pibole : vient ? ${!!(window._lost.perdu && window._lost.perdu.come)}`; }));
  await run(180); console.log(await p.evaluate(() => `3 min : mode ${window._lost.mode}, retrouvés ${JSON.stringify(state.perdusFound)}, fin ${state.recherche && state.recherche.done}`));
  await p.waitForTimeout(3000);
  console.log(await p.evaluate(() => { const ui = document.getElementById('rech-ui'); return `panneau : ${ui ? ui.innerText.slice(0, 160).replace(/\n/g, ' ') : '-'}`; }));
  console.log(await p.evaluate(() => { rechercheFin(); const s = document.getElementById('start-screen'); return `rapport : ${s.style.display} — ${(s.innerText.match(/[^.\n]*(retrouvé|égaré|manque)[^.\n]*/g) || []).join(' | ')}`; }));
  console.log('erreurs', errs.slice(0, 6)); await b.close(); })();
