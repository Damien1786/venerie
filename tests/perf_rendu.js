// (v9.53) Ce qui pèse dans l'image, en chasse : à quatre moments (1, 2, 3, 4 minutes de chasse, piqueux mené par le robot),
// le temps moyen de 6 images, les objets dessinés et les triangles ; puis, groupe par groupe (les enfants de la scène, regroupés par nom),
// ce que l'image gagne quand on le cache, et ce que coûtent les ombres. Le temps est celui du rendu logiciel (swiftshader) : il compte
// surtout en relatif (un groupe qui prend 40 % de l'image en prendra à peu près autant sur une petite carte graphique).
// Usage : node tests/perf_rendu.js (FILE= une autre version, ANIMAL=CHEVREUIL, SEED=7)
const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const ANIMAL = process.env.ANIMAL || 'CHEVREUIL', SEED = +process.env.SEED || 7;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, S]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: S, animal: A, level: 'INTERMEDIAIRE', autostart: true })), [ANIMAL, SEED]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const res = [];
  for (const minute of [1, 2, 3, 4]) {
    const r = await p.evaluate((minute) => {
      state.isPaused = true; while (state.elapsed < minute * 60) { if (isMounted()) state.autoRide = true; simStep(1 / 30); }
      if (typeof streamWorld === 'function') try { streamWorld(true); } catch (e) {}
      const frame = () => { renderer.info.autoReset = false; renderer.info.reset(); const t0 = performance.now(); renderer.render(scene, camera); renderer.getContext().finish(); return { ms: performance.now() - t0, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; };
      const avg = (n) => { frame(); let ms = 0, f; for (let i = 0; i < n; i++) { f = frame(); ms += f.ms; } return { ms: +(ms / n).toFixed(1), calls: f.calls, tris: f.tris }; };
      const base = avg(6);
      // les groupes : enfants de la scène, regroupés par nom (ou par type)
      const G = new Map(); for (const o of scene.children) { if (!o.visible) continue; let k = o.name || (o.userData && (o.userData.kind || o.userData.type)) || (o.isMesh ? 'mesh:' + (o.geometry && o.geometry.type) : o.isInstancedMesh ? 'instanced' : o.type); k = String(k).replace(/[0-9]+/g, '#'); if (!G.has(k)) G.set(k, []); G.get(k).push(o); }
      const meshes = o => { let n = 0; o.traverse(q => { if (q.isMesh && q.visible) n++; }); return n; };
      const groups = [...G.entries()].map(([k, L]) => ({ k, n: L.length, m: L.reduce((s, o) => s + meshes(o), 0), L })).sort((a, b) => b.m - a.m).slice(0, 14);
      const out = [];
      for (const g of groups) { g.L.forEach(o => o.visible = false); const a = avg(4); g.L.forEach(o => o.visible = true);
        out.push({ groupe: g.k, objets: g.n, maillages: g.m, gainMs: +(base.ms - a.ms).toFixed(1), gainAppels: base.calls - a.calls, gainKTri: Math.round((base.tris - a.tris) / 1000) }); }
      const sh = renderer.shadowMap.enabled; let ombres = null;
      if (sh) { const L = []; scene.traverse(o => { if (o.isLight && o.castShadow) { L.push(o); o.castShadow = false; } }); const a = avg(4); L.forEach(o => o.castShadow = true); ombres = { gainMs: +(base.ms - a.ms).toFixed(1), gainAppels: base.calls - a.calls }; }
      return { minute, t: Math.round(state.elapsed), pr: renderer.getPixelRatio(), base, ombres, groupes: out.sort((a, b) => b.gainMs - a.gainMs) };
    }, minute);
    res.push(r);
    console.log(`\n== ${r.minute} min (t=${r.t} s) : ${r.base.ms} ms/image, ${r.base.calls} appels, ${Math.round(r.base.tris / 1000)} k triangles ; ombres : ${r.ombres ? r.ombres.gainMs + ' ms, ' + r.ombres.gainAppels + ' appels' : '—'}`);
    for (const g of r.groupes) console.log(`   ${g.groupe.padEnd(28)} ×${String(g.objets).padStart(4)}  ${String(g.maillages).padStart(5)} maillages   −${g.gainMs} ms  −${g.gainAppels} appels  −${g.gainKTri} k tri`);
  }
  const m = k => +(res.reduce((s, r) => s + r.base[k], 0) / res.length).toFixed(1);
  console.log(`\nMOYENNE ${m('ms')} ms/image, ${m('calls')} appels, ${Math.round(m('tris') / 1000)} k triangles`);
  console.log('erreurs :', errs.slice(0, 3)); await b.close();
})();
