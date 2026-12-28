// (v10.14) Les signes de fatigue de l'animal de chasse.
//  - lapin, lièvre, renard, sanglier, loup : jamais la langue pendante ; cerf et chevreuil éprouvés : bouche ouverte, langue tirée, tête de plus en plus souvent
//    baissée, l'encolure pour finir presque à l'horizontale ; frais : bouche fermée, tête haute, tête droite dans l'axe du corps ;
//  - lièvre (lapin, renard) : frais, les postérieurs passent devant les antérieurs au galop ; sur ses fins, plus du tout (il porte la hotte), le dos plus rond ;
//  - en chasse (animal en argument) : la fatigue suit le fond, l'animal du change reste frais, les suiveurs le disent, le film l'enregistre.
// Lancer : node tests/fatigue_signes.js [CERF|CHEVREUIL|LIEVRE|LAPIN|RENARD|SANGLIER ; sans argument : les modèles seuls]
const { chromium } = require('playwright'); const path = require('path'); const A = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 320, height: 200 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'warning' && /bouche|galop|vie|marques/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 110000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 90000 });
  let ko = [], out;
  if (!A) { const r = await p.evaluate(() => { const ko = [], out = [], ok = (c, m) => { if (!c) ko.push(m); }, V = () => new THREE.Vector3();
    const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    for (const [sp, v] of [['LIEVRE', 6], ['LAPIN', 4.5], ['RENARD', 6.5], ['SANGLIER', 6], ['LOUP', 6], ['CERF', 7], ['CHEVREUIL', 6.5]]) { const R = [];
      for (const f of [0, 0.5, 1]) { const g = new THREE.Group(), m = buildAnimal(g, sp, null), G = m.userData.gltf, obj = { mesh: m, phase: 0 }, mo = m.userData.mouth, cv = mo.userData.cervid, tg = cv ? cv.g.userData.tongue : mo.userData.tongue;
        const T = MODELS[sp] || MODELS.LIEVRE, toe = n => { const re = new RegExp('^' + n + '$'), b0 = boneOf(T.scene, re), o = T.scene.worldToLocal(b0.getWorldPosition(V())); let be, d = -1; for (const q of tplPoints(T, re)) { const e = q.distanceTo(o); if (e > d) { d = e; be = q; } } return [boneOf(m, re), b0.worldToLocal(T.scene.localToWorld(be.clone()))]; };
        const F = ['PawL', 'PawR', 'FootL', 'FootR'].map(toe), n1 = boneOf(m, /^Neck1?$/), hd = boneOf(m, /^Head$/), hp = boneOf(m, /^Hips$/), ch = boneOf(m, /^Chest$/), sn = boneOf(m, /^Spine$/);
        G.fat = f; let el = 0, n = 0, low = 0, tv = 0, jaw = 0, ov = -9, arc = 0, ymin = 9; const N = 60 * (cv && f === 0.5 ? 240 : 30);   /* éprouvé, la tête se relève par reprises tirées au sort : 30 s ne suffisaient pas, le test échouait par hasard */
        for (let i = 0; i < N; i++) { epreuveTick(m, sp, f, 1 / 60, { on: true }); const lift = animateGait(obj, v, 1 / 60, null); if (i < 120 || i % 6) continue; m.updateMatrixWorld(true); const P = o => o.getWorldPosition(V()); n++;
          const a = P(n1), c = P(hd), e = Math.atan2(c.y - a.y, c.z - a.z) * 57.3; el += e; if (e < 30) low++; if (shown(tg)) tv++; if (cv) jaw = Math.max(jaw, cv.o);
          const t = F.map(([b, q]) => b.localToWorld(q.clone())); ov = Math.max(ov, Math.max(t[2].z, t[3].z) - Math.max(t[0].z, t[1].z)); ymin = Math.min(ymin, t[2].y + lift, t[3].y + lift); const x = P(hp), y = P(ch), s = P(sn); arc += s.y - (x.y + (y.y - x.y) * (s.z - x.z) / (y.z - x.z)); }
        const mp = mo.getWorldPosition(V()); R.push({ f, enc: +(el / n).toFixed(0), basse: +(low / n).toFixed(2), langue: +(tv / n).toFixed(2), bouche: +jaw.toFixed(2), postAv: +ov.toFixed(3), dos: +(arc / n).toFixed(3), sol: +ymin.toFixed(3), axe: +(mp.x).toFixed(3) }); }
      out.push([sp, R]); const [a, h, z] = R;
      if (sp === 'CERF' || sp === 'CHEVREUIL') { ok(a.langue === 0 && a.bouche === 0, sp + ' frais : la bouche doit être fermée'); ok(a.basse === 0 && a.enc > 45, sp + ' frais : la tête doit être haute'); ok(h.langue > 0.9 && z.langue > 0.9, sp + ' éprouvé : la langue doit pendre'); ok(z.bouche > 0.7, sp + ' : bouche pas ouverte');
        ok(h.basse > 0.2 && h.basse < 0.95 && z.basse > h.basse - 0.05 && z.basse > 0.75, sp + ' : la tête doit se baisser de plus en plus souvent ' + h.basse + ' ' + z.basse); ok(z.enc < 20, sp + ' sur ses fins : encolure pas à l’horizontale ' + z.enc); ok(Math.abs(a.axe) < 0.02, sp + ' : la tête de côté ' + a.axe); }
      else for (const r of R) ok(r.langue === 0, sp + ' f=' + r.f + ' : la langue ne doit jamais pendre');
      if (['LIEVRE', 'LAPIN', 'RENARD'].includes(sp)) { ok(a.postAv > 0.05, sp + ' frais : les postérieurs doivent passer devant'); ok(z.postAv < 0, sp + ' sur ses fins : les postérieurs passent encore devant ' + z.postAv); ok(z.dos > a.dos + 0.003, sp + ' : le dos ne s’arrondit pas'); ok(z.sol > a.sol - 0.03, sp + ' : les pieds entrent en terre ' + z.sol); }
    }
    let d0 = -1; for (let f = 0; f <= 1.001; f += 0.1) { const d = lowDuty(f); ok(d >= d0, 'lowDuty décroît'); d0 = d; } ok(fatOf('CERF', 60) === 0 && fatOf('CERF', 5) === 1 && fatOf('SANGLIER', 0) === 0 && fatOf('LIEVRE', 45) === 0, 'fatOf');
    return [ko, out]; }); ko = r[0]; out = r[1].map(([s, R]) => s + '\n   ' + R.map(x => JSON.stringify(x)).join('\n   ')).join('\n'); }
  else { await p.evaluate(A => { sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(A), seed: 4242, animal: A, level: 'INTERMEDIAIRE', hareMount: true, autostart: true })); location.reload(); }, A);
    await p.waitForTimeout(1500); await p.waitForFunction(() => window.MODELS_OK && document.getElementById('map-preview'), null, { timeout: 90000 });
    await p.evaluate(() => { renderer.render = () => {}; if (!state.gameStarted) startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 60000 });
    const r = await p.evaluate(A => { const ko = [], out = [], ok = (c, m) => { if (!c) ko.push(m); }; state.isPaused = true; const cv = A === 'CERF' || A === 'CHEVREUIL';
      const shown = o => { for (; o && o !== animalGroup; o = o.parent) if (!o.visible) return false; return true; }, tg = () => { const m = animObj.mesh.userData.mouth; return shown(m.userData.cervid ? m.userData.cervid.g.userData.tongue : m.userData.tongue); };
      const f0 = followers && followers[0]; const w0 = performance.now(); let k = 0; while (!state.hasLaunched && performance.now() - w0 < 20000) { simStep(1 / 30); if (++k > 60 && k % 300 === 0 && typeof relaunchAnimal === 'function') relaunchAnimal(); if (k === 200) { state.hasLaunched = true; state.animalState = 'FLUSH'; } }
      for (const e of [90, 45, 25, 6]) { let hi = 0, lo = 0, n = 0; const t0 = performance.now(); for (let i = 0; i < 450 && performance.now() - t0 < 9000; i++) { state.enduAnim = e; if (state.animalState === 'HIDE' || state.animalState === 'REMISE') state.animalState = e < 20 ? 'TIRED' : 'FLUSH'; simStep(1 / 30); if (i > 200) { n++; if (tg()) hi++; if (animObj.mesh.userData.gltf.low > 0.3) lo++; } if (state.prise || state.phase) break; }
        const G = animObj.mesh.userData.gltf; const sg = signeFatigue(A, state.fatVue); FILM.rec = null; filmRec(); const s6 = FILM.rec && FILM.rec.S.length ? FILM.rec.S[0][6] : null; let dit = null; if (f0) { const m = Math.random; Math.random = () => 0.01; followerSignal(f0, animalGroup.position.x, animalGroup.position.z, 'LUI', null); Math.random = m; dit = followerSaysSight(f0); }
        out.push({ fond: e, etat: state.animalState, fat: +(G.fat || 0).toFixed(2), langue: n ? +(hi / n).toFixed(2) : null, basse: n ? +(lo / n).toFixed(2) : null, film: s6 && +s6.toFixed(2), signe: sg, dit });
        if (!n) continue; if (!cv) ok(hi === 0, A + ' fond ' + e + ' : langue pendante'); else { ok(e < 55 || hi === 0, 'frais : langue'); if (e < 30 && !/HIDE|REMISE/.test(state.animalState)) ok(hi / n > 0.6, 'fond ' + e + ' : langue vue ' + hi / n); }
        if (s6) ok(Math.abs(s6 - 1 - state.fatVue) < 0.01, 'film : fatigue non enregistrée'); if (sg && dit) ok(dit.includes(sg), 'le suiveur ne dit pas le signe : ' + dit); if (e === 90) ok(!sg, 'signe sur un animal frais'); }
      let ch = 0; for (const w of wildlife) { const G = w.anim && w.anim.mesh && w.anim.mesh.userData.gltf; if (G && G.fat) ch++; } ok(!ch, 'un animal du pays porte des signes de fatigue');
      return [ko, out]; }, A); ko = r[0]; out = r[1].map(x => JSON.stringify(x)).join('\n'); }
  console.log(out); console.log(errs.length ? 'erreurs : ' + errs.slice(0, 5).join(' | ') : 'aucune erreur de page'); console.log(ko.length || errs.length ? 'ÉCHEC\n - ' + ko.join('\n - ') : 'OK'); await b.close(); process.exit(ko.length || errs.length ? 1 : 0);
})().catch(e => { console.log('ÉCHEC', String(e).slice(0, 600)); process.exit(1); });
