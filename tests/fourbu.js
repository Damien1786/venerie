// Le chien fourbu (v9.49) : il ne se couche plus d'un coup — il ne peut plus que marcher, reste en arrière, peut se perdre ;
// à bout, il se couche en rond ; perdu et couché, il ne vient pas à la pibole : on le retrouve le soir (en allant jusqu'à lui) ou le lendemain matin.
// Usage : node tests/fourbu.js (ANIMAL=LIEVRE, MAP=BOCAGE) ; captures : captures/fourbu_rond.png
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const A = process.env.ANIMAL || 'LIEVRE', MAP = process.env.MAP || 'BOCAGE';
let ok = true; const chk = (c, m) => { console.log((c ? '  ok  ' : '  ÉCHEC ') + m); if (!c) ok = false; };
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, M]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 5, animal: A, level: 'DEBUTANT', hareMount: 'PIED', autostart: true })), [A, MAP]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log(await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30 * 60 && !state.hasLaunched; i++) simStep(1 / 30); if (!state.hasLaunched) { state.hasLaunched = true; state.animalState = 'FLUSH'; }   // (v10.17) pas lancé en une minute : on le lance (avant le lancer, un chien ne se perd pas)
    for (let i = 0; i < 30 * 20; i++) simStep(1 / 30);
    state.launchT = state.elapsed - 400; window.NO_PRISE = true; return `lancé : ${state.hasLaunched}, meute ${pack.length}`; }));
  // 1) un chien qui chasse est à bout de souffle : il devient fourbu — il marche, il ne se couche pas
  const r1 = await p.evaluate(() => { const h = pack.find(o => ['VOIE', 'RALLIE', 'QUETE', 'DEFAUT'].includes(o.mode)) || pack[0]; window._f = h; h.stamina = 10; let vmax = 0, lie = 0, n = 0;
    const NP = window.perduStart; window.perduStart = () => {};   // (pas encore perdu : on regarde d'abord son allure)
    for (let i = 0; i < 30 * 25; i++) { simStep(1 / 30); if (h.fourbu && h.fourbu.bout !== Infinity) h.fourbu.bout = Infinity; n++; if (i > 15) vmax = Math.max(vmax, h.speedNow || 0); if (h.mode === 'REPOS') lie++; }
    window.perduStart = NP; return { fourbu: !!h.fourbu, v: h.fourbu && h.fourbu.v, vmax: +vmax.toFixed(2), repos: lie, mode: h.mode, st: +h.stamina.toFixed(1), name: h.name }; });
  console.log('  ', JSON.stringify(r1));
  chk(r1.fourbu && r1.repos === 0 && r1.vmax <= 1.8, `fourbu, ${r1.name} ne se couche pas : il ne peut plus que marcher (au plus ${r1.vmax} m/s en 25 s, mode ${r1.mode})`);
  // 5) à l'extrême, sans se perdre : à bout, il se couche en rond près de la meute, et se relève une fois refait
  const r5 = await p.evaluate(() => { const g = pack.find(o => o !== window._f && o.mode !== 'CAMION' && o.mode !== 'PERDU'); if (!g) return { none: true };
    g.mode = 'RALLIE'; g.stamina = 10; g.fourbu = null; for (let i = 0; i < 3; i++) simStep(1 / 30); if (g.fourbu) g.fourbu.bout = 0; for (let i = 0; i < 5; i++) simStep(1 / 30);
    const G = g.mesh.userData.gltf; return { mode: g.mode, couche: !!(g.fourbu && g.fourbu.couche), curl: G && G.curl }; });
  console.log('  ', JSON.stringify(r5));
  chk(r5.none || (r5.mode === 'REPOS' && r5.couche), `à bout, sans être perdu, il se couche en rond (${r5.mode})`);
  // 2) au pas, il reste en arrière : seul, loin de tout, il se perd ; il erre un peu, puis, épuisé, se couche en rond
  const r2 = await p.evaluate(() => { const h = window._f, c = camera.position; let x = c.x + 600, z = c.z; for (let k = 0; k < 40 && LT[getLandId(x, z)].water; k++) { x = c.x + 600 * Math.cos(k); z = c.z + 600 * Math.sin(k); }
    for (const o of pack) if (o !== h && o.mesh.position.distanceTo(new THREE.Vector3(x, 0, z)) < 300) o.mesh.position.x += 600;
    h.mesh.position.set(x, groundHeight(x, z), z); h.stamina = 10; if (h.mode === 'REPOS') h.mode = 'RALLIE'; let t = 0;
    for (; t < 30 * 120 && h.mode !== 'PERDU'; t++) { simStep(1 / 30); h.mesh.position.set(x, groundHeight(x, z), z); }
    const P = h.perdu; if (P) P.coucheT = 5; for (let i = 0; i < 30 * 8; i++) simStep(1 / 30);
    const p0 = h.mesh.position.clone(), G = h.mesh.userData.gltf, c0 = c.clone(); c.set(p0.x + 40, groundHeight(p0.x + 40, p0.z) + 1.7, p0.z); for (let i = 0; i < 30 * 2; i++) simStep(1 / 30); c.copy(c0); return { perdu: h.mode === 'PERDU', why: P && P.why, apres: +(t / 30).toFixed(0), couche: !!(P && P.couche), curl: G && G.curl, cur: G && G.cur, x: p0.x, z: p0.z }; });
  console.log('  ', JSON.stringify(r2));
  chk(r2.perdu && r2.why === 'fourbu', `resté seul en arrière (600 m), il se perd (au bout de ${r2.apres} s)`);
  chk(r2.couche && r2.curl === 1, `épuisé, seul, il se couche en rond (animation ${r2.cur})`);
  // la capture : couché en rond
  { const d = await p.evaluate(() => { const h = window._f, q = h.mesh.position, c = camera.position, c0 = c.clone(); c.set(q.x + 12, groundHeight(q.x + 12, q.z) + 1.7, q.z); for (let i = 0; i < 90; i++) simStep(1 / 30); c.copy(c0); const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(800, 520); R.outputEncoding = renderer.outputEncoding;
      const cam = new THREE.PerspectiveCamera(38, 800 / 520, 0.05, 400), gy = groundHeight(q.x, q.z); cam.position.set(q.x + 1.3, gy + 1.5, q.z + 1.1); cam.lookAt(q.x, gy + 0.15, q.z); streamWorld(true); R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
    fs.mkdirSync(CAPT, { recursive: true }); fs.writeFileSync(CAPT + 'fourbu_rond.png', Buffer.from(d.split(',')[1], 'base64')); }
  // 3) on pibole de 300 m : il ne vient pas (à bout), il répond — on le trouve à l'oreille
  const r3 = await p.evaluate(() => { const h = window._f, q = h.mesh.position, c = camera.position; c.set(q.x + 300, groundHeight(q.x + 300, q.z) + 1.7, q.z); const h0 = window._howl || 0; let howl = 0;
    const o = window.playHoundVoice; window.playHoundVoice = function (pos, v, i, m, r, k) { if (pos === q) howl++; return o.apply(this, arguments); };
    piboler(); const p0 = q.clone(); for (let i = 0; i < 30 * 30; i++) simStep(1 / 30); window.playHoundVoice = o;
    return { bouge: +q.distanceTo(p0).toFixed(2), voix: howl, mode: h.mode }; });
  console.log('  ', JSON.stringify(r3));
  chk(r3.mode === 'PERDU' && r3.bouge < 0.3 && r3.voix >= 1, `à la pibole, couché en rond, il ne vient pas (${r3.bouge} m) mais il donne de la voix (${r3.voix} fois en 30 s)`);
  // 4) le soir, en camion : on va jusqu'à lui
  const r4 = await p.evaluate(() => { const h = window._f; endGame(false, 'Test : la retraite'); rechercheStart('SOIR'); const P = h.perdu, q = h.mesh.position, c = camera.position;
    const st = { soir: state.recherche && state.recherche.kind, couche: !!(P && P.couche) }; c.set(q.x + 5, groundHeight(q.x + 5, q.z) + 1.7, q.z); for (let i = 0; i < 30 * 2; i++) simStep(1 / 30);
    return Object.assign(st, { mode: h.mode, found: JSON.stringify(state.perdusFound) }); });
  console.log('  ', JSON.stringify(r4));
  chk(r4.couche && /soir/.test(r4.found) && r4.mode !== 'PERDU', `le soir, toujours couché : on va jusqu'à lui et on le retrouve (${r4.found})`);
  chk(!errs.length, 'pas d\'erreur ' + errs.slice(0, 4).join(' | '));
  console.log(ok ? 'TOUT BON' : 'À REVOIR'); await b.close(); process.exit(ok ? 0 : 1); })();
