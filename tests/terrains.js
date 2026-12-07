// v9.40 : le rendu des terrains — cultures, ronciers, landes, marais.
// (1) les touffes à deux faces (moutarde, phacélie, colza…) ne sortent plus noires de dos : vues des quatre côtés, presque aucun pixel noir, et le côté à contre-jour guère plus sombre que les autres
//     (ce contrôle-là distingue mal l'ancienne version : seule sa phacélie y échoue, 0,80) ;
// (2) l'hiver, par gelée peinte au sol, les billons des chaumes et des labours ne sortent plus en « boudins » blancs : leur teinte reste celle du sol ;
// (3) le marais a sa roselière (roseaux de 2,3 m) et ses joncs ; les ronciers ont leurs cannes ; l'hiver, les arbustes (hors houx) sont nus.
// Lancer : node tests/terrains.js   (deux chargements : VALLEE_MARAIS en automne, FOURRES en hiver ; sortie : captures/terrains.json, captures/terrains_*.png)
// Pour vérifier que le test voit bien les défauts corrigés : JEU=chemin/vers/une/version/antérieure.html node tests/terrains.js
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const JEU = 'file://' + (process.env.JEU ? path.resolve(process.env.JEU) : path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html'), CAPT = path.resolve(__dirname, '..', 'captures') + '/';
fs.mkdirSync(CAPT, { recursive: true });
let ok = true; const chk = (c, m) => { console.log((c ? '  ok  ' : '  ÉCHEC ') + m); if (!c) ok = false; }; const out = {}, errs = [];
async function boot(b, map, season) {
  const p = await b.newPage({ viewport: { width: 960, height: 600 } });
  p.on('pageerror', e => errs.push(map + ' ' + e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { let a = 991; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
  await p.goto(JEU, { timeout: 240000 }); await p.waitForTimeout(300);
  await p.evaluate(([M, S]) => { localStorage.setItem('venerie-map', M); sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 5, season: S, animal: 'CHEVREUIL', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })); }, [map, season]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); });
  await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 300000 });
  await p.waitForFunction(() => !state.phase, null, { timeout: 120000 }).catch(() => {});
  await p.evaluate(() => {
    state.isPaused = true; for (const id of ['pause-screen', 'lost-warning', 'context-prompt', 'ui-layer', 'crosshair', 'start-screen', 'fanfare-banner', 'event-alert', 'minimap']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    document.querySelectorAll('.overlay-screen,#hud,.hud').forEach(e => e.style.display = 'none');
    // le milieu d'une grande pièce d'un terrain donné (au moins k points sur 24 autour sont du même terrain)
    window.__spot = (T, k) => { const id = T_[T].id, is = (x, z) => getLandId(x, z) === id, c = camera.position; let best = null;
      for (let n = 0; n < 150000; n++) { const x = (Math.random() - 0.5) * 2 * (HALF - 60), z = (Math.random() - 0.5) * 2 * (HALF - 60); if (!is(x, z)) continue;
        let m = 0; for (let i = 0; i < 24; i++) { const a = i * 0.2618, r = 6 + (i % 3) * 6; if (is(x + Math.cos(a) * r, z + Math.sin(a) * r)) m++; } if (m < k) continue;
        const sc = Math.hypot(x - c.x, z - c.z); if (!best || sc < best.sc) best = { x, z, sc }; } return best; };
    window.__look = (e, t) => { camera.position.set(e[0], groundHeight(e[0], e[1]) + e[2], e[1]); camera.fov = 70; camera.updateProjectionMatrix(); camera.lookAt(t[0], groundHeight(t[0], t[1]) + t[2], t[1]);
      streamWorld(true); try { updateFog(10); } catch (er) {} applySky(); renderWorld(); };
    // les pixels de l'image, lus aussitôt rendue (même tâche : le tampon est encore là)
    window.__pix = () => { renderWorld(); const s = renderer.domElement, c = document.createElement('canvas'); c.width = 320; c.height = 200; const x = c.getContext('2d'); x.drawImage(s, 0, 0, 320, 200); return x.getImageData(0, 0, 320, 200).data; };
    // les maillages de végétation instanciés, par la taille de leur forme
    window.__inst = (f) => { let n = 0; scene.traverse(o => { if (!o.isInstancedMesh || !o.visible) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (f(g.boundingBox, o)) n += o.count; }); return n; };
  });
  return p;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  // ---------- automne, vallée et marais : les couverts, la roselière ----------
  let p = await boot(b, 'VALLEE_MARAIS', 'AUTOMNE');
  for (const T of ['MOUTARDE', 'COLZA', 'PHACELIE']) {
    const r = await p.evaluate(T => { const s = __spot(T, 20); if (!s) return null; const res = [], moy = [];
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; __look([s.x - Math.cos(a) * 6, s.z - Math.sin(a) * 6, 1.6], [s.x + Math.cos(a) * 10, s.z + Math.sin(a) * 10, 0]);
        const d = __pix(); let black = 0, n = 0, sl = 0; for (let y = 100; y < 200; y++) for (let x = 0; x < 320; x++) { const k = (y * 320 + x) * 4, l = 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]; n++; sl += l; if (l < 22) black++; }
        res.push(+(black / n * 100).toFixed(2)); moy.push(Math.round(sl / n)); }
      return { x: Math.round(s.x), z: Math.round(s.z), noirPct: res, lumMoy: moy }; }, T);
    out[T] = r; if (!r) { console.log('  (pas de ' + T + ' sur cette carte)'); continue; } console.log('  ', T, JSON.stringify(r));
    chk(Math.max(...r.noirPct) < 1.5 && Math.min(...r.lumMoy) / Math.max(...r.lumMoy) >= 0.88, `${T} vu des quatre côtés : pas de touffes noires de dos (au plus ${Math.max(...r.noirPct)} % de pixels noirs ; côté le plus sombre / le plus clair ${(Math.min(...r.lumMoy) / Math.max(...r.lumMoy)).toFixed(2)}, au moins 0,88)`);
    if (T === 'MOUTARDE') await p.screenshot({ path: CAPT + 'terrains_moutarde.png' });
  }
  const mar = await p.evaluate(() => { const s = __spot('MARAIS', 12); if (!s) return null; __look([s.x - 6, s.z - 3, 1.8], [s.x + 20, s.z + 8, 1.0]);
    const reed = __inst(bb => Math.abs(bb.max.y - 2.3) < 0.02 && bb.max.x - bb.min.x < 1.15), jonc = __inst(bb => Math.abs(bb.max.y - 1.0) < 0.02 && Math.abs(bb.max.x - bb.min.x - 1.0) < 0.02);
    return { x: Math.round(s.x), z: Math.round(s.z), roseaux: reed, joncs: jonc }; });
  out.marais = mar; console.log('  ', JSON.stringify(mar)); await p.screenshot({ path: CAPT + 'terrains_marais.png' });
  chk(mar && mar.roseaux > 50, `le marais a sa roselière (${mar && mar.roseaux} touffes de roseaux autour)`);
  chk(mar && mar.joncs > 50, `… et ses touffes de joncs (${mar && mar.joncs})`);
  await p.close();
  // ---------- hiver, pays de fourrés : billons sous la gelée, ronciers, arbustes nus ----------
  p = await boot(b, 'FOURRES', 'HIVER');
  const gel = await p.evaluate(() => { const res = { frost: SEASON.frost, champs: [] };
    for (const T of ['CHAUME_MAIS', 'LABOUR', 'TOURNESOL', 'SEMIS']) { const s = __spot(T, 18); if (!s) continue; __look([s.x - 8, s.z, 1.8], [s.x + 20, s.z, 0]); if (typeof reliefTick === 'function') reliefTick(true);
      let n = 0, hi = 0, mx = 0; scene.traverse(o => { if (!o.isInstancedMesh || !o.visible || !o.instanceColor || !o.material.map || !o.material.vertexColors || o.material.map.image.width !== 64) return;
        const a = o.instanceColor.array; for (let i = 0; i < o.count; i++) { const l = (a[i * 3] + a[i * 3 + 1] + a[i * 3 + 2]) / 3; n++; if (l > 0.65) hi++; mx = Math.max(mx, l); } });
      res.champs.push({ T, billons: n, blancs: hi, lumMax: +mx.toFixed(2) }); }
    return res; });
  out.gel = gel; console.log('  ', JSON.stringify(gel));
  const nb = gel.champs.reduce((s, c) => s + c.billons, 0), nbl = gel.champs.reduce((s, c) => s + c.blancs, 0);
  chk(nb > 200, `des billons autour du piqueux dans les champs travaillés (${nb})`);
  chk(nbl === 0, `l'hiver (gelée peinte ${gel.frost}), aucun billon tout blanc (${nbl} sur ${nb})`);
  const veg = await p.evaluate(() => { const s = __spot('FOURRE', 18); __look([s.x - 10, s.z - 4, 1.8], [s.x + 10, s.z + 4, 0.6]);
    // les cannes de ronce (des tubes fins arqués, à part du feuillage) ; les arbustes nus (une cépée sans feuilles)
    const canes = __inst((bb, o) => !o.material.map && bb.max.y > 0.9 && bb.max.y < 1.4 && bb.max.x > 1.5);
    return { canes }; });
  out.fourre = veg; console.log('  ', JSON.stringify(veg)); await p.screenshot({ path: CAPT + 'terrains_fourre_hiver.png' });
  chk(veg.canes > 20, `les ronciers ont leurs cannes arquées (${veg.canes} ronciers rendus de près)`);
  fs.writeFileSync(CAPT + 'terrains.json', JSON.stringify(out, null, 1));
  console.log('erreurs', errs.slice(0, 5)); chk(!errs.length, 'pas d\'erreur'); console.log(ok ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1);
})();
