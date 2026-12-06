// Les cartes (M, Maj+K) : molette pour zoomer, glisser pour déplacer (sans que le glisser vaille un ordre), ＋/−, recentrer ;
// en lieu réel, le fond « Plan IGN » pour voir où l'on est sur la vraie carte.
// Usage : node tests/cartes.js (LIEU=nieulle ; MAP=BOCAGE pour un pays inventé) ; captures : captures/carte_*.png
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const LIEU = { id: 'C17264', name: 'Nieulle-sur-Seudre', sub: 'commune (17)', lat: 45.75073, lon: -0.997807, kind: 'commune', insee: '17264' }, MAP = process.env.MAP || 'REEL';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1100, height: 760 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(300);
  if (MAP === 'REEL') { await p.evaluate((L) => { localStorage.setItem('venerie-reel-sel', JSON.stringify(L)); setMapChoice('REEL'); refreshMapChoice(); selectedAnimal = 'LIEVRE'; reelPanel(); }, LIEU);
    await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => startGame())]); }
  else { await p.evaluate((M) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 7, animal: 'LIEVRE', level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), MAP); await p.reload({ timeout: 240000 }); }
  await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  await p.waitForFunction(() => !state.phase, null, { timeout: 120000 }).catch(() => {});
  await p.evaluate(() => { for (let i = 0; i < 30 * 20; i++) simStep(1 / 30); packMapKey(); });
  const cv = await p.$('#pack-canvas'), bb = await cv.boundingBox(), cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
  const V = async (k) => p.evaluate((k) => { const V = MAPV[k], T = k === 'pack' ? PMAP.tf : MAPV.ttf; return `zoom ${V.zoom.toFixed(2)} décalage (${Math.round(V.ox)}, ${Math.round(V.oz)}) m, rayon ${Math.round(T.R)} m, ouverte ${k === 'pack' ? PMAP.open : state.truckMapOpen}`; }, k);
  console.log('M ouverte :', await V('pack')); await p.screenshot({ path: CAPT + 'carte_meute.png' });
  await p.mouse.move(cx + 80, cy - 40); for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(60); }
  console.log('molette ×4 :', await V('pack'));
  await p.mouse.move(cx, cy); await p.mouse.down(); for (let i = 1; i <= 10; i++) await p.mouse.move(cx - i * 15, cy + i * 8); await p.mouse.up();
  console.log('glissé :', await V('pack'), '; ordre donné ?', await p.evaluate(() => !!state.goTo));
  await p.screenshot({ path: CAPT + 'carte_meute_zoom.png' });
  if (MAP === 'REEL') { await p.evaluate(() => mapIgnToggle()); await p.waitForFunction(() => MAPV.ign && (MAPV.ign.ok || MAPV.ign.err), null, { timeout: 60000 });
    console.log('Plan IGN :', await p.evaluate(() => `ok=${MAPV.ign.ok} ${MAPV.ign.img.naturalWidth}px`)); await p.evaluate(() => drawPackMap()); await p.screenshot({ path: CAPT + 'carte_ign.png' }); }
  await p.evaluate(() => { mapViewReset(MAPV.pack); drawPackMap(); }); console.log('recentrée :', await V('pack'));
  await p.evaluate(() => { closePackMap(); truckKey(true); });
  const tv = await (await p.$('#truck-canvas')).boundingBox(); await p.mouse.move(tv.x + tv.width / 2, tv.y + tv.height / 2); for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(60); }
  console.log('Maj+K, molette ×5 :', await V('truck'));
  const nv = await p.evaluate(() => (state.valets || []).length); await p.mouse.down(); await p.mouse.move(tv.x + tv.width / 2 + 120, tv.y + tv.height / 2 + 60, { steps: 8 }); await p.mouse.up();
  console.log('glissé :', await V('truck'), '; valet posté par erreur ?', await p.evaluate((nv) => (state.valets || []).length > nv, nv));
  await p.mouse.click(tv.x + tv.width / 2, tv.y + tv.height / 2); console.log('clic : valets', await p.evaluate(() => (state.valets || []).map(v => `${v.name} à (${Math.round(v.x)}, ${Math.round(v.z)})`).join(', ')));
  await p.screenshot({ path: CAPT + 'carte_camion.png' });
  console.log('erreurs', errs.slice(0, 6)); await b.close(); })();
