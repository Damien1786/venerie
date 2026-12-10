// (v9.53) Les réglages graphiques comparés sur la même chasse : Moyen, Bas, Très bas (petits portables).
// Pour chaque réglage : la page est rechargée avec ce réglage, la chasse jouée par le robot jusqu'à 1, 2 et 3 minutes,
// et à chaque fois on mesure une image : objets dessinés, triangles, pixels dessinés (résolution) et temps de rendu.
// Sans carte graphique (swiftshader), le temps ne vaut qu'en relatif ; objets et triangles valent pour tout ordinateur.
// Usage : node tests/gfx_niveaux.js (NIVEAUX=MOYEN,BAS,TRES_BAS ; ANIMAL=CHEVREUIL ; SEED=7 ; MAP= un pays de MAPS, sinon le premier pour l'animal, le même pour tous les réglages ; FILE= une autre version)
const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const ANIMAL = process.env.ANIMAL || 'CHEVREUIL', SEED = +process.env.SEED || 7, NIV = (process.env.NIVEAUX || 'MOYEN,BAS,TRES_BAS').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const res = {}, errs = [];
  for (const G of NIV) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => errs.push(G + ' : ' + e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(() => { let a = 12345; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });   // le même hasard pour chaque réglage : même temps, même chasse
    await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
    await p.evaluate(([A, S, G, M]) => { localStorage.setItem('venerie-gfx', G); sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M || mapsFor(A)[0], seed: S, animal: A, level: 'INTERMEDIAIRE', autostart: true })); }, [ANIMAL, SEED, G, process.env.MAP || '']);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
    await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
    const r = await p.evaluate(async () => {
      const out = { gfx: GFX_KEY, mes: [] };
      for (const minute of [1, 2, 3]) {
        state.isPaused = true; while (state.elapsed < minute * 60) { if (isMounted()) state.autoRide = true; simStep(1 / 30); }
        try { streamWorld(true); } catch (e) {}
        const frame = () => { renderer.info.autoReset = false; renderer.info.reset(); const t0 = performance.now(); renderer.render(scene, camera); renderer.getContext().finish(); return { ms: performance.now() - t0, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; };
        frame(); let ms = 0, f; for (let i = 0; i < 5; i++) { f = frame(); ms += f.ms; }
        const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
        out.mes.push({ minute, ms: ms / 5, calls: f.calls, tris: f.tris, px: sz.x * sz.y, ombres: renderer.shadowMap.enabled }); }
      return out; });
    res[G] = r; await p.close();
    const m = k => r.mes.reduce((s, x) => s + x[k], 0) / r.mes.length;
    console.log(`${G.padEnd(9)} (${r.gfx}) : ${m('calls').toFixed(0)} objets dessinés, ${Math.round(m('tris') / 1000)} k triangles, ${(m('px') / 1e6).toFixed(2)} Mpixels, ${m('ms').toFixed(0)} ms/image (rendu logiciel), ombres ${r.mes[0].ombres ? 'oui' : 'non'}`);
  }
  console.log('erreurs', errs); await b.close();
})();
