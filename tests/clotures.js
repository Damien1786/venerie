// (v9.70) Les clôtures des pâtures : un seul fil continu autour du pré, pas deux ou trois clôtures parallèles à la suite.
// On prend les fils dessinés (OBST_DRAWN.wires : x, z, angle, longueur) et l'on mesure :
//  - les bouts en l'air : un bout de fil sans autre fil à moins de 1,2 m, hors des coupures voulues (une route, un chemin, l'entrée du pré) — un trou dans la clôture ;
//  - les doublons : deux fils parallèles (écart d'angle < 20°), côte à côte (de 1 à 6 m l'un de l'autre, en travers) et qui se recouvrent en long —
//    deux clôtures à la suite.
// Attendu : moins de 3 % de bouts en l'air et moins de 3 % de fils doublés.
// (v9.71) Deux fils parallèles avec un chemin entre eux ne sont pas un doublon : deux prés de part et d'autre du chemin, chacun clos.
// Usage : node tests/clotures.js [fichier=simulateur_venerie_pro.html]
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.argv[2] || 'simulateur_venerie_pro.html');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
  for (const [A, MAP, seed] of [['LIEVRE', 'BOCAGE', 7], ['LIEVRE', 'PLAINE', 8], ['RENARD', 'BOQUETEAUX', 9]]) {
    const p = await b.newPage({ viewport: { width: 800, height: 500 } }); p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto(JEU); await p.waitForTimeout(200);
    await p.evaluate(([a, m, s]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: m, seed: s, animal: a, level: 'DEBUTANT', hareMount: 'PIED', autostart: true })), [A, MAP, seed]);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => typeof OBST_DRAWN !== 'undefined' && OBST_DRAWN.wires && document.getElementById('map-preview'), null, { timeout: 300000 });
    const r = await p.evaluate(() => { const W = OBST_DRAWN.wires.map(([x, z, a, l]) => ({ x, z, ca: Math.cos(a), sa: Math.sin(a), h: (l || 4) / 2, a }));
      const G = new Map(), key = (x, z) => Math.floor(x / 8) * 100000 + Math.floor(z / 8); W.forEach((w, i) => { const k = key(w.x, w.z); if (!G.has(k)) G.set(k, []); G.get(k).push(i); });
      const near = (x, z, f) => { const gx = Math.floor(x / 8), gz = Math.floor(z / 8); for (let a = gx - 1; a <= gx + 1; a++) for (let c = gz - 1; c <= gz + 1; c++) for (const j of G.get(a * 100000 + c) || []) f(W[j], j); };
      const ptSeg = (px, pz, w) => { const u = Math.max(-w.h, Math.min(w.h, (px - w.x) * w.ca + (pz - w.z) * w.sa)); return Math.hypot(w.x + w.ca * u - px, w.z + w.sa * u - pz); };
      let ends = 0, loose = 0, dbl = 0, len = 0;
      W.forEach((w, i) => { len += 2 * w.h;
        for (const s of [-1, 1]) { const ex = w.x + w.ca * w.h * s, ez = w.z + w.sa * w.h * s; ends++; let ok = false;
          near(ex, ez, (o, j) => { if (j !== i && ptSeg(ex, ez, o) < 1.2) ok = true; });
          if (!ok) { const t = getTerrainData(ex, ez); let road = false; for (let r = 0; r <= 4 && !road; r += 1) for (let k = 0; k < 8 && !road; k++) if (isRoadAt(ex + Math.cos(k * 0.785) * r, ez + Math.sin(k * 0.785) * r)) road = true;
            if (!road && !(t.water)) loose++; } }
        let d = false; near(w.x, w.z, (o, j) => { if (j === i || d) return; const par = Math.abs(w.ca * o.ca + w.sa * o.sa); if (par < 0.94) return;
          const lat = Math.abs((o.x - w.x) * -w.sa + (o.z - w.z) * w.ca), lon = Math.abs((o.x - w.x) * w.ca + (o.z - w.z) * w.sa); if (!(lat >= 1 && lat <= 6 && lon < w.h + o.h - 0.5)) return;
          // (v9.71) un chemin entre les deux : deux prés, chacun sa clôture, de part et d'autre du chemin — ce n'est pas un doublon
          const sd = (o.x - w.x) * -w.sa + (o.z - w.z) * w.ca; for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) if (isRoadAt(w.x - w.sa * sd * t, w.z + w.ca * sd * t)) return;
          d = true; });
        if (d) dbl++; });
      return { fils: W.length, metres: Math.round(len), ends, loose, dbl }; });
    const pl = r.ends ? 100 * r.loose / r.ends : 0, pd = r.fils ? 100 * r.dbl / r.fils : 0, ok = pl < 3 && pd < 3; if (!ok) bad++;
    console.log(`${MAP} : ${r.fils} fils (${r.metres} m de clôture) · bouts en l'air ${r.loose} sur ${r.ends} (${pl.toFixed(1)} %) · fils doublés ${r.dbl} (${pd.toFixed(1)} %)${ok ? '' : '   ← clôture trouée ou doublée'}`);
    await p.close(); }
  console.log(bad ? `ÉCHEC (${bad})` : 'OK — clôtures continues, une seule autour de chaque pré'); await b.close(); process.exit(bad ? 1 : 0); })();
