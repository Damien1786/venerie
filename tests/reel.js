// Le lieu réel : choix d'un lieu, téléchargement IGN (ou reprise dans la mémoire du navigateur), bâtisse du pays, vue du piqueux et carte.
// Usage : node tests/reel.js (LIEU=nieulle|chize|braconne, ANIMAL=LIEVRE) ; captures : captures/reel_*.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const LIEUX = { nieulle: { id: 'C17264', name: 'Nieulle-sur-Seudre', sub: 'commune (17)', lat: 45.75073, lon: -0.997807, kind: 'commune', insee: '17264' },
  chize: { id: 'Lchize', name: 'Forêt domaniale de Chizé', sub: 'forêt (79)', lat: 46.1233, lon: -0.4227, kind: 'foret' },
  braconne: { id: 'Lbraconne', name: 'Forêt domaniale de la Braconne', sub: 'forêt (16)', lat: 45.7277, lon: 0.3112, kind: 'foret' } };
const LIEU = LIEUX[process.env.LIEU || 'nieulle'], ANIMAL = process.env.ANIMAL || 'LIEVRE';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(300);
  await p.evaluate(([L, A]) => { localStorage.setItem('venerie-reel-sel', JSON.stringify(L)); setMapChoice('REEL'); refreshMapChoice(); selectedAnimal = A; reelPanel(); }, [LIEU, ANIMAL]);
  await p.screenshot({ path: CAPT + 'reel_menu.png' });
  const t0 = Date.now();
  await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => startGame())]);
  await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  console.log('prêt en', ((Date.now() - t0) / 1000).toFixed(1), 's');
  console.log(await p.evaluate(() => { const cnt = {}; for (let k = 0; k < landMap.length; k += 97) { const t = LT[landMap[k]].key; cnt[t] = (cnt[t] || 0) + 1; }
    const tot = Object.values(cnt).reduce((a, b) => a + b, 0), top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => k + ' ' + (100 * v / tot).toFixed(1) + '%').join(', ');
    return `${MAP_KEY} « ${MAP.name} » ${REEL && REEL.size} m — blocs ${blocks.length}, bâtiments ${buildings.length}, routes ${roadSegs.length}, haies ${hedgePts.length}, eaux ${waterways.length} (${waterways.slice(0, 4).map(w => w.name).join(', ')}), ponts ${bridges.length}, relief ${REEL.alt.min}–${REEL.alt.max} m\n  sols : ${top}\n  cantons : ${Object.values(SECTORS).map(s => s.name).join(', ')}`; }));
  await p.screenshot({ path: CAPT + 'reel_pret.png' });
  const mm = await p.evaluate(() => MM.terrain.toDataURL('image/png')); fs.writeFileSync(CAPT + 'reel_carte.png', Buffer.from(mm.split(',')[1], 'base64'));
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  await p.waitForFunction(() => !state.phase, null, { timeout: 120000 }).catch(() => {});
  const shot = async (name) => { const d = await p.evaluate(() => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(1100, 650); R.outputEncoding = renderer.outputEncoding;
      const cam = camera.clone(); cam.aspect = 1100 / 650; cam.updateProjectionMatrix(); R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  // trois vues : le rendez-vous, au bord d'un bois, au bourg (le bâtiment le plus entouré)
  const spots = await p.evaluate(() => { const o = []; const c = camera.position; o.push({ n: 'rdv', x: c.x, z: c.z, a: camera.rotation.y });
    for (let k = 0; k < 20000; k++) { const x = (Math.random() - 0.5) * 2 * (HALF - 200), z = (Math.random() - 0.5) * 2 * (HALF - 200); if (!LT[getLandId(x, z)].wood && LT[getLandId(x + 40, z)].wood && LT[getLandId(x + 80, z)].wood) { o.push({ n: 'bois', x: x - 30, z, a: -Math.PI / 2 }); break; } }
    let best = null, bn = 0; for (let q = 0; q < buildings.length; q += 3) { const B = buildings[q]; let n = 0; for (const C of buildings) if (Math.hypot(C.x - B.x, C.z - B.z) < 120) n++; if (n > bn) { bn = n; best = B; } }
    if (best) o.push({ n: 'bourg', x: best.x + 70, z: best.z + 50, a: Math.atan2(70, 50) }); return o; });
  for (const s of spots) { await p.evaluate(s => { state.isPaused = true; const c = camera.position; c.set(s.x, groundHeight(s.x, s.z) + 1.7, s.z); camera.rotation.set(-0.04, s.a, 0, 'YXZ'); streamWorld(true); for (let i = 0; i < 3; i++) streamWorld(true); }, s);
    await p.waitForTimeout(500); await shot(`reel_vue_${s.n}.png`); }
  console.log('vues :', spots.map(s => s.n).join(', '));
  console.log('erreurs :', errs.slice(0, 8)); await b.close(); })();
