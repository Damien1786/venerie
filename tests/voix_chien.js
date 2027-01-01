// (v10.78) Reconnaître un chien à sa voix, et couper les fanfares de l'équipage.
// (1) au défaut, le premier qui se récrie est entendu seul (la meute enregistrée se tait, les autres attendent), babillard compris ; (2) en menée et au rapproché, un chien dont on a la voix
// passe devant par moments ; (3) sans voix importée, le récri reste celui du jeu ; (4) bouton et touche X : la fanfare du rendez-vous se coupe, le Nouveau Départ ne sonne plus, le Lancer sonne ; le réglage.
// Les voix importées sont ici des sons de synthèse. Personne n'écoute : on relève ce qui est joué. Usage : node tests/voix_chien.js (FILE=…)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: mapsFor('LIEVRE')[0], seed: 7, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'PIED', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = window.NO_FILM = true; renderer.render = () => {}; audioCtx.resume(); startGame(); }); await p.waitForFunction(() => state.gameStarted && !START_BUSY && !state.phase, null, { timeout: 300000 });
  const bon = []; const ok = (n, c, d) => { bon.push(!!c); console.log((c ? '  ok  ' : '  KO  ') + n + ' — ' + d); };
  await p.waitForFunction(() => audioCtx.state === 'running' && !!customSounds.ARRIVEE && !!customSounds.MEUTE_MENEE, null, { timeout: 120000 });
  // les fanfares
  const f = await p.evaluate(async () => { const at = ms => new Promise(r => setTimeout(r, ms)), vis = () => getComputedStyle(document.getElementById('fan-coupe')).display; state.isPaused = true; hornStop(); state.rdvMute = false; const o = {};
    o.d = trompesRdv('ARRIVEE'); await at(500); o.v1 = vis(); document.getElementById('fan-coupe').click(); await at(500); o.v2 = vis(); o.n = hornNodes.length; o.d2 = trompesRdv('NOUVEAU_DEPART') || 0; o.lancer = playFanfare('LANCER') > 0; await at(400); o.v3 = vis(); hornStop();
    state.rdvMute = false; trompesRdv('ARRIVEE'); state.isPaused = false; document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX', key: 'x', bubbles: true })); await at(300); o.x = fanEqSonne(); state.isPaused = true;
    state.rdvMute = false; hornStop(); fanEqRegle(false); o.r = trompesRdv('ARRIVEE') || 0; trompesRetour(); await at(900); o.ret = fanEqSonne(); fanEqRegle(true); trompesRetour(); await at(900); o.ret2 = fanEqSonne(); fanCoupe(); await at(1200); o.ret3 = fanEqSonne(); return o; });
  ok('le bouton paraît, coupe la fanfare et s\'en va', f.v1 === 'block' && f.v2 === 'none' && !f.n, JSON.stringify(f)); ok('le Nouveau Départ ne sonne plus, le Lancer sonne, sans bouton', !f.d2 && f.lancer && f.v3 === 'none', '');
  ok('la touche X', !f.x, ''); ok('le réglage ; le retour se coupe aussi', !f.r && !f.ret && f.ret2 && !f.ret3, '');
  // les voix
  const v = await p.evaluate(async () => { const o = {}, c = camera.position, at = ms => new Promise(r => setTimeout(r, ms)); const mk = f0 => { const B = audioCtx.createBuffer(1, 48000 * 3, 48000), D = B.getChannelData(0); for (let i = 0; i < D.length; i++) { const t = i / 48000; D[i] = (t % 1.5) < 0.9 ? 0.3 * Math.sin(6.283 * f0 * t) : 0; } return B; };
    const own = mk(430); state.hasLaunched = true; state.phase = null; const P = pack.filter(h => h.mode !== 'CAMION').slice(0, 8); P.forEach((h, i) => { h.mode = 'DEFAUT'; h.prey = null; h.mesh.position.set(c.x + 20 + i * 3, c.y, c.z + 10); }); for (const h of pack) if (!P.includes(h)) h.mode = 'DEFAUT';
    const st0 = AudioBufferSourceNode.prototype.start; let log = []; AudioBufferSourceNode.prototype.start = function (...a) { log.push(this.buffer); return st0.apply(this, a); };
    P[0].voice.own = { RECRI: [own] };
    o.a = playHoundVoice(P[0].mesh.position, P[0].voice, 1, false, true); o.aOwn = log.length === 1 && log[0] === own; o.cede = PACKLOOP.cede && PACKLOOP.cede.k; o.autre = playHoundVoice(P[1].mesh.position, P[1].voice, 1, false, true); o.nom = P[0].voice.soloAt === state.elapsed;
    DEF_T = -9; DEF_V = null; log = []; lastRecriAt = 0; o.c = playHoundVoice(P[2].mesh.position, P[2].voice, 1, false, true); o.cJeu = log.length === 1 && builtinCries.includes(log[0]); o.cCede = PACKLOOP.cede.k;
    // en menée
    DEF_T = -9; DEF_V = null; voiceSlots = []; PACKLOOP.cede = null; SOLO_T = 0; P.forEach(h => h.mode = 'VOIE'); PACKLOOP.pos = { x: P[3].mesh.position.x, z: P[3].mesh.position.z }; PACKLOOP.act = 0.6; log = [];
    playHoundVoice(P[0].mesh.position, P[0].voice, 0.8, false, false, null); o.men = log[0] === own; o.menCede = PACKLOOP.cede && PACKLOOP.cede.k; const s1 = SOLO_T; PACKLOOP.act = 0.6; log = []; playHoundVoice(P[4].mesh.position, P[4].voice, 0.8, false, false, null); o.fondu = log.length === 0; o.esp = +(s1 - audioCtx.currentTime).toFixed(1);
    AudioBufferSourceNode.prototype.start = st0; return o; });
  ok('au défaut, seul, avec sa voix ; la meute se tait, les autres attendent, son nom paraît', v.a && v.aOwn && v.cede === 0 && !v.autre && v.nom, JSON.stringify(v)); ok('sans voix importée : un récri du jeu, seul aussi', v.c && v.cJeu && v.cCede === 0, '');
  ok('en menée, il passe devant par moments ; les autres se fondent dans la meute', v.men && v.menCede <= 0.3 && v.fondu, `prochain dans ${v.esp} s`);
  ok('aucune erreur', !errs.length, errs.slice(0, 3).join(' | ') || '—'); await b.close(); process.exit(bon.every(Boolean) ? 0 : 1);
})();
