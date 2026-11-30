const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('CHEVREUIL'), seed: 7, animal: 'CHEVREUIL', level: 'INTERMEDIAIRE', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => { state.isPaused = true; let ms = 0, n = 0, mx = 0;
    for (let i = 0; i < 30 * 240; i++) { if (isMounted()) state.autoRide = true; const t0 = performance.now(); simStep(1 / 30); const d = performance.now() - t0; if (i > 30 * 60) { ms += d; n++; mx = Math.max(mx, d); } }
    // ce qui est dessiné, vu du piqueux
    renderer.info.autoReset = false; renderer.info.reset(); const t0 = performance.now(); renderer.render(scene, camera); const rt = performance.now() - t0;
    const I = renderer.info.render; let skinV = 0, skinN = 0, byName = {};
    scene.traverse(o => { if (o.isSkinnedMesh && o.visible) { let vis = true, q = o; while (q) { if (!q.visible) { vis = false; break; } q = q.parent; } if (!vis) return; const v = o.geometry.attributes.position.count; skinV += v; skinN++; const k = v > 30000 ? 'cheval réaliste' : v > 10000 ? 'cavalier/personne' : 'animal/chien'; byName[k] = (byName[k] || 0) + v; } });
    return { simMs: +(ms / n).toFixed(2), simMax: Math.round(mx), drawCalls: I.calls, triangles: I.triangles, skinnedMeshes: skinN, skinnedVerts: skinV, byName, renderMsSwiftshader: Math.round(rt), gfx: GFX_KEY, shadows: renderer.shadowMap.enabled }; });
  console.log(JSON.stringify(r)); console.log(errs.slice(0, 2)); await b.close();
})();
