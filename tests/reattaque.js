// (v10.74) Après le défaut final, attaquer un autre lièvre ; le gîte dit le change. On lance, on laisse la meute en défaut jusqu'au bout, et l'on vérifie :
//  1. à la limite, la partie ne s'arrête plus : un choix (attaquer un autre lièvre, ou sonner la retraite), le jeu en pause ;
//  2. on attaque : un autre lièvre, frais, au gîte, à distance jouable ; sa voie de la nuit ; les chiens repris quêtent ; l'heure, la fatigue des chiens, la distance parcourue continuent ; l'ancien reste, las ;
//  3. ce second lièvre se lance, la meute le mène ; le récit et la carte du soir racontent les deux ;
//  4. le gîte : au lancer il y en a un ; relancé après s'être tapé, il n'y en a pas ; un lièvre frais qui part en pleine chasse en laisse un, et la loupe le dit (Débutant) ;
//  5. la retraite sonnée finit la partie ; en mission, rien de tout cela.
// Usage : node tests/reattaque.js (NIVEAU=DEBUTANT|INTERMEDIAIRE|EXPERT, SEED=5, HASARD=777 ; FILE= une autre version)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 500 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.addInitScript(R => { let a = R; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, +process.env.HASARD || 777);
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([S, lv]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'BOCAGE', seed: S, animal: 'LIEVRE', level: lv, hareMount: 'CHEVAL', autostart: true })), [+process.env.SEED || 5, process.env.NIVEAU || 'INTERMEDIAIRE']);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { Object.assign(window, { NO_FILM: true, NO_PERDU: true, FORCE_FOU: 0, FORCE_DUO: 0, FORCE_ETRANGER: false }); renderer.render = () => {}; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => {
    const o = {}, c = camera.position, step = s => { for (let i = 0; i < s * 30 && state.gameStarted; i++) { if (document.getElementById('rech-ui')) return; state.isPaused = false; simStep(1 / 30); } }, a = animalGroup.position;
    let dit = []; const sb = showBanner; window.showBanner = showBanner = (t, s) => { dit.push(t); sb(t, s); }; const sa = showAlert; window.showAlert = showAlert = t => { dit.push(t); sa(t); };
    window.FORCE_FAUTE = 0; state.timeRemaining = state.dayTotal = 4000; const gites = () => IND.dyn.filter(s => s.kind === 'GITE' && !s.vieux);
    const lance = () => { pack.forEach((h, i) => { h.mesh.position.set(a.x + 14 + i % 5 * 2, 0, a.z + 10 + i * 1.5); h.mode = 'QUETE'; h.prey = null; h.anchor = null; }); c.set(a.x + 40, groundHeight(a.x + 40, a.z + 40) + 1.7, a.z + 40); launchAnimal(true); };
    const mene = () => { const top = mainLog.length - 15; for (const h of pack) if (['QUETE', 'DEFAUT', 'RALLIE', 'VOIE'].includes(h.mode)) { const q = mainLog[Math.max(0, top - 4)]; h.mesh.position.set(q.x + Math.random(), groundHeight(q.x, q.z), q.z); startVoie(h, Math.max(0, top - 4), null, false, true); } };
    step(1); const g0 = gites().length; lance(); step(1); o.giteLancer = gites().length - g0; for (let k = 0; k < 6; k++) { mene(); step(5); }
    // tapé, puis relancé : pas de gîte
    { const n = gites().length; state.animalState = 'HIDE'; step(0.2); c.set(a.x + 12, groundHeight(a.x + 12, a.z) + 1.7, a.z); for (let i = 0; i < 12; i++) mimeTick(); const G = animObj.mesh.userData.gltf; o.creuse = !!(G && G.gite); const q = a.clone(); state.animalState = 'HIDE'; launchAnimal(true); o.giteRelance = gites().length - n; o.depart = !!departPres(q.x, q.z, 3) && !departNeuf(q.x, q.z); step(1);
      c.set(q.x, groundHeight(q.x, q.z) + 1.7, q.z); closeLoupe(); huntLoupe(); o.loupeTape = /pas de gîte/i.test(document.getElementById('loupe-desc').innerHTML); closeLoupe(); state.isPaused = false; }
    // un lièvre frais part en pleine chasse
    { const n = gites().length, w = wildlife.find(w => w.key === 'LIEVRE' && w.same && w.mode === 'REST' && !w.couru && !w.ancien), q = w.mesh.position.clone(); flushWild(w, q.x + 5, q.z); o.giteFrais = gites().length - n; o.neuf = departNeuf(q.x, q.z);
      const s = gites().slice(-1)[0]; o.loupeGite = /frais, un change|À vous de conclure/.test(indNuitTxt(s, selectedLevel)); w.mode = 'REST'; const n2 = gites().length; flushWild(w, q.x + 5, q.z); o.deuxieme = gites().length - n2; }
    // le défaut final
    pack.forEach(h => { h.stamina = 62; }); const P0 = state.profile, e0 = state.enduAnim, km0 = state.hareDist, t0 = state.timeRemaining, loin = () => { pack.forEach((h, i) => { h.prey = null; h.mode = 'RALLIE'; h.rallyTo = null; h.mesh.position.set(c.x + 4 + i % 4, groundHeight(c.x, c.z), c.z + i); }); };
    { let bx = 0, bz = 0, bd = 0; for (let x = -500; x <= 500; x += 50) for (let z = -500; z <= 500; z += 50) { const d = Math.hypot(x - a.x, z - a.z); if (d > bd && d < 700 && !getTerrainData(x, z).water && !isBlocked(x, z, 3, false)) { bd = d; bx = x; bz = z; } } c.set(bx, groundHeight(bx, bz) + 1.7, bz); }
    state.lostTimer = GAME_TYPES.LIEVRE.lostLimit * LVL().lostMul * 0.55; loin(); step(0.5); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', key: 'w', bubbles: true })); o.avant = !!document.getElementById('reatt-encore'); if (o.avant) document.getElementById('reatt-encore').click(); o.encore = !document.getElementById('rech-ui') && state.gameStarted;
    for (let k = 0; k < 400 && !document.getElementById('reatt-oui') && state.gameStarted; k++) { loin(); step(1); if (k % 20 === 0) state.lostTimer += 15; }
    o.choix = !!document.getElementById('reatt-oui') && !!document.getElementById('reatt-non') && state.isPaused && state.gameStarted; if (!o.choix) return Object.assign(o, { rate: [state.lostTimer, state.gameStarted, state.animalState, dit.slice(-3)] });
    const nW = wildlife.length, tR = state.timeRemaining, el = state.elapsed, moy = () => Math.round(pack.reduce((s, h) => s + h.stamina, 0) / pack.length); pack.forEach(h => { h.stamina = 62; }); document.getElementById('reatt-oui').click();
    o.etat = [state.hasLaunched, state.animalState, state.nAttaque]; o.neufLievre = state.profile !== P0; o.ancien = wildlife.filter(w => w.ancien).length === 1 && wildlife.find(w => w.ancien).profile === P0; o.nW = wildlife.length - nW;
    o.dist = Math.round(Math.hypot(a.x - c.x, a.z - c.z)); o.nuit = [mainLog.length, mainLog.every(q => q.night || q.dist === 0), !!state.quete]; o.fond = [Math.round(state.enduAnim), moy()]; o.heure = state.timeRemaining === tR && state.elapsed === el; o.km = Math.round(state.kmAvant) > 50;
    step(25); o.quetent = pack.filter(h => ['QUETE', 'VOIE', 'DEFAUT'].includes(h.mode)).length; o.pret = state.gameStarted && !state.isPaused;
    if (!state.hasLaunched) lance(); step(1); o.lance2 = state.hasLaunched && state.launchIdx > 0; for (let k = 0; k < 6; k++) { mene(); step(5); } o.menent = pack.filter(h => h.mode === 'VOIE' && !h.prey).length; o.court = Math.round(state.hareDist);
    let H = ''; try { H = huntStoryHTML(); const d = document.createElement('div'); d.innerHTML = H; document.body.appendChild(d); drawHuntStory(); } catch (e) { o.soir = e.message; } o.recit = /vous a battus au défaut/.test(H) && (state.chron || []).filter(e => e.k === 'lance').length >= 2;
    window.ADV_ON = true; o.mission = !reattaquePossible(); window.ADV_ON = false; window.NO_RECHERCHE = true; c.set(a.x > 0 ? -400 : 400, 2, a.z > 0 ? -400 : 400); reattaqueOffer('essai'); document.getElementById('reatt-non').click(); o.retraite = !state.gameStarted; return o; });
  const ok = r.giteLancer === 1 && !r.creuse && r.giteRelance === 0 && r.depart && r.loupeTape && r.giteFrais === 1 && r.neuf && r.deuxieme === 0 && (r.loupeGite || process.env.NIVEAU === 'EXPERT') && r.avant && r.encore && r.choix && r.etat[0] === false && r.etat[1] === 'HIDE' && r.etat[2] === 1 && r.neufLievre && r.ancien && r.dist > 70 && r.dist < 700 && r.nuit[0] > 25 && r.nuit[1] && r.fond[0] === 100 && r.fond[1] === 62 && r.heure && r.km && r.quetent >= 8 && r.pret && r.lance2 && r.menent >= 4 && r.court > 60 && r.recit && !r.soir && r.mission && r.retraite && !errs.length;
  console.log(JSON.stringify(r)); if (errs.length) console.log('ERREURS', errs.slice(0, 5)); console.log(ok ? 'OK' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1);
})();
