// (v9.92) La redingote se plie avec les jambes au lieu de « se découdre » : la jupe est d'une seule pièce, cousue à la taille (le rang du haut ne bouge pas
// par rapport au bassin), le bas suit les cuisses ; au pas comme à la course, aucun sommet de la jupe n'entre dans la cuisse habillée (la culotte ne passe
// plus à travers le drap). Les coutures peintes (parements, taille, revers des bottes) sont découpées sur leur vraie ligne : on compte les triangles
// coupés. (v9.93) Vue de dos, la jupe ne fait pas la cloche : évasement des hanches à l'ourlet borné, l'ourlet ne rentre pas sous la hanche en marchant. Planche : captures/redingote.png (côté, dos, face ; au pas et à la course)
// Usage : node tests/redingote.js   (FILE=autre_copie.html pour une autre copie du jeu, à la racine du dépôt)
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.env.FILE || 'simulateur_venerie_pro.html');
const OUT = path.resolve(__dirname, '..', 'captures'); fs.mkdirSync(OUT, { recursive: true });
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const ko = [];
  const p = await b.newPage({ viewport: { width: 900, height: 600 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU, { timeout: 240000 });
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE_VALLONS', seed: 11, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'CHEVAL', autostart: true, season: 'AUTOMNE' })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
  const r = await p.evaluate(() => { state.isPaused = true; const V = THREE.Vector3, o = { pieces: 0, taille: 0, bas: 0, dedans: 0, pire: 0, images: [] };
    const g = buildHumanPerson('TENUE', false, { trompe: false }); const A = g.userData.anim; const S = (A.skirt || []).filter(s => s.side === 'lr'); o.pieces = (A.skirt || []).length;
    const st = new THREE.Scene(); st.background = new THREE.Color(0xb9b4a8); st.add(new THREE.HemisphereLight(0xffffff, 0x6a5a40, 0.8)); const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(2, 5, 4); st.add(dl); st.add(g);
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(240, 320); R.outputEncoding = renderer.outputEncoding; const cam = new THREE.PerspectiveCamera(30, 240 / 320, 0.05, 50);
    if (!S.length) return o; const sk = S[0], D = sk.m.geometry.userData.sk, R1 = D.RS + 1, P = sk.m.geometry.attributes.position;
    for (let i = 0; i < 10; i++) humanAnim(g, 0, 1 / 30); g.updateMatrixWorld(true); const lw = r0 => { let m = 0; for (let c = 0; c < R1; c++) m = Math.max(m, Math.abs(P.getZ(r0 * R1 + c))); return m; };   // (la demi-largeur d'un rang vue de dos : z est l'axe des hanches dans le repère de la jupe)
    { let mx = 0; for (let k = 0; k <= D.HS; k++) mx = Math.max(mx, lw(k)); o.evase = +(lw(D.HS) / lw(1)).toFixed(3); o.largeur = +(lw(D.HS) * 200).toFixed(1); } o.rentre = 0;
    const top0 = []; for (let c = 0; c < R1; c++) top0.push(new V().fromBufferAttribute(P, c)); const hem0 = new V().fromBufferAttribute(P, D.HS * R1 + Math.round(D.RS * 0.2));
    for (const [v, lab] of [[1.5, 'pas'], [5.5, 'course']]) { for (let i = 0; i < 40; i++) humanAnim(g, v, 1 / 30);
      for (let f = 0; f < 36; f++) { humanAnim(g, v, 1 / 30); g.updateMatrixWorld(true); humanAnim(g, v, 0.0001);
        for (let c = 0; c < R1; c++) o.taille = Math.max(o.taille, new V().fromBufferAttribute(P, c).distanceTo(top0[c]));
        { let mx = 0; for (let k = 0; k <= D.HS; k++) mx = Math.max(mx, lw(k)); o.rentre = Math.max(o.rentre, (mx - lw(D.HS)) * 100); }   // (l'ourlet qui rentre sous la hanche : la cloche vue de dos)
        o.bas = Math.max(o.bas, new V().fromBufferAttribute(P, D.HS * R1 + Math.round(D.RS * 0.2)).distanceTo(hem0));
        // les cuisses dans le repère de la jupe : chaque sommet sous la taille doit rester hors du fût de la cuisse habillée
        const inv = new THREE.Matrix4().copy(sk.m.matrixWorld).invert();
        for (const sd of ['l', 'r']) { const th = A.by['thigh_' + sd], ca = A.by['calf_' + sd], RR = D.thR && D.thR[sd]; if (!th || !ca || !RR) continue; const a = new V().setFromMatrixPosition(th.matrixWorld).applyMatrix4(inv), ab = new V().setFromMatrixPosition(ca.matrixWorld).applyMatrix4(inv).sub(a), L2 = ab.lengthSq(), rf = D.thRef[sd], ax = ab.clone().normalize(), e1 = new V(rf[0], rf[1], rf[2]).transformDirection(th.matrixWorld).transformDirection(inv); e1.addScaledVector(ax, -e1.dot(ax)).normalize(); const e2 = new V().crossVectors(ax, e1);
          for (let i = R1; i < P.count; i++) { const q = new V().fromBufferAttribute(P, i).sub(a), t = Math.max(0, Math.min(1, q.dot(ab) / L2)), pp = q.addScaledVector(ab, -t), d = pp.length(), rr = humanThighRad(RR, t, pp.dot(e1), pp.dot(e2));   // (le galbe de la cuisse dans cette direction)
           
            if (d < rr - 0.002) { o.dedans++; o.pire = Math.max(o.pire, rr - d); } } }
        if (f % 9 === 0) for (const [az, nm] of [[Math.PI / 2, 'côté'], [Math.PI, 'dos'], [0.3, 'face']]) { cam.position.set(Math.sin(az) * 3.2, 1.1, Math.cos(az) * 3.2); cam.lookAt(0, 0.95, 0); R.render(st, cam); o.images.push(R.domElement.toDataURL('image/png')); } } }
    // les coutures peintes : combien de triangles sont coupés sur la vraie ligne (au lieu de prendre la couleur de la majorité de leurs sommets)
    const csc = HUMAN.csc, I = HUMAN.sm.geometry.index, nT = I.count / 3, am = j => { let bb = 0; for (let k = 1; k < 8; k++) if (csc[j + k] > csc[j + bb]) bb = k; return bb; }; let mix = 0;
    for (let t = 0; t < nT; t++) { const a = I.getX(t * 3), b2 = I.getX(t * 3 + 1), c = I.getX(t * 3 + 2); if (am(a * 8) !== am(b2 * 8) || am(b2 * 8) !== am(c * 8)) mix++; } o.coupes = mix;
    o.taille = +(o.taille * 100).toFixed(2); o.bas = +(o.bas * 100).toFixed(1); o.pire = +(o.pire * 100).toFixed(2); o.rentre = +o.rentre.toFixed(2); return o; });
  const imgs = r.images; delete r.images; console.log(JSON.stringify(r));
  if (r.pieces !== 1) ko.push('la jupe n\'est pas d\'une seule pièce (' + r.pieces + ')');
  if (!(r.taille < 0.2)) ko.push('la taille bouge (' + r.taille + ' cm) : la jupe se découd du corps');
  if (!(r.bas > 2)) ko.push('le bas de la jupe ne suit pas les jambes (' + r.bas + ' cm)');
  if (!(r.evase < 1.2)) ko.push('la jupe s\'évase trop des hanches à l\'ourlet (×' + r.evase + ')');
  if (!(r.rentre < 1)) ko.push('l\'ourlet rentre sous la hanche de ' + r.rentre + ' cm : la jupe fait la cloche vue de dos');
  if (r.dedans > 0) ko.push(r.dedans + ' sommets de la jupe dans la cuisse (jusqu\'à ' + r.pire + ' cm)');
  if (!(r.coupes > 100)) ko.push('peu de triangles coupés sur les coutures (' + r.coupes + ')');
  // la planche
  const html = '<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(12,240px)">' + imgs.map(d => '<img src="' + d + '">').join('') + '</body>';
  const q = await b.newPage({ viewport: { width: 240 * 12, height: 320 * Math.ceil(imgs.length / 12) } }); await q.setContent(html); await q.screenshot({ path: path.join(OUT, 'redingote.png') });
  console.log('erreurs', JSON.stringify(errs.slice(0, 3))); if (errs.length) ko.push('erreurs de page');
  console.log(ko.length ? 'KO : ' + ko.join(' ; ') : 'OK'); await b.close(); process.exit(ko.length ? 1 : 0); })();
