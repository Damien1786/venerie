// Pied, armes et vocabulaire du sanglier (v9.62), d'après le rapport « Le sanglier : pied, robe, défenses et grès, habitus selon l'âge et le sexe » :
//  - pied : largeur qui croît avec l'âge (bête rousse ≈ 4 cm … grand vieux sanglier 8-9 cm), laie plus large qu'un ragot ;
//    gardes de la laie fines, resserrées, dans le prolongement des pinces, pinces tournées en dedans ;
//    gardes du vieux mâle épaisses, très écartées, perpendiculaires et près du talon, avec des rides ;
//    le postérieur retarde d'autant plus derrière l'antérieur que l'animal est âgé ; la voie s'élargit avec l'âge (16-20 cm chez le grand mâle) ;
//    le pied pigache existe chez les mâles faits ; la loupe le décrit ; dessin et texture du sol sans erreur.
//  - armes : défenses, grès, table d'affûtage, miré, cotation CIC (homologation 105, bronze 110, argent 115, or 120) ;
//    l'objectif « Médaille d'or » remplace des grès de 15 cm impossibles ; les grès de 10 cm et les défenses de 20 cm restent atteignables.
//  - vocabulaire : le sanglier tient le ferme (pas les abois) ; le veneur qui le voit crie « Vlô ! ».
// Lancer : node tests/sanglier_pied_armes.js [dossier de sortie]
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'sanglier_pied_armes'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 300000 });
  const r = await p.evaluate(() => {
    const ko = [], ok = (c, m) => { if (!c) ko.push(m); }, out = { pieds: {}, armes: {} };
    const CL = ['ROUSSE', 'RAGOT', 'LAIE', 'TIERS', 'QUART', 'SOLI'], N = 300;
    for (const cls of CL) { let W = 0, L = 0, g = 0, a = 0, y = 0, rc = 0, v = 0, pg = 0, rd = 0, inw = 0;
      for (let i = 0; i < N; i++) { const P = piedSpec('SANGLIER', { cls }); W += P.W; L += P.L; g += P.gThick; a += P.gAng; y += P.gY; rc += P.recul; v += P.voie; pg += P.pigache ? 1 : 0; rd += P.rides ? 1 : 0; inw += P.inward ? 1 : 0; }
      const f = x => +(x / N).toFixed(2);
      out.pieds[cls] = { W: f(W), L: f(L), gardesEp: f(g), gardesAngle: f(a), gardesTalon: f(y), recul: f(rc), voie: f(v), pigache: f(pg), rides: f(rd), dedans: f(inw) }; }
    const P = out.pieds;
    ok(P.ROUSSE.W >= 3.5 && P.ROUSSE.W <= 4.6, 'bête rousse : largeur ' + P.ROUSSE.W);
    ok(P.RAGOT.W >= 5 && P.RAGOT.W <= 6, 'ragot : largeur ' + P.RAGOT.W);
    ok(P.LAIE.W >= 6.3 && P.LAIE.W <= 7.2, 'laie : largeur ' + P.LAIE.W);
    ok(P.SOLI.W >= 8 && P.SOLI.W <= 9.2, 'vieux sanglier : largeur ' + P.SOLI.W);
    for (const [a, c] of [['ROUSSE', 'RAGOT'], ['RAGOT', 'TIERS'], ['TIERS', 'QUART'], ['QUART', 'SOLI']]) {
      ok(P[c].W > P[a].W, c + ' : pied pas plus large que ' + a); ok(P[c].recul > P[a].recul, c + ' : le postérieur ne retarde pas plus que chez ' + a);
      ok(P[c].gardesEp > P[a].gardesEp || a === 'ROUSSE', c + ' : gardes pas plus épaisses que ' + a); }
    ok(P.LAIE.gardesEp < 0.3 && P.LAIE.gardesAngle < 0.3 && P.LAIE.dedans === 1, 'laie : gardes pas fines / pas dans l\'axe / pinces pas en dedans');
    ok(P.SOLI.gardesEp > 0.9 && P.SOLI.gardesAngle > 1.2 && P.SOLI.gardesTalon < 0.1 && P.SOLI.rides === 1, 'vieux sanglier : gardes pas épaisses, perpendiculaires, près du talon, sans rides');
    ok(P.SOLI.gardesTalon < P.LAIE.gardesTalon, 'gardes du mâle pas plus près du talon que celles de la laie');
    ok(P.SOLI.recul > 0.3 && P.LAIE.recul < 0.1, 'postérieur : retard du vieux mâle / laie qui se pose dans l\'antérieur');
    ok(P.SOLI.voie >= 16 && P.SOLI.voie <= 20 && P.LAIE.voie >= 10 && P.LAIE.voie <= 15 && P.ROUSSE.voie < 10, 'voie : largeurs fausses');
    ok(P.SOLI.pigache > 0.08 && P.SOLI.pigache < 0.35 && P.LAIE.pigache === 0, 'pied pigache : fréquence fausse');
    // la loupe
    const tS = sanglierPiedTxt(piedSpec('SANGLIER', { cls: 'SOLI' }), 1), tL = sanglierPiedTxt(piedSpec('SANGLIER', { cls: 'LAIE' }), 1);
    ok(/épaisses/.test(tS) && /perpendiculaires/.test(tS) && /retarde/.test(tS) && /rides/.test(tS), 'loupe vieux mâle : ' + tS);
    ok(/fines/.test(tL) && /prolongement/.test(tL) && /en dedans/.test(tL), 'loupe laie : ' + tL);
    out.loupe = { SOLI: tS, LAIE: tL };
    ok(/vieux/.test(PIED_GUIDE.SANGLIER) && /voie/.test(PIED_GUIDE.SANGLIER), 'guide du pied du sanglier');
    // la planche : chaque classe dessinée, et la texture du sol
    const cv = document.createElement('canvas'); cv.width = 1040; cv.height = 360; const x = cv.getContext('2d'); x.fillStyle = '#efe6d2'; x.fillRect(0, 0, 1040, 360);
    CL.forEach((cls, i) => { const S = piedSpec('SANGLIER', { cls }); drawPrint(x, S, 90 + i * 170, 160, 14, true); x.fillStyle = '#222'; x.font = '14px serif'; x.fillText(cls + ' · ' + S.W.toFixed(1) + ' cm', 40 + i * 170, 340); });
    const T = printTexture(piedSpec('SANGLIER', { cls: 'SOLI' })); ok(T && T.image && T.image.width === 64, 'texture du sol');
    const Ps = piedSpec('SANGLIER', { cls: 'SOLI' }); ok(printLen(Ps) > Ps.L * 1.3, 'printLen : le postérieur qui retarde n\'est pas compté');
    // --- les armes ---
    const A = {}, cic = [];
    for (const cls of ['RAGOT', 'TIERS', 'QUART', 'SOLI', 'LAIE']) { const s = { def: [], gres: [], table: [], cic: [], mire: 0 };
      for (let i = 0; i < 400; i++) { const t = { sp: 'SANGLIER', cls, label: 'x' + i, date: String(i), season: 's', age: cls === 'SOLI' ? 'VIEUX' : cls === 'RAGOT' ? 'JEUNE' : 'ADULTE', robust: 0.8 + Math.random() * 0.6 }; const m = trophyMeasure(t, Math.random);
        if (cls === 'LAIE') { ok(m.def == null && m.cic == null, 'laie : défenses cotées'); continue; }
        s.def.push(m.def); s.gres.push(m.gres); s.table.push(m.table); s.cic.push(m.cic); if (m.mire) s.mire++; cic.push(m.cic);
        ok(m.cic === +(m.cic).toFixed(1) && m.gres < m.def, cls + ' : mesures incohérentes ' + JSON.stringify(m)); }
      if (cls !== 'LAIE') A[cls] = { def: [Math.min(...s.def), Math.max(...s.def)], gres: [Math.min(...s.gres), Math.max(...s.gres)], table: [Math.min(...s.table), Math.max(...s.table)], cic: [Math.min(...s.cic), Math.max(...s.cic)], mire: s.mire }; }
    out.armes = A;
    ok(A.SOLI.cic[1] >= 120 && A.SOLI.cic[0] >= 95, 'vieux solitaire : la médaille d\'or est hors d\'atteinte ou la cote trop basse ' + A.SOLI.cic);
    ok(A.RAGOT.cic[1] < 105, 'ragot homologable ' + A.RAGOT.cic);
    ok(A.SOLI.def[1] >= 20 && A.SOLI.gres[1] >= 10, 'défenses de 20 cm ou grès de 10 cm inatteignables');
    ok(A.TIERS.table[0] >= 3 && A.TIERS.table[1] <= 4.2 && A.SOLI.table[0] >= 5.8, 'table d\'affûtage');
    ok(A.SOLI.mire > 40 && A.SOLI.mire < 170 && A.QUART.mire === 0, 'miré : fréquence ' + A.SOLI.mire);
    ok(cicMedal(120) === 'médaille d\'or' && cicMedal(115) === 'médaille d\'argent' && cicMedal(110) === 'médaille de bronze' && cicMedal(105) === 'homologable' && cicMedal(104.9) === '', 'seuils CIC');
    const tt = { sp: 'SANGLIER', cls: 'SOLI', label: 'v', date: '1', season: 's', age: 'VIEUX', robust: 1.3 }; trophyMeasure(tt, () => 0.99); const txt = trophyMeasureTxt(tt);
    ok(/points CIC/.test(txt) && /médaille/.test(txt), 'texte du trophée : ' + txt); out.trophee = txt;
    ok(TROPHY_OBJ.some(o => o.k === 'CICOR') && !TROPHY_OBJ.some(o => o.k === 'GRES15'), 'objectifs : CICOR absent ou GRES15 encore là');
    // --- vocabulaire ---
    const src = document.documentElement.innerHTML;
    for (const re of [/Tient le ferme devant la meute/, /IL TIENT LE FERME/, /Il tient le ferme/, /au ferme, servi à la dague/, /Vlô-o !/, /'Au ferme'/])
      ok(re.test(src), 'vocabulaire absent : ' + re);
    const sel0 = selectedAnimal; selectedAnimal = 'SANGLIER'; ok(criVue() === 'Vlô-o !', 'cri du sanglier'); selectedAnimal = 'CERF'; ok(criVue() === 'Taïaut !', 'cri du cerf'); selectedAnimal = sel0;
    // --- caractère selon la classe ---
    const hab = {}; for (let i = 0; i < 1500; i++) { const pf = makeProfile('SANGLIER', true); if (!pf.cls) continue; const h = hab[pf.cls] || (hab[pf.cls] = [0, 0]); h[0]++; if (pf.habit === 'DROIT') h[1]++; }
    out.droit = Object.fromEntries(Object.entries(hab).map(([k, v]) => [k, +(v[1] / v[0]).toFixed(2) + ' (' + v[0] + ')']));
    if (hab.LAIE && hab.TIERS && hab.LAIE[0] > 30 && hab.TIERS[0] > 30) ok(hab.TIERS[1] / hab.TIERS[0] > hab.LAIE[1] / hab.LAIE[0] + 0.2, 'la laie tire aussi droit que le tiers-an');
    return { ko, out, img: cv.toDataURL() };
  });
  fs.writeFileSync(path.join(OUT, 'pieds_sanglier.png'), Buffer.from(r.img.split(',')[1], 'base64'));
  console.log(JSON.stringify(r.out, null, 1));
  if (errs.length) r.ko.push('erreurs de page : ' + errs.slice(0, 3).join(' | '));
  console.log(r.ko.length ? 'ÉCHEC :\n - ' + r.ko.join('\n - ') : 'OK — pied, armes et vocabulaire du sanglier conformes', '\nplanche :', path.join(OUT, 'pieds_sanglier.png'));
  await b.close(); process.exit(r.ko.length ? 1 : 0);
})();
