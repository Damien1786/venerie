// Les légendes des indices selon le niveau (v9.66) :
//  - Débutant : le dessin de la loupe légendé (des flèches sur ce qu'il faut voir), la lecture toute faite (qui, de quand), le guide ; sur le terrain,
//    une étiquette au-dessus des indices proches ; le bandeau nomme l'indice ;
//  - Intermédiaire : le dessin légendé, mais seulement ce qu'on voit ; on juge (qui ? de quand ?) ou l'on demande la réponse ; le bandeau dit « quelque chose » ;
//  - Expert : ce qu'on voit, sans légende ni nom d'animal ; on juge, puis la réponse vient, légendée ; le guide derrière un bouton ; pas d'étiquettes ;
//  - Tradition : ni guide ni légendes, même après le jugement ; juste ou faux, et la lecture.
// (v9.67) un indice déjà lu ne se rejuge pas ; le barème de réputation des lectures (indLectureRep).
// Usage : node tests/indices_legendes.js [dossier de sortie] ; images : legendes_planche.png (dessins par niveau), legendes_loupe.png (la loupe aux quatre niveaux), legendes_terrain.png
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'indices_legendes'); fs.mkdirSync(OUT, { recursive: true });
const A = process.env.ANIMAL || 'CERF', MAP = process.env.MAP || 'GRANDE_FORET', SAI = process.env.SAISON || 'AUTOMNE';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, M, S]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 44, animal: A, level: 'DEBUTANT', hareMount: 'PIED', autostart: true, season: S })), [A, MAP, SAI]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
  const r = await p.evaluate(() => {
    const ko = [], ok = (c, m) => { if (!c) ko.push(m); }, out = { n: 0 };
    state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30); state.onFoot = true;
    const c = camera.position, kinds = ['CERF', 'CHEVREUIL', 'SANGLIER', 'RENARD', 'LIEVRE', 'LAPIN', 'FROT_CERF', 'FROT_ARBRE', 'FROT_CHEV', 'FROTTOIR', 'BOUTIS', 'VERMILLIS', 'GLANDEE', 'MAIS_DEGAT', 'ABROUTI', 'ECORCAGE', 'ECORCAGE_E', 'RONGE', 'GITE', 'COUCHE'];
    const mkSite = (k, n) => { const kk = k === 'ECORCAGE_E' ? 'ECORCAGE' : k, sp = IND_SP[kk] || (k === 'ABROUTI' ? 'LIEVRE' : k === 'RONGE' ? 'LAPIN' : k === 'COUCHE' ? 'CHEVREUIL' : k);
      return { id: 'L' + k, x: c.x + 1, z: c.z + 0.5, kind: kk, sp, typ: k === 'ECORCAGE_E' ? 'E' : k === 'ECORCAGE' ? 'H' : undefined, who: IND_CROTTE.has(k) ? (k === 'CERF' ? 'CERF' : k === 'LIEVRE' ? 'HASE' : k === 'SANGLIER' ? 'GROS' : null) : null,
        t0: state.elapsed - (n % 3 === 0 ? 0.05 : n % 3 === 1 ? 4 : 60) * 3600, terr: 'FUTAIE', ang: 0.4, h: 0.6, dyn: true }; };
    const open = (s, lv, keep) => { if (!keep) state.indLus = new Set(); tradition = lv === 'TRADITION'; selectedLevel = lv === 'TRADITION' ? 'EXPERT' : lv; IND.dyn.push(s); state.loupe = null; const o = indLoupe(); IND.dyn.pop(); return o; };
    const D = () => document.getElementById('loupe-desc').innerText, G = () => document.getElementById('loupe-guide').innerText, Fm = () => document.getElementById('loupe-form').innerText;
    const NOMS = /\b(cerfs?|biches?|chevreuils?|brocards?|sangliers?|laies?|lièvres?|hases?|bouquins?|lapins?|renards?|loups?|fumées|moquettes|laissées|frottis|frottoirs?|écorçages?|gîtes?|reposées?|boutis|vermillis|glandée|crottiers?|chevrillards?|ragots?|compagnie)\b/i;
    const cv0 = document.getElementById('loupe-canvas'), show = ['CERF', 'LIEVRE', 'ECORCAGE', 'FROT_ARBRE', 'GITE', 'FROTTOIR'], big = document.createElement('canvas'); big.width = 6 * 210 + 10; big.height = 4 * 232 + 10;
    const bx = big.getContext('2d'); bx.fillStyle = '#1a1a1a'; bx.fillRect(0, 0, big.width, big.height);
    const snap = (k, row, lab) => { const col = show.indexOf(k); if (col < 0) return; bx.drawImage(cv0, 10 + col * 210, 10 + row * 232, 200, 200); bx.fillStyle = '#eee'; bx.font = '12px sans-serif'; bx.fillText(lab + ' — ' + k, 12 + col * 210, 224 + row * 232); };
    kinds.forEach((k, n) => {
      const s = mkSite(k, n), V = indVerdict(s);
      ok(V.sp && V.age >= 0 && V.age <= 3 && /—/.test(V.txt), k + ' : verdict vide ' + JSON.stringify(V));
      // débutant
      if (!open(s, 'DEBUTANT')) { ko.push(k + ' : la loupe ne s\'ouvre pas'); return; }
      ok(/🏷/.test(D()), k + ' débutant : pas de lecture toute faite'); ok(state.loupe.legend && state.loupe.marks.filter(m => m.t).length >= 2, k + ' débutant : dessin sans légendes (' + state.loupe.marks.length + ')');
      ok(Fm() === '', k + ' débutant : un jugement demandé'); ok(/indices de présence/.test(G()), k + ' débutant : pas de guide'); snap(k, 0, 'Débutant'); closeLoupe();
      // intermédiaire
      open(s, 'INTERMEDIAIRE'); const tI = D();
      ok(!/🏷/.test(tI), k + ' intermédiaire : la réponse donnée d\'emblée'); ok(state.loupe.legend, k + ' intermédiaire : pas de légendes'); ok(/Votre lecture/.test(Fm()) && /sans juger/.test(Fm()), k + ' intermédiaire : pas de jugement');
      ok(!NOMS.test(tI), k + ' intermédiaire : l\'observation nomme l\'animal : ' + tI.slice(0, 140));
      const J0 = (state.indJug || { n: 0 }).n; indReveal(false); ok(/🏷/.test(D()) && (state.indJug || { n: 0 }).n === J0, k + ' intermédiaire : « la réponse » ne marche pas'); snap(k, 1, 'Intermédiaire'); closeLoupe();
      // expert
      open(s, 'EXPERT'); const tE = D(); out[k] = tE.slice(0, 170);
      ok(!NOMS.test(tE), k + ' expert : l\'observation nomme l\'animal : ' + tE.slice(0, 160)); ok(!state.loupe.legend, k + ' expert : légendé d\'emblée');
      ok(/Le guide/.test(document.getElementById('loupe-guide').innerHTML) && !/indices de présence/.test(G()), k + ' expert : le guide affiché d\'emblée'); ok(/Votre lecture/.test(Fm()) && !/sans juger/.test(Fm()), k + ' expert : jugement');
      snap(k, 2, 'Expert');
      const bon = n % 4 !== 3; indJuge('sp', bon ? V.sp : (V.sp === 'CERF' ? 'LAPIN' : 'CERF')); ok(!state.loupe.done, k + ' : jugé sur la moitié'); indJuge('age', V.age);
      ok(bon ? /Bien lu/.test(D()) : /Ce n'est pas cela/.test(D()), k + ' expert : verdict faux ' + D().slice(0, 60)); ok(/🏷/.test(D()) && state.loupe.legend, k + ' expert : la réponse sans légendes'); snap(k, 3, 'Expert, après');
      closeLoupe();
      // (v9.67) le même indice, rouvert : déjà lu, la réponse sans nouveau jugement
      { const n0 = state.indJug.n; open(s, 'EXPERT', true); ok(Fm() === '' && /Déjà lu/.test(D()) && /🏷/.test(D()) && state.loupe.legend && state.indJug.n === n0, k + ' : un indice déjà lu se rejuge'); closeLoupe(); }
      // tradition
      open(s, 'TRADITION'); ok(G() === '' && !state.loupe.legend && !NOMS.test(D()), k + ' tradition : guide, légendes ou nom'); indJuge('sp', V.sp); indJuge('age', (V.age + 1) % 4);
      ok(!state.loupe.legend && /🏷/.test(D()) && /à peu près|pas l'âge/.test(D()), k + ' tradition : après jugement ' + D().slice(0, 80)); closeLoupe(); state.isPaused = true; out.n++; });
    out.jug = state.indJug;
    ok(state.indJug.n === state.indJug.ok + state.indJug.approx + state.indJug.age + state.indJug.faux, 'comptes des lectures : ' + JSON.stringify(state.indJug));
    // (v9.67) le barème de réputation
    const R = J => indLectureRep(Object.assign({ n: 0, ok: 0, approx: 0, age: 0, faux: 0, pts: 0 }, J)).d;
    out.bareme = { aucune: R({}), deux: R({ n: 2, ok: 2, pts: 2 }), trois: R({ n: 3, ok: 3, pts: 3 }), six: R({ n: 6, ok: 6, pts: 6 }), douze: R({ n: 12, ok: 12, pts: 12 }), tradDeux: R({ n: 2, ok: 2, pts: 3 }),
      approx: R({ n: 6, approx: 6, pts: 3 }), faux3: R({ n: 3, faux: 3 }), faux9: R({ n: 9, faux: 9 }), mixte: R({ n: 9, ok: 6, faux: 3, pts: 6 }) };
    const B = out.bareme; ok(B.aucune === 0 && B.deux === 0 && B.trois === 0.5 && B.six === 1 && B.douze === 1.5 && B.tradDeux === 0.5 && B.approx === 0.5 && B.faux3 === -0.5 && B.faux9 === -1 && B.mixte === 0.5, 'barème : ' + JSON.stringify(B));
    ok(/trop peu/.test(indLectureRep({ n: 2, ok: 2, approx: 0, age: 0, faux: 0, pts: 2 }).txt) && /savez lire/.test(indLectureRep({ n: 3, ok: 3, approx: 0, age: 0, faux: 0, pts: 3 }).txt) && /une bête pour une autre/.test(indLectureRep({ n: 3, ok: 0, approx: 0, age: 0, faux: 3, pts: 0 }).txt), 'textes du barème');
    // à cheval, crottes : on ne juge pas (pied à terre d'abord)
    state.onFoot = false; if (isHorseHunt()) { open(mkSite('CERF', 1), 'EXPERT'); ok(Fm() === '' && /Des crottes, vues du haut du cheval/.test(D()), 'à cheval, expert : ' + D()); closeLoupe(); } state.onFoot = true;
    // le bandeau, à deux pas : il nomme l'indice en débutant, pas en intermédiaire
    const ban = lv => { tradition = false; selectedLevel = lv; IND.hintT = -999; IND.seen = new Set(); const s = mkSite('ECORCAGE', 2); s.x = c.x + 0.5; s.z = c.z; IND.dyn.push(s); state.loupe = null; indTick(0.01); IND.dyn.pop(); return document.getElementById('fanfare-banner').textContent; };
    out.banD = ban('DEBUTANT'); out.banI = ban('INTERMEDIAIRE'); ok(/écorçage/i.test(out.banD), 'bandeau débutant : ' + out.banD); ok(/Quelque chose/.test(out.banI) && !/écorçage/i.test(out.banI), 'bandeau intermédiaire : ' + out.banI);
    // les étiquettes sur le terrain : débutant seulement, les quatre plus proches à moins de 22 m
    const tags = lv => { IND.vus.clear(); tradition = lv === 'TRADITION'; selectedLevel = lv === 'TRADITION' ? 'EXPERT' : lv; const S = [0, 1, 2, 3, 4, 5].map(i => Object.assign(mkSite(['CERF', 'ECORCAGE', 'GITE', 'FROT_CHEV', 'BOUTIS', 'LIEVRE'][i], i), { id: 'T' + i, x: c.x + 3 + i * 3, z: c.z - 2 }));
      IND.dyn.push(...S); NAMES.on = true; state.loupe = null; indTagTick(); IND.dyn.splice(IND.dyn.length - 6, 6); return IND_TAGS.filter(T => T.s.visible).length; };
    out.tags = { D: tags('DEBUTANT'), I: tags('INTERMEDIAIRE'), E: tags('EXPERT'), T: tags('TRADITION') };
    ok(out.tags.D === 4 && out.tags.I === 0 && out.tags.E === 0 && out.tags.T === 0, 'étiquettes : ' + JSON.stringify(out.tags));
    selectedLevel = 'DEBUTANT'; tradition = false;
    return { ko, out, img: big.toDataURL() };
  });
  fs.writeFileSync(path.join(OUT, 'legendes_planche.png'), Buffer.from(r.img.split(',')[1], 'base64'));
  // la loupe à l'écran, aux quatre niveaux, sur un écorçage d'hiver frais
  const shots = [];
  for (const [lv, act] of [['DEBUTANT', 0], ['INTERMEDIAIRE', 0], ['EXPERT', 0], ['EXPERT', 1], ['TRADITION', 1]]) {
    await p.evaluate(([lv, act]) => { closeLoupe(); state.onFoot = true; const c = camera.position;
      const s = { id: 'S1', x: c.x + 1, z: c.z + 0.5, kind: 'ECORCAGE', sp: 'CERF', typ: 'H', t0: state.elapsed - 3600 * 20, terr: 'REGEN', ang: 0.4, h: 0.02, dyn: true };
      tradition = lv === 'TRADITION'; selectedLevel = lv === 'TRADITION' ? 'EXPERT' : lv; IND.dyn.push(s); state.loupe = null; indLoupe(); IND.dyn.pop();
      if (act) { indJuge('sp', 'CERF'); indJuge('age', 1); } }, [lv, act]);
    const el = await p.$('#loupe'); const f = path.join(OUT, `legendes_loupe_${lv}${act ? '_juge' : ''}.png`); await el.screenshot({ path: f }); shots.push(f); }
  // sur le terrain, en débutant : les étiquettes
  const img3 = await p.evaluate(() => { closeLoupe(); tradition = false; selectedLevel = 'DEBUTANT'; const c = camera.position; let P = null;
    for (let k = 0; k < 6000 && !P; k++) { const ang = k * 2.39996 + 1, d = 60 + k * 0.4, x = c.x + Math.cos(ang) * d, z = c.z + Math.sin(ang) * d, fu = (u, v) => getTerrainData(u, v).key === 'FUTAIE';
      if (fu(x, z) && fu(x + 4, z) && fu(x - 4, z) && fu(x, z - 8) && obs.every(o => Math.hypot(o.x - x, o.z - z + 2) > 4) && Math.abs(groundHeight(x + 2, z) - groundHeight(x - 2, z)) < 0.4) P = { x, z }; }
    if (!P) P = { x: c.x + 30, z: c.z - 30 };
    c.set(P.x, groundHeight(P.x, P.z) + 1.7, P.z + 3); IND.sites = []; IND.dyn = []; IND.cells = new Map(); IND.lastCell = 'x';
    const add = o => { o.dyn = true; o.id = 'g' + o.kind; o.ang = 0.3; o.terr = 'FUTAIE'; o.h = o.h || 0.5; IND.dyn.push(o); scene.add(indBuild(o)); };
    add({ x: P.x - 1.2, z: P.z - 2, kind: 'ECORCAGE', sp: 'CERF', typ: 'H', t0: state.elapsed - 3600 * 20, h: 0.02 });
    add({ x: P.x + 1.4, z: P.z - 4, kind: 'FROT_CHEV', sp: 'CHEVREUIL', t0: state.elapsed - 86400 * 20 });
    add({ x: P.x + 0.2, z: P.z - 1, kind: 'COUCHE', sp: 'CHEVREUIL', t0: state.elapsed - 3600 * 3 });
    const dd = indDrop('CERF', P.x - 0.4, P.z + 0.4, { cls: 'DC' }, 0, false); indRebuild(); state.loupe = null; state.phase = null; indTagTick(); streamWorld(true); applySky();
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(1000, 640); R.outputEncoding = renderer.outputEncoding; R.toneMapping = renderer.toneMapping;
    const cam = new THREE.PerspectiveCamera(55, 1000 / 640, 0.05, 400), gy = groundHeight(P.x, P.z); cam.position.copy(c); cam.lookAt(P.x, gy + 0.6, P.z - 2.5);
    R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
  fs.writeFileSync(path.join(OUT, 'legendes_terrain.png'), Buffer.from(img3.split(',')[1], 'base64'));
  await b.close();
  console.log(JSON.stringify(r.out, null, 1));
  const ko = r.ko.concat(errs.map(e => 'erreur : ' + e));
  if (ko.length) { console.log('ÉCHECS :\n - ' + ko.join('\n - ')); process.exit(1); }
  console.log('OK — légendes des indices selon le niveau ; images dans ' + OUT);
})().catch(e => { console.error(e); process.exit(2); });
