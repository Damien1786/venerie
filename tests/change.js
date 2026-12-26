// (v9.54) Le change, joué : on provoque un change (un animal frais de même espèce lancé sous le nez de 5 jeunes chiens) et l'on vérifie
//  1. les deux menées : la menée enregistrée de l'animal de chasse (PACKLOOP.pos) et celle du change (PACKLOOP.posC) sonnent chacune là où sont leurs chiens ;
//  2. le chien sûr emporté sur le change le refuse de lui-même (il balance, se tait, rallie la bonne menée ou revient) ;
//  3. la lecture du pied (F) au point de change dit le pied fatigué du chassé et le pied frais du change ;
//  4. le suiveur témoin crie « Au change ! » et prévient selon le niveau (Intermédiaire : message ; Expert : seulement si on va lui parler) ;
//  5. rompre (Maj+C) les chiens du change, les rallier (R) : ils retrouvent la voie de l'animal de chasse, et le récit le dit.
// Usage : node tests/change.js (NIVEAU=INTERMEDIAIRE ou EXPERT ; ANIMAL=CHEVREUIL ; SEED=5 ; HASARD=777 ; FILE= une autre version)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const ANIMAL = process.env.ANIMAL || 'CHEVREUIL', NIV = process.env.NIVEAU || 'INTERMEDIAIRE';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(R => { let a = R; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, +process.env.HASARD || 777);   // un hasard fixé : la même chasse à chaque fois (HASARD= pour une autre)
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, S, L]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: mapsFor(A)[0], seed: S, animal: A, level: L, autostart: true })), [ANIMAL, +process.env.SEED || 5, NIV]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(T => { window.TEMOIN_FORCE = T; }, process.env.TEMOIN !== '0');
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; window.NO_PERDU = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(async () => {
    if (audioCtx.state !== 'running') { try { await audioCtx.resume(); } catch (e) {} }
    const out = { audio: audioCtx.state, menee: !!customSounds.MEUTE_MENEE, banners: [] };
    if (!customSounds.MEUTE_MENEE && customSounds.MEUTE_VUE) { customSounds.MEUTE_MENEE = customSounds.MEUTE_VUE; out.meneeEmpruntee = true; }   // le jeu n'a d'origine que la meute à vue : on la prête à la menée pour éprouver les deux boucles
    const sb = window.showBanner; window.showBanner = function (t, d) { out.banners.push(String(t).slice(0, 220)); return sb.apply(this, arguments); };
    const shout = window.playShoutAt; out.cris = 0; window.playShoutAt = function () { out.cris++; return shout.apply(this, arguments); };
    const step = s => { for (let i = 0; i < s * 30; i++) { if (isMounted()) state.autoRide = true; state.isPaused = false; simStep(1 / 30); state.timeRemaining = Math.max(state.timeRemaining, 3000); } };
    // la chasse jusqu'au lancer, et 60 s de menée
    for (let k = 0; k < 600 && !state.hasLaunched; k++) step(1);
    out.lance = state.hasLaunched; if (!state.hasLaunched) return out;
    step(60); for (let k = 0; k < 24 && pack.filter(h => onTrueVoie(h)).length < 8; k++) step(5);
    const main = pack.filter(h => onTrueVoie(h)); out.surVoie = main.length; if (main.length < 6) return out;
    // un animal frais de même espèce, lancé devant la tête de la meute, en travers
    const lead = main.reduce((a, h) => h.idx > a.idx ? h : a), lp = lead.mesh.position;
    const w = wildlife.find(o => o.same && o.mode === 'REST'); if (!w) { out.pasDeChange = true; return out; }
    w.mesh.position.set(lp.x + 6, groundHeight(lp.x + 6, lp.z + 4), lp.z + 4); flushWild(w, lp.x - 20, lp.z - 20); step(3);
    out.changeLog = w.log.length; if (w.log.length < 2) return out;
    // 5 chiens partent dessus : 4 jeunes, et 1 chien sûr
    const cands = main.filter(h => h !== lead).slice(0, 5); cands.forEach((h, i) => { if (i === 4) { h.sag = 0.95; h.young = false; h.age = 7; } else { h.sag = 0.1; h.young = true; } h.temptCooldown = 0; startVoie(h, Math.max(0, w.log.length - 3), w, false, true); });
    const sage = cands[4]; out.sageRefusAt = sage.chgRefusAt ? +(sage.chgRefusAt - state.elapsed).toFixed(1) : null;
    // un suiveur posté près de là, pour être témoin
    const f = followers[0]; if (f) { f.x = lp.x + 60; f.z = lp.z - 40; f.mesh.position.set(f.x, groundHeight(f.x, f.z), f.z); f.mode = 'POSTE'; f.held = true; f.tx = f.x; f.tz = f.z; }
    // 1. les deux menées, 20 s plus tard
    const t0 = state.elapsed; step(20);
    for (let i = 0; i < 5; i++) packLoopTick(1 / 30);   // (le son de la meute se règle à chaque image ; ici, pas d'images : on l'appelle)
    const cg = pack.filter(h => h.mode === 'VOIE' && h.prey), mn = pack.filter(h => onTrueVoie(h));
    const avg = A => A.length ? { x: A.reduce((s, h) => s + h.mesh.position.x, 0) / A.length, z: A.reduce((s, h) => s + h.mesh.position.z, 0) / A.length } : null;
    const pc = avg(cg), pm = avg(mn);
    out.menees = { auChange: cg.length, surLaVoie: mn.length, ecartGroupes: pc && pm ? Math.round(Math.hypot(pc.x - pm.x, pc.z - pm.z)) : null,
      boucleVoie: PACKLOOP.pos ? Math.round(Math.hypot(PACKLOOP.pos.x - pm.x, PACKLOOP.pos.z - pm.z)) : null, boucleChange: PACKLOOP.posC && pc ? Math.round(Math.hypot(PACKLOOP.posC.x - pc.x, PACKLOOP.posC.z - pc.z)) : null,
      niveauChange: +(PACKLOOP.actC || 0).toFixed(2), boucleChangeCreee: !!PACKLOOP.C };
    // (si le hasard n'a mis aucun suiveur témoin, on en désigne un : TEMOIN=0 pour laisser faire le hasard)
    if (window.TEMOIN_FORCE && state.chgEp && !state.chgEp.f && f) { state.chgEp.f = f; state.chgEp.at = state.elapsed + 3; state.chgEp.wrong = false; out.temoinForce = true; }
    // 2. le chien sûr
    step(15); out.sage = { mode: sage.mode, surLeChange: !!sage.prey, refus: (state.chgStats || {}).refus || 0 };
    // 4. le témoin
    step(40); out.episode = !!state.chgEp; const fw = followers.find(o => o.chg); out.temoin = fw ? { qui: fw.name, dit: chgSay(fw), dirChg: fw.chg.dirChg, trompe: fw.chg.wrong } : null; out.dialogue = fw ? followerSays(fw).slice(0, 300) : null;
    out.voix = { slotsChange: voiceSlotsC.length };
    // 3. le pied, au point de change
    const pt = w.log[1]; camera.position.set(pt.x, groundHeight(pt.x, pt.z) + 1.7, pt.z); state.isPaused = false;
    try { huntLoupe(); } catch (e) { out.loupeErr = e.message; } out.loupe = ((document.getElementById('loupe-desc') || {}).innerText || '').split('\n'); try { closeLoupe(); } catch (e) {}
    // 5. rompre les chiens du change (on se porte sur eux), puis les rallier
    const H = pack.filter(h => h.mode === 'VOIE' && h.prey); out.avantRompre = H.length;
    if (H.length) { const q = H[0].mesh.position; camera.position.set(q.x + 3, groundHeight(q.x + 3, q.z) + 1.7, q.z); rompreChiens(); out.rompus = (state.chgStats || {}).stop || 0; step(2); callPack(); step(60); }
    out.rallies = (state.chgStats || {}).rallies || 0; out.encoreAuChange = pack.filter(h => h.mode === 'VOIE' && h.prey).length;
    { const d = document.createElement('div'); try { d.innerHTML = huntStoryHTML(); } catch (e) { out.recitErr = e.message; } out.recit = (d.innerText.match(/Au change :[^\n]*/) || [''])[0]; } out.stats = state.chgStats; out.chron = (state.chron || []).filter(e => ['refus', 'ralliechg', 'temoin', 'rompre', 'change'].includes(e.k)).map(e => e.k + ' : ' + e.txt);
    out.duree = Math.round(state.elapsed - t0);
    out.v10 = { repit: Object.keys(state.bstats || {}).filter(k => /change-arrêté/.test(k)).map(k => k + ' ' + state.bstats[k]), respiteT: state.respiteT, chgTracks: (state.chgTracks || []).map(t => t.name + ':' + t.pts.length) };   // (v10.00) le répit du chassé, les traces des changes
    return out;
  }).catch(e => ({ err: e.message }));
  console.log(JSON.stringify(r, null, 1));
  if (process.env.CARTE) { await p.evaluate(() => { let cv = document.getElementById('story-canvas'); if (!cv) { cv = document.createElement('canvas'); cv.id = 'story-canvas'; cv.width = cv.height = 640; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; document.body.appendChild(cv); } drawHuntStory(); });   // (v10.00) CARTE=fichier.png : la carte du récit, courses des changes en pointillé
    await (await p.$("#story-canvas")).screenshot({ path: process.env.CARTE }); }
  console.log('erreurs :', errs.slice(0, 5)); await b.close();
})();
