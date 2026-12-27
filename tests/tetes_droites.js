// (v10.15) Aux allures, chaque animal porte la tête dans l'axe de sa marche : le modèle de la biche était sculpté la tête de côté (v10.14), la capture du chien la tenait
// tournée à droite de 17 à 29° (v10.15). Pour chaque espèce et chaque allure, posée par le vrai code du jeu (animateGait) : tête et encolure à moins de 4° de l'axe en moyenne,
// et le balancement naturel gardé chez les chiens, le renard, le loup (la tête n'est pas figée). À la quête, nez à terre : la tête va autant à gauche qu'à droite.
// Lancer : node tests/tetes_droites.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 320, height: 200 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 110000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 90000 });
  const [ko, out] = await p.evaluate(() => { const ko = [], out = [], Q = () => new THREE.Quaternion(), F = new THREE.Vector3();
    const yaw = (o, r) => { F.set(0, 0, 1).applyQuaternion(o.getWorldQuaternion(Q()).multiply(r)); return Math.atan2(F.x, F.z) * 57.3; };
    for (const [sp, vs] of [['CHIEN', [1.2, 3, 7]], ['LOUP', [1.3, 3.4, 8]], ['RENARD', [0.8, 2.6, 6.5]], ['CERF', [1.4, 4, 8]], ['CHEVREUIL', [1.1, 3, 7]], ['SANGLIER', [1.1, 3, 6]], ['LIEVRE', [0.8, 6]]]) for (const v of [...vs, ...(sp === 'CHIEN' ? ['nez à terre'] : [])]) {
      const t = MODELS[sp] || MODELS.CHIEN, w = instModel(t).wrap, G = w.userData.gltf, sn = v === 'nez à terre', obj = { mesh: w, phase: 0 }; t.scene.updateMatrixWorld(true);
      const B = [/^Neck1?$/, /^Head$/].map(r => [boneOf(w, r), boneOf(t.scene, r).getWorldQuaternion(Q()).invert()]), Y = [[], []]; if (sn) G.nose = 1;
      for (let i = 0; i < 60 * 14; i++) { if (sn) G.nose = 1; animateGait(obj, sn ? 0.9 : v, 1 / 60, null); if (i < 120) continue; w.updateMatrixWorld(true); B.forEach(([o, r], k) => Y[k].push(yaw(o, r))); }
      const m = Y.map(a => a.reduce((x, y) => x + y) / a.length), lo = Math.min(...Y[1]), hi = Math.max(...Y[1]);
      out.push(`${sp} ${v} ${G.cur} : encolure ${m[0].toFixed(1)}°, tête ${m[1].toFixed(1)}° (de ${lo.toFixed(0)} à ${hi.toFixed(0)})`);
      if (Math.abs(m[1]) > (sn ? 6 : 4)) ko.push(`${sp} ${G.cur} : la tête est de côté, ${m[1].toFixed(1)}°`); if (!sn && Math.abs(m[0]) > 4) ko.push(`${sp} ${G.cur} : l’encolure est de côté, ${m[0].toFixed(1)}°`);
      if (sn && G.cur !== 'sniff') ko.push('le chien ne quête pas : ' + G.cur); if (G.mc && hi - lo < 4) ko.push(`${sp} ${G.cur} : la tête est figée`); }
    return [ko, out]; });
  console.log(out.join('\n')); console.log(errs.length ? 'erreurs : ' + errs.slice(0, 5).join(' | ') : 'aucune erreur de page'); console.log(ko.length || errs.length ? 'ÉCHEC\n - ' + ko.join('\n - ') : 'OK'); await b.close(); process.exit(ko.length || errs.length ? 1 : 0);
})().catch(e => { console.log('ÉCHEC', String(e).slice(0, 500)); process.exit(1); });
