// Au change, arrêter les chiens : on lance, on met quelques chiens sur un congénère (le change), on envoie un suiveur (Maj+U) ; arrive-t-il à les arrêter ?
// Usage : node tests/arret.js   (ANIMAL=CHEVREUIL, FILE=…)
const { chromium } = require('playwright'); const fs = require('fs');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'CHEVREUIL';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 21, animal: A, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const log = [];
  log.push(await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30 * 5; i++) simStep(1 / 30);
    const a = animalGroup.position; launchAnimal(true); for (let i = 0; i < 30 * 4; i++) simStep(1 / 30);
    // le change : un congénère au repos, à 150-400 m ; on le fait partir et on met 5 chiens dessus
    const w = wildlife.filter(q => q.same && q.mode === 'REST').sort((u, v) => u.mesh.position.distanceTo(a) - v.mesh.position.distanceTo(a))[0];
    if (!w) return 'pas de congénère';
    for (const h of pack.slice(0, 5)) { h.mesh.visible = true; h.mesh.position.set(w.mesh.position.x + (Math.random() - 0.5) * 6, 0, w.mesh.position.z + (Math.random() - 0.5) * 6); }
    flushWild(w, w.mesh.position.x - 10, w.mesh.position.z); for (let i = 0; i < 30 * 2; i++) simStep(1 / 30);
    for (const h of pack.slice(0, 5)) startVoie(h, Math.max(0, w.log.length - 1), w, false);
    for (let i = 0; i < 30 * 3; i++) simStep(1 / 30);
    const H = changeHounds(); const c = camera.position, hp = H[0] && H[0].mesh.position;
    // quelques suiveurs, pas trop loin
    let nf = followers.filter(f => Math.hypot(f.x - hp.x, f.z - hp.z) < 1100).length;
    if (!nf && followers.length) { const f = followers.find(q => q.mounted) || followers[0]; f.x = hp.x - 300; f.z = hp.z + 100; f.mesh.position.set(f.x, groundHeight(f.x, f.z), f.z); nf = 1; }
    return `au change : ${H.length} chiens, à ${hp ? Math.round(Math.hypot(hp.x - c.x, hp.z - c.z)) : '-'} m du piqueux ; suiveurs à moins de 1,1 km : ${nf}`; }));
  log.push(await p.evaluate(() => { sendStopper(); const f = followers.filter(q => q.mode === 'ARRETER'); const out = [`envoyés : ${f.map(q => q.name + (q.mounted ? ' (à cheval)' : '')).join(', ') || 'aucun'}`];
    for (let s = 0; s < 120; s++) { for (let i = 0; i < 30; i++) simStep(1 / 30); const ar = pack.filter(h => h.mode === 'ARRETE').length;
      if (s % 5 === 0) out.push('   ' + f.map(q => `pos ${Math.round(q.x)},${Math.round(q.z)} but ${Math.round(q.tx)},${Math.round(q.tz)} coupe ${q.cut ? 'oui' : 'non'} bouge ${(q.moving || 0).toFixed(1)}`).join(' / ') + ' ; chiens ' + changeHounds().slice(0, 2).map(h => Math.round(h.mesh.position.x) + ',' + Math.round(h.mesh.position.z) + ' v' + (h.speedNow || 0).toFixed(1)).join(' '));
      if (ar || s % 20 === 0) out.push(`${s + 1} s : au change ${changeHounds().length}, arrêtés ${ar}, suiveurs ${f.map(q => q.mode + ' ' + Math.round(Math.min(...changeHounds().concat(pack.filter(h => h.holder === q)).map(h => Math.hypot(h.mesh.position.x - q.x, h.mesh.position.z - q.z)), 9999)) + ' m').join(' ; ')}`);
      if (ar) break; }
    // le piqueux vient les reprendre
    const ar = pack.filter(h => h.mode === 'ARRETE'); if (ar.length) { const q = ar[0].holder, c = camera.position; c.x = q.x + 10; c.z = q.z; for (let i = 0; i < 30 * 3; i++) simStep(1 / 30); out.push(`le piqueux arrive : arrêtés ${pack.filter(h => h.mode === 'ARRETE').length}, ralliés ${pack.filter(h => h.mode === 'RALLIE').length}`); }
    return out.join('\n'); }));
  console.log(log.join('\n')); console.log('erreurs', errs.slice(0, 5)); await b.close();
})();
