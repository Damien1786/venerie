// Aux abois (sanglier) : les trois chances quand il charge, l'arbre qui brise la charge, l'animal qui bouge au ferme, le fusil de vénerie.
// Usage : node tests/charges.js (ANIMAL=SANGLIER) ; captures : captures/charges_*.png
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const ANIMAL = process.env.ANIMAL || 'SANGLIER';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 560 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  const boot = async () => { await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 11, animal: A, level: 'INTERMEDIAIRE', autostart: true })), ANIMAL);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
    await p.evaluate(() => { state.isPaused = true; window.NO_HALLALI_SCENE = true; for (let i = 0; i < 60; i++) simStep(1 / 30);
      // une place dégagée, l'animal au ferme, le piqueux à pied à 8 m, douze chiens autour
      window.setup = (treeBetween) => { const a = animalGroup.position, c = camera.position; let best = null;
        if (treeBetween) { for (const o of obs) { if (o.r < 0.25 || o.r > 0.9) continue; const ax = o.x + 7, az = o.z, px = o.x - 2.2, pz = o.z;
            if (!isBlocked(ax, az, 0.6, false) && !isBlocked(px, pz, 0.6, false) && obsSegFree(ax, az, o.x + o.r + 0.6, o.z, 0.3) && !getTerrainData(ax, az).water) { best = { x: ax, z: az, px, pz, tree: o }; break; } } }
        for (let k = 0; k < 3000 && !best; k++) { const x = c.x + (Math.random() - 0.5) * 800, z = c.z + (Math.random() - 0.5) * 800, t = getTerrainData(x, z); if (!t.water && obsFree(x, z, 14)) best = { x, z, px: x - 8, pz: z }; }
        if (isMounted()) toggleMount();
        a.set(best.x, groundHeight(best.x, best.z), best.z); animalGroup.visible = true; state.hasLaunched = true; state.animalState = 'TIRED'; state.enduAnim = 30;
        c.x = best.px; c.z = best.pz; c.y = playerEyeY(c.x, c.z); camera.rotation.set(0, Math.atan2(c.x - a.x, c.z - a.z), 0, 'YXZ'); streamWorld(true);
        for (const [i, h] of pack.slice(0, 12).entries()) { const an = 0.9 + i / 12 * 4.4; h.mesh.visible = true; h.mesh.position.set(a.x + Math.cos(an) * 3.5, 0, a.z + Math.sin(an) * 3.5); }
        startAbois(); for (let i = 0; i < 10; i++) simStep(1 / 30); return best; };
      window.st = () => { const c = camera.position, a = animalGroup.position; return `phase ${state.aboisPhase}, à ${Math.hypot(c.x - a.x, c.z - a.z).toFixed(1)} m, renversé ${state.aboisHits || 0}/3, à terre ${!!state.aboisDown}, chasse en cours ${state.gameStarted}`; };
      window.charge = () => { const t0 = state.aboisHits || 0; startCharge(); for (let i = 0; i < 30 * 2.5 && state.gameStarted; i++) simStep(1 / 30); return (state.aboisHits || 0) > t0; };
    }); };
  const shot = async (name) => { const d = await p.evaluate(() => { const R = window._R || (window._R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })); R.setSize(900, 560); R.outputEncoding = renderer.outputEncoding;
      const cam = camera.clone(); cam.aspect = 900 / 560; cam.updateProjectionMatrix(); R.render(scene, cam); return R.domElement.toDataURL('image/png'); }); fs.writeFileSync(CAPT + name, Buffer.from(d.split(',')[1], 'base64')); };

  // 1. trois charges sans s'écarter
  await boot(); await p.evaluate(() => setup(false));
  for (let k = 1; k <= 3; k++) { const r = await p.evaluate(() => { const hit = charge(); return `charge : touché ${hit} — ${st()}`; }); console.log(`charge ${k} :`, r);
    if (k === 1) { await p.evaluate(() => { startCharge(); for (let i = 0; i < 30 * 0.9 && !state.aboisDown; i++) simStep(1 / 30); for (let i = 0; i < 8; i++) simStep(1 / 30); }); await shot('charges_renverse.png');
      console.log('  (pendant la chute) :', await p.evaluate(() => `caméra à ${(camera.position.y - groundHeight(camera.position.x, camera.position.z)).toFixed(2)} m du sol, roulis ${camera.rotation.z.toFixed(2)} — ${st()}`));
      await p.evaluate(() => { for (let i = 0; i < 30 * 4; i++) simStep(1 / 30); }); console.log('  (relevé) :', await p.evaluate(() => st())); k++; } }
  // 2. l'arbre entre lui et le piqueux
  await boot(); console.log('arbre :', await p.evaluate(() => { const B = setup(true); if (!B.tree) return 'pas d\'arbre trouvé'; startCharge(); let ph = []; for (let i = 0; i < 30 * 2; i++) { simStep(1 / 30); ph.push(state.aboisPhase); }
    return `tronc r=${B.tree.r.toFixed(2)} ; phases ${[...new Set(ph)].join('→')} ; renversé ${state.aboisHits || 0} ; ${st()} ; chronique : ${(state.chron || []).filter(e => e.k === 'abri').map(e => e.txt).join(' / ')}`; }));
  // 3. l'animal bouge au ferme
  await boot(); console.log('ferme :', await p.evaluate(() => { const B = setup(false), a = animalGroup.position, c0 = { x: a.x, z: a.z }; let path = 0, maxd = 0, px = a.x, pz = a.z, nMove = 0, charges = 0;
    camera.position.x = a.x - 14; camera.position.z = a.z;   // le piqueux à l'écart
    for (let i = 0; i < 30 * 30; i++) { if (state.aboisPhase !== 'HOLD' && state.aboisPhase !== 'RECOVER') { charges++; state.aboisPhase = 'HOLD'; } simStep(1 / 30); const d = Math.hypot(a.x - px, a.z - pz); path += d; if (d > 0.02) nMove++; px = a.x; pz = a.z; maxd = Math.max(maxd, Math.hypot(a.x - c0.x, a.z - c0.z)); }
    return `30 s au ferme : chemin parcouru ${path.toFixed(1)} m, en mouvement ${(nMove / 9).toFixed(0)} % du temps, au plus à ${maxd.toFixed(1)} m de son ferme`; }));
  // 4. le fusil
  await boot(); console.log('fusil :', await p.evaluate(() => { const out = []; setup(false); const a = animalGroup.position, c = camera.position;
    toggleFusil(); out.push(`tôt : fusil ${!!state.fusilUp}`);
    state.aboisHurt = 1; for (const h of pack) if (h.mesh.visible) h.mesh.position.set(a.x + 3, 0, a.z + 3);   // les chiens de l'autre côté
    c.x = a.x - 5; c.z = a.z; camera.rotation.set(0, Math.atan2(c.x - a.x, c.z - a.z), 0, 'YXZ'); toggleFusil(); out.push(`après un chien blessé : fusil ${!!state.fusilUp}`);
    const dg = pack.find(h => h.mesh.visible); const sv = dg.mesh.position.clone(); dg.mesh.position.set(a.x + 4, 0, a.z); camera.updateMatrixWorld();
    out.push(`chien derrière l'animal, dans la ligne : ${lineDog() ? lineDog().name : 'aucun'}`); dg.mesh.position.copy(sv);
    return out.join(' ; '); }));
  await p.evaluate(() => { const a = animalGroup.position, c = camera.position; state.fusilUp = true; state.serveCooldown = 0; c.x = a.x - 5; c.z = a.z; const ud = animObj.mesh.userData;
    camera.lookAt(a.x, a.y + (ud.baseY || 0.6) * 0.9, a.z); camera.updateMatrixWorld(); updateDagger(0.03, false, false); }); await shot('charges_fusil.png');
  console.log(await p.evaluate(() => { fireFusil(); return `tir à 5 m, visé, ligne libre : servi ${!!state.servedGun}, chasse en cours ${state.gameStarted}, cartouches ${state.fusilShots}, chiens touchés ${state.gunDog || 0}`; }));
  await boot(); console.log(await p.evaluate(() => { setup(false); const a = animalGroup.position, c = camera.position; state.aboisHurt = 1; c.x = a.x - 5; c.z = a.z; for (const h of pack) if (h.mesh.visible) h.mesh.position.set(a.x + 30, 0, a.z + 30);
    const dg = pack.find(h => h.mesh.visible); dg.mesh.position.set(a.x + 3, 0, a.z + 0.3); toggleFusil(); state.serveCooldown = 0; camera.lookAt(a.x, a.y + 0.5, a.z); camera.updateMatrixWorld(); fireFusil();
    return `tir avec ${dg.name} derrière l'animal : servi ${!!state.servedGun}, chiens touchés ${state.gunDog || 0}, ${dg.name} ${dg.mode}`; }));
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
