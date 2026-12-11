// Le sanglier sur ses fins va à l'eau (v9.62) : il ne transpire pas et cherche l'eau en fin de chasse — le ruisseau, l'étang,
// ou à défaut la souille du marais. On met un sanglier lancé, déjà las (fond < 45), à 150-250 m d'un point d'eau ou d'une souille ;
// on vérifie qu'il décide d'y aller (la plupart du temps), qu'il y arrive et s'y arrête (BAT_EAU : « à l'eau » / « à la souille »),
// qu'il y reprend du fond, puis que les chiens qui le rejoignent le mettent au ferme « dans l'eau » ou « à la souille ».
// Usage : node tests/sanglier_eau.js (MAP=FORET_SANGLIER, ESSAIS=4) ; capture : captures/sanglier_eau.png
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const MAP = process.env.MAP || 'FORET_SANGLIER', ESSAIS = +(process.env.ESSAIS || 4);
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = [], ko = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  let ok = 0, decide = 0, shot = false;
  for (let essai = 0; essai < ESSAIS; essai++) {
    await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
    await p.evaluate(([M, s]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 30 + s, animal: 'SANGLIER', level: 'INTERMEDIAIRE', hareMount: 'CHEVAL', autostart: true })), [MAP, essai]);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
    await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
    // jusqu'au lancer
    let r = await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30 * 400 && !(state.hasLaunched && state.animalState === 'FLUSH'); i++) simStep(1 / 30);
      return { lance: state.hasLaunched, st: state.animalState, eau: waterTargets.length, souille: souilleTargets.length }; });
    if (!r.lance) { console.log(`essai ${essai} : pas lancé (${r.st})`); continue; }
    // à 150-250 m d'un point d'eau ou d'une souille, sur un sol praticable ; les chiens tenus loin derrière
    r = await p.evaluate(() => {
      const a = animalGroup.position, T = waterTargets.concat(souilleTargets); if (!T.length) return { err: 'ni eau ni souille sur la carte' };
      for (let k = 0; k < 400; k++) { const w = T[Math.floor(Math.random() * T.length)], ang = Math.random() * 6.283, d = 150 + Math.random() * 100, x = w.x + Math.cos(ang) * d, z = w.z + Math.sin(ang) * d;
        const t = getTerrainData(x, z); if (!(t.anim > 0.5) || t.water > 0 || Math.abs(x) > HALF - 60 || Math.abs(z) > HALF - 60) continue;
        a.x = x; a.z = z; a.y = groundHeight(x, z); state.animalState = 'FLUSH'; state.parti = false; state.waterTarget = null; state.waterRuseUsed = false; state.eauFin = false;
        for (const h of pack) { h.mesh.position.set(x - Math.cos(ang) * 420, 0, z - Math.sin(ang) * 420); h.mesh.position.y = groundHeight(h.mesh.position.x, h.mesh.position.z); }
        rebuildPathFrom(x, z, new THREE.Vector3(-Math.cos(ang), 0, -Math.sin(ang))); return { x, z, w, d: Math.round(d) }; }
      return { err: 'pas de place' }; });
    if (r.err) { console.log(`essai ${essai} : ${r.err}`); continue; }
    // il est las : laissons-le décider (une seule décision par chasse ; on la redonne s'il a fait autre chose)
    r = await p.evaluate(() => { const log = []; let t0 = null, endu0 = null, st, maxB = 0;
      for (let i = 0; i < 30 * 240; i++) {
        if (!state.eauFin) { if (state.animalState === 'FLUSH') state.enduAnim = 42; if (state.waterRuseUsed && !state.eauFin && i % 300 === 299) state.waterRuseUsed = false; }
        for (const h of pack) if (state.animalState !== 'BAT_EAU' && h.mesh.position.distanceTo(animalGroup.position) < 60) { h.mesh.position.x += 80; }   // les chiens ne le rejoignent pas avant l'eau
        simStep(1 / 30); st = state.animalState;
        if (st === 'BAT_EAU') { if (t0 == null) { t0 = state.elapsed; endu0 = state.enduAnim; } if (state.elapsed - t0 > 20) break; }
        if (st === 'BAYED' || st === 'DEAD' || state.prise) break; }
      const a = animalGroup.position, td = getTerrainData(a.x, a.z);
      return { eauFin: state.eauFin, st, sur: td.name, max: +(state.enduAnimMax - state.enduAnim).toFixed(1), reste: state.waterTarget ? Math.round(Math.hypot(state.waterTarget.x - a.x, state.waterTarget.z - a.z)) : null, eau: td.water > 0, marais: td.key === 'MARAIS', gagne: endu0 != null ? +(state.enduAnim - endu0).toFixed(1) : null,
               chron: (state.chron || []).filter(c => /eau|souille/i.test(c.txt || c.t || '')).map(c => c.txt || c.t).slice(-3), label: document.getElementById('hare-state') ? document.getElementById('hare-state').textContent : '' }; });
    if (r.eauFin) decide++;
    console.log(`essai ${essai} :`, JSON.stringify(r));
    if (r.st === 'BAYED' && (r.eau || r.marais)) { ok++; console.log('   rejoint par les chiens à l\'eau : au ferme'); continue; }   // les chiens l'ont rejoint à l'eau avant nous : c'est bon
    if (r.st !== 'BAT_EAU') { if (r.eauFin) ko.push(`essai ${essai} : décidé d'aller à l'eau mais n'y est pas (${r.st})`); continue; }
    if (!(r.eau || r.marais)) ko.push(`essai ${essai} : arrêté ni dans l'eau ni au marais (${r.sur})`);
    if (!(r.gagne > 3) && !(r.max < 0.5)) ko.push(`essai ${essai} : il ne reprend pas de fond à l'eau (${r.gagne})`);
    if (!shot) { shot = true;
      await p.evaluate(() => { const a = animalGroup.position, c = camera.position, ang = 0.7; c.set(a.x + Math.sin(ang) * 9, groundHeight(a.x + Math.sin(ang) * 9, a.z + Math.cos(ang) * 9) + 2.2, a.z + Math.cos(ang) * 9);
        camera.rotation.set(-0.2, Math.atan2(c.x - a.x, c.z - a.z), 0, 'YXZ'); camera.updateMatrixWorld(); animalGroup.visible = true; streamWorld(true); applySky(); renderWorld();
        for (const el of document.body.children) if (el.id !== 'canvas-container' && el.tagName !== 'SCRIPT') el.style.visibility = 'hidden'; });
      await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'sanglier_eau.png' });
      await p.evaluate(() => { for (const el of document.body.children) if (el.id !== 'canvas-container' && el.tagName !== 'SCRIPT') el.style.visibility = ''; }); }
    // les chiens le rejoignent : au ferme dans l'eau (ou à la souille)
    const f = await p.evaluate(() => { const al = []; const sa = showAlert; showAlert = m => { al.push(m); return sa(m); };
      const a = animalGroup.position; for (const h of pack.slice(0, 6)) { h.mode = 'VOIE'; h.prey = null; h.mesh.position.set(a.x + 8, groundHeight(a.x + 8, a.z), a.z + 1); }
      for (let i = 0; i < 30 * 4 && state.animalState === 'BAT_EAU'; i++) simStep(1 / 30); showAlert = sa; return { st: state.animalState, al }; });
    console.log('   chiens arrivés :', JSON.stringify(f));
    if (f.st !== 'BAYED' || !f.al.some(m => /FERME (DANS L'EAU|À LA SOUILLE)/.test(m))) ko.push(`essai ${essai} : pas de ferme dans l'eau ${JSON.stringify(f)}`);
    else ok++;
  }
  if (!ok) ko.push('aucun sanglier n\'a tenu le ferme à l\'eau');
  if (decide < Math.ceil(ESSAIS / 2)) ko.push(`il ne cherche l'eau que ${decide} fois sur ${ESSAIS}`);
  if (errs.length) ko.push('erreurs de page : ' + errs.slice(0, 3).join(' | '));
  console.log(ko.length ? 'ÉCHEC :\n - ' + ko.join('\n - ') : `OK — le sanglier sur ses fins cherche l'eau (${decide}/${ESSAIS}) et y tient le ferme (${ok})`);
  await b.close(); process.exit(ko.length ? 1 : 0); })();
