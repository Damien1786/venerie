// (v9.53) La meute en chasse, sans le joueur (le piqueux suit seul) : chiens superposés (corps qui se chevauchent : moins de 0,55 m entre deux chiens
// de côté, moins de 0,95 m l'un derrière l'autre) et chiens « qui courent sur place » (animés au trot ou au galop, mais qui n'avancent pas).
// On relève, toutes les 0,5 s de chasse, les paires de chiens chevauchées (et leur mode) et les chiens qui courent sur place depuis plus d'une seconde.
// Usage : node tests/meute_physique.js (ANIMAL=CHEVREUIL, SEED=21, MIN=6 minutes de chasse, FILE= une autre version pour comparer)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const ANIMAL = process.env.ANIMAL || 'CHEVREUIL', MIN = +process.env.MIN || 6;
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 560 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, S]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: S, animal: A, level: 'INTERMEDIAIRE', autostart: true })), [ANIMAL, +process.env.SEED || 21]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; window.NO_PERDU = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate((MIN) => {
    const out = { allures: {}, allureTot: {}, echant: 0, pairesSuperposees: 0, parMode: {}, surPlace: 0, surPlaceChiens: new Set(), surPlaceMode: {}, lance: false, exemples: [], avance: [] };
    const last = new Map();
    for (let i = 0; i < 30 * 60 * MIN; i++) {
      if (isMounted()) state.autoRide = true; state.isPaused = false; simStep(1 / 30); state.timeRemaining = Math.max(state.timeRemaining, 3000);
      if (state.hasLaunched) out.lance = true;
      for (const h of pack) { const p = h.mesh.position, L = last.get(h) || { x: p.x, z: p.z, t: 0, run: 0 };   // courir sur place : animé vite, n'avance pas
        const mv = Math.hypot(p.x - L.x, p.z - L.z); L.x = p.x; L.z = p.z; last.set(h, L);
        const G = h.mesh.userData.gltf, anim = G ? G.cur : '?';   // ce qu'on voit : l'animation jouée (trot ou galop) sur un chien qui n'avance pas
        L.run = h.mesh.visible && (anim === 'trot' || anim === 'gallop') && mv < 0.75 * (1 / 30) ? L.run + 1 / 30 : 0;   // (moins de 0,75 m/s)
        if (L.run > 1 && L.run - 1 / 30 <= 1) { out.surPlace++; out.surPlaceChiens.add(h.name); out.surPlaceMode[h.mode] = (out.surPlaceMode[h.mode] || 0) + 1; if (out.exemples.length < 5) out.exemples.push({ t: Math.round(state.elapsed), chien: h.name, mode: h.mode, anim, v: +(h.speedNow || 0).toFixed(1) }); } }
      if (!(i % 30) && state.hasLaunched && !state.prise && ['FLUSH', 'TIRED'].includes(state.animalState)) out.avance.push(houndLead());   // (v9.53) l'avance de l'animal sur le chien de tête, une fois par seconde
      if (i % 15) continue; out.echant++;
      for (const h of pack) { if (!h.mesh.visible || h.mode === 'CAMION') continue; const G = h.mesh.userData.gltf, g = G ? G.cur : '?', M = out.allures[h.mode] = out.allures[h.mode] || { n: 0, v: 0 };   // les allures, par mode
        M.n++; M.v += h.speedNow || 0; M[g] = (M[g] || 0) + 1; out.allureTot[g] = (out.allureTot[g] || 0) + 1; }
      const V = pack.filter(h => h.mesh.visible && h.mode !== 'CAMION');
      for (let a = 0; a < V.length; a++) for (let c = a + 1; c < V.length; c++) {
        const P = V[a].mesh.position, Q = V[c].mesh.position, dx = Q.x - P.x, dz = Q.z - P.z, ya = V[a].mesh.rotation.y, fx = Math.sin(ya), fz = Math.cos(ya);
        const along = Math.abs(dx * fx + dz * fz), lat = Math.abs(-dx * fz + dz * fx);
        if ((along / 0.95) ** 2 + (lat / 0.55) ** 2 < 1) { out.pairesSuperposees++; const k = V[a].mode + '/' + V[c].mode; out.parMode[k] = (out.parMode[k] || 0) + 1; }
      }
    }
    out.surPlaceChiens = [...out.surPlaceChiens].length; for (const k in out.allures) { const M = out.allures[k]; M.v = +(M.v / M.n).toFixed(1); } out.parEchant = +(out.pairesSuperposees / Math.max(1, out.echant)).toFixed(2); { const A = out.avance.filter(x => x < 5000).sort((a, b) => a - b); out.avance = A.length ? { n: A.length, mediane: Math.round(A[A.length >> 1]), moyenne: Math.round(A.reduce((s, x) => s + x, 0) / A.length), q90: Math.round(A[Math.floor(A.length * 0.9)]) } : null; } return out; }, MIN);
  console.log(JSON.stringify(r));
  console.log('allures (relevés) :', JSON.stringify(r.allureTot));
  console.log(`superpositions : ${r.parEchant} paire(s) en moyenne à chaque relevé (${r.pairesSuperposees} sur ${r.echant} relevés) ; courir sur place plus d'une seconde : ${r.surPlace} fois (${r.surPlaceChiens} chiens)`);
  console.log('avance de l\'animal sur le chien de tête (m, animal lancé) :', JSON.stringify(r.avance)); console.log('erreurs :', errs.slice(0, 4)); await b.close(); })();
