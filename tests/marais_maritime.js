// (v9.70, revu v9.71) Le marais maritime (marais du Bas-Médoc, mares de tonne) d'après la BD TOPO de l'IGN.
// Le marais est une prairie où l'eau est à fleur de terre (elle luit dans les creux), avec des flaques de quelques centimètres ;
// les mares de tonne sont de vraies mares, visibles, de 50 cm au plus ; les fossés en eau (jalles, canaux étroits) sont plus profonds.
// On compte : l'eau profonde, l'eau basse, la prairie de marais ; on mesure au milieu des mares la profondeur et la hauteur de l'eau au-dessus du sol dessiné,
// la profondeur des flaques et des fossés, et l'allure du chien, du sanglier et du cheval dans la mare et sur la prairie du marais.
// Attendu : de la prairie de marais ; mares ≤ 0,5 m et l'eau dessinée au moins 20 cm au-dessus du fond ; flaques ≤ 15 cm ; fossés ≥ 0,5 m ;
// sur la prairie du marais, le chien à son plein train ; dans la mare, le chien au moins à 1,5 m/s.
// Usage : node tests/marais_maritime.js [fichier=simulateur_venerie_pro.html]   (réseau : data.geopf.fr, ou la mémoire du navigateur)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.argv[2] || 'simulateur_venerie_pro.html');
const LIEU = { id: 'Lmedoc', name: 'Marais du Bas-Médoc', sub: 'marais (33)', lat: 45.43, lon: -1.04, kind: 'foret' };
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 600 } });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('dialog', d => d.accept());
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(300);
  await p.evaluate(L => { localStorage.setItem('venerie-reel-sel', JSON.stringify(L)); setMapChoice('REEL'); refreshMapChoice(); selectedAnimal = 'SANGLIER'; reelPanel(); }, LIEU);
  await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => startGame())]);
  await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => { const DM = typeof depthMap !== 'undefined' ? depthMap : null, WM = typeof wetMap !== 'undefined' ? wetMap : null;
    let eau = 0, gue = 0, wet = 0; for (let k = 0; k < landMap.length; k++) { const w = LT[landMap[k]].water; if (w === 2) eau++; else if (w === 1) gue++; if (WM && WM[k]) wet++; }
    const pick = (test, n, ring) => { const o = []; for (let t = 0; t < 600000 && o.length < n; t++) { const x = (Math.random() * 2 - 1) * (HALF - 50), z = (Math.random() * 2 - 1) * (HALF - 50), k = cellIdx(x, z); if (!test(k)) continue;
        let ok = true; for (let a = 0; a < 8 && ok && ring; a++) if (!test(cellIdx(x + Math.cos(a * 0.785) * ring, z + Math.sin(a * 0.785) * ring))) ok = false; if (ok) o.push([x, z]); } return o; };
    const isMare = k => landMap[k] === T_.GUE.id && (DM ? DM[k] >= 30 && DM[k] <= 55 : true);
    const mares = pick(isMare, 40, 8), flaques = DM ? pick(k => landMap[k] === T_.GUE.id && DM[k] > 0 && DM[k] < 20, 30, 0) : [], fosses = DM ? pick(k => DM[k] >= 70 && landMap[k] === T_.GUE.id, 30, 0) : [], prairie = WM ? pick(k => WM[k] === 1, 30, 3) : [];
    const h = pack[0], hb = (h.mesh.userData.baseY || 0.5) * 1.16, ab = (animObj.mesh && animObj.mesh.userData.baseY) || 0.8, T = GAME_TYPES.SANGLIER, sz = (BREEDS[h.mesh.userData.breed] || {}).size || 1;
    const dogV = (x, z) => { const t = getTerrainData(x, z); return t.water ? wadeV(x, z, hb, houndV() * 1.07, SWIM_V.CHIEN * (0.6 + 0.4 * sz), houndSV()) : houndV() * 1.07 * t.hound; };
    const med = a => a.length ? +a.slice().sort((p, q) => p - q)[a.length >> 1].toFixed(2) : null, max = a => a.length ? +Math.max(...a).toFixed(2) : null, min = a => a.length ? +Math.min(...a).toFixed(2) : null;
    const dM = mares.map(([x, z]) => waterDepth(x, z)), vis = mares.map(([x, z]) => waterLevel(x, z) - groundHeight(x, z));
    return { eau, gue, wet, nM: mares.length, mare: { prof: med(dM), max: max(dM), eauVisible: med(vis), visMin: min(vis) }, flaque: { n: flaques.length, max: max(flaques.map(([x, z]) => waterDepth(x, z))) }, fosse: { n: fosses.length, med: med(fosses.map(([x, z]) => waterDepth(x, z))) },
      chien: { prairie: med(prairie.map(([x, z]) => dogV(x, z))), mare: med(mares.map(([x, z]) => dogV(x, z))), sec: +(houndV() * 1.07).toFixed(1) },
      sanglier: med(mares.map(([x, z]) => wadeV(x, z, ab, T.sprintMps * 0.8, SWIM_V.SANGLIER, T.sprintMps))), cheval: med(mares.map(([x, z]) => wadeV(x, z, 1.3, 11, SWIM_V.CHEVAL, 18))) }; });
  console.log(JSON.stringify(r));
  const f = [];
  if (!r.wet) f.push('pas de prairie de marais (le marais est une nappe d\'eau)');
  if (!r.nM) f.push('pas de mare trouvée'); else { if (r.mare.max > 0.5) f.push(`mare trop profonde : ${r.mare.max} m`); if (r.mare.eauVisible < 0.2) f.push(`l'eau des mares ne se voit guère : ${r.mare.eauVisible} m au-dessus du fond`); if (r.chien.mare < 1.5) f.push(`chien trop lent dans la mare : ${r.chien.mare} m/s`); }
  if (r.flaque.n && r.flaque.max > 0.15) f.push(`flaque trop profonde : ${r.flaque.max} m`);
  if (r.fosse.n && r.fosse.med < 0.5) f.push(`fossés trop peu profonds : ${r.fosse.med} m`);
  if (r.chien.prairie != null && r.chien.prairie < 0.9 * r.chien.sec) f.push(`chien freiné sur la prairie du marais : ${r.chien.prairie} m/s`);
  console.log(`eau profonde ${r.eau} m², eau basse ${r.gue} m², prairie de marais ${r.wet} m² · mares : ${r.mare.prof} m au milieu (max ${r.mare.max}), eau dessinée ${r.mare.eauVisible} m au-dessus du fond · flaques ≤ ${r.flaque.max} m (${r.flaque.n}) · fossés ${r.fosse.med} m (${r.fosse.n}) · chien : prairie ${r.chien.prairie} m/s, mare ${r.chien.mare} m/s (à sec ${r.chien.sec}) · sanglier dans la mare ${r.sanglier} m/s · cheval ${r.cheval} m/s`);
  console.log(f.length ? 'ÉCHEC : ' + f.join(' ; ') : 'OK — prairie de marais à l\'eau affleurante, mares visibles de 50 cm au plus, fossés plus profonds');
  await b.close(); process.exit(f.length ? 1 : 0); })();
