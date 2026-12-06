// Les bâtiments ne se traversent pas : on lance l'animal droit sur des maisons, la meute derrière lui, et l'on compte
// les instants où l'animal ou un chien se trouve dans l'emprise d'un bâtiment (à 0,2 m près).
// Usage : node tests/batiments.js (MAP=BOCAGE, ANIMAL=LIEVRE, ESSAIS=6)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const MAP = process.env.MAP || 'BOCAGE', A = process.env.ANIMAL || 'LIEVRE', N = +(process.env.ESSAIS || 6);
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, M]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 7, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), [A, MAP]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log(await p.evaluate(() => { let none = 0; for (const B of buildings) if (obsFree(B.x, B.z, 0.1)) none++; return `${buildings.length} bâtiments, ${none} sans obstacle au centre`; }));
  console.log(await p.evaluate((N) => { state.isPaused = true;
    for (let i = 0; i < 30 * 40 && !state.hasLaunched; i++) simStep(1 / 30); if (!state.hasLaunched) { state.hasLaunched = true; state.animalState = 'FLUSH'; }
    const inside = (B, x, z) => { const ca = Math.cos(B.ang), sa = Math.sin(B.ang), dx = x - B.x, dz = z - B.z, u = dx * ca + dz * sa, v = -dx * sa + dz * ca; return Math.abs(u) < B.w / 2 - 0.2 && Math.abs(v) < B.d / 2 - 0.2; };
    const inAny = (x, z) => buildings.some(B => Math.hypot(B.x - x, B.z - z) < B.r + 1 && inside(B, x, z));
    const out = []; let tA = 0, tH = 0, steps = 0;
    const bs = buildings.filter(B => B.w * B.d > 30).sort(() => Math.random() - 0.5).slice(0, N);
    for (const B of bs) {
      const ang = Math.random() * Math.PI * 2, ux = Math.cos(ang), uz = Math.sin(ang), a = animalGroup.position;
      const x0 = B.x - ux * (B.r + 35), z0 = B.z - uz * (B.r + 35); a.set(x0, groundHeight(x0, z0), z0);
      state.animalState = 'FLUSH'; state.enduAnim = 60; state.refuge = null; state.refugeGo = null; state.refugeTried = true;
      rebuildPathTowards(x0, z0, B.x + ux * (B.r + 40), B.z + uz * (B.r + 40));
      let j = 0; for (const h of pack) if (!['REPOS', 'CAMION'].includes(h.mode)) { const hx = x0 - ux * (8 + j % 5), hz = z0 - uz * (8 + j % 5); j++; h.mesh.position.set(hx, groundHeight(hx, hz), hz); startVoie(h, mainLog.length - 1, null, false, true); }
      let iA = 0, iH = 0; for (let i = 0; i < 30 * 20; i++) { simStep(1 / 30); steps++; if (inAny(a.x, a.z)) iA++; for (const h of pack) if (h.mesh.visible && inAny(h.mesh.position.x, h.mesh.position.z)) iH++; }
      tA += iA; tH += iH; out.push(`${B.kind} ${B.w.toFixed(0)}×${B.d.toFixed(0)} : animal dedans ${iA} pas, chiens ${iH} chien×pas, l'animal est à ${Math.round(Math.hypot(a.x - B.x, a.z - B.z))} m`);
    }
    return out.join('\n') + `\nTOTAL sur ${steps} pas : animal ${tA}, chiens ${tH}`; }, N));
  console.log('erreurs', errs.slice(0, 6)); await b.close(); })();
