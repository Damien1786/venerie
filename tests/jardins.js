// Jardins, clôtures et toits : sur la carte inventée (BOCAGE, graine 7), on vérifie que
//  - les maisons ont des jardins, sans empiéter sur une route, l'eau ou un autre bâtiment ;
//  - la clôture arrête le piqueux (à pied comme à cheval) et qu'on passe aux portails et portillons ;
//  - sous la neige, les pentes des toits blanchissent (et pas sans neige).
// Une vue d'un jardin et d'une ferme est enregistrée dans captures/ (jardins_*.png).
// Usage : node tests/jardins.js
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
let bad = 0; const chk = (ok, msg) => { console.log((ok ? 'OK   ' : 'ÉCHEC ') + msg); if (!ok) bad++; };
async function run(b, snow) {
  const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((W) => sessionStorage.setItem('venerie-boot', JSON.stringify(Object.assign({ map: 'BOCAGE', seed: 7, animal: 'LIEVRE', level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true }, W ? { season: 'HIVER', snow: true } : {}))), snow);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  // les toits vus de loin (volumes simples bâtis au départ) : la part des faces tournées vers le ciel qui sont blanches
  const roof = await p.evaluate(() => { let up = 0, white = 0; for (const T of BLD.tiles.values()) if (T.lo) T.lo.traverse(o => { if (!o.isMesh) return; const n = o.geometry.attributes.normal.array, c = o.geometry.attributes.color.array;
    for (let i = 0; i < n.length; i += 3) if (n[i + 1] > 0.35 && n[i + 1] < 0.97) { up++; if (c[i] > 0.85 && c[i + 1] > 0.85 && c[i + 2] > 0.85) white++; } }); return { up, white: up ? white / up : 0 }; });
  if (snow) { chk(roof.white > 0.6, `neige : ${(100 * roof.white).toFixed(0)} % des pentes de toit blanches`); await shot(p, 'jardins_neige'); }
  else {
    chk(roof.white < 0.05, `sans neige : ${(100 * roof.white).toFixed(0)} % des pentes de toit blanches`);
    const r = await p.evaluate(() => {
      const houses = buildings.filter(B => /CHARENTAISE|PAVILLON|MAITRE/.test(B.S.st)).length;
      const BADT = new Set(['GOUDRON', 'VOIE_FERREE'].map(k => T_[k].id)); let cells = 0, onBad = 0, inBld = 0;
      for (let k = 0; k < gardenMap.length; k++) if (gardenMap[k] === 1) { cells++; if (BADT.has(landMap[k]) || LT[landMap[k]].water) onBad++; }
      const inside = (B, x, z) => { const ca = Math.cos(B.ang), sa = Math.sin(B.ang), dx = x - B.x, dz = z - B.z; return Math.abs(dx * ca + dz * sa) < B.w / 2 - 0.3 && Math.abs(-dx * sa + dz * ca) < B.d / 2 - 0.3; };
      // la clôture : points pris le long de chaque côté, hors des portails
      let fp = 0, fpB = 0, fpM = 0, gates = 0, gOpen = 0; const kinds = {};
      for (const g of gardens) { const B = g.b, ca = Math.cos(B.ang), sa = Math.sin(B.ang), W = (u, v) => [B.x + u * ca - v * sa, B.z + u * sa + v * ca];
        for (const s of g.segs) { kinds[s.st] = (kinds[s.st] || 0) + 1; const du = s.b[0] - s.a[0], dv = s.b[1] - s.a[1], L = Math.hypot(du, dv); if (L < 0.5) continue; const nu = -dv / L, nv = du / L;
          for (let t = 0.3; t < L - 0.3; t += 1.1) { if ((s.gates || []).some(c => t > c[0] - 0.6 && t < c[1] + 0.6)) continue; const [x, z] = W(s.a[0] + du / L * t, s.a[1] + dv / L * t);
            if (buildings.some(C => inside(C, x, z))) continue; fp++; if (isBlocked(x, z, 0.45, false, false)) fpB++; if (isBlocked(x, z, 1.5, true, false)) fpM++; }
          for (const c of s.gates || []) { gates++; let ok = false;   // un passage droit à travers l'ouverture, de 1,5 m d'un côté à 1,5 m de l'autre
            for (let t = c[0] + 0.2; t <= c[1] - 0.2 && !ok; t += 0.1) { let free = true;
              for (let o = -1.5; o <= 1.5; o += 0.1) { const [x, z] = W(s.a[0] + du / L * t + nu * o, s.a[1] + dv / L * t + nv * o); if (gardenMap[cellIdx(x, z)] === 2) { free = false; break; } }
              ok = free; }
            if (ok) gOpen++; } } }
      return { houses, gardens: gardens.length, cells, onBad, fp, fpB, fpM, gates, gOpen, kinds, trees: gardens.reduce((a, g) => a + g.trees.length, 0) }; });
    console.log(JSON.stringify(r));
    chk(r.gardens >= Math.min(20, r.houses * 0.5), `${r.gardens} jardins pour ${r.houses} maisons (${Object.entries(r.kinds).map(([k, n]) => k + ' ' + n).join(', ')}), ${r.trees} fruitiers`);
    chk(r.onBad === 0, `jardins sur une route ou dans l'eau : ${r.onBad} cases sur ${r.cells}`);
    chk(r.fpB >= r.fp * 0.97, `clôture : le piqueux à pied est arrêté à ${r.fpB}/${r.fp} points`);
    chk(r.fpM >= r.fp * 0.97, `clôture : à cheval, arrêté à ${r.fpM}/${r.fp} points (on ne saute pas dans les jardins)`);
    chk(r.gates > 0 && r.gOpen === r.gates, `portails et portillons ouverts : ${r.gOpen}/${r.gates}`);
    await shot(p, 'jardins');
  }
  chk(errs.length === 0, `erreurs${snow ? ' (neige)' : ''} : ${JSON.stringify(errs.slice(0, 3))}`); await p.close();
}
// une vue rapprochée de derrière une maison à jardin (le jardin, sa clôture, la ferme au fond)
async function shot(p, name) {
  await p.evaluate(() => { const g = gardens.find(g => g.segs.some(s => s.gates && s.gates.length)) || gardens[0], B = g.b, ca = Math.cos(B.ang), sa = Math.sin(B.ang), v = g.sb * (Math.abs(g.vo) + 9), u = B.w * 0.4;
    const x = B.x + u * ca - v * sa, z = B.z + u * sa + v * ca; camera.position.set(x, groundHeight(x, z) + 4.5, z); camera.lookAt(B.x, groundHeight(B.x, B.z) + 1.5, B.z); camera.updateMatrixWorld(); streamWorld(true); });
  await p.waitForTimeout(300);
  const d = await p.evaluate(() => { const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(900, 600); R.outputEncoding = renderer.outputEncoding; R.shadowMap.enabled = renderer.shadowMap.enabled;
    const cam = camera.clone(); cam.aspect = 1.5; cam.updateProjectionMatrix(); R.render(scene, cam); const u = R.domElement.toDataURL('image/png'); R.dispose(); return u; });
  fs.writeFileSync(CAPT + name + '.png', Buffer.from(d.split(',')[1], 'base64')); console.log('vue : captures/' + name + '.png');
}
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  await run(b, false); await run(b, true); await b.close();
  console.log(bad ? `${bad} ÉCHEC(S)` : 'tout est bon'); process.exit(bad ? 1 : 0); })();
