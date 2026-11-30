const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 77, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), process.env.ANIMAL || 'LIEVRE');
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const log = [];
  const shot = async (name, dist) => { const d = await p.evaluate((dist) => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(800, 500); R.outputEncoding = renderer.outputEncoding;
      const a = animalGroup.position, P = state.prise, ang = P ? P.ang : 0; const cam = new THREE.PerspectiveCamera(40, 1.6, 0.05, 400);
      cam.position.set(a.x + Math.cos(ang) * dist, groundHeight(a.x, a.z) + dist * 0.55, a.z - Math.sin(ang) * dist); cam.lookAt(a.x, groundHeight(a.x, a.z) + 0.25, a.z); R.render(scene, cam); return R.domElement.toDataURL('image/png'); }, dist);
    fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };
  const r = await p.evaluate(() => { state.isPaused = true; const out = [];
    for (let i = 0; i < 30 * 20; i++) simStep(1 / 30);
    // l'animal court devant ; le chien de tête derrière ; quelques chiens pas loin
    const c = camera.position, a = animalGroup.position; a.set(c.x + 60, 0, c.z + 5); a.y = groundHeight(a.x, a.z); animalGroup.rotation.set(0, Math.PI / 2, 0); animalGroup.visible = true;
    state.hasLaunched = true; state.animalState = 'TIRED';
    const L = pack[0]; L.mesh.visible = true; L.mesh.position.set(a.x - 1.5, groundHeight(a.x - 1.5, a.z), a.z);
    pack.slice(1, 9).forEach((h, i) => { h.mesh.visible = true; h.mode = 'VOIE'; h.mesh.position.set(a.x - 8 - i * 2, 0, a.z + (i % 3) - 1); });
    startPrise(L, `${L.name} et la meute ont pris le lièvre ! (Pris)`);
    out.push('start ' + (state.prise && state.prise.stage)); return out; });
  log.push(...r);
  for (const [t, nm, d] of [[0.9, 'pr_coiffe.png', 3.2], [1.4, 'pr_crocs.png', 3.0], [3.5, 'pr_bas.png', 3.8]]) {
    await p.evaluate((t) => { for (let i = 0; i < t * 30; i++) simStep(1 / 30); }, t); await shot(nm, d);
    log.push(await p.evaluate(() => `${state.prise && state.prise.stage} ring=${state.prise ? state.prise.ring.length : '-'} jaw=${state.prise ? state.prise.lead.pr.jaw.toFixed(2) : '-'} animV=${(state.animSpeed||0).toFixed(1)}`));
  }
  log.push(await p.evaluate(() => { const out = []; const a = animalGroup.position, c = camera.position;
    out.push('hint far: ' + priseHint());
    c.x = a.x + 3; c.z = a.z + 1; if (isMounted()) toggleMount();
    for (let k = 0; k < 8 && state.prise && state.prise.stage !== 'RELEVER'; k++) { prisePress(); for (let i = 0; i < 6; i++) simStep(1 / 30); out.push('press→' + state.prise.stage + ' ' + priseHint()); }
    c.x = a.x + 1.2; c.z = a.z + 0.5; prisePress(); for (let i = 0; i < 10; i++) simStep(1 / 30); out.push('pick→' + (state.prise && state.prise.stage));
    return out.join(' | '); }));
  await p.evaluate(() => { for (let i = 0; i < 60; i++) simStep(1 / 30); }); await shot('pr_tenir.png', 4.5);
  log.push(await p.evaluate(() => { const out = []; priseMeute(); out.push('meute→' + (state.prise && state.prise.stage));
    let t = 0; while (state.prise && t < 40) { simStep(1 / 30); t += 1 / 30; } out.push(`fin après ${t.toFixed(1)} s, prise=${!!state.prise}, phase=${state.phase}, HAL=${HAL.on}`); return out.join(' | '); }));
  console.log(log.join('\n')); console.log('errors', errs.slice(0, 5)); await b.close();
})();
