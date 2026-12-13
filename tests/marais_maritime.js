// (v9.70) Le marais maritime (mares de tonne, marais du Bas-Médoc) : l'eau n'y dépasse guère le haut des bottes, entre mi-mollet et genou.
// On charge un lieu réel (IGN BD TOPO), on compte l'eau profonde (EAU, on y nage) et l'eau basse (GUE, 10 à 45 cm), puis, au milieu des mares,
// on mesure la profondeur et ce que permet l'eau au chien de meute, au sanglier et au cheval (wadeV, la loi du jeu).
// Attendu : les mares et le marais sont en eau basse ; la profondeur au milieu ≤ 0,5 m ; le chien n'y nage pas et y va au moins à 3 m/s,
// et pas moins de la moitié du train du sanglier.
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
  const r = await p.evaluate(() => { let eau = 0, gue = 0; for (let k = 0; k < landMap.length; k++) { const w = LT[landMap[k]].water; if (w === 2) eau++; else if (w === 1) gue++; }
    // les points d'eau basse à plus de 5 m du bord
    const pts = []; for (let n = 0; n < 400000 && pts.length < 60; n++) { const x = (Math.random() * 2 - 1) * (HALF - 50), z = (Math.random() * 2 - 1) * (HALF - 50);
      if (LT[getLandId(x, z)].water !== 1) continue; let ok = true; for (let a = 0; a < 8 && ok; a++) if (LT[getLandId(x + Math.cos(a * 0.785) * 5, z + Math.sin(a * 0.785) * 5)].water !== 1) ok = false; if (ok) pts.push([x, z]); }
    const h = pack[0], hb = (h.mesh.userData.baseY || 0.5) * 1.16, ab = (animObj.mesh && animObj.mesh.userData.baseY) || 0.8, T = GAME_TYPES.SANGLIER;
    const sz = (BREEDS[h.mesh.userData.breed] || {}).size || 1, dog = [], boar = [], horse = [], dep = [];
    for (const [x, z] of pts) { dep.push(waterDepth(x, z)); dog.push(wadeV(x, z, hb, houndV() * 1.07, SWIM_V.CHIEN * (0.6 + 0.4 * sz), houndSV()));
      boar.push(wadeV(x, z, ab, T.sprintMps * 0.8, SWIM_V.SANGLIER, T.sprintMps)); horse.push(wadeV(x, z, 1.3, 11, SWIM_V.CHEVAL, 18)); }
    const med = a => a.length ? +a.slice().sort((p, q) => p - q)[a.length >> 1].toFixed(2) : null, max = a => a.length ? +Math.max(...a).toFixed(2) : null;
    return { lieu: MAP.name, eau, gue, n: pts.length, prof: { med: med(dep), max: max(dep) }, chien: med(dog), sanglier: med(boar), cheval: med(horse), hb, ab, sec: { chien: +(houndV() * 1.07).toFixed(1), sanglier: +(T.sprintMps * 0.8).toFixed(1) } }; });
  console.log(JSON.stringify(r));
  const fails = [];
  if (r.gue < r.eau) fails.push(`plus d'eau profonde (${r.eau}) que d'eau basse (${r.gue})`);
  if (!r.n) fails.push("pas de point d'eau basse trouvé");
  else { if (r.prof.max > 0.5) fails.push(`trop profond : ${r.prof.max} m`);
    if (r.chien < 3) fails.push(`chien trop lent dans l'eau basse : ${r.chien} m/s`);
    if (r.chien < 0.5 * r.sanglier) fails.push(`chien ${r.chien} m/s < moitié du sanglier ${r.sanglier} m/s`); }
  console.log(`eau profonde ${r.eau} m², eau basse ${r.gue} m² ; au milieu des mares : ${r.prof.med} m (max ${r.prof.max}) ; dans l'eau : chien ${r.chien} m/s (à sec ${r.sec.chien}), sanglier ${r.sanglier} m/s (à sec ${r.sec.sanglier}), cheval ${r.cheval} m/s`);
  console.log(fails.length ? 'ÉCHEC : ' + fails.join(' ; ') : 'OK — le marais se passe dans l\'eau aux genoux, la meute y suit le sanglier');
  await b.close(); process.exit(fails.length ? 1 : 0); })();
