// (v9.67) Les lectures d'indices comptent dans la réputation de la carrière : une carrière à l'expert, une chasse où l'on lit juste
// trois indices et où l'on se trompe d'animal sur un quatrième ; au bilan, la ligne « Vos lectures des indices » et +0,5 réputation ;
// le récit de la chasse les compte. Usage : node tests/lectures_reputation.js [dossier de sortie] ; images : lectures_bilan.png, lectures_recit.png
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/';
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'lectures_reputation'); fs.mkdirSync(OUT, { recursive: true });
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const errs = [], ko = [], ok = (c, m) => { if (!c) ko.push(m); };
  const p = await b.newPage({ viewport: { width: 1100, height: 760 } }); p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  await p.evaluate(() => { localStorage.removeItem('venerie-carriere-v1'); CAREER.data = null; openCareer(); CAREER.ui0 = { mode: 'UNIQUE', voie: 'LIEVRE', level: 'EXPERT' }; careerCreateScreen(); carCreate(); });
  await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => carStart())]);
  await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  await p.waitForFunction(() => document.getElementById('map-preview') || (window.state && state.gameStarted), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; if (!state.gameStarted) startGame(); }); await p.waitForFunction(() => typeof state !== 'undefined' && state.gameStarted, null, { timeout: 600000 });
  const r = await p.evaluate(() => { state.isPaused = true; for (let i = 0; i < 30; i++) simStep(1 / 30); state.onFoot = true;
    const out = { niveau: selectedLevel, trad: isTrad() }, c = camera.position;
    const kinds = ['CERF', 'FROT_CHEV', 'ECORCAGE', 'BOUTIS'];
    kinds.forEach((k, n) => { const sp = IND_SP[k] || k, s = { id: 'R' + k, x: c.x + 1, z: c.z + 0.5, kind: k, sp, typ: k === 'ECORCAGE' ? 'H' : undefined, who: k === 'CERF' ? 'CERF' : null, t0: state.elapsed - 3600 * 20, terr: 'FUTAIE', ang: 0.4, h: 0.6, dyn: true };
      IND.dyn.push(s); state.loupe = null; indLoupe(); IND.dyn.pop(); const V = indVerdict(s);
      indJuge('sp', n < 3 ? V.sp : 'LAPIN'); indJuge('age', V.age); closeLoupe(); state.isPaused = true; });
    out.jug = state.indJug; out.rep0 = CAREER.data.rep; out.dPrevu = indLectureRep(state.indJug).d;
    return out; });
  ok(r.niveau === 'EXPERT' && r.jug && r.jug.ok === 3 && r.jug.faux === 1 && r.dPrevu === 0.5, 'lectures en carrière : ' + JSON.stringify(r));
  await p.evaluate(() => { state.hasLaunched = true; chron('lance', 'Lancé (test)', camera.position.x, camera.position.z); endGame(false, 'Manqué (test)'); }); await p.waitForTimeout(1500);
  const after = await p.evaluate(() => { const txt = document.getElementById('start-screen').innerText || '', all = document.body.innerText || '';
    return { ligne: (txt.split('\n').find(l => /lectures des indices/.test(l)) || ''), recit: (all.split('\n').find(l => /Indices : \d+ lecture/.test(l)) || ''), rep: CAREER.data.rep }; });
  ok(/Vos lectures des indices \(3 justes, 1 sur le mauvais animal\).*\+0,5 réputation/.test(after.ligne), 'bilan sans la ligne des lectures : ' + after.ligne);
  ok(/Indices : 4 lectures — 3 justes, 1 sur le mauvais animal/.test(after.recit), 'récit de la chasse sans les lectures : ' + after.recit);
  // les images : le bilan (la ligne des lectures) et le jugement du maître d'équipage
  for (const [re, nom] of [[/lectures des indices/, 'lectures_bilan.png'], [/Indices : \d+ lecture/, 'lectures_recit.png']]) {
    await p.evaluate(src => { const re = new RegExp(src); const el = [...document.querySelectorAll('#start-screen div, #start-screen li, #start-screen p, #start-screen span')].filter(e => re.test(e.textContent) && e.children.length < 3).pop();
      if (el) { el.scrollIntoView({ block: 'center' }); el.style.outline = '2px solid #ffd24a'; } }, re.source);
    await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, nom) }); }
  console.log(JSON.stringify({ avant: r, apres: after }, null, 1));
  await b.close();
  const all = ko.concat(errs.map(e => 'erreur : ' + e));
  if (all.length) { console.log('ÉCHECS :\n - ' + all.join('\n - ')); process.exit(1); }
  console.log('OK — les lectures comptent dans la réputation');
})().catch(e => { console.error(e); process.exit(2); });
