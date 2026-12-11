// (v9.65) Le jeu confronté au dossier « Lapin, lièvre, renard, chevreuil et loup » : on vérifie
//  - les pieds selon l'âge : lièvre (postérieur 5,5-8 cm, le trois-quarts plus petit), lapin (sous 4,5 cm), renard (6 cm au plus), chevrillarde ;
//  - les noms : le trois-quarts, le chevrillard ;
//  - le cycle des bois du brocard selon la saison (durs, jetés, sous velours, frayés) et son effet au tableau (bois jetés : pas de trophée, honneurs du pied) ;
//  - un rendu de brocards dans les quatre états (brocards.png).
// Usage : node tests/dossier_especes.js [dossier de sortie] (SAISON=AUTOMNE|HIVER|FIN_HIVER|AUTOMNE_DEBUT)
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'dossier_especes'); fs.mkdirSync(OUT, { recursive: true });
const SAI = process.env.SAISON || 'HIVER';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(S => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor('CHEVREUIL'), seed: 12, snow: false, animal: 'CHEVREUIL', level: 'DEBUTANT', autostart: true, season: S })), SAI);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; window.NO_HALLALI_SCENE = true; startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
  const r = await p.evaluate(() => {
    const ko = [], ok = (c, m) => { if (!c) ko.push(m); }, out = {}, avg = (sp, age, extra) => { let t = 0, mx = 0, mn = 99; for (let i = 0; i < 300; i++) { const L = piedSpec(sp, Object.assign({ age }, extra || {})).L; t += L; mx = Math.max(mx, L); mn = Math.min(mn, L); } return [+(t / 300).toFixed(2), +mn.toFixed(2), +mx.toFixed(2)]; };
    out.pieds = { lievre: ['JEUNE', 'ADULTE', 'VIEUX'].map(a => avg('LIEVRE', a)), lapin: ['JEUNE', 'ADULTE', 'VIEUX'].map(a => avg('LAPIN', a)), renard: ['JEUNE', 'ADULTE', 'VIEUX'].map(a => avg('RENARD', a)),
      chevrette: [avg('CHEVREUIL', 'JEUNE', { cls: 'CHEVRETTE' }), avg('CHEVREUIL', 'ADULTE', { cls: 'CHEVRETTE' })] };
    const P = out.pieds;
    ok(P.lievre[0][0] < P.lievre[1][0] && P.lievre[1][0] < P.lievre[2][0] && P.lievre.every(v => v[1] >= 5.5 && v[2] <= 8), 'lièvre : postérieur hors 5,5-8 cm ou pas selon l\'âge ' + JSON.stringify(P.lievre));
    ok(P.lapin.every(v => v[2] <= 4.5 && v[1] >= 3.3) && P.lapin[0][0] < P.lapin[2][0], 'lapin : hors 3,5-4,5 cm ' + JSON.stringify(P.lapin));
    ok(P.renard.every(v => v[2] <= 6) && P.renard[0][0] < P.renard[1][0], 'renard : plus de 6 cm, ou renardeau pas plus petit ' + JSON.stringify(P.renard));
    ok(P.chevrette[0][0] < P.chevrette[1][0] && P.chevrette[0][1] >= 3.5, 'chevrillarde : pied pas plus petit ' + JSON.stringify(P.chevrette));
    ok(/Un pied seul ne se distingue pas sûrement/.test(PIED_GUIDE.LOUP) && /chacal doré/.test(PIED_GUIDE.RENARD) && /5,5 à 8 cm/.test(PIED_GUIDE.LIEVRE), 'guide des pieds non mis à jour');
    // les noms
    const names = new Set(); for (let i = 0; i < 400; i++) names.add(makeProfile('LIEVRE', false).name);
    out.nomsLievre = [...names]; ok([...names].some(n => /trois-quarts/.test(n)), 'pas de trois-quarts chez le lièvre');
    // le cycle des bois du brocard
    const tab = {}; for (const sk of ['AUTOMNE_DEBUT', 'AUTOMNE', 'HIVER', 'FIN_HIVER']) tab[sk] = [0, 1, 2].map(bt => [0.1, 0.5, 0.9].map(u => { const R = roePhase(bt, sk, u, 'ADULTE'); return R.ph + (R.ph === 'VELOURS' ? ' ' + R.f.toFixed(2) : ''); }).join(' / '));
    out.boisBrocard = tab;
    ok(tab.AUTOMNE_DEBUT.every(l => !/JETE|VELOURS/.test(l)), 'début d\'automne : bois pas durs');
    ok(/JETE/.test(tab.AUTOMNE[2]) && !/JETE|VELOURS/.test(tab.AUTOMNE[0]), 'automne : les adultes ne jettent pas, ou le jeune jette trop tôt');
    ok(/VELOURS/.test(tab.HIVER[2]) && !/DUR/.test(tab.HIVER.join()), 'hiver : pas de velours');
    ok(roePhase(2, 'FIN_HIVER', 0.9, 'VIEUX').ph === 'FRAYE' && roePhase(1, 'FIN_HIVER', 0.5, 'ADULTE').ph === 'VELOURS', 'fin d\'hiver : le vieux brocard ne fraye pas le premier');
    ok(roePhase(-1, 'HIVER', 0.5) === null, 'une chevrette avec des bois');
    // le profil porte sa phase, le tableau en tient compte
    let pb = null; for (let i = 0; i < 300 && !pb; i++) { const q = makeProfile('CHEVREUIL', true); if (q.look && q.look.tines >= 0) pb = q; }
    ok(pb && pb.look.roe && pb.look.roe.ph, 'le brocard n\'a pas l\'état de ses bois'); out.brocard = pb && { cls: pb.cls, roe: pb.look.roe };
    const mk = (roe, f) => trophyMeasure({ sp: 'CHEVREUIL', cls: 'BROC6', age: 'ADULTE', label: 'x', date: 'd', season: 's', roe, roeF: f });
    const dur = mk('DUR'), jet = mk('JETE'), vel = mk('VELOURS', 0.5); out.mesures = { dur, jet, vel };
    ok(dur.bois >= 19 && jet.bois === 0 && vel.velours && vel.bois < dur.bois, 'tableau : bois jetés ou sous velours mal mesurés');
    ok(/bois jetés/.test(trophyMeasureTxt({ sp: 'CHEVREUIL', cls: 'BROC6', age: 'ADULTE', label: 'y', date: 'd', season: 's', roe: 'JETE' })), 'tableau : « bois jetés » absent');
    // les quatre états, en 3D
    const base = CLASSES.CHEVREUIL.find(c => c.key === 'BROC6').look, etats = [['DUR', 1], ['JETE', 0], ['VELOURS', 0.45], ['VELOURS', 0.9], ['FRAYE', 1]];
    const scn = new THREE.Scene(); scn.background = new THREE.Color(0xd8dcd4); scn.add(new THREE.HemisphereLight(0xffffff, 0x556644, 0.9)); const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(2, 4, 3); scn.add(dl);
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(1000, 300); R.outputEncoding = renderer.outputEncoding; R.toneMapping = renderer.toneMapping; R.toneMappingExposure = 1; R.setScissorTest(true);
    const noms = ['durs (sept.-oct.)', 'jetés (nov.)', 'velours (hiver)', 'velours (fin d\'hiver)', 'frayés (vieux, mars)'];
    etats.forEach(([ph, f], i) => { const g = new THREE.Group(); buildAnimal(g, 'CHEVREUIL', Object.assign({}, base, { roe: { ph, f } })); g.position.set(i * 5, 0, 0); g.rotation.y = Math.PI / 2; scn.add(g); g.updateMatrixWorld(true);
      let n = 0; g.traverse(o => { if (o.isMesh) n++; }); ok(n > 3, ph + ' : modèle vide');
      const bb = new THREE.Box3().setFromObject(g), T = new THREE.Vector3(bb.max.x - 0.2, bb.max.y - 0.14, g.position.z), cam = new THREE.PerspectiveCamera(30, 200 / 300, 0.02, 20);
      cam.position.set(T.x + 0.2, T.y + 0.06, T.z + 1.1); cam.lookAt(T); R.setViewport(i * 200, 0, 200, 300); R.setScissor(i * 200, 0, 200, 300); R.render(scn, cam); });
    const c2 = document.createElement('canvas'); c2.width = 1000; c2.height = 330; const x = c2.getContext('2d'); x.fillStyle = '#d8dcd4'; x.fillRect(0, 0, 1000, 330); x.drawImage(R.domElement, 0, 0);
    x.fillStyle = '#222'; x.font = '14px sans-serif'; x.textAlign = 'center'; noms.forEach((t, i) => x.fillText(t, i * 200 + 100, 320)); x.strokeStyle = '#999'; for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(i * 200, 0); x.lineTo(i * 200, 300); x.stroke(); }
    return { ko, out, img: c2.toDataURL('image/png') }; });
  fs.writeFileSync(path.join(OUT, 'brocards.png'), Buffer.from(r.img.split(',')[1], 'base64'));
  console.log(JSON.stringify(r.out, null, 1));
  if (errs.length) r.ko.push('erreurs de page : ' + errs.slice(0, 3).join(' | '));
  console.log(r.ko.length ? 'ÉCHEC :\n - ' + r.ko.join('\n - ') : 'OK — conforme au dossier', '\nbrocards :', path.join(OUT, 'brocards.png'));
  await b.close(); process.exit(r.ko.length ? 1 : 0); })();
