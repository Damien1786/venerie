// (v9.96) La menée enregistrée (« mené au fourré ») remplace les voix de synthèse des chiens.
//  - le jeu contient l'enregistrement (MEUTE_MENEE, ≈ 55 s) et en tire neuf récris isolés (les chiens qui donnent un à un, entre 14 et 25 s) ;
//  - pendant une chasse, la menée joue en boucle là où chasse la meute (niveau > 0 quand les chiens mènent) ;
//  - chaque voix de chien jouée (récri, balance, voie froide, change, hurlement au perdu) passe par un récri enregistré : aucun oscillateur créé
//    pour une voix de chien ; un hurlement au perdu et une balance forcés le vérifient aussi.
// Usage : node tests/menee_sons.js   (ANIMAL=CHEVREUIL, DUREE=240 s, FILE=… pour une autre copie du jeu)
const { chromium } = require('playwright'); const path = require('path');
const JEU = 'file://' + path.resolve(__dirname, '..') + '/', FILE = process.env.FILE || 'simulateur_venerie_pro.html', ANIMAL = process.env.ANIMAL || 'CHEVREUIL', DUREE = +(process.env.DUREE || 240);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }); const ko = [];
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU + FILE, { timeout: 240000 });
  await p.evaluate((A) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 21, animal: A, level: 'INTERMEDIAIRE', autostart: true })), ANIMAL);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.waitForFunction(() => typeof builtinBuf !== 'undefined' && builtinBuf.MEUTE_MENEE && builtinCries.length, null, { timeout: 60000 }).catch(() => {});
  const lib = await p.evaluate(() => ({ menee: builtinBuf.MEUTE_MENEE ? +builtinBuf.MEUTE_MENEE.duration.toFixed(1) : null, vue: builtinBuf.MEUTE_VUE ? +builtinBuf.MEUTE_VUE.duration.toFixed(1) : null,
    cris: builtinCries.map(B => +B.duration.toFixed(2)), crisRms: builtinCries.map(B => { const d = B.getChannelData(0); let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; return +(20 * Math.log10(Math.sqrt(s / d.length))).toFixed(1); }) }));
  console.log('sons intégrés', JSON.stringify(lib));
  if (!(lib.menee > 50)) ko.push('menée enregistrée absente');
  if (lib.cris.length !== 9) ko.push('récris tirés de la menée : ' + lib.cris.length + ' au lieu de 9');
  if (lib.crisRms.some(r => r < -50)) ko.push('un récri découpé est presque muet : ' + lib.crisRms);
  await p.evaluate(() => startGame()); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(async (DUREE) => {
    await audioCtx.resume(); state.isPaused = true; document.getElementById('pause-screen').style.display = 'none';
    const st = { appels: 0, joues: 0, synth: 0, cri: 0, parKind: {}, synthKinds: {}, loopOn: 0, loopT: 0, menant: 0, oscHors: 0 };
    let inHV = false, osc = 0, cri = 0;
    const oc = audioCtx.createOscillator.bind(audioCtx); audioCtx.createOscillator = function () { if (inHV) osc++; else st.oscHors++; return oc(); };
    const bs = audioCtx.createBufferSource.bind(audioCtx); audioCtx.createBufferSource = function () { const s = bs(); if (inHV) { const d = Object.getOwnPropertyDescriptor(AudioBufferSourceNode.prototype, 'buffer');
      Object.defineProperty(s, 'buffer', { get() { return d.get.call(this); }, set(v) { if (v && v._cri) cri++; d.set.call(this, v); } }); } return s; };
    const HV = playHoundVoice;
    window.playHoundVoice = function (pos, v, i, m, rc, kind) { inHV = true; osc = 0; cri = 0; let ok; try { ok = HV(pos, v, i, m, rc, kind); } finally { inHV = false; }
      st.appels++; const k = kind || (rc ? 'RECRI' : 'MENEE'); if (ok && (osc || cri)) { st.joues++; st.parKind[k] = (st.parKind[k] || 0) + 1; }
      if (osc) { st.synth++; st.synthKinds[k] = (st.synthKinds[k] || 0) + 1; } if (cri) st.cri++; return ok; };
    let t = 0;
    while (state.gameStarted && t < DUREE) { if (isMounted()) state.autoRide = true; simStep(1 / 30); t += 1 / 30;
      state.isPaused = false; packLoopTick(1 / 30); state.isPaused = true;
      if (state.hasLaunched) { st.loopT += 1 / 30; const on = ["MEUTE_MENEE", "MEUTE_LOIN", "MEUTE_FORLONGE"].reduce((v, k) => v + (PACKLOOP.L[k] ? PACKLOOP.L[k].cur : 0), 0); if (on > 0.05) st.loopOn += 1 / 30; if (pack.some(h => h.mode === 'VOIE' && !h.prey)) st.menant += 1 / 30; } }
    // une balance et un hurlement au perdu forcés, près du piqueux
    const c = camera.position, h0 = pack[0]; const pr = { x: c.x + 20, z: c.z + 10 }; PACKLOOP.act = 0;
    await new Promise(r => setTimeout(r, 300)); playHoundVoice(pr, h0.voice, 1, false, false, 'BALANCE'); await new Promise(r => setTimeout(r, 900)); playHoundVoice(pr, h0.voice, 1, false, false, 'HURLE');
    await new Promise(r => setTimeout(r, 900)); playHoundVoice(pr, h0.voice, 1, false, true, null);
    return { t: Math.round(t), lance: state.hasLaunched, ...st, loopOn: Math.round(st.loopOn), loopT: Math.round(st.loopT), menant: Math.round(st.menant), ctx: audioCtx.state };
  }, DUREE);
  console.log(JSON.stringify(r));
  if (r.ctx !== 'running') ko.push('son coupé dans le navigateur de test (' + r.ctx + ') : rien de mesuré');
  if (!r.lance) ko.push("l'animal n'a pas été lancé");
  if (r.synth) ko.push(`${r.synth} voix de chien encore de synthèse : ${JSON.stringify(r.synthKinds)}`);
  if (r.joues < 3) ko.push('trop peu de voix de chien jouées pour juger : ' + r.joues);
  if (r.cri < r.joues) ko.push(`${r.joues - r.cri} voix jouées sans récri enregistré`);
  if (r.menant > 20 && r.loopOn < r.menant * 0.5) ko.push(`la menée enregistrée ne sonne que ${r.loopOn} s sur ${r.menant} s de menée`);
  console.log('erreurs', errs.slice(0, 3)); if (errs.length) ko.push('erreurs JS');
  console.log(ko.length ? '✘ ' + ko.join('\n✘ ') : 'OK'); await b.close(); process.exit(ko.length ? 1 : 0);
})();
