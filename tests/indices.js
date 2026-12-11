// Les indices de présence (v9.63) : fumées, moquettes, laissées, crottes, crottier ; frottis du cerf et du chevreuil, frottoir du sanglier,
// boutis, vermillis, glandée, maïs ravagé, cultures broutées. On vérifie :
//  - qu'ils sont semés autour du piqueux, toujours les mêmes en un lieu, plus nombreux en pays riche qu'en pays pauvre, et selon le sol ;
//  - qu'ils vieillissent (chauds, fumants par temps froid, frais, de la nuit, ternis, secs, vieux) ; la vapeur des crottes chaudes ;
//  - les tailles : crottes du levraut < du bouquin < de la hase, bouquin éparses / hase en tas ; fumées du cerf > de la biche ;
//  - la loupe (F) : un texte juste pour chaque sorte ; le dépôt au lancer et à la reposée de l'animal de chasse ; pas d'erreur.
// (v9.65) l'écorçage du cerf (d'hiver : raclé, sillons verticaux ; d'été : lanières), les écorces rongées du lapin et du lièvre.
// Usage : node tests/indices.js [dossier de sortie] (ANIMAL=CERF, MAP=GRANDE_FORET, SAISON=AUTOMNE|HIVER…) ; planche : indices.png, vues 3D : indices_3d.png, indices_ecorcage.png
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'indices'); fs.mkdirSync(OUT, { recursive: true });
const A = process.env.ANIMAL || 'CERF', MAP = process.env.MAP || 'GRANDE_FORET', SAI = process.env.SAISON || 'AUTOMNE';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = [], ko = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(([A, M, S]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 44, animal: A, level: 'DEBUTANT', hareMount: 'PIED', autostart: true, season: S })), [A, MAP, SAI]);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
  const r = await p.evaluate(() => {
    const ko = [], ok = (c, m) => { if (!c) ko.push(m); }, out = {};
    state.isPaused = true; for (let i = 0; i < 60; i++) simStep(1 / 30);
    ok(IND.on && IND.sites.length > 3, 'peu d\'indices autour du piqueux : ' + IND.sites.length);
    ok(IND.dyn.some(s => s.main), 'pas de fumées à la reposée de l\'animal de chasse');
    out.autour = IND.sites.length; out.reposee = IND.dyn.filter(s => s.main).map(s => s.kind + ' ' + indStage(s));
    // toujours les mêmes en un lieu
    const a1 = JSON.stringify(indCell(3, -7).map(s => [s.kind, s.x | 0, s.z | 0])), a2 = JSON.stringify(indCell(3, -7).map(s => [s.kind, s.x | 0, s.z | 0])); ok(a1 === a2, 'un même lieu change d\'indices');
    // riche / pauvre
    const count = f => { const F0 = state.faune; state.faune = Object.assign({}, F0, { f }); let n = 0; for (let i = -25; i < 25; i++) for (let j = -25; j < 25; j++) n += indCell(i, j).length; state.faune = F0; return n; };
    const nP = count(0.5), nM = count(1), nR = count(1.8); out.densite = { pauvre: nP, moyen: nM, riche: nR }; ok(nP < nM * 0.8 && nR > nM * 1.3, 'densité selon le pays : ' + JSON.stringify(out.densite));
    // selon le sol
    const byG = {}; for (let i = -40; i < 40; i++) for (let j = -40; j < 40; j++) for (const s of indCell(i, j)) { const g = IND_GRP[s.terr]; (byG[g] = byG[g] || {})[s.kind] = (byG[g][s.kind] || 0) + 1; }
    out.sol = byG;
    if (byG.F) ok(byG.F.CERF && byG.F.FROT_CHEV && byG.F.FROT_ARBRE && byG.F.ECORCAGE && byG.F.BOUTIS && !byG.F.ABROUTI, 'au bois : ' + JSON.stringify(byG.F));
    // l'écorçage : sur des perches, de 0,45 à 1,8 m ; l'hiver frais et raclé, hors l'hiver vieux (été passé, ou hiver passé) ; les rongeures au pied
    { const hiv = SEASON_KEY === 'HIVER' || SEASON_KEY === 'FIN_HIVER', E = [], Rg = [];
      for (let i = -40; i < 40; i++) for (let j = -40; j < 40; j++) for (const s of indCell(i, j)) { if (s.kind === 'ECORCAGE') E.push(s); if (s.kind === 'RONGE') Rg.push(s); }
      const dims = E.map(indEcorcDim), rd = Rg.map(indEcorcDim);
      out.ecorcage = { n: E.length, hiver: E.filter(s => s.typ === 'H').length, ete: E.filter(s => s.typ === 'E').length, frais: dims.filter(F => F.age < 30).length, essences: dims.reduce((m, F) => (m[F.ess] = (m[F.ess] || 0) + 1, m), {}), ronge: Rg.length, rongeLapin: Rg.filter(s => s.sp === 'LAPIN').length };
      ok(E.length > 5, 'trop peu d\'écorçages : ' + E.length); ok(E.every(s => s.typ === 'H' || s.typ === 'E'), 'écorçage sans type');
      ok(dims.every(F => F.hb >= 0.45 && F.ht <= 1.8 && F.ht > F.hb + 0.25 && F.D >= 0.08 && F.D <= 0.16), 'écorçage hors mesures');
      ok(!dims.some(F => F.ess === 'HETRE' && !F.ete), 'écorçage d\'hiver sur un hêtre');
      ok(E.every(s => IND_GRP[s.terr] === 'F' && ['REGEN', 'FUTAIE', 'SOUSBOIS', 'FOURRE'].includes(s.terr)), 'écorçage hors du bois');
      if (hiv) ok(E.filter(s => s.typ === 'H').length > E.length * 0.55 && dims.some(F => !F.ete && F.age < 3), 'l\'hiver : peu d\'écorçages d\'hiver frais');
      else ok(dims.every(F => F.age >= 20), 'hors l\'hiver : un écorçage frais (âge apparent, gel ×0,7)');
      ok(rd.every(F => F.ht <= 0.6 && F.D <= 0.075), 'rongeures trop hautes ou sur trop gros');
      if (hiv) ok(Rg.length > 3 && Rg.some(s => s.sp === 'LAPIN') && Rg.some(s => s.sp === 'LIEVRE'), 'l\'hiver : pas de rongeures de lapin et de lièvre : ' + Rg.length); }
    if (byG.C) ok(byG.C.ABROUTI && byG.C.LIEVRE && !byG.C.FROTTOIR, 'aux cultures : ' + JSON.stringify(byG.C));
    if (byG.M) ok(byG.M.MAIS_DEGAT, 'au maïs : pas de dégâts de sanglier');
    ok(!Object.values(byG).some(g => g.LOUP), 'des laissées de loup hors chasse du loup');
    // le vieillissement
    const st = m => indStage({ t0: state.elapsed - m * 60 }), W0 = state.weather;
    state.weather = WEATHERS.find(w => w.key === 'GELEE'); ok(st(2) === 'FUMANT', 'gelée : crottes chaudes qui ne fument pas');
    state.weather = WEATHERS.find(w => w.key === 'COUVERT');
    out.ages = [5, 60, 300, 1800, 9000, 30000].map(m => st(m)); ok(out.ages.join() === 'CHAUD,FRAIS,NUIT,TERNE,SEC,VIEUX' || out.ages.join() === 'FUMANT,FRAIS,NUIT,TERNE,SEC,VIEUX', 'âges : ' + out.ages);
    state.weather = WEATHERS.find(w => w.key === 'BRUINE'); ok(st(1000) === 'TERNE', 'la pluie (délave, gonfle) : 1000 min doivent paraître ternies'); state.weather = W0;
    // les tailles
    const pel = (sp, who) => indPellets({ x: 11.3, z: -4.7, sp, kind: sp, who }), dia = P => P[0][2] * 200, spread = P => Math.max(...P.map(q => Math.hypot(q[0], q[1])));
    const B = pel('LIEVRE', 'BOUQUIN'), H = pel('LIEVRE', 'HASE'), L = pel('LIEVRE', 'LEVRAUT');
    out.lievre = { bouquin: [+dia(B).toFixed(2), +spread(B).toFixed(2), B.length], hase: [+dia(H).toFixed(2), +spread(H).toFixed(2), H.length], levraut: [+dia(L).toFixed(2), L.length] };
    ok(dia(L) < dia(B) && dia(B) < dia(H), 'lièvre : tailles levraut < bouquin < hase'); ok(spread(B) > spread(H) * 2, 'lièvre : bouquin pas plus épars que la hase');
    ok(dia(pel('CERF', 'CERF')) > dia(pel('CERF', 'BICHE')), 'fumées du cerf pas plus grosses que celles de la biche');
    ok(dia(pel('SANGLIER', 'GROS')) > dia(pel('SANGLIER', 'ROUSSE')), 'laissées : gros sanglier / bête rousse');
    // la loupe : chaque sorte
    const kinds = ['CERF', 'CHEVREUIL', 'SANGLIER', 'RENARD', 'LIEVRE', 'LAPIN', 'FROT_CERF', 'FROT_ARBRE', 'FROT_CHEV', 'FROTTOIR', 'BOUTIS', 'VERMILLIS', 'GLANDEE', 'MAIS_DEGAT', 'ABROUTI', 'ECORCAGE', 'ECORCAGE_E', 'RONGE', 'GITE', 'COUCHE'];
    const want = { CERF: /fumées/, CHEVREUIL: /moquettes/, SANGLIER: /laissées/, RENARD: /renard/, LIEVRE: /crottes de lièvre/, LAPIN: /crottier/, FROT_CERF: /frottis de cerf/, FROT_ARBRE: /frottoir de cerf.*diamètre.*andouillers/, FROT_CHEV: /frottis de chevreuil/,
      FROTTOIR: /frottoir/, BOUTIS: /boutis/, VERMILLIS: /vermillis/, GLANDEE: /glandée/, MAIS_DEGAT: /maïs/, ABROUTI: /broutée/, ECORCAGE: /écorçage d'hiver.*raclée.*sillons verticaux/, ECORCAGE_E: /écorçage d'été.*longues lanières/, RONGE: /rongées au pied.*par paires/, GITE: /gîte.*cuvette ovale.*jamais de terrier/, COUCHE: /reposée de chevreuil.*grattée jusqu'à la terre/ };
    const cv0 = document.getElementById('loupe-canvas'), big = document.createElement('canvas'); big.width = 1274; big.height = 960; const bx = big.getContext('2d'); bx.fillStyle = '#1a1a1a'; bx.fillRect(0, 0, 1274, 960);
    const c = camera.position, txt = {}; let n = 0;
    const onFoot0 = state.onFoot; state.onFoot = true;   // pied à terre : la lecture fine
    for (const k of kinds) {
      const kk = k === 'ECORCAGE_E' ? 'ECORCAGE' : k, sp = IND_SP[kk] || (k === 'ABROUTI' ? 'CHEVREUIL' : k === 'RONGE' ? 'LAPIN' : k === 'COUCHE' ? 'CHEVREUIL' : k), x = c.x + 1, z = c.z + 0.5;
      const s = { id: 't' + k, x, z, kind: kk, sp, typ: k === 'ECORCAGE_E' ? 'E' : k === 'ECORCAGE' ? 'H' : undefined, who: IND_CROTTE.has(k) ? (k === 'CERF' ? 'CERF' : k === 'LIEVRE' ? 'HASE' : k === 'SANGLIER' ? 'GROS' : null) : null, t0: state.elapsed - (n % 3 === 0 ? 0.05 : n % 3 === 1 ? 4 : 60) * 3600, terr: 'FUTAIE', ang: 0.4, h: 0.6, dyn: true };
      IND.dyn.push(s); state.loupe = null; const okL = indLoupe(); IND.dyn.pop();
      if (!okL) { ko.push(k + ' : la loupe ne s\'ouvre pas'); continue; }
      const t = document.getElementById('loupe-desc').innerText; txt[k] = t.slice(0, 160); ok(want[k].test(t), k + ' : texte faux — ' + t.slice(0, 120));
      if (n < 24) { const col = n % 8, row = Math.floor(n / 8); bx.drawImage(cv0, 10 + col * 158, 10 + row * 315, 150, 150); bx.fillStyle = '#eee'; bx.font = '12px sans-serif'; bx.fillText(k, 12 + col * 158, 178 + row * 315); }
      closeLoupe(); state.isPaused = true; n++; }
    // à cheval : une lecture grossière seulement, qui invite à mettre pied à terre
    if (isHorseHunt()) { state.onFoot = false; const s = { id: 'tM', x: c.x + 1, z: c.z + 0.5, kind: 'LAPIN', sp: 'LAPIN', who: null, t0: state.elapsed - 3600, terr: 'PRAIRIE', ang: 0, h: 0.5, dyn: true };
      IND.dyn.push(s); state.loupe = null; indLoupe(); IND.dyn.pop(); const t = document.getElementById('loupe-desc').innerText; out.aCheval = t; ok(/Un crottier, vu du haut du cheval/.test(t) && /Pied à terre/.test(t), 'à cheval : ' + t); closeLoupe(); state.isPaused = true; }
    state.onFoot = onFoot0;
    out.loupe = txt;
    // le tronc du frottoir de cerf arrête comme un arbre, et ne reste pas quand on s'en va
    { const T = { x: c.x + 7, z: c.z + 7, kind: 'FROT_ARBRE', sp: 'CERF', t0: state.elapsed - 3600, terr: 'FUTAIE', ang: 0, h: 0.5 }; const n0 = obs.length; indObs(T, true);
      const k = ((T.x + GOFF) / 8 | 0) * 4096 + ((T.z + GOFF) / 8 | 0); ok(obs.length === n0 + 1 && (obsGrid.get(k) || []).includes(T.ob) && Math.abs(T.ob.r - (indFrotArbreDim(T).D / 2 + 0.12)) < 1e-6, 'le frottoir de cerf ne fait pas obstacle');
      const o = T.ob; indObs(T, false); ok(obs.length === n0 && !(obsGrid.get(k) || []).includes(o), 'l\'obstacle du frottoir reste après son départ');
      const T2 = { x: c.x - 7, z: c.z + 7, kind: 'ECORCAGE', sp: 'CERF', typ: 'H', t0: state.elapsed - 3600, terr: 'REGEN', ang: 0, h: 0.5 }; const n1 = obs.length; indObs(T2, true);
      ok(obs.length === n1 + 1 && Math.abs(T2.ob.r - (indEcorcDim(T2).D / 2 + 0.1)) < 1e-6, 'la perche écorcée ne fait pas obstacle'); indObs(T2, false); ok(obs.length === n1, 'l\'obstacle de la perche reste');
      const D = indFrotArbreDim(T); out.frotArbre = D; ok(D.D >= 0.3 && D.D <= 0.5 && D.h1 >= 1.4 && D.h1 <= 1.8 && D.h0 >= 0.5 && D.h0 <= 0.7, 'frottoir de cerf hors mesures : ' + JSON.stringify(D)); }
    // le dépôt au lancer
    const nd = IND.dyn.length; state.hasLaunched = true; IND.prevLaunched = false; const R0 = Math.random; Math.random = () => 0.1; indTick(1 / 30); Math.random = R0;
    const nv = IND.dyn.slice(nd), cr = nv.find(s => IND_CROTTE.has(s.kind)), co = nv.find(s => s.kind === (selectedAnimal === 'LIEVRE' ? 'GITE' : 'COUCHE'));
    ok(cr && cr.main && ['CHAUD', 'FUMANT'].includes(indStage(cr)), 'pas de crottes chaudes au lancer');
    if (['CERF', 'CHEVREUIL', 'LIEVRE'].includes(selectedAnimal)) { ok(co && co.main && co.obj, 'pas de reposée / de gîte au lancer');
      if (co) { state.loupe = null; const cam0 = camera.position.clone(); camera.position.set(co.x + 0.3, camera.position.y, co.z); indLoupe(); const t = document.getElementById('loupe-desc').innerText; out.auLancer = t.slice(0, 140); ok(/encore (chaude|tiède)/.test(t), 'la reposée du lancer n\'est pas « encore chaude » : ' + t.slice(0, 100)); closeLoupe(); state.isPaused = true; camera.position.copy(cam0); } }
    // le crottier du lapin sur sa butte, les laissées du renard en évidence
    { const m = indMound({ kind: 'LAPIN', h: 0.3 }), mr = indMound({ kind: 'RENARD', h: 0.45 }); ok(m && m.H > 0.05 && indMoundY(m, 0, 0) === m.H && indMoundY(m, m.R * 1.1, 0) === 0, 'crottier sans butte'); ok(mr && mr.pierre, 'laissées de renard sans pierre');
      ok(!indMound({ kind: 'LAPIN', h: 0.3, dyn: true }), 'butte sous une crotte déposée en chasse'); }
    // la vapeur
    state.weather = WEATHERS.find(w => w.key === 'GELEE'); const d = indDrop('CERF', c.x + 2, c.z, null, 0, false); indRebuild(); indTick(0.5);
    ok(IND.steam.some(sp => sp.visible && sp.material.opacity > 0), 'pas de vapeur sur les fumées chaudes par gelée');
    ok(IND.pel && IND.pel.count > 20, 'crottes non dessinées : ' + (IND.pel && IND.pel.count));
    out.instances = IND.pel.count;
    return { ko, out, img: big.toDataURL() };
  });
  fs.writeFileSync(path.join(OUT, 'indices.png'), Buffer.from(r.img.split(',')[1], 'base64'));
  // une vue 3D, au bois, loin du camion : un frottis de cerf, un de chevreuil, un frottoir, des fumées fumantes par gelée, des laissées, des boutis
  const img3 = await p.evaluate(() => { const c = camera.position; let P = null;
    for (let k = 0; k < 4000 && !P; k++) { const ang = k * 2.39996, d = 40 + k * 0.4, x = c.x + Math.cos(ang) * d, z = c.z + Math.sin(ang) * d, t = getTerrainData(x, z);
      const futaie = (u, v) => getTerrainData(u, v).key === 'FUTAIE', libre = obs.every(o => Math.hypot(o.x - x, o.z - z + 1.5) > 4.5);
      if (futaie(x, z) && futaie(x + 6, z) && futaie(x - 6, z) && futaie(x, z - 8) && futaie(x, z + 4) && libre && Math.abs(groundHeight(x + 3, z) - groundHeight(x - 3, z)) < 0.6) P = { x, z }; }
    if (!P) P = { x: c.x + 40, z: c.z };
    c.set(P.x, groundHeight(P.x, P.z) + 1.7, P.z); state.weather = WEATHERS.find(w => w.key === 'GELEE');
    const add = o => { o.dyn = true; o.id = 'v' + o.kind; scene.add(indBuild(o)); };
    add({ x: P.x + 1.0, z: P.z - 2.6, kind: 'FROT_CERF', sp: 'CERF', t0: state.elapsed - 3600 * 10, terr: 'FUTAIE', ang: 0.3, h: 0.7 });
    add({ x: P.x - 1.3, z: P.z - 2.3, kind: 'FROTTOIR', sp: 'SANGLIER', t0: state.elapsed - 3600 * 5, terr: 'FUTAIE', ang: 1.3, h: 0.6, souille: null });
    add({ x: P.x + 0.3, z: P.z - 3.4, kind: 'FROT_ARBRE', sp: 'CERF', t0: state.elapsed - 3600 * 6, terr: 'FUTAIE', ang: 0, h: 0.6, souille: { x: P.x, z: P.z - 6 } });
    add({ x: P.x + 1.7, z: P.z - 0.8, kind: 'FROT_CHEV', sp: 'CHEVREUIL', t0: state.elapsed - 3600 * 3, terr: 'FUTAIE', ang: 2.1, h: 0.4 });
    add({ x: P.x - 1.0, z: P.z - 0.2, kind: 'BOUTIS', sp: 'SANGLIER', t0: state.elapsed - 3600 * 8, terr: 'FUTAIE', ang: 0.2, h: 0.5 });
    indDrop('CERF', P.x + 0.3, P.z - 0.9, { cls: 'DC' }, 0, false); indDrop('SANGLIER', P.x - 0.4, P.z - 1.3, { cls: 'SOLI' }, 300, false);
    for (let i = 0; i < 20; i++) indTick(0.1); indRebuild(); for (let i = 0; i < 40; i++) indSteam(0.05); streamWorld(true); applySky();
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(1000, 640); R.outputEncoding = renderer.outputEncoding; R.toneMapping = renderer.toneMapping; R.shadowMap.enabled = false;
    const cam = new THREE.PerspectiveCamera(50, 1000 / 640, 0.05, 400), gy = groundHeight(P.x, P.z); cam.position.set(P.x + 0.2, gy + 1.45, P.z + 1.6); cam.lookAt(P.x, gy + 0.55, P.z - 1.6);
    R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
  fs.writeFileSync(path.join(OUT, 'indices_3d.png'), Buffer.from(img3.split(',')[1], 'base64'));
  // de près : un écorçage d'hiver frais (épicéa), un d'été de quelques semaines (lanières), un ancien (bourrelet), des tiges rongées par le lapin
  const img4 = await p.evaluate(() => { const c = camera.position; let P = null;
    for (let k = 0; k < 6000 && !P; k++) { const ang = k * 2.39996 + 1, d = 60 + k * 0.4, x = c.x + Math.cos(ang) * d, z = c.z + Math.sin(ang) * d, fu = (u, v) => getTerrainData(u, v).key === 'FUTAIE';
      if (fu(x, z) && fu(x + 4, z) && fu(x - 4, z) && fu(x, z + 4) && fu(x, z - 4) && obs.every(o => Math.hypot(o.x - x, o.z - z - 0.5) > 4) && Math.abs(groundHeight(x + 2, z) - groundHeight(x - 2, z)) < 0.4) P = { x, z }; }
    if (!P) P = { x: c.x + 30, z: c.z - 30 };
    c.set(P.x, groundHeight(P.x, P.z) + 1.7, P.z + 2); for (let i = 0; i < 10; i++) indTick(0.1); streamWorld(true);
    const gy = groundHeight(P.x, P.z), cx = P.x, cz = P.z + 2.2;
    const add = o => { o.dyn = true; o.id = 'w' + o.x; o.terr = 'REGEN'; o.ang = Math.atan2(cx - o.x, cz - o.z); scene.add(indBuild(o)); };
    add({ x: P.x - 0.55, z: P.z, kind: 'ECORCAGE', sp: 'CERF', typ: 'H', t0: state.elapsed - 3600 * 20, h: 0.02 });
    add({ x: P.x + 0.5, z: P.z - 0.3, kind: 'ECORCAGE', sp: 'CERF', typ: 'E', t0: state.elapsed - 86400 * 40, h: 0.105 });
    add({ x: P.x + 1.6, z: P.z - 1.2, kind: 'ECORCAGE', sp: 'CERF', typ: 'H', t0: state.elapsed - 86400 * 300, h: 0.04 });
    add({ x: P.x - 0.1, z: P.z - 0.1, kind: 'RONGE', sp: 'LAPIN', t0: state.elapsed - 3600 * 30, h: 0.31 });
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(1000, 640); R.outputEncoding = renderer.outputEncoding; R.toneMapping = renderer.toneMapping;
    const cam = new THREE.PerspectiveCamera(45, 1000 / 640, 0.05, 400); cam.position.set(cx, gy + 1.15, cz); cam.lookAt(P.x, gy + 0.85, P.z - 0.4);
    R.render(scene, cam); return R.domElement.toDataURL('image/png'); });
  fs.writeFileSync(path.join(OUT, 'indices_ecorcage.png'), Buffer.from(img4.split(',')[1], 'base64'));
  console.log(JSON.stringify(r.out, null, 1));
  if (errs.length) r.ko.push('erreurs de page : ' + errs.slice(0, 3).join(' | '));
  console.log(r.ko.length ? 'ÉCHEC :\n - ' + r.ko.join('\n - ') : 'OK — indices de présence conformes', '\nplanche :', path.join(OUT, 'indices.png'), '\nvue :', path.join(OUT, 'indices_3d.png'));
  await b.close(); process.exit(r.ko.length ? 1 : 0); })();
