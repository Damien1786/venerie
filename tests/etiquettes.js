const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), FILE = process.env.FILE || 'simulateur_venerie_pro.html', CAPT = path.join(ROOT, 'captures') + '/'; fs.mkdirSync(CAPT, { recursive: true });
// (v10.67) les étiquettes en Débutant, à cheval : un indice approché garde la sienne quand on s'éloigne puis qu'on revient ; le chien mis au centre de l'écran a son nom ; aucune étiquette n'en couvre une autre.
// Image : captures/etiquettes.png
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(ROOT, FILE), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'BOCAGE', seed: 11, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'CHEVAL', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted && window.MODELS_OK, null, { timeout: 300000 });
  const r = await p.evaluate(() => { const ko = [], out = {}, ok = (c, t) => { if (!c) ko.push(t); }; const RR = renderer.render; renderer.render = () => {}; state.isPaused = true;
    { let m = null; for (let r = 20; r < 900 && !m; r += 12) for (let a = 0; a < 6.28 && !m; a += 0.3) { const x = r * Math.cos(a), z = r * Math.sin(a); if (/PRAIRIE|PATURE|JACHERE|CHAUME_BLE/.test(getTerrainData(x, z).key) && [[0, -8], [0, -16], [8, -12], [-8, -12], [0, -28], [10, -28], [-10, -28], [0, 6]].every(q => /PRAIRIE|PATURE|JACHERE|CHAUME_BLE/.test(getTerrainData(x + q[0], z + q[1]).key))) m = [x, z]; } if (m) { camera.position.x = m[0]; camera.position.z = m[1]; } }   // en terrain découvert
    const c = camera.position, x0 = c.x, z0 = c.z, el = id => IND_TAGS.filter(T => T.s.visible && T.s.position.x === id.x && T.s.position.z === id.z)[0];
    IND.sites = []; IND.dyn = []; IND.vus.clear(); IND.lus.clear(); for (const h of pack) h.mesh.position.set(x0 + 500, 0, z0);
    const s = { id: 'ess1', kind: 'GITE', sp: 'LIEVRE', x: x0, z: z0 - 10, t0: state.elapsed - 3600, ang: 0, h: 0.5, terr: 'PRAIRIE', dyn: true }; IND.dyn.push(s);
    const va = (x, z) => { c.x = x; c.z = z; c.y = groundHeight(x, z) + 2.5; camera.rotation.set(0, Math.atan2(c.x - s.x, c.z - s.z), 0); camera.updateMatrixWorld(true); etqCam(); indTagTick(); nameTagTick(0.1); etqTick(); };
    ok(!state.onFoot, 'pas à cheval'); out.hint = [];
    va(x0, z0 + 40); out.avant = !!el(s); ok(!out.avant, 'un indice jamais approché est annoncé de loin');
    va(x0, z0); out.pres = el(s) && el(s).el.textContent; ok(/Gîte/i.test(out.pres || ''), 'pas d\'étiquette à 10 m : ' + out.pres);
    va(x0, z0 - 60); out.loin = el(s) && el(s).el.textContent; ok(out.loin && /50 m/.test(out.loin), 'étiquette perdue à 50 m : ' + out.loin);
    IND.dyn.length = 0; va(x0, z0 + 90); ok(!!el(s), 'étiquette perdue à 100 m (indice rangé)'); va(x0, z0 + 160); ok(!el(s), 'étiquette encore là à 170 m'); IND.dyn.push(s); va(x0, z0); ok(!!el(s), 'étiquette perdue au retour');
    // le chien au centre de l'écran, de loin, à un écart d'un demi-mètre près
    const P = pack.slice(0, 6), dir = new THREE.Vector3(); c.set(x0, groundHeight(x0, z0) + 2.5, z0); out.vise = {};
    for (const d of [15, 50, 100]) { const h = P[0], x = x0 + d * 0.07, z = z0 - d; h.mesh.visible = true; h.mesh.position.set(x, groundHeight(x, z), z); camera.lookAt(x0, groundHeight(x0, z) + 0.5, z); camera.updateMatrixWorld(true); etqCam(); nameTagTick(0.1); etqTick(); const T = NAMES.tags.get(h); out.vise[d] = !!(T && T.s.visible && T.fort && T.el.style.visibility !== 'hidden' && T.el.textContent.startsWith(h.name)); ok(out.vise[d], `chien visé à ${d} m sans nom`); }
    // une meute serrée : les étiquettes montrées ne se recouvrent pas
    P.forEach((h, i) => { const x = x0 + (i - 2.5) * 0.9, z = z0 - 9 - (i % 3) * 1.6; h.mesh.visible = true; h.mesh.position.set(x, groundHeight(x, z), z); }); s.x = x0 + 3.4; s.z = z0 - 7; IND.vus.clear(); camera.lookAt(x0 + 0.45, groundHeight(x0, z0 - 10) + 0.9, z0 - 10); camera.updateMatrixWorld(true); etqCam();
    indTagTick(); nameTagTick(0.1); etqTick(); const B = ETQ.L.filter(T => T.el.style.display !== 'none' && T.el.style.visibility !== 'hidden').map(T => T.el.getBoundingClientRect()); out.serre = B.length;
    let n = 0; B.forEach((a, i) => B.slice(i + 1).forEach(q => { if (a.left < q.right && q.left < a.right && a.top < q.bottom && q.top < a.bottom) n++; })); out.recouvre = n; ok(n === 0, n + ' étiquettes se recouvrent'); ok(B.length >= 4, 'trop peu d\'étiquettes : ' + B.length);
    out.texte = ETQ.L.filter(T => T.el.style.display !== 'none').map(T => T.el.textContent.slice(0, 40));
    state.loupe = { x: 1 }; etqTick(); ok(!ETQ.L.some(T => T.el.style.display !== 'none'), 'étiquettes par-dessus la loupe'); state.loupe = null; etqTick();
    renderer.render = RR; WINDU.uCam.value.copy(c); try { streamWorld(true); } catch (e) {} skyDome.position.copy(c); scene.add(indBuild(s)); const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(1280, 720); R.outputEncoding = renderer.outputEncoding; R.render(scene, camera);
    { const q = document.createElement('style'); q.textContent = '#pause-screen,#fanfare-banner{display:none!important}'; document.head.appendChild(q); } document.getElementById('canvas-container').innerHTML = ''; const im = new Image(); im.src = R.domElement.toDataURL('image/jpeg', 0.9); im.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%'; document.getElementById('canvas-container').appendChild(im); window.requestAnimationFrame = () => 0;
    return { ko, out }; });
  await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'etiquettes.png', timeout: 90000 });
  console.log(JSON.stringify(r.out)); if (errs.length) r.ko.push('erreurs : ' + errs.slice(0, 2)); console.log(r.ko.length ? 'ÉCHEC\n - ' + r.ko.join('\n - ') : 'OK'); await b.close(); process.exit(r.ko.length ? 1 : 0);
})();
