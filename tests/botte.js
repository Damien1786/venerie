// À la botte (Maj+R) : rompre les chiens qui chassent, les emmener en meute derrière le cheval (contourner des maisons), puis les découpler :
// V sur la voie plus loin (la brisée), R pour rallier la chasse, Maj+R pour les découpler en quête. Vérifie aussi qu'ils ne traversent pas les bâtiments.
// Usage : node tests/botte.js (ANIMAL=CHEVREUIL, MAP=carte de l'animal)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const A = process.env.ANIMAL || 'CHEVREUIL', MAP = process.env.MAP || null;
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, M]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M || pickMapFor(A), seed: 5, animal: A, level: 'INTERMEDIAIRE', autostart: true })), [A, MAP]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; window.NO_PERDU = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => { state.isPaused = true; const out = [], AL = []; const sa = window.showAlert; window.showAlert = t => { AL.push(t); return sa(t); };
    const cam = camera.position, M = () => { const m = {}; for (const h of pack) m[h.mode] = (m[h.mode] || 0) + 1; return JSON.stringify(m); };
    const inside = () => { let n = 0; for (const h of pack) { if (!h.mesh.visible) continue; const q = h.mesh.position; bldNear(q.x, q.z, B => { const ca = Math.cos(B.ang), s = Math.sin(B.ang), dx = q.x - B.x, dz = q.z - B.z, u = dx * ca + dz * s, v = -dx * s + dz * ca; if (Math.abs(u) < B.w / 2 - 0.3 && Math.abs(v) < B.d / 2 - 0.3) n++; }); } return n; };
    const ride = (tx, tz, v, maxT) => { let t = 0, dmax = 0, ins = 0; while (t < maxT) { const dx = tx - cam.x, dz = tz - cam.z, d = Math.hypot(dx, dz); if (d < 2) break; const st = Math.min(d, v / 30);
        cam.x += dx / d * st; cam.z += dz / d * st; cam.y = groundHeight(cam.x, cam.z) + 2.6; camera.rotation.set(0, Math.atan2(-dx, -dz), 0); state.playerSpeed = v; simStep(1 / 30); t += 1 / 30;
        for (const h of pack) if (h.mode === 'BOTTE') dmax = Math.max(dmax, h.mesh.position.distanceTo(cam)); ins = Math.max(ins, inside()); } return { t, dmax, ins }; };
    for (let i = 0; i < 30 * 60 * 6 && !(state.hasLaunched && pack.filter(h => huntingAhead(h)).length >= 4 && state.elapsed - (state.launchT || 0) > 60); i++) simStep(1 / 30);
    let lead = pack.find(h => huntingAhead(h)); for (let i = 0; i < 30 * 600 && !lead; i++) { simStep(1 / 30); lead = pack.find(h => huntingAhead(h)); } if (!lead) return 'pas de menée';
    cam.set(lead.mesh.position.x + 6, 0, lead.mesh.position.z); cam.y = groundHeight(cam.x, cam.z) + 2.6;
    out.push(`au lancer +${Math.round(state.elapsed - (state.launchT || 0))} s : ${M()}`);
    botteKey(); out.push(`Maj+R sur la menée : ${M()} — « ${AL[AL.length - 1]} »`);
    const nB = pack.filter(h => h.mode === 'BOTTE').length;
    // contourner : un détour de 3 côtés d'un carré de 150 m, au trot puis au galop, en passant près des maisons s'il y en a
    let B0 = null, bd = 1e9; for (const B of buildings) { const d = Math.hypot(B.x - cam.x, B.z - cam.z); if (d < bd && d > 40) { bd = d; B0 = B; } }
    const legs = B0 && bd < 600 ? [[B0.x + 30, B0.z + 30], [B0.x - 30, B0.z + 30], [B0.x - 30, B0.z - 30], [B0.x + 40, B0.z - 40]] : [[cam.x + 150, cam.z], [cam.x + 150, cam.z + 150], [cam.x, cam.z + 150]];
    let dmax = 0, ins = 0, tt = 0; for (const [x, z] of legs) { const q = ride(x, z, tt < 40 ? 5 : 11, 120); dmax = Math.max(dmax, q.dmax); ins = Math.max(ins, q.ins); tt += q.t; }
    const st = state.botteStats; out.push(`détour ${Math.round(tt)} s${B0 && bd < 600 ? ` autour d'une maison (à ${Math.round(bd)} m au départ)` : ''} : ${pack.filter(h => h.mode === 'BOTTE').length}/${nB} encore à la botte, échappés ${st.echap}, écart max ${Math.round(dmax)} m, chiens dans un bâtiment : ${ins}`);
    // à la brisée : sur la voie, en avant de là où on les a rompus
    const L = mainLog, k = Math.max(0, L.length - 25), P = L[k]; ride(P.x, P.z, 11, 200);
    voicePack(); out.push(`V sur la voie (${Math.round(state.elapsed - P.t)} s de vieille) : ${M()} — « ${AL[AL.length - 1]} »`);
    for (let i = 0; i < 30 * 20; i++) simStep(1 / 30); out.push(`20 s plus tard : ${pack.filter(h => huntingAhead(h)).length} chiens mènent dans le bon sens`);
    // R depuis la botte : rallier les rapprocheurs
    const lead2 = pack.find(h => huntingAhead(h)); if (lead2) { cam.set(lead2.mesh.position.x + 5, 0, lead2.mesh.position.z); cam.y = groundHeight(cam.x, cam.z) + 2.6; }
    botteKey(); const nb2 = pack.filter(h => h.mode === 'BOTTE').length; ride(cam.x + 120, cam.z + 60, 9, 40);
    callPack(); out.push(`R depuis la botte (${nb2} chiens) : ${M()}, ${pack.filter(h => h.mode === 'RALLIE' && h.rallyTo).length} rallient la menée`);
    // Maj+R deux fois : à la botte, puis découplés en quête là où on est
    for (let i = 0; i < 30 * 15; i++) simStep(1 / 30);
    const q = pack.find(h => ['QUETE', 'RALLIE', 'DEFAUT', 'VOIE'].includes(h.mode)); if (q) { cam.set(q.mesh.position.x + 4, 0, q.mesh.position.z); cam.y = groundHeight(cam.x, cam.z) + 2.6; }
    botteKey(); const nb3 = pack.filter(h => h.mode === 'BOTTE').length; ride(cam.x - 200, cam.z + 200, 10, 60);
    botteKey(); out.push(`Maj+R puis Maj+R (${nb3} chiens) : ${M()} — « ${AL[AL.length - 1]} »`);
    state.isPaused = false; out.push('rapport : ' + (typeof buildReport === 'function' ? '' : '') + JSON.stringify(state.botteStats));
    out.push('chronique : ' + (state.chron || []).filter(e => e.k === 'botte').map(e => e.txt).join(' ; '));
    return out.join('\n'); });
  console.log(r); console.log('erreurs', errs.slice(0, 6)); await b.close(); })();
