// (v9.90) Le geste du sonneur : la trompe passe de la bandoulière par-dessus la tête, puis l'embouchure aux lèvres (et l'inverse). (v9.98) Refait d'après la vidéo
// du sonneur (de face, de dos, des deux profils) : la main droite seule prend le tube sur la poitrine, la couronne passe au-dessus de la tête, la trompe pend au
// bout du bras droit, il la retourne et l'embouchure vient aux lèvres ; le bras gauche reste le long du corps. On fige le geste à 9 instants (k de 0, en
// bandoulière, à 1, aux lèvres), à pied et à cheval, vus de trois quarts avant et de côté ; on mesure à chaque instant la couronne au plus près du centre de la tête
// (elle ne doit pas la traverser) et la main qui sonne au plus près de la couronne (elle la tient). On vérifie aussi la bandoulière (sur l'épaule gauche, le pavillon
// derrière la hanche droite) et la tenue (pavillon à droite, ouvert vers l'arrière ; main loin devant). Planche : captures/trompe_geste.png
// Usage : node tests/trompe_geste.js
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html';
const OUT = path.resolve(__dirname, '..', 'captures'); fs.mkdirSync(OUT, { recursive: true });
const KS = [0.07, 0.2, 0.3, 0.4, 0.5, 0.62, 0.72, 0.85, 1];
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const ko = [];
  const p = await b.newPage({ viewport: { width: 900, height: 560 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU, { timeout: 240000 });
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE_VALLONS', seed: 11, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'CHEVAL', autostart: true, season: 'AUTOMNE' })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
  // le son part après le geste
  const lead = await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 20; i++) simStep(0.05); hornStop(); hornBusyUntil = 0; hornMineEnd = -1e9; const t0 = audioCtx.currentTime, d1 = playFanfare('VUE'); const d2 = playFanfare('VUE');
    return { premiere: +d1.toFixed(2), occupe: d2 === undefined, fin: +(hornBusyUntil - t0).toFixed(2) }; });
  console.log('son', JSON.stringify(lead)); if (!(lead.premiere > 2)) ko.push('la fanfare ne laisse pas le temps de porter la trompe');
  const shots = [], mes = {};
  for (const mode of ['PIED', 'CHEVAL']) {
    await p.evaluate(m => { hornStop(); hornBusyUntil = 0; VIEW.sonneT = 0; if (m === 'PIED' && isMounted()) { dismount(); for (let i = 0; i < 4; i++) simStep(0.05); } if (m === 'CHEVAL' && !isMounted()) { remount(); for (let i = 0; i < 4; i++) simStep(0.05); } VIEW.tp = true; }, mode);
    mes[mode] = [];
    for (const side of ['AV', 'G']) for (const k of KS) {
      const r = await p.evaluate(([k, side, mode]) => { const c0 = camera.position.clone(), q0 = camera.quaternion.clone(), _pr = window.postRender; let out = null, m = null;
        const who = () => { if (mode === 'PIED') return VIEW.footG; let r = null; if (VIEW.horseG) VIEW.horseG.traverse(o => { if (!r && o.userData && o.userData.human && o.userData.anim) r = o; }); return r; };
        renderWorld(); const g = who(); const L = g.userData.life || (g.userData.life = {}); if (L.t === undefined) lifeTick(g, 0.001, {}); L.gaucher = false;
        L.sonE = Math.acos(1 - 2 * k) / Math.PI; L.trDirty = true; L.gest = null; VIEW.sonneT = 0; VIEW.last = performance.now() / 1000;
        window.postRender = postRender = () => { const P = VIEW.g.position, ry = VIEW.g.rotation.y, f = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(-f.z, 0, f.x), hy = mode === 'PIED' ? 1.45 : 2.25;
          const fw = f, ri = rt, tgt = g.userData.anim.b.head.b.getWorldPosition(new THREE.Vector3()); tgt.y -= mode === 'PIED' ? 0.25 : 0.3;   // (f : l'avant du joueur ; rt : sa droite)
          if (side === 'AV') camera.position.copy(tgt).addScaledVector(fw, 2.1).addScaledVector(ri, 1.1).add(new THREE.Vector3(0, 0.15, 0)); else camera.position.copy(tgt).addScaledVector(ri, -2.4).add(new THREE.Vector3(0, 0.1, 0));
          camera.lookAt(tgt); _pr(); const cv = renderer.domElement, t = document.createElement('canvas'); t.width = 220; t.height = 260; t.getContext('2d').drawImage(cv, cv.width * 0.32, cv.height * 0.12, cv.width * 0.36, cv.height * 0.76, 0, 0, 220, 260); out = t.toDataURL('image/png');
          // les mesures : la couronne au plus près du centre de la tête, la main droite au plus près de la couronne
          const A = g.userData.anim, tr = g.userData.trompeObj; g.updateMatrixWorld(true); const hc = A.b.head.b.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.09, 0)), hn = A.b.hand_r.b.getWorldPosition(new THREE.Vector3());
          let dh = 9, dm = 9; const T = TROMPE; for (let i = 0; i < 64; i++) { const th = i / 64 * Math.PI * 2, q = new THREE.Vector3(T.R * Math.cos(th), 0, T.R * Math.sin(th)).applyMatrix4(tr.matrixWorld); dh = Math.min(dh, q.distanceTo(hc)); dm = Math.min(dm, q.distanceTo(hn)); }
          const mo = new THREE.Vector3().copy(T.mouthL).applyMatrix4(tr.matrixWorld); m = { k, tete: +dh.toFixed(3), main: +dm.toFixed(3), sonK: +L.sonK.toFixed(2), bouche: +mo.distanceTo(hc.clone().add(new THREE.Vector3(0, -0.12, 0))).toFixed(3) }; };
        try { renderWorld(); } finally { window.postRender = postRender = _pr; } camera.position.copy(c0); camera.quaternion.copy(q0); return { out, m }; }, [k, side, mode]);
      shots.push(r.out); if (side === 'AV') mes[mode].push(r.m); }
    console.log(mode, JSON.stringify(mes[mode]));
    for (const m of mes[mode]) { if (m.tete < 0.1) ko.push(`${mode} k=${m.k} : la couronne traverse la tête (${m.tete} m)`); if (m.k >= 0.2 && m.main > 0.12) ko.push(`${mode} k=${m.k} : la main lâche la couronne (${m.main} m)`); }
  }
  // (v9.98) la bandoulière et la tenue, comme sur la vidéo (dans le repère du corps : x à gauche, y en haut, z en avant)
  const geo = await p.evaluate(() => { hornStop(); hornBusyUntil = 0; if (isMounted()) { dismount(); for (let i = 0; i < 4; i++) simStep(0.05); } VIEW.tp = true; renderWorld();
    const g = VIEW.footG, A = g.userData.anim, L = g.userData.life, tr = g.userData.trompeObj, V = THREE.Vector3, T = TROMPE, out = {};
    for (const k of [0, 1]) { L.gest = null; L.gaucher = false; L.sonE = k ? 1 : 0; L.sonK = k; L.trDirty = true; renderWorld(); g.updateMatrixWorld(true);
      const q = g.getWorldQuaternion(new THREE.Quaternion()).invert(), P = A.b.pelvis.b.getWorldPosition(new V()), loc = v => v.clone().sub(P).applyQuaternion(q), w = n => loc(A.b[n].b.getWorldPosition(new V()));
      const bell = loc(T.bellL.clone().applyMatrix4(tr.matrixWorld)), bd = T.bellDir.clone().transformDirection(tr.matrixWorld).applyQuaternion(q), hd = w('head'), sh = w('upperarm_r');
      let top = null; for (let i = 0; i < 64; i++) { const th = i / 64 * Math.PI * 2, c = loc(new V(T.R * Math.cos(th), 0, T.R * Math.sin(th)).applyMatrix4(tr.matrixWorld)); if (!top || c.y > top.y) top = c; }
      out[k] = { bx: +bell.x.toFixed(2), by: +(bell.y - sh.y).toFixed(2), bz: +(bell.z - hd.z).toFixed(2), bdz: +bd.z.toFixed(2), topx: +top.x.toFixed(2), main: +(w('hand_r').z - hd.z).toFixed(2), gauche: +(w('hand_l').y - sh.y).toFixed(2) }; }
    L.sonE = 0; L.sonK = 0; L.trDirty = true; renderWorld(); remount(); for (let i = 0; i < 4; i++) simStep(0.05); return out; });
  console.log('tenue', JSON.stringify(geo));
  { const b = geo[0], t = geo[1];
    if (!(b.topx > 0.03)) ko.push('bandoulière : la couronne ne passe pas sur l\'épaule gauche'); if (!(b.bx < -0.05 && b.bz < -0.05 && b.by < -0.2)) ko.push('bandoulière : le pavillon n\'est pas derrière la hanche droite');
    if (!(t.bx < -0.25 && t.bdz < -0.6 && t.by > -0.25 && t.by < 0.25)) ko.push('tenue : le pavillon n\'est pas à côté de l\'épaule droite, ouvert vers l\'arrière');
    if (!(t.main > 0.3)) ko.push('tenue : la main ne tient pas la couronne loin devant'); if (!(t.gauche < -0.4)) ko.push('tenue : le bras gauche ne pend pas le long du corps'); }
  // en mouvement : la fanfare sonnée à cheval, le temps que la trompe met à venir aux lèvres et à retourner en bandoulière (images de 50 ms)
  const dyn = await p.evaluate(() => { hornStop(); hornBusyUntil = 0; hornMineEnd = -1e9; VIEW.tp = true; let g = null; VIEW.horseG.traverse(o => { if (!g && o.userData && o.userData.human && o.userData.anim) g = o; });
    const L = g.userData.life; L.sonE = 0; L.sonK = 0; const t0 = audioCtx.currentTime, d = playFanfare('VUE'), lead = d - (FANFARES.VUE.notes.reduce((s, n) => s + n[1], 0) * FANFARES.VUE.beat + 0.05); let tL = null, tB = null, kmax = 0;
    for (let i = 0; i < 400; i++) { VIEW.last = performance.now() / 1000 - 0.05; renderWorld(); const tt = i * 0.05; kmax = Math.max(kmax, L.sonK || 0); if (tL == null && L.sonK > 0.995) tL = tt; if (tL != null && tB == null && !(L.sonK > 0)) { tB = tt; break; } }
    return { lead: +lead.toFixed(2), auxLevres: tL, enBandouliere: tB, duree: +d.toFixed(2), kmax: +kmax.toFixed(2) }; });
  console.log('mouvement', JSON.stringify(dyn));
  if (dyn.auxLevres == null || Math.abs(dyn.auxLevres - dyn.lead) > 0.15) ko.push('la trompe n\'arrive pas aux lèvres quand le son part');
  if (dyn.enBandouliere == null || dyn.enBandouliere < dyn.duree) ko.push('la trompe ne retourne pas en bandoulière après la fanfare');
  const sheet = await p.evaluate(async (S) => { const c = document.createElement('canvas'); c.width = 220 * 9; c.height = 260 * 4; const g = c.getContext('2d');
    for (let i = 0; i < S.length; i++) { const im = new Image(); im.src = S[i]; await im.decode(); g.drawImage(im, (i % 9) * 220, (i / 9 | 0) * 260); } return c.toDataURL('image/png'); }, shots);
  fs.writeFileSync(path.join(OUT, 'trompe_geste.png'), Buffer.from(sheet.split(',')[1], 'base64'));
  if (errs.length) ko.push('erreurs : ' + errs.slice(0, 3).join(' | '));
  console.log(ko.length ? 'ÉCHEC : ' + ko.join(' ; ') : 'OK'); await b.close(); process.exit(ko.length ? 1 : 0); })();
