// (v10.39) Le mode Bambino : une chasse entière par animal, sans aucun appui puis en tapant n'importe où ; il ne perd jamais, il dure une à deux minutes (v10.45 : chasses courtes, ruses tirées au sort, plus d'avance),
// il se rejoue sans recharger, et la chasse normale repart ensuite. node tests/bambino.js [ANIMAL,ANIMAL…]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const CAP = path.join(__dirname, '..', 'captures'); fs.mkdirSync(CAP, { recursive: true });
const LISTE = (process.argv[2] || 'LIEVRE,SANGLIER').split(','), FICHIER = process.env.FILE || path.join(__dirname, '..', 'simulateur_venerie_pro.html');
const series = []; let ko = 0; const chk = (n, ok, d) => { console.log((ok ? '  ok   ' : '  ÉCHEC ') + n + (d ? ' — ' + d : '')); if (!ok) ko++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 640, height: 400 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto('file://' + FICHIER, { timeout: 240000 }); await p.waitForFunction(() => window.BB && window.MODELS_OK, null, { timeout: 120000 });
  await p.click('#bambino-btn'); await p.waitForFunction(() => BB.st === 'CHOIX', null, { timeout: 120000 });
  chk('cinq images d’animaux', await p.evaluate(() => [...document.querySelectorAll('.bb-c img')].filter(i => i.src.length > 5000).length === 5));
  await p.fill('#bb-chien', 'Rex');
  for (let q = 0; q < LISTE.length; q++) { const K = LISTE[q], tape = q % 2 === 1; await p.waitForTimeout(1000);
    if (tape) { await p.evaluate(k => { BB.sel = BB_AN.indexOf(k); BB.selT = 0; if (document.activeElement) document.activeElement.blur(); }, K); await p.keyboard.press('KeyG'); } else await p.click(`.bb-c[data-k=${K}]`);
    await p.waitForFunction(() => BB.st === 'QUETE', null, { timeout: 200000 });
    const r = await p.evaluate(async ap => {
      const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; const o = { ev: BB.ev.length, n: pack.length, nom: pack[0].bbNom, key: BB.key, tr: BB.P.filter(q => !obsFree(q[0], q[1], 0.6)).length, eau: BB.P.filter(q => getTerrainData(q[0], q[1]).water === 2).length, rail: BB.P.filter(q => getTerrainData(q[0], q[1]) === T_.VOIE_FERREE).length * 2, saut: 0, vu: 0, nb: 0, sol: 0, trou: 0, muet: 0, av: 0, nav: 0, recul: 0, suite: BB.suite.join(' '), st: {} }; let der = 0, u = 0;
      while (BB.st !== 'CHOIX' && u++ < 14000) { if (ap && Math.random() < 0.06) { BB.pT = 0; bbPress(Math.random() * 600, Math.random() * 380); } bbFrame(1 / 30); if (u % 12 === 0) streamWorld(false);
        if (BB.st === 'FONDU') await new Promise(f => setTimeout(f, 20)); if (u % 400 === 0) await new Promise(f => setTimeout(f, 0)); o.st[BB.st] = 1; if (BB.wasJ) o.saut++; if (BB.btn) der = BB.t; else o.trou = Math.max(o.trou, BB.t - der);
        if (BB.st === 'CHASSE') { o.av += BB.sA - Math.max(...BB.dogs.map(d => d.s)); o.nav++; o.pres = Math.min(o.pres ?? 99, animalGroup.position.distanceTo(BB.dogs[0].h.mesh.position)); } if (['CHASSE', 'CACHE', 'DOUBLE', 'TETE', 'FORCE', 'FERME'].includes(BB.st)) { const a = animalGroup.position, c = camera.position, v = new THREE.Vector3(a.x, a.y + 0.4, a.z).project(camera); if (!BB.shot || BB.shot === 'A' || BB.shot === 'L' || BB.shot === 'F' || BB.shot === 'C' || BB.shot === 'P' || BB.shot === 'X' || BB.shot === 'W') { o.nb++; if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) o.vu++; } if (c.y < groundHeight(c.x, c.z) + 0.2) o.sol++; } }
      o.t = BB.t; o.fin = BB.st; o.etoiles = BB.stars; o.m = bbData().n[BB.key] || 0; window.requestAnimationFrame = raf; raf(animate); return o; }, tape);
    console.log(K + (tape ? ' (en tapant partout)' : ' (sans rien toucher)')); chk('la chasse va jusqu’aux étoiles', r.fin === 'CHOIX' && r.key === K && r.st.HAL && (r.st.PRIS || r.st.FERME), Object.keys(r.st).join(' '));
    chk('une à deux minutes', r.t > 50 && r.t < 120, r.t.toFixed(0) + ' s'); chk('jamais plus de 12 s sans gros bouton', r.trou < 12, r.trou.toFixed(1) + ' s'); chk('dix chiens, le sien en tête', r.n === 10 && r.nom === 'Rex');
    chk('parcours libre (troncs, eau profonde)', r.tr === 0 && r.eau === 0, r.tr + ' / ' + r.eau); chk('ne suit pas la voie ferrée', r.rail < 40, r.rail + ' m'); chk('animal dans l’image (plans où on le montre)', r.vu / r.nb > 0.93, (100 * r.vu / r.nb).toFixed(0) + ' %'); chk('caméra au-dessus du sol', r.sol === 0, r.sol); chk('le cheval saute', r.saut > 20); chk('l’animal a de l’avance', r.av / r.nav > (['LIEVRE', 'RENARD'].includes(K) ? 9 : 12), (r.av / r.nav).toFixed(1) + ' m en moyenne'); console.log('         ' + r.suite); series.push(r.suite); chk('médaille gardée', r.m === 1); if (tape) chk('des étoiles gagnées', r.etoiles >= r.ev, r.etoiles + '/' + r.ev);
    await p.waitForTimeout(400); await p.screenshot({ path: path.join(CAP, 'bambino_' + K + '.png') }); }
  const tir = await p.evaluate(() => { const o = {}; for (const k of BB_AN) { const L = []; for (let i = 0; i < 40; i++) L.push(bbSuite(k)); const ru = L.map(a => [a[1], a[3], a[5]]); o[k] = { diff: new Set(ru.map(String)).size, rep: ru.filter((r, i) => i && r[0] === ru[i - 1][0]).length, dbl: ru.filter(r => new Set(r).size < 3).length }; } return o; });
  chk('les ruses changent d’une chasse à l’autre', Object.values(tir).every(o => o.diff >= 10 && !o.rep && !o.dbl), Object.entries(tir).map(([k, o]) => k + ' ' + o.diff).join(', '));
  // un appui court sur Échap ne fait pas sortir ; tenu, si
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); chk('Échap bref : on reste', await p.evaluate(() => BB.on)); await p.keyboard.down('Escape'); await p.waitForFunction(() => !BB.on, null, { timeout: 15000 }).catch(() => {}); await p.keyboard.up('Escape');
  chk('Échap tenu : retour à l’accueil', await p.evaluate(() => !BB.on && !state.gameStarted && getComputedStyle(document.getElementById('start-screen')).display !== 'none' && !!document.getElementById('bambino-btn')));
  // la chasse normale repart, avec sa meute et son affichage
  await p.evaluate(() => { selectedAnimal = 'LIEVRE'; selectedLevel = 'DEBUTANT'; startGameRun(); }); const ok = await p.waitForFunction(() => state.gameStarted && pack.length > 0, null, { timeout: 150000 }).then(() => 1, () => 0); await p.waitForTimeout(1500);
  const f = await p.evaluate(() => ({ n: pack.length, vig: POST.mComp ? POST.mComp.uniforms.uExp.value : 1, bb: document.body.classList.contains('bb'), fov: camera.fov, t: state.elapsed })); chk('la chasse normale repart ensuite', ok && !f.bb && f.vig === 1 && f.t > 0, JSON.stringify(f));
  chk('aucune erreur', !errs.length, [...new Set(errs)].slice(0, 3).join(' | ')); await b.close(); console.log(ko ? ko + ' ÉCHEC(S)' : 'tout est bon'); process.exit(ko ? 1 : 0); })();
