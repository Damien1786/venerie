// Le point d'attaque (v9.43) : le territoire réel centré sur un point GPS plutôt que sur le centre de la commune ou de la forêt.
// Lecture des coordonnées (décimales, degrés-minutes-secondes, lien de carte) ; la carte où l'on pose le point (photo aérienne IGN) ;
// le point gardé pour ce lieu ; le pays téléchargé autour du point (réseau nécessaire) ; le rendez-vous près du point ;
// la limite de la commune de l'ACCA reconnue même quand le point est en bordure.
// Usage : node tests/point_attaque.js   (SANS_RESEAU=1 : seulement la lecture des coordonnées et la carte)   captures : captures/point_attaque_*.png
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
require('fs').mkdirSync(CAPT, { recursive: true });
const LIEU = { id: 'C17265', name: 'Nieulle-sur-Seudre', sub: 'commune (17) — le territoire de l\'ACCA', lat: 45.75073, lon: -0.997807, kind: 'commune', insee: '17265' };
const PT = { lat: 45.7552, lon: -0.9823 };   // ≈ 1,3 km au nord-est du bourg
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1100, height: 900 } }); const errs = []; let bad = 0;
  const ok = (c, t) => { console.log((c ? '✔ ' : '✘ ') + t); if (!c) bad++; };
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(300);
  // 1. les coordonnées
  const g = await p.evaluate(() => [["45.7552, -0.9823"], ["45,7552 ; -0,9823"], ["45°45'18.7\"N 0°58'56.3\"O"], ["N 45° 45.312' W 0° 58.938'"], ["https://www.google.com/maps/@45.7552,-0.9823,16z"], ["bonjour"]].map(([q]) => reelParseGps(q)));
  ok(g.slice(0, 5).every(r => r && Math.abs(r.lat - 45.7552) < 1e-4 && Math.abs(r.lon + 0.9823) < 1e-4) && g[5] === null, 'coordonnées lues sous cinq écritures (décimales, virgule, DMS, degrés-minutes, lien Google Maps) : ' + JSON.stringify(g[2]));
  const srch = await p.evaluate(() => reelSearch("45°45'18.7\"N 0°58'56.3\"O"));
  ok(srch.length === 1 && srch[0].kind === 'point', 'la recherche accepte les coordonnées en degrés-minutes-secondes');
  // 2. la carte du point d'attaque
  await p.evaluate(L => { localStorage.setItem('venerie-reel-sel', JSON.stringify(L)); localStorage.removeItem('venerie-reel-depart'); setMapChoice('REEL'); refreshMapChoice(); selectedAnimal = 'LIEVRE'; reelPanel(); reelPick(reelSel()); }, LIEU);
  const img = await p.waitForFunction(() => { const i = document.getElementById('rp-img'); return i && i.complete && (i.naturalWidth > 0 || /indisponible/.test(document.getElementById('rp-wait').textContent)) ? i.naturalWidth : false; }, null, { timeout: 60000 }).then(h => h.jsonValue()).catch(() => 0);
  ok(true, 'photo aérienne : ' + (img ? img + ' px' : 'indisponible (pas de réseau)'));
  const box = await p.evaluate(() => { const r = document.getElementById('rp-map').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await p.mouse.click(box.x + box.w * 0.72, box.y + box.h * 0.36);
  const pick = await p.evaluate(() => ({ pt: RP.pt, info: document.getElementById('rp-info').textContent, sq: document.getElementById('rp-sq').style.width }));
  ok(pick.pt && pick.pt.lat > LIEU.lat && pick.pt.lon > LIEU.lon && /nord-est/.test(pick.info), 'un clic pose le point au nord-est : ' + pick.info);
  await p.screenshot({ path: CAPT + 'point_attaque_carte.png' });
  await p.fill('#rp-q', '45.7552, -0.9823'); await p.click('#reel-pt button:text-is("Aller")');
  ok(await p.evaluate(P => RP.pt && Math.abs(RP.pt.lat - P.lat) < 1e-6, PT), 'les coordonnées tapées déplacent le point');
  await p.click('#rp-ok');
  const st = await p.evaluate(() => ({ dep: reelDeps()['C17265'], at: reelAt(reelSel()), key: reelKey(reelAt(reelSel()), 3000), panel: document.getElementById('reel-pick').textContent, ov: !!document.getElementById('reel-pt') }));
  ok(st.dep && st.at.dep && st.at.o && Math.abs(st.at.o.lat - LIEU.lat) < 1e-6 && !st.ov, 'le point est gardé pour ce lieu, le centre d\'origine aussi');
  ok(/@45\.75520,-0\.98230$/.test(st.key), 'le paquet de ce point a sa propre clé : ' + st.key);
  ok(/Point d'attaque : 45\.75520, -0\.98230/.test(st.panel) && /est du centre/.test(st.panel), 'l\'écran de départ montre le point : ' + (st.panel.match(/🎯 Point d'attaque[^⟲🎯]*/) || [''])[0].trim());
  await p.screenshot({ path: CAPT + 'point_attaque_menu.png' });
  // la carrière : le point d'un lieu du calendrier
  await p.evaluate(() => { reelPick(evsPlace('EPARGNES'), () => { window._done = 1; }); RP.pt = { lat: 45.5600, lon: -0.7900 }; reelPickOk(); });
  ok(await p.evaluate(() => window._done === 1 && !!reelDeps()['EVS_EPARGNES'] && reelAt(evsPlace('EPARGNES')).dep), 'carrière : le point d\'attaque d\'un lieu du calendrier (Épargnes) est gardé');
  // une forêt domaniale : les forêts publiques (parcelles, routes forestières, étoiles) et les limites de communes par-dessus la photo
  await p.evaluate(() => reelPick({ id: 'Lchize', name: 'Forêt domaniale de Chizé', sub: 'forêt (79)', lat: 46.1233, lon: -0.4227, kind: 'foret' }));
  const fp = await p.waitForFunction(() => { const a = document.getElementById('rp-fp'), b = document.getElementById('rp-lim'); return a.complete && b.complete && document.getElementById('rp-img').complete ? [a.naturalWidth, b.naturalWidth, a.style.display] : false; }, null, { timeout: 60000 }).then(h => h.jsonValue()).catch(() => null);
  ok(fp && fp[2] === 'block', 'forêt domaniale : la couche des forêts publiques est allumée d\'office (' + JSON.stringify(fp) + ')');
  const bx2 = await p.evaluate(() => { const r = document.getElementById('rp-map').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await p.mouse.click(bx2.x + bx2.w * 0.36, bx2.y + bx2.h * 0.62); await p.waitForTimeout(300);
  await p.screenshot({ path: CAPT + 'point_attaque_foret.png' }); await p.evaluate(() => reelPickClose());
  if (process.env.SANS_RESEAU) { console.log('erreurs :', errs.slice(0, 5)); console.log(bad || errs.length ? 'ÉCHEC' : 'TOUT BON'); await b.close(); process.exit(bad || errs.length ? 1 : 0); }
  // 3. le pays bâti autour du point
  const t0 = Date.now();
  await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => startGame())]);
  await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  const w = await p.evaluate(P => { const main = REEL.lim.filter(l => reelLimMain(l)); return { dep: REEL.dep, lat0: REEL.lat0, lon0: REEL.lon0, o: REEL.o, main: main.map(l => l.k + ':' + l.n + (l.c ? ' ' + l.c : '')), communes: REEL.lim.filter(l => l.k === 'C').map(l => l.n) }; }, PT);
  console.log('prêt en', ((Date.now() - t0) / 1000).toFixed(1), 's —', JSON.stringify(w));
  ok(w.dep && Math.abs(w.lat0 - PT.lat) < 1e-6 && Math.abs(w.lon0 - PT.lon) < 1e-6, 'le pays est centré sur le point d\'attaque');
  ok(w.o && Math.hypot(w.o[0], w.o[1]) > 1000 && w.o[0] < 0 && w.o[1] > 0, 'le centre du bourg est à ' + Math.round(Math.hypot(w.o[0], w.o[1])) + ' m au sud-ouest du point');
  ok(w.main.length >= 1 && w.main.every(m => m === 'C:Nieulle-sur-Seudre 17265'), 'la limite de l\'ACCA est bien celle de Nieulle-sur-Seudre (' + w.main.join(', ') + ')');
  const mm = await p.evaluate(() => MM.terrain.toDataURL('image/png')); require('fs').writeFileSync(CAPT + 'point_attaque_pays.png', Buffer.from(mm.split(',')[1], 'base64'));
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const rdv = await p.evaluate(() => Math.round(Math.hypot(camera.position.x, camera.position.z)));
  ok(rdv < 700, 'le rendez-vous est près du point d\'attaque : à ' + rdv + ' m');
  console.log('erreurs :', errs.slice(0, 5)); ok(!errs.length, 'pas d\'erreur JS');
  console.log(bad ? 'ÉCHEC' : 'TOUT BON'); await b.close(); process.exit(bad ? 1 : 0);
})();
