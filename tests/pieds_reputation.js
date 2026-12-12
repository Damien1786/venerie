// (v9.68) Les lectures du pied comptent dans la réputation : le rapport du bois (jugé au lancer, quand on voit l'animal) et les voies jugées
// à la loupe en chasse (« est-ce la voie de votre animal ? »). Carrière à l'expert : rapport juste (+1), deux voies justes au change et une fausse
// (+0,5) → +1,5 au bilan ; le récit les compte ; le barème est vérifié à part. Usage : node tests/pieds_reputation.js [dossier] ; images : pieds_bilan.png, pieds_loupe.png
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'pieds_reputation'); fs.mkdirSync(OUT, { recursive: true });
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const errs = [], ko = [], ok = (c, m) => { if (!c) ko.push(m); };
  const p = await b.newPage({ viewport: { width: 1100, height: 760 } }); p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  await p.evaluate(() => { localStorage.removeItem('venerie-carriere-v1'); CAREER.data = null; openCareer(); CAREER.ui0 = { mode: 'UNIQUE', voie: 'LIEVRE', level: 'EXPERT' }; careerCreateScreen(); carCreate(); });
  await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => carStart())]);
  await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  await p.waitForFunction(() => document.getElementById('map-preview') || (window.state && state.gameStarted), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; if (!state.gameStarted) startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
  const r = await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30); state.hasLaunched = true;
    const out = { niveau: selectedLevel };
    // le rapport du bois, jugé au lancer
    state.boisReport = { who: 'vous', right: true, conf: 80, name: 'un vieux lièvre' }; boisReveal(); out.rap = state.piedRap;
    // la loupe en chasse : deux voies de lièvre (le change), puis une seule voie qui n'est pas la sienne
    const F2 = [{ main: false, sp: selectedAnimal, log: [{}], i: 0 }, { main: true, sp: selectedAnimal, log: [{}], i: 0 }], F1 = [{ main: false, sp: selectedAnimal, log: [{}], i: 0 }];
    const ask = (F, a) => { state.loupe = { hunt: true, F, desc: '<div>pied</div>' }; document.getElementById('loupe-form').innerHTML = piedQuizHtml(F); document.getElementById('loupe').style.display = 'block'; const html = document.getElementById('loupe-form').innerHTML; piedJuge(a); const res = document.getElementById('loupe-desc').innerHTML; closeLoupe(); state.isPaused = true; return { html, res }; };
    out.q1 = ask(F2, 1); out.q2 = ask(F2, 1); out.q3 = ask(F1, 0);
    out.again = (() => { state.loupe = { hunt: true, F: F2 }; piedJuge(1); const n = state.piedJug.n; state.loupe.done = true; piedJuge(1); return state.piedJug.n === n; })();   // une loupe ne se juge qu'une fois
    state.piedJug.n--; state.piedJug.ok--; state.piedJug.pts -= 2; state.piedJug.change--;   // (on retire ce jugement de contrôle)
    out.jug = state.piedJug; out.d = piedLectureRep(state.piedJug, state.piedRap).d;
    // le barème
    const B = (J, R) => piedLectureRep(J, R).d;
    out.bareme = { rien: B(null, null), rapJuste: B(null, { right: true, conf: 50 }), rapFauxSur: B(null, { right: false, conf: 80 }), rapFauxDoute: B(null, { right: false, conf: 40 }),
      deux: B({ n: 2, ok: 2, faux: 0, pts: 2 }), trois: B({ n: 3, ok: 3, faux: 0, pts: 3 }), change3: B({ n: 3, ok: 3, faux: 0, pts: 6, change: 3 }), beaucoup: B({ n: 12, ok: 12, faux: 0, pts: 24 }),
      faux3: B({ n: 3, ok: 0, faux: 3, pts: 0 }), faux9: B({ n: 9, ok: 0, faux: 9, pts: 0 }), plafond: B({ n: 12, ok: 12, faux: 0, pts: 24 }, { right: true, conf: 90 }), pire: B({ n: 9, ok: 0, faux: 9, pts: 0 }, { right: false, conf: 90 }) };
    return out; });
  ok(r.niveau === 'EXPERT' && r.rap && r.rap.right && r.rap.conf === 80, 'rapport du bois non noté : ' + JSON.stringify(r.rap));
  ok(/Voie 1.*Voie 2.*Ni l/.test(r.q1.html) && /Oui, c’est lui.*Non, un autre/.test(r.q3.html), 'les boutons du jugement : ' + r.q1.html.slice(0, 200));
  ok(/Bien jugé — et c’était le change/.test(r.q1.res) && /Mal jugé : aucune de ces voies/.test(r.q3.res), 'la réponse après le jugement : ' + r.q1.res.slice(0, 120) + ' | ' + r.q3.res.slice(0, 120));
  ok(r.again, 'une loupe se jugeait deux fois');
  ok(r.jug.n === 3 && r.jug.ok === 2 && r.jug.faux === 1 && r.jug.change === 2 && r.d === 1.5, 'jugements comptés : ' + JSON.stringify(r.jug) + ' d=' + r.d);
  const E = { rien: 0, rapJuste: 1, rapFauxSur: -1, rapFauxDoute: -0.5, deux: 0, trois: 0.5, change3: 1, beaucoup: 1, faux3: -0.5, faux9: -1, plafond: 2, pire: -2 };
  for (const k in E) ok(r.bareme[k] === E[k], `barème ${k} : ${r.bareme[k]} au lieu de ${E[k]}`);
  // une loupe ouverte pour l'image : la question posée
  await p.evaluate(() => { const F2 = [{ main: false, sp: selectedAnimal, log: [{}], i: 0 }, { main: true, sp: selectedAnimal, log: [{}], i: 0 }]; state.loupe = { hunt: true, F: F2, desc: '' };
    document.getElementById('loupe-desc').innerHTML = '<div><b>Voie 1</b> — pied de <b>lièvre</b> · de ce matin · il allait vers le nord.</div><div><b>Voie 2</b> — pied de <b>lièvre</b> · toute fraîche · au galop.</div><div class="car-note">Deux voies se mêlent ici : à vous de reconnaître la vôtre, au pied et à la fraîcheur.</div>';
    document.getElementById('loupe-form').innerHTML = piedQuizHtml(F2); document.getElementById('loupe').style.display = 'block'; });
  await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, 'pieds_loupe.png') });
  await p.evaluate(() => { state.loupe = null; document.getElementById('loupe').style.display = 'none'; chron('lance', 'Lancé (test)', camera.position.x, camera.position.z); endGame(false, 'Manqué (test)'); }); await p.waitForTimeout(1500);
  const after = await p.evaluate(() => { const txt = document.getElementById('start-screen').innerText || '', all = document.body.innerText || '';
    return { ligne: (txt.split('\n').find(l => /Le pied :/.test(l)) || ''), recit: (all.split('\n').find(l => /Pied : votre rapport/.test(l)) || '') }; });
  ok(/Le pied : votre rapport était juste.*3 voies jugées en chasse, 2 justes \(dont 2 au change\), 1 fausse.*\+1,5 réputation/.test(after.ligne), 'bilan sans la ligne du pied : ' + after.ligne);
  ok(/Pied : votre rapport du bois était juste ; 3 voies jugées en chasse — 2 justes \(dont 2 au change\), 1 fausse/.test(after.recit), 'récit sans le pied : ' + after.recit);
  await p.evaluate(() => { const el = [...document.querySelectorAll('#start-screen div, #start-screen li, #start-screen p, #start-screen span')].filter(e => /Le pied :/.test(e.textContent) && e.children.length < 3).pop();
    if (el) { el.scrollIntoView({ block: 'center' }); el.style.outline = '2px solid #ffd24a'; } });
  await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, 'pieds_bilan.png') });
  console.log(JSON.stringify({ jug: r.jug, d: r.d, bareme: r.bareme, apres: after }, null, 1));
  await b.close();
  const all = ko.concat(errs.map(e => 'erreur : ' + e));
  if (all.length) { console.log('ÉCHECS :\n - ' + all.join('\n - ')); process.exit(1); }
  console.log('OK — les lectures du pied comptent dans la réputation');
})().catch(e => { console.error(e); process.exit(2); });
