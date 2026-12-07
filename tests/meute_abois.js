// v9.40 : la meute aux abois et sur l'animal.
// (1) Aux abois du sanglier (piqueux loin, puis le piqueux qui arrive pour servir) : les chiens tiennent l'animal en ARC DE CERCLE devant lui,
//     à distance de ses défenses, côte à côte sans se fondre les uns dans les autres, jamais dans le corps de l'animal ;
//     ils dansent (avancent, reculent, se lancent) au lieu d'être plantés ; l'arc fait face à l'animal, pas un anneau tout autour.
// (2) Lièvre, lapin, renard, chevreuil : les chiens les COIFFENT (pris), on ne les met jamais aux abois ; sanglier, cerf, loup : abois.
// Lancer : node tests/meute_abois.js   (sortie : captures/meute_abois.json, captures/meute_abois.png)
// Pour voir ce que donnait une version d'avant : JEU=chemin/vers/version.html node tests/meute_abois.js
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const JEU = 'file://' + (process.env.JEU ? path.resolve(process.env.JEU) : path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html'), CAPT = path.resolve(__dirname, '..', 'captures') + '/';
fs.mkdirSync(CAPT, { recursive: true });
let ok = true; const chk = (c, m) => { console.log((c ? '  ok  ' : '  ÉCHEC ') + m); if (!c) ok = false; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 960, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { let a = 4242; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'FORET_SANGLIER', seed: 5, animal: 'SANGLIER', level: 'INTERMEDIAIRE', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const res = await p.evaluate(() => {
    state.isPaused = true; for (let i = 0; i < 90; i++) simStep(1 / 30);
    const types = Object.fromEntries(['LIEVRE', 'LAPIN', 'RENARD', 'CHEVREUIL', 'SANGLIER', 'CERF', 'LOUP'].map(k => [k, GAME_TYPES[k] ? GAME_TYPES[k].abois || '-' : '?']));
    const BR = 0.95, a = animalGroup.position, c = camera.position, out = { types, essais: [] };
    const tries = [];
    for (let k = 0; k < 6000 && tries.length < 6; k++) { const x = (Math.random() - 0.5) * 2 * (CONFIG.pathLimit - 250), z = (Math.random() - 0.5) * 2 * (CONFIG.pathLimit - 250), t = getTerrainData(x, z);
      if (t.water || !(t.wood || t.cover > 0.4)) continue; let free = true; for (let i = 0; i < 12 && free; i++) { const an = i * 0.5236; if (isBlocked(x + Math.cos(an) * 5, z + Math.sin(an) * 5, 0.4, false)) free = false; } if (free && !isBlocked(x, z, 1, false)) tries.push([x, z]); }
    // le dernier abois (celui de l'image) : en futaie claire, qu'on voie les chiens
    for (let k = 0; k < 20000; k++) { const x = (Math.random() - 0.5) * 2 * (CONFIG.pathLimit - 250), z = (Math.random() - 0.5) * 2 * (CONFIG.pathLimit - 250), t = getTerrainData(x, z);
      if (t.water || !t.wood || t.cover > 0.25) continue; let free = true; for (let i = 0; i < 12 && free; i++) { const an = i * 0.5236; if (isBlocked(x + Math.cos(an) * 6, z + Math.sin(an) * 6, 0.4, false)) free = false; } if (free && !isBlocked(x, z, 1, false)) { tries.push([x, z]); break; } }
    const stat = (L, cx, cz) => { const an = L.map(h => Math.atan2(h.mesh.position.x - cx, h.mesh.position.z - cz)).sort((u, v) => u - v); let gap = 0;
      for (let i = 0; i < an.length; i++) gap = Math.max(gap, (i + 1 < an.length ? an[i + 1] : an[0] + 2 * Math.PI) - an[i]); return an.length > 1 ? 360 - gap * 180 / Math.PI : 0; };
    for (const [x, z] of tries) {
      if (state.inAbois) exitAbois(false); state.prise = null;
      a.set(x, groundHeight(x, z), z); animalGroup.visible = true; state.hasLaunched = true; state.animalState = 'BAYED'; state.bayTimer = 0; state.bayHold = 0; state.enduAnim = 30; state.bayArc = null;
      // le piqueux loin derrière ; la meute arrive de son côté (sur la voie de l'animal), étalée sur 30 m
      const from = Math.random() * 6.283; c.x = x + Math.cos(from) * 70; c.z = z + Math.sin(from) * 70; c.y = playerEyeY(c.x, c.z);
      const D = pack.filter(h => h.mode !== 'REPOS').slice(0, 14);
      D.forEach((h, i) => { let px, pz; for (let t = 0; t < 30; t++) { const an = from + (Math.random() - 0.5) * 1.2, r = 14 + Math.random() * 22; px = x + Math.cos(an) * r; pz = z + Math.sin(an) * r; if (!isBlocked(px, pz, 0.3, false)) break; }
        h.mesh.visible = true; h.mesh.position.set(px, groundHeight(px, pz), pz); h.mode = 'VOIE'; h.prey = null; setHoundAbois(h); });
      for (const h of pack) if (!D.includes(h)) { h.mesh.visible = false; h.mode = 'CAMION'; }
      const S = { n: 0, spread: [], minDog: 9, minAnim: 9, fondu: 0, inAnim: 0, near: [], move: 0, mv: 0, devant: [] };
      const prev = new Map(D.map(h => [h, h.mesh.position.clone()]));
      const sample = (phase) => { const L = D.filter(h => h.mode === 'ABOIS' && !h.hj && h.mesh.position.distanceTo(a) < 12); /* un chien qui saute un obstacle suit son bond : il passe un instant par-dessus un autre */ if (L.length < 6) return; S.n++;
        S.spread.push(stat(L, a.x, a.z));
        for (let i = 0; i < L.length; i++) { const p = L[i].mesh.position, da = Math.hypot(p.x - a.x, p.z - a.z); S.minAnim = Math.min(S.minAnim, da); if (da < BR) S.inAnim++; S.near.push(da);
          for (let j = i + 1; j < L.length; j++) { const d = Math.hypot(p.x - L[j].mesh.position.x, p.z - L[j].mesh.position.z); S.minDog = Math.min(S.minDog, d); if (d < 0.4) S.fondu++; } }
        for (const h of L) { S.mv++; if (prev.get(h).distanceTo(h.mesh.position) > 0.02) S.move++; prev.set(h, h.mesh.position.clone()); }
        if (phase === 2) { const yaw = state.aboisYaw, mx = L.reduce((s, h) => s + Math.sin(Math.atan2(h.mesh.position.x - a.x, h.mesh.position.z - a.z) - yaw), 0), my = L.reduce((s, h) => s + Math.cos(Math.atan2(h.mesh.position.x - a.x, h.mesh.position.z - a.z) - yaw), 0);
          S.devant.push(Math.abs(Math.atan2(mx, my)) * 180 / Math.PI); } };
      // (a) la meute seule tient l'animal : 12 s
      for (let i = 0; i < 360; i++) { simStep(1 / 30); a.set(x, groundHeight(x, z), z); if (state.animalState !== 'BAYED') state.animalState = 'BAYED'; if (i > 150) sample(1); else for (const h of D) prev.set(h, h.mesh.position.clone()); }
      const s1 = S.spread.slice(); S.spread = [];
      // (b) le piqueux arrive, à 10 m, pour servir : l'animal lui fait face, la meute l'arc devant lui
      const an2 = from + 1.2; c.x = x + Math.cos(an2) * 10; c.z = z + Math.sin(an2) * 10; c.y = playerEyeY(c.x, c.z); startAbois();
      for (let i = 0; i < 300 && state.inAbois; i++) { state.aboisPhase = 'HOLD'; state.enduAnim = 30; updateAboisMechanic(1 / 30); simStep(1 / 30); if (i > 120) sample(2); }
      const med = v => v.length ? v.slice().sort((u, w) => u - w)[v.length >> 1] : null;
      out.essais.push({ x: Math.round(x), z: Math.round(z), pas: S.n, arcSeul: Math.round(med(s1)), arcServi: Math.round(med(S.spread)), arcMax: Math.round(Math.max(0, ...s1, ...S.spread)),
        ecartChiensMin: +S.minDog.toFixed(2), chienAnimalMin: +S.minAnim.toFixed(2), distMed: +(med(S.near) || 0).toFixed(1), fondus: S.fondu, dansAnimal: S.inAnim, bougent: Math.round(100 * S.move / Math.max(1, S.mv)), arcDevantDeg: Math.round(med(S.devant) ?? -1) });
      if (out.essais.length === 1) { window.__shot = { x, z }; }
    }
    return out;
  });
  console.log('   types :', JSON.stringify(res.types)); res.essais.forEach(e => console.log('  ', JSON.stringify(e)));
  // l'image : vue du piqueux sur le dernier abois
  // l'image : de trois quarts, en hauteur, derrière le piqueux, sur le dernier abois
  const png = await p.evaluate(() => { const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(960, 600); R.outputEncoding = renderer.outputEncoding;
    const a = animalGroup.position, c = camera.position, dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz) || 1, cam = new THREE.PerspectiveCamera(45, 1.6, 0.05, 400);
    cam.position.set(a.x + dx / d * 8 + dz / d * 2, groundHeight(a.x, a.z) + 4.5, a.z + dz / d * 8 - dx / d * 2); cam.lookAt(a.x, groundHeight(a.x, a.z) + 0.4, a.z);
    for (const h of pack) h.mesh.updateMatrixWorld(true); R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
  fs.writeFileSync(CAPT + 'meute_abois.png', Buffer.from(png.split(',')[1], 'base64'));
  fs.writeFileSync(CAPT + 'meute_abois.json', JSON.stringify(res, null, 1));
  const E = res.essais, T = res.types;
  chk(['LIEVRE', 'LAPIN', 'RENARD', 'CHEVREUIL'].every(k => T[k] !== 'DAGUE') && ['SANGLIER', 'CERF', 'LOUP'].every(k => T[k] === 'DAGUE'), 'lièvre, lapin, renard, chevreuil : coiffés (pas d\'abois) ; sanglier, cerf, loup : tenus aux abois');
  chk(E.length >= 5 && E.every(e => e.pas > 50), `${E.length} abois mesurés au bois`);
  chk(E.every(e => e.arcSeul >= 70 && e.arcServi >= 70), `les chiens s'étalent en arc (médianes ${E.map(e => e.arcSeul + '°/' + e.arcServi + '°').join(', ')})`);
  chk(E.every(e => e.arcServi <= 250), `… un arc devant l'animal, pas un anneau tout autour quand le piqueux sert (au plus 250° ; ${E.map(e => e.arcServi).join(', ')})`);
  chk(E.filter(e => e.arcDevantDeg >= 0 && e.arcDevantDeg <= 60).length >= E.length - 1 && E.map(e => e.arcDevantDeg).sort((u, v) => u - v)[E.length >> 1] <= 45, `… l'arc fait face à l'animal, sauf au plus un abois gêné par le couvert (écart médian ${E.map(e => e.arcDevantDeg + '°').join(', ')})`);
  chk(E.every(e => e.fondus === 0 && e.ecartChiensMin >= 0.45), `aucun chien fondu dans un autre (écart minimal ${E.map(e => e.ecartChiensMin).join(', ')} m)`);
  chk(E.every(e => e.dansAnimal === 0 && e.chienAnimalMin >= 1.1), `aucun chien dans l'animal (au plus près ${E.map(e => e.chienAnimalMin).join(', ')} m du centre)`);
  chk(E.every(e => e.distMed >= 2.5 && e.distMed <= 6), `… ils le tiennent à distance de ses défenses (médiane ${E.map(e => e.distMed).join(', ')} m)`);
  chk(E.every(e => e.bougent >= 60), `ils dansent devant lui au lieu d'être plantés (${E.map(e => e.bougent + ' %').join(', ')} des pas)`);
  console.log('erreurs', errs.slice(0, 5)); chk(!errs.length, 'pas d\'erreur'); console.log(ok ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1);
})();
