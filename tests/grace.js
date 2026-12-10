// L'animal réfugié chez les gens, joué en jeu : les chiens le serrent contre la maison, on rompt (Maj+C), puis on va voir les gens (1),
// on attend qu'il ressorte (2) ou on le gracie et sonne la retraite (3) ; sans personne pour rompre, les chiens forcent la haie.
// Usage : node tests/grace.js (CHOIX=RELANCE,ATTENDRE,GRACE,PARTIR,SERVI) ; captures : captures/grace_serre.png, grace_rompu.png, grace_gens.png, grace_rapport_<CHOIX>.png
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
const CHOIX = (process.env.CHOIX || 'RELANCE,ATTENDRE,GRACE,PARTIR,SERVI').split(',');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const errs = [];
  const run = (p, n) => p.evaluate(n => { for (let i = 0; i < n && state.gameStarted && !FILM.on; i++) simStep(1 / 30); }, n);
  for (const k of CHOIX) {
    const p = await b.newPage({ viewport: { width: 1100, height: 760 } }); p.on('pageerror', e => errs.push(k + ': ' + e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
    await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
    await p.evaluate(() => { localStorage.removeItem('venerie-carriere-v1'); CAREER.data = null; openCareer(); CAREER.ui0 = { mode: 'UNIQUE', voie: 'LIEVRE', level: 'INTERMEDIAIRE' }; careerCreateScreen(); carCreate(); });
    const before = await p.evaluate(() => { const C = CAREER.data, m = gen1(C, 'maire'); return { rep: C.rep, caisse: C.caisse, maire: m ? m.rel : null, boutons: C.boutonsN }; });
    await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => carStart())]);
    await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
    await p.waitForFunction(() => document.getElementById('map-preview') || (window.state && state.gameStarted), null, { timeout: 300000 });
    await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; if (!state.gameStarted) startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
    // le lancer, puis l'animal sur ses fins, qui file vers une maison
    console.log(k, '—', await p.evaluate(() => { state.isPaused = true;
      for (let i = 0; i < 30 * 40 && !state.hasLaunched; i++) simStep(1 / 30); if (!state.hasLaunched) { state.hasLaunched = true; state.animalState = 'FLUSH'; }
      for (let i = 0; i < 30 * 30; i++) simStep(1 / 30);
      const bd = buildings.filter(q => q.kind === 'MAISON'); const b = bd[Math.floor(bd.length / 2)] || buildings[0]; if (!b) return 'pas de maison';
      const a = animalGroup.position, x = b.x + b.r + 8, z = b.z; a.set(x, groundHeight(x, z), z); state.enduAnim = 12; state.animalState = 'TIRED'; state.refugeGo = { x: b.x, z: b.z, b };
      // la meute derrière lui
      let j = 0; for (const h of pack) if (!['REPOS', 'CAMION'].includes(h.mode)) { const ang = j++ * 0.7, hx = x + 20 + Math.cos(ang) * 6, hz = z + Math.sin(ang) * 6; h.mesh.position.set(hx, groundHeight(hx, hz), hz); h.mode = 'VOIE'; h.prey = null; }
      const c = camera.position; c.set(x + 30, groundHeight(x + 30, z + 12) + 1.7, z + 12); camera.lookAt(a.x, a.y + 0.5, a.z); streamWorld(true);
      refugeTick(1); const R = state.refuge;
      return R ? `réfugié : ${R.kind} (${R.n} maisons), animal ${state.animalState}, chiens à la haie ${pack.filter(h => h.mode === 'HAIE').length}, délai pour rompre ${Math.round(R.limit)} s` : 'PAS DE REFUGE'; }));
    await run(p, 30 * 6);
    console.log(await p.evaluate(() => { const R = state.refuge, a = animalGroup.position; return `  6 s plus tard : animal à ${Math.round(Math.hypot(a.x - R.hx, a.z - R.hz))} m du jardin, ${state.animalState}, chiens à la haie ${pack.filter(h => h.mode === 'HAIE').length}, panneau ${!!document.getElementById('refuge-ui')}`; }));
    if (k === CHOIX[0]) { await p.evaluate(() => { const a = animalGroup.position, c = camera.position; camera.lookAt(a.x, a.y + 0.4, a.z); renderWorld && renderWorld(); }); await p.waitForTimeout(400); await p.screenshot({ path: CAPT + 'grace_serre.png' }); }
    if (k === 'SERVI') {
      await p.evaluate(() => { state.refuge.limit = 7; }); await run(p, 30 * 4);
      console.log(await p.evaluate(() => `  personne n'a rompu : prise ${!!state.prise}, servi ${state.refugeServed}, rés. ${state.refuge.res}`));
      await run(p, 30 * 40); if (await p.evaluate(() => state.gameStarted)) await p.evaluate(() => endGame(true, 'pris (test)'));
    } else {
      console.log(await p.evaluate(() => { rompreChiens(); const R = state.refuge; return `  rompre : phase ${R.phase}, chiens tenus ${pack.filter(h => h.mode === 'TENU').length}, à la haie ${pack.filter(h => h.mode === 'HAIE').length}`; }));
      await run(p, 30 * 4);
      if (k === CHOIX[0]) { await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'grace_rompu.png' }); }
      if (k === 'RELANCE') {
        await p.evaluate(() => { window.REFUGE_ACCORD = true; const R = state.refuge, c = camera.position; c.set(R.door.x + 6, groundHeight(R.door.x + 6, R.door.z + 4) + 1.7, R.door.z + 4); camera.lookAt(R.door.x, c.y, R.door.z); refugeKey(1); });
        await run(p, 30 * 2); await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'grace_gens.png' });
        console.log(await p.evaluate(() => { const R = state.refuge; refugeKey(1); return `  les gens : ${R.accord ? "d'accord" : 'refusent'} ; on le fait sortir : phase ${R.phase}, animal ${state.animalState}`; }));
        await run(p, 30 * 30);
        console.log(await p.evaluate(() => { const R = state.refuge, c = camera.position; c.set(R.exitP.x + 3, groundHeight(R.exitP.x + 3, R.exitP.z) + 1.7, R.exitP.z); for (const h of pack) if (h.mode === 'TENU') h.mesh.position.set(c.x + Math.random() * 4, c.y - 1.7, c.z + Math.random() * 4);
          const a = animalGroup.position; const d0 = Math.round(Math.hypot(a.x - R.exitP.x, a.z - R.exitP.z)); voicePack(); return `  30 s d'avance : l'animal est à ${d0} m ; V : phase ${R.phase}, chiens sur la voie ${pack.filter(h => h.mode === 'VOIE').length}, avance ${R.avance} s`; }));
        await run(p, 30 * 60);
        console.log(await p.evaluate(() => `  une minute plus tard : animal ${state.animalState}, chiens sur la voie ${pack.filter(h => onTrueVoie(h)).length}, prise ${!!state.prise}`));
        await p.evaluate(() => { if (state.gameStarted) endGame(false, 'Manqué (test)'); });
      } else if (k === 'ATTENDRE') {
        console.log(await p.evaluate(() => { refugeKey(2); const R = state.refuge; R.waitNeed = 25; const a = animalGroup.position, c = camera.position; c.set(a.x + 140, groundHeight(a.x + 140, a.z) + 1.7, a.z); for (const h of pack) if (h.mode === 'TENU') h.mesh.position.set(c.x, c.y - 1.7, c.z); return `  attendre : phase ${R.phase}`; }));
        await run(p, 30 * 35);
        console.log(await p.evaluate(() => { const R = state.refuge; return `  après l'attente : phase ${R.phase}, rés. ${R.res}, animal ${state.animalState}, vu par les riverains ${!!R.seen}, fond ${Math.round(state.enduAnim)} (en entrant ${Math.round(R.e0 ?? -1)}, plafond ${Math.round(refugeCap(R))})`; }));
        await p.evaluate(() => { if (state.gameStarted) endGame(false, 'Manqué (test)'); });
      } else {
        console.log(await p.evaluate(() => { refugeKey(3); return `  gracier : phase ${state.refuge.phase}, retraite ${Math.round(state.refuge.retDur)} s`; }));
        if (k === 'GRACE') await p.evaluate(() => { const R = state.refuge, c = camera.position; c.set(R.door.x + 5, groundHeight(R.door.x + 5, R.door.z) + 1.7, R.door.z); refugeKey(1); });
        else await p.evaluate(() => refugeKey(2));
        const t0 = await p.evaluate(() => state.elapsed); await run(p, 30 * 25);
        console.log(await p.evaluate(t0 => `  fin : ${state.gameStarted ? 'la chasse continue' : 'chasse finie'} après ${Math.round(state.elapsed - t0)} s de retraite, rés. ${state.refuge && state.refuge.res}`, t0));
      }
    }
    await p.waitForTimeout(1500);
    console.log(await p.evaluate((B) => { const C = CAREER.data, m = gen1(C, 'maire'); const txt = (document.getElementById('start-screen').innerText || '').split('\n').filter(l => /gracié|Gracié|réfugié|riverains|vidéo|boutons ont vu|attendu|habitante|sans un mot|permission|haie/.test(l)).slice(0, 3).join(' | ');
      return `  rapport : ${txt.slice(0, 500)}\n  réputation ${B.rep} → ${C.rep}, caisse ${B.caisse} → ${C.caisse}, maire ${B.maire} → ${m ? m.rel : null}, boutons ${B.boutons} → ${C.boutonsN}, grâces ${JSON.stringify(C.graces)}`; }, before));
    await p.screenshot({ path: CAPT + `grace_rapport_${k}.png` }); await p.close(); }
  console.log('erreurs', errs.slice(0, 8)); await b.close(); })();
