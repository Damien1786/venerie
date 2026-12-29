// (v9.95) Le sanglier et les chiens, terrain par terrain, avec les fonctions du jeu (animTerrK, le facteur chien du terrain, wadeV pour la nage) :
//  - à la nage, en eau profonde : le sanglier et un grand chien courant vont du même train ;
//  - aux champs (prairie, labour, semis), le chien couvre plus vite que le sanglier — et l'écart grandit sur une terre détrempée ;
//  - au fourré et dans la régénération, le sanglier va plus vite que les chiens (à la queue leu leu).
// On compare l'allure de menée du sanglier (cruiseMps) au train de menée d'un chien (houndV).
// Usage : node tests/vitesses_sanglier.js   (FILE=… pour une autre copie du jeu)
const { chromium } = require('playwright'); const path = require('path'), RACINE = path.resolve(__dirname, '..'), JEU = 'file://' + RACINE + '/' + (process.env.FILE || 'simulateur_venerie_pro.html');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 800, height: 500 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU, { timeout: 240000 });
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'FORET_SANGLIER', seed: 5, animal: 'SANGLIER', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => {
    const T = GAME_TYPES.SANGLIER, vA = T.cruiseMps, vH = houndV(), out = { vA, vH: +vH.toFixed(2), terrains: {} };
    const K = typeof animTerrK === 'function' ? animTerrK : t => t.water ? 1 : t.cover >= 0.5 ? Math.max(t.anim, 1) : t.anim;
    const lourds0 = state.lourds, w0 = state.weather;
    for (const k of ['PRAIRIE', 'LABOUR', 'SEMIS', 'CHAUME_MAIS', 'FUTAIE', 'SOUSBOIS', 'REGEN', 'FOURRE']) {
      const t = T_[k]; state.lourds = false; state.weather = Object.assign({}, w0, { key: 'SEC' }); const sec = vA * K(t) / (vH * t.hound);
      state.lourds = true; state.weather = Object.assign({}, w0, { key: 'BRUINE' }); const mouille = vA * K(t) / (vH * t.hound);
      out.terrains[k] = { sec: +sec.toFixed(2), detrempe: +mouille.toFixed(2) };
    }
    state.lourds = lourds0; state.weather = w0;
    // la nage : un point d'eau profonde, le sanglier et un grand chien courant (taille 1) lancés à leur train de menée
    let W = null; for (let n = 0; n < 400000 && !W; n++) { const x = (Math.random() * 2 - 1) * (CONFIG.mapLimit - 100), z = (Math.random() * 2 - 1) * (CONFIG.mapLimit - 100); if (LT[getLandId(x, z)].water === 2 && waterDepth(x, z) > 1.4) W = { x, z }; }
    if (W) { const bA = (animObj.mesh && animObj.mesh.userData.baseY) || 0.8, h = pack.find(q => Math.abs(((BREEDS[q.mesh.userData.breed] || {}).size || 1) - 1) < 0.08) || pack[0], bH = (h.mesh.userData.baseY || 0.5) * 1.16, sz = (BREEDS[h.mesh.userData.breed] || {}).size || 1;
      const sA = wadeV(W.x, W.z, bA, vA, SWIM_V.SANGLIER, T.sprintMps, {}), sH = wadeV(W.x, W.z, bH, vH, SWIM_V.CHIEN * (0.6 + 0.4 * Math.min(1, sz)), houndSV(), {});
      out.nage = { profondeur: +waterDepth(W.x, W.z).toFixed(2), sanglier: +sA.toFixed(2), chien: +sH.toFixed(2), taille: sz, rapport: +(sA / sH).toFixed(2) }; }
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  let bad = false; const t = r.terrains, ko = m => { bad = true; console.log('✘ ' + m); };
  if (!r.nage) ko("pas d'eau profonde"); else if (r.nage.rapport < 1.05 || r.nage.rapport > 1.35) ko(`à la nage, sanglier/chien = ${r.nage.rapport} (v10.44 : il nage un peu plus vite qu'eux, 1,05 à 1,35)`);
  for (const k of ['PRAIRIE', 'LABOUR', 'SEMIS']) { if (!(t[k].sec < 1)) ko(`${k} : le sanglier va plus vite que le chien`); if (!(t[k].detrempe < t[k].sec)) ko(`${k} détrempé : l'écart ne grandit pas`); }
  for (const k of ['FOURRE', 'REGEN']) if (!(t[k].sec > 1)) ko(`${k} : le chien va plus vite que le sanglier`);
  console.log('erreurs', errs.slice(0, 3)); console.log(bad || errs.length ? 'ÉCHEC' : 'OK'); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
