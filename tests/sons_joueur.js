// (v10.75) Les enregistrements du joueur, chacun à son moment.
//  - tous sont intégrés, lisibles, à un niveau franc ;
//  - au rendez-vous : L'Arrivée, puis Le Nouveau Départ dès qu'on le quitte (20 m), et La Saint-Hubert ce jour-là ; une fanfare du piqueux les interrompt ;
//  - avant le lancer : rapproché loin de l'animal, fin de rapproché près de lui ; après : menée de près, menée au loin sous bois, forlonger sur la mauvaise voie ; la part de chacun fait toujours un total juste ;
//  - le lancer entendu de loin et les chiens remis à la voie : une fois, la boucle s'efface pendant ce temps ;
//  - la voix d'un chien de « ma meute » (fichier voix_<nom>.mp3, ici un nom inventé) : reconnue au nom, découpée en récris, un passage au hasard.
// Usage : node tests/sons_joueur.js   (FILE=… pour une autre copie du jeu)
const { chromium } = require('playwright'); const path = require('path'); const JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.env.FILE || 'simulateur_venerie_pro.html');
(async () => { const ko = [], t = (n, ok, d) => { console.log((ok ? 'OK   ' : '✘    ') + n + (d ? ' : ' + d : '')); if (!ok) ko.push(n); };
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 800, height: 500 } }), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU, { timeout: 240000 }); await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'BOCAGE', seed: 21, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'PIED', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview') && typeof builtinBuf !== 'undefined' && builtinBuf.ST_HUBERT && Object.keys(builtinBuf).length >= 11, null, { timeout: 300000 });
  const L = await p.evaluate(() => Object.entries(builtinBuf).map(([k, B]) => [k, +B.duration.toFixed(1), +soundLoud(B).toFixed(3), +soundPeak(B).toFixed(2)])); console.log(JSON.stringify(L));
  t('onze enregistrements intégrés', L.length === 11, L.length + ''); t('aucun n\'est muet', L.every(x => x[2] > 0.01));
  await p.evaluate(() => { renderer.render = () => {}; window.JOUE = []; const pf = playFanfare; playFanfare = function (k, ...a) { const r = pf(k, ...a); if (r) JOUE.push(k); return r; }; startGame(); });
  await p.waitForFunction(() => state.gameStarted && !START_BUSY, null, { timeout: 300000 });
  const R = await p.evaluate(async () => { const o = {}, dodo = ms => new Promise(r => setTimeout(r, ms)); await audioCtx.resume(); state.isPaused = true; document.getElementById('pause-screen').style.display = 'none';
    o.ctx = audioCtx.state; o.debut = JOUE.slice(); o.rdv = !!state.rdv; rdvTick(); o.sur_place = JOUE.slice(1); const c = camera.position, x0 = c.x; c.x += 30; rdvTick(); o.encore = JOUE.slice(1); hornBusyUntil = 0; rdvTick(); o.depart = JOUE.slice(1); rdvTick(); o.une_fois = JOUE.length;
    o.coupe = playFanfare('BIEN_ALLER', null, null, true) > 0; hornStop(); hornBusyUntil = 0; hornPriority = 0; c.x = x0;
    const sth = isStHubert; isStHubert = () => true; trompesRdv('ST_HUBERT'); o.sth = JOUE[JOUE.length - 1]; isStHubert = sth; hornStop(); hornBusyUntil = 0;
    // les parts de la menée
    const a = animalGroup.position, H = pack.slice(0, 6), part = (d, q, lance, loin) => { for (const h of H) { h.mesh.position.set(a.x + d, a.y, a.z); h.q = q; h.mode = 'VOIE'; h.prey = null; } state.hasLaunched = lance; const pos = { x: a.x + d, z: a.z }; c.x = pos.x + loin; c.z = pos.z; PACKLOOP.mix = null; let W; for (let i = 0; i < 60; i++) { W = packMix(1, H, pos); PACKLOOP.mix.t -= 1; } const s = Object.values(W).reduce((x, y) => x + y, 0); return { ...Object.fromEntries(Object.entries(W).filter(e => e[1] > 0.02).map(e => [e[0], +e[1].toFixed(2)])), total: +s.toFixed(3) }; };
    const wd = woodDensity; o.loinAnimal = part(300, 0.5, false, 20); o.presAnimal = part(30, 0.5, false, 20); o.bonne = part(60, 0.6, true, 20); o.mauvaise = part(60, 0.1, true, 20); woodDensity = () => 1; o.auLoin = part(60, 0.6, true, 280); woodDensity = wd;
    // une fois : le lancer de loin, puis la remise à la voie (V)
    c.set(a.x + 210, a.y + 1.7, a.z); o.lancer = packUneFois('LANCER_LOIN', a.clone(), CONFIG.houndHearRange * 1.3, 0.25); o.cede = PACKLOOP.cede && PACKLOOP.cede.k; packLoopStop();
    // la voix d'un chien de « ma meute »
    MR.dogs.push({ id: 'zz1', name: 'Zéphirine', j: {}, sex: 'F' }); const sr = 16000, n = sr * 9, W = new Float32Array(n); for (const [x, y] of [[0.5, 1.1], [2.6, 3.4], [5, 8.5]]) for (let i = x * sr | 0; i < y * sr; i++) W[i] = 0.5 * Math.sin(i * 0.25) * Math.sin(i * 0.013);
    const B = audioCtx.createBuffer(1, n, sr); B.copyToChannel(W, 0); const f = new File([encodeWav(B)], 'voix_Zephirine_2.wav', { type: 'audio/wav' }); o.noms = ['voix_Zephirine.mp3', 'voix_zéphirine_.mp3', 'voix_Zephirine_2.mp3', 'voix_Inconnu.mp3'].map(x => { const m = mrMatch(x); return m ? mrKindOf(m.rest) : null; });
    const imp = Object.keys(window).length, fn = typeof mrImportVoices === 'function' ? mrImportVoices : null; o.fn = !!fn; if (fn) await fn([f]); const V = MRV.zz1; o.types = V ? Object.keys(V) : null; const BB = V && Object.values(V)[0][0]; o.coupes = BB ? voixCoupes(BB).map(x => x.map(y => +y.toFixed(2))) : null;
    if (V) { const h = pack[0]; h.voice.own = V; PACKLOOP.act = 0; lastRecriAt = -9; o.joue = playHoundVoice({ x: c.x + 15, z: c.z }, h.voice, 1, false, true); mrClearVoices('zz1'); } return o; });
  console.log(JSON.stringify(R)); t('son ouvert', R.ctx === 'running');
  t("au départ de la chasse : l'Arrivée au rendez-vous", R.debut[0] === 'ARRIVEE' && R.debut.length === 1); t('sur place, rien de plus', !R.sur_place.length); t("à 30 m, l'Arrivée finit d'abord", !R.encore.length); t('puis le Nouveau Départ, une seule fois', R.depart[0] === 'NOUVEAU_DEPART' && R.une_fois === 2); t("une fanfare du piqueux l'interrompt", R.coupe); t('le jour de la Saint-Hubert', R.sth === 'ST_HUBERT');
  const seul = (o, k) => o[k] > 0.9 && Math.abs(o.total - 1) < 0.01; t('rapproché', seul(R.loinAnimal, 'MEUTE_RAPPROCHE')); t('fin de rapproché', seul(R.presAnimal, 'MEUTE_LANCER')); t('bonne menée', seul(R.bonne, 'MEUTE_MENEE')); t('forlonger', seul(R.mauvaise, 'MEUTE_FORLONGE')); t('menée au loin', seul(R.auLoin, 'MEUTE_LOIN'));
  t('le lancer entendu de loin', R.lancer > 20 && R.cede === 0.25); t('les noms de fichiers « voix_… » sont reconnus', R.noms.slice(0, 3).every(Boolean) && R.noms[3] === null, R.noms.join()); t('la voix importée est rangée et jouée', R.types && R.joue === true, (R.types || []).join()); t('découpée en récris', R.coupes && R.coupes.length === 3, JSON.stringify(R.coupes));
  t('aucune erreur', !errs.length, errs.slice(0, 3).join(' | ')); await b.close(); console.log(ko.length ? 'ÉCHECS : ' + ko.join(' ; ') : 'OK'); process.exit(ko.length ? 1 : 0); })();
