// (v9.70) Le cheval au galop suit-il la tête de la meute ? Sur chaque terrain, on cherche une ligne droite de 160 m du même sol,
// on y fait galoper le piqueux (galop de chasse, Z tenu ; puis grand galop, Maj) et courir un chien à son train de bien-aller sur la voie
// (houndV × vigueur 1,05 × bien-aller 1,07), avec tous les ralentissements du jeu (troncs, sol, pente). On compare les vitesses moyennes.
// Attendu : au galop de chasse, le cheval va au moins aussi vite que le chien en prairie, chaumes, champs et futaie ; en sous-bois et au fourré, il peut aller moins vite.
// Usage : node tests/cheval_vitesse.js [fichier=simulateur_venerie_pro.html]
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.argv[2] || 'simulateur_venerie_pro.html');
const TER = ['PRAIRIE', 'PATURE', 'CHAUME_BLE', 'BLE', 'LABOUR', 'JACHERE', 'FUTAIE', 'PEUPLERAIE', 'SOUSBOIS', 'REGEN'];
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0; const res = {};
  for (const [ani, map] of [['CERF', 'GRANDE_FORET'], ['SANGLIER', 'MAIS_BOIS']]) {
    const p = await b.newPage({ viewport: { width: 800, height: 500 } }); p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto(JEU); await p.waitForTimeout(200);
    await p.evaluate(([a, m]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: m, seed: 5, animal: a, level: 'DEBUTANT', hareMount: 'CHEVAL', autostart: true })), [ani, map]);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
    await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
    const r = await p.evaluate(TER => { const out = {}, L = CONFIG.mapLimit - 200, c = camera.position;
      state.animalState = 'HIDE'; state.weather = Object.assign({}, state.weather, { rain: 0 });
      const same = (k, x, z, dx, dz) => { for (let s = 0; s <= 160; s += 4) { const t = getTerrainData(x + dx * s, z + dz * s); if (t.key !== k || isRoadAt(x + dx * s, z + dz * s) || isBlocked(x + dx * s, z + dz * s, 1.0, true, false, true)) return false; } return Math.abs(groundHeight(x + dx * 160, z + dz * 160) - groundHeight(x, z)) < 6; };
      for (const k of TER) { let spot = null;
        for (let n = 0; n < 6000 && !spot; n++) { const x = (Math.random() * 2 - 1) * L, z = (Math.random() * 2 - 1) * L, a = Math.random() * 6.283, dx = Math.sin(a), dz = Math.cos(a); if (same(k, x, z, dx, dz)) spot = { x, z, dx, dz }; }
        if (!spot) continue;
        const ride = sprint => { if (!isMounted()) remount(); c.x = spot.x; c.z = spot.z; camera.rotation.set(0, Math.atan2(-spot.dx, -spot.dz), 0); state.hd = camera.rotation.y; state.autoRide = false;
          state.spd = 0; state.gait = 3; for (const B of [state.body.horse]) { B.fond = 100; B.anaer = B.anaerMax; }
          let d = 0, t = 0, px = c.x, pz = c.z;
          for (let i = 0; i < 30 * 16; i++) { keys.w = true; keys.shift = sprint; simStep(1 / 30); camera.rotation.y = Math.atan2(-spot.dx, -spot.dz); if (i >= 30 * 5) { d += Math.hypot(c.x - px, c.z - pz); t += 1 / 30; } px = c.x; pz = c.z;
            if (Math.hypot(c.x - spot.x, c.z - spot.z) > 160) break; }
          keys.w = keys.shift = false; return t > 1 ? d / t : 0; };
        const vG = ride(false), vS = ride(true);
        // le chien : à son train de bien-aller, par moveDog (le sol, les troncs, l'évitement)
        const h = pack[0], hp = h.mesh.position, m0 = h.mode; h.mode = 'VOIE'; hp.set(spot.x, 0, spot.z); let dh = 0, th = 0;
        for (let i = 0; i < 30 * 14; i++) { const x0 = hp.x, z0 = hp.z; moveDog(h, spot.x + spot.dx * 400, spot.z + spot.dz * 400, houndV() * 1.05 * 1.07, 1 / 30); if (i >= 30 * 1) { dh += Math.hypot(hp.x - x0, hp.z - z0); th += 1 / 30; } if (Math.hypot(hp.x - spot.x, hp.z - spot.z) > 160) break; }
        h.mode = m0;
        out[k] = { galop: +vG.toFixed(1), grand: +vS.toFixed(1), chien: +(dh / th).toFixed(1) }; }
      return out; }, TER);
    for (const [k, v] of Object.entries(r)) if (!res[k]) res[k] = v;
    await p.close();
  }
  console.log('terrain\tgalop de chasse\tgrand galop\tchien (bien-aller)');
  for (const k of TER) { const v = res[k]; if (!v) { console.log(k + '\t(pas trouvé de ligne droite)'); continue; }
    const need = !['SOUSBOIS', 'REGEN'].includes(k), ok = !need || v.galop >= v.chien * 0.98; if (!ok) bad++;
    console.log(`${k}\t${v.galop} m/s\t${v.grand} m/s\t${v.chien} m/s${need ? (ok ? '' : '   ← le cheval se fait distancer') : '   (bois fourré : le pas est permis)'}`); }
  console.log(bad ? `ÉCHEC (${bad})` : 'OK — au galop de chasse, le cheval tient le train de la meute'); await b.close(); process.exit(bad ? 1 : 0); })();
