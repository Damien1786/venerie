// Têtes et pieds du cerf (v9.61), d'après rpan.fr « Le cerf », la planche « Les pieds du cerf » et Ph. Moës (« Vieux cerfs ») :
//  - têtes : chaque classe porte le nombre de cors attendu (dagues, six, huit, dix-cors, empaumure, chandelier du grand vieux cerf),
//    la disposition de chaque bois compte autant de pointes que la tête annonce ; le nombre de cors varie d'un individu à l'autre ;
//    le trophée mesure la tête que l'animal portait vraiment ; le massacre et le cerf 3D se construisent sans erreur,
//    le bois du modèle est remplacé (os des bois écrasés, nos deux bois montés) ; la légende garde sa tête toute une saison.
//  - pieds : pied de derrière plus petit avec l'âge (biche presque égal), os plus gros et plus près du talon (bas jointé),
//    biche aux quatre pinces ouvertes, jeune cerf aux pinces de devant ouvertes et de derrière serrées, dix-cors aux pinces fermées
//    et pinces de derrière posées sur le talon de devant ; formes long / rond / aussi rond que long chez le dix-cors et le vieux cerf.
// Lancer : node tests/tetes_pieds_cerf.js [dossier de sortie]
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'tetes_pieds_cerf'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 300000 });
  const r = await p.evaluate(() => {
    const ko = [], ok = (c, m) => { if (!c) ko.push(m); }, out = { tetes: {}, pieds: {} };
    const CLS = ['DAGUET', 'T2', 'T3', 'T4', 'DCJ', 'DC', 'GVC'];
    // --- les têtes ---
    for (const cls of CLS) {
      const ns = new Set(), tops = new Set(); let mer = [];
      for (let sd = 1; sd <= 40; sd++) {
        const t = cerfTete(cls, 1, sd * 7919);
        ok(t && t.cls === cls, cls + ' : pas de tête');
        ok(cls === 'DAGUET' ? t.cors === 0 && t.nL === 1 && t.nR === 1 : t.cors === t.nL + t.nR, cls + ' : cors ≠ somme des deux bois');
        ok(t.nL >= (cls === 'DC' ? 3 : TETE_CERF[cls][0] - 1) && t.nL <= TETE_CERF[cls][0] + 2,   // un dix-cors peut « porter six » (rpan.fr : « Le Pic, cerf 10 cors qui porte 6 »)
           cls + ' : nombre de pointes hors des bornes ' + t.nL);
        ok(t.mer >= TETE_CERF[cls][1] - 0.5 && t.mer <= TETE_CERF[cls][2] + 0.5, cls + ' : merrain hors des bornes ' + t.mer);
        for (const n of [t.nL, t.nR]) { const L = teteLayout(n, cls, mulberry32(sd)); ns.add(n); tops.add(L.top);
          ok(cls === 'DAGUET' ? L.top === 'DAGUE' : L.side.length + L.k === n, cls + ' : disposition de ' + n + ' pointes : ' + JSON.stringify(L)); }
        mer.push(t.mer);
        // la même graine donne la même tête
        const t2 = cerfTete(cls, 1, sd * 7919); ok(t2.nL === t.nL && t2.nR === t.nR && t2.mer === t.mer, cls + ' : tête non reproductible');
      }
      if (cls === 'T2') ok(ns.has(3), 'T2 : la 2e tête « porte six » (3 par bois) jamais vue');
      if (cls === 'DC') ok(tops.has('EMPAUMURE'), 'DC : jamais d\'empaumure');
      if (cls === 'GVC') ok(tops.has('CHANDELIER'), 'GVC : jamais de chandelier');
      if (['T4', 'DCJ', 'DC', 'GVC'].includes(cls)) ok(ns.size >= 2, cls + ' : le nombre de cors ne varie jamais');
      const g = buildCerfTete(cerfTete(cls, 1, 99), null, 0.13), meshes = []; g.traverse(o => { if (o.isMesh) meshes.push(o); });
      ok(meshes.length === 2 && meshes.every(m => m.geometry.attributes.position.count > 100), cls + ' : les deux bois ne sont pas construits');
      const bb = new THREE.Box3().setFromObject(g), h = bb.max.y - bb.min.y;
      out.tetes[cls] = { tops: [...tops], ns: [...ns].sort(), mer: [Math.min(...mer), Math.max(...mer)].map(Math.round), haut: +h.toFixed(2) };
    }
    ok(out.tetes.GVC.haut > out.tetes.T2.haut && out.tetes.T2.haut > out.tetes.DAGUET.haut, 'les bois ne grandissent pas avec l\'âge');
    // --- le cerf 3D : le bois du modèle s'efface, nos deux bois sont montés ---
    const lk = Object.assign({}, CLASSES.CERF.find(c => c.key === 'GVC').look, { tete: cerfTete('GVC', 1, 4242) });
    const wrap = buildModelAnimal('CERF', 'CERF', lk); const G = wrap.userData.gltf; if (G && G.post) G.post(); wrap.updateMatrixWorld(true);
    const bois = []; wrap.traverse(o => { if (/^bois[LR]$/.test(o.name)) bois.push(o.name); });
    ok(bois.sort().join() === 'boisL,boisR', 'cerf 3D : bois montés = ' + bois.join());
    let antS = []; G.root.traverse(o => { if (o.isBone && /Antler/i.test(o.name)) antS.push(o.scale.x); });
    ok(antS.length && antS.every(v => v < 0.01), 'cerf 3D : les os des bois du modèle ne sont pas écrasés');
    out.modele = { bois, antS };
    // --- le profil reçoit sa tête ; la légende la garde toute la saison ---
    const pf = makeProfile('CERF', true); ok(!TETE_CERF[pf.cls] || (pf.tete && pf.tete.cls === pf.cls && pf.look.tete === pf.tete), 'profil : pas de tête pour ' + pf.cls);
    const G1 = { nom: 'le grand cerf', sp: 'CERF' }, s1 = legTeteSeed(G1, { season: '2026' }), s2 = legTeteSeed(G1, { season: '2027' });
    const A = teteOn({ cls: 'GVC', robust: 1.2 }, s1).tete, B = teteOn({ cls: 'GVC', robust: 1.2 }, s1).tete;
    ok(A.nL === B.nL && A.nR === B.nR && A.mer === B.mer, 'légende : tête différente dans la même saison'); ok(s1 !== s2, 'légende : même graine d\'une saison à l\'autre');
    // --- le trophée mesure la tête portée ---
    const pt = teteOn(Object.assign(makeProfile('CERF', true), { cls: 'DC', look: CLASSES.CERF.find(c => c.key === 'DC').look }), 31337);
    const tr = { sp: 'CERF', cls: 'DC', label: 'un dix-cors', date: '1/1', season: 's', robust: 1, tete: pt.tete }; trophyMeasure(tr, Math.random);
    ok(tr.m.cors === pt.tete.cors && tr.m.merrain === Math.round(pt.tete.mer), 'trophée : mesures ≠ tête portée ' + JSON.stringify([tr.m, pt.tete]));
    const tr2 = { sp: 'CERF', cls: 'GVC', label: 'un vieux cerf', date: '2/1', season: 's', robust: 1 }; trophyMeasure(tr2, Math.random); const tt2 = teteOfTrophy(tr2);
    ok(tt2 && tt2.cors === tr2.m.cors && Math.round(tt2.mer) === tr2.m.merrain, 'ancien trophée : tête rebâtie ≠ mesures');
    let mass = null; try { mass = ROOM.massacre(tr); } catch (e) { ko.push('massacre : ' + e.message); }
    if (mass) { const bb = new THREE.Box3().setFromObject(mass); ok(bb.max.y - bb.min.y > 0.5, 'massacre : bois trop petits'); out.massacre = +(bb.max.y - bb.min.y).toFixed(2); }
    out.trophee = tr.m;
    // --- les pieds ---
    const mean = (cls, f) => { let s = 0; for (let i = 0; i < 200; i++) s += f(piedSpec('CERF', { cls })); return s / 200; };
    const PC = ['BICHE', 'DAGUET', 'T2', 'T3', 'T4', 'DCJ', 'DC', 'GVC'];
    for (const cls of PC) { const fr = {}; for (let i = 0; i < 300; i++) { const P = piedSpec('CERF', { cls }); fr[P.forme] = 1; }
      out.pieds[cls] = { L: +mean(cls, P => P.L).toFixed(2), derriere: +mean(cls, P => P.hindF).toFixed(3), os: mean(cls, P => P.os), jambe: mean(cls, P => P.jambe), ouvF: mean(cls, P => P.ouvF), ouvH: mean(cls, P => P.ouvH), recul: +mean(cls, P => P.recul).toFixed(2), formes: Object.keys(fr) }; }
    for (let i = 1; i < PC.length; i++) { const a = out.pieds[PC[i - 1]], c = out.pieds[PC[i]];
      ok(c.derriere < a.derriere, PC[i] + ' : pied de derrière pas plus petit (relativement) que ' + PC[i - 1]);
      ok(c.os > a.os && c.jambe < a.jambe, PC[i] + ' : os pas plus gros ni plus près du talon');
      ok(c.L > a.L, PC[i] + ' : pied pas plus grand'); }
    ok(out.pieds.BICHE.derriere > 0.94, 'biche : pieds pas presque égaux'); ok(out.pieds.GVC.derriere < 0.85, 'vieux cerf : pied de derrière pas assez petit');
    ok(out.pieds.BICHE.ouvF > 0.5 && out.pieds.BICHE.ouvH > 0.5, 'biche : quatre pinces pas ouvertes');
    ok(out.pieds.T2.ouvF > 0.4 && out.pieds.T2.ouvH < 0.2, 'jeune cerf : devant ouvert / derrière serré faux');
    ok(out.pieds.DC.ouvF < 0.12 && out.pieds.GVC.ouvF < 0.12, 'dix-cors : pinces pas fermées');
    ok(out.pieds.DC.recul > 0.68, 'dix-cors : pinces de derrière pas sur le talon de devant');
    for (const c of ['DC', 'GVC']) ok(['LONG', 'ROND', 'CARRE'].every(f => out.pieds[c].formes.includes(f)), c + ' : formes long/rond/aussi rond manquent');
    ok(out.pieds.T2.formes.join() === 'LONG', 'jeune cerf : pied qui n\'est pas long');
    ok(/bas jointé/.test(cerfPiedTxt(piedSpec('CERF', { cls: 'GVC' }), 1)) && /quatre pinces ouvertes/.test(cerfPiedTxt(piedSpec('CERF', { cls: 'BICHE' }), 1)), 'loupe : description du pied fausse');
    // la planche : dessin de chaque classe, et la texture du sol
    const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 330; const x = cv.getContext('2d'); x.fillStyle = '#efe6d2'; x.fillRect(0, 0, 1200, 330);
    PC.forEach((cls, i) => { const P = piedSpec('CERF', { cls }); drawPrint(x, P, 75 + i * 150, 150, 11, true); x.fillStyle = '#222'; x.font = '14px serif'; x.fillText(cls + (P.forme !== 'LONG' ? ' ' + FORME_PIED[P.forme] : ''), 30 + i * 150, 315); });
    const T = printTexture(piedSpec('CERF', { cls: 'DC' })); ok(T && T.image && T.image.width === 64, 'texture du sol');
    // la longueur couverte : le pied de derrière et les os tiennent dans la texture
    const Pd = piedSpec('CERF', { cls: 'GVC' }); ok(printLen(Pd) > Pd.L * 1.5, 'printLen : le pied de derrière n\'est pas compté');
    return { ko, out, img: cv.toDataURL() };
  });
  fs.writeFileSync(path.join(OUT, 'pieds.png'), Buffer.from(r.img.split(',')[1], 'base64'));
  console.log(JSON.stringify(r.out, null, 1));
  if (errs.length) r.ko.push('erreurs de page : ' + errs.slice(0, 3).join(' | '));
  console.log(r.ko.length ? 'ÉCHEC :\n - ' + r.ko.join('\n - ') : 'OK — têtes et pieds du cerf conformes', '\nplanche :', path.join(OUT, 'pieds.png'));
  await b.close(); process.exit(r.ko.length ? 1 : 0);
})();
