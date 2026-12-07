// L'écran « Ma meute » (v9.41) : sur une meute FICTIVE —
//  1. une meute déjà enregistrée avec « menteur » coché à tort : retiré une fois au chargement, l'emploi unique devient une liste ;
//  2. un import dont les notes libres disent « comportement », « rapidement », « seulement » : plus de « menteur » ;
//     un défaut écrit dans la colonne des défauts reste ; plusieurs emplois lus d'un coup (« chien de tête, rapprocheur ») ;
//     une photo de galerie à légende vide mais « caption: Face » est bien la face ;
//  3. plusieurs emplois cochés à la main ; les petites vues G / D / F sous la photo ; la visionneuse ; l'explication de la note « Eau ».
// Usage : node tests/meute_ecran.js ; captures : captures/meute_ecran_*.png
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), os = require('os');
const JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html', CAPT = path.resolve(__dirname, '..', 'captures') + '/', TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'meute-'));
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = []; let ok = true;
  const chk = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) ok = false; };
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(JEU, { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  await p.evaluate(() => { mrClearAll(); MR.dogs = [{ id: 'a1', name: 'Ancien1', j: {}, def: ['MENTEUR', 'BABILLARD'], role: 'TETE', pick: true }, { id: 'a2', name: 'Ancien2', j: {}, def: ['MENTEUR'], role: '', pick: true }]; MR.fix = {}; mrSave(); });
  await p.waitForFunction(() => new Promise(r => { const q = mrDB.transaction('m', 'readonly').objectStore('m').get('data'); q.onsuccess = () => r(!!(q.result && q.result.dogs && q.result.dogs.length === 2)); q.onerror = () => r(false); }), null, { timeout: 20000 });   // bien écrite avant de recharger
  await p.waitForTimeout(300); await p.reload({ timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  await p.waitForFunction(() => MR.dogs.length === 2, null, { timeout: 20000 });
  const A = await p.evaluate(() => MR.dogs.map(d => ({ n: d.name, def: d.def, roles: mrRolesOf(d) })));
  chk(A.every(d => !d.def.includes('MENTEUR')), '« menteur » retiré de la meute enregistrée : ' + JSON.stringify(A));
  chk(A[0].def.includes('BABILLARD') && A[0].roles.join() === 'TETE', 'les autres défauts et l\'emploi sont gardés');
  const J = await p.evaluate(() => { const img = c => { const cv = document.createElement('canvas'); cv.width = 320; cv.height = 220; const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 320, 220); return cv.toDataURL('image/jpeg', 0.8); };
    return JSON.stringify({ chenil: { chiens: [
      { id: 1, nom: 'Fictif1', sexe: 'Mâle', naissance: '2022-03-01', notes: 'bon comportement, chasse rapidement, suit seulement la meute', role: 'chien de tête, rapprocheur', photo: img('#a33'), photos: [{ data: img('#3a3'), label: 'Profil gauche' }, { data: img('#33a'), label: 'Profil droit' }, { data: img('#aa3'), label: '', caption: 'Face' }] },
      { id: 2, nom: 'Fictif2', sexe: 'Femelle', naissance: '2022-03-01', defauts: 'menteur', notes: 'prend volontiers le change', photo: img('#555') } ] } }); });
  fs.writeFileSync(TMP + '/imp.json', J);
  await p.evaluate(() => openMeute()); await p.waitForTimeout(300); const inp = await p.$$('#meute-lib input[type=file]');
  await inp[0].setInputFiles(TMP + '/imp.json'); await p.waitForFunction(() => MR.dogs.length >= 4, null, { timeout: 20000 }); await p.waitForTimeout(1500);
  const I = await p.evaluate(() => Object.fromEntries(MR.dogs.map(d => [d.name, { def: d.def, roles: mrRolesOf(d), vues: Object.keys(MRPV[d.id] || {}).sort().join('') }])));
  chk(!I.Fictif1.def.length, 'notes « comportement, rapidement, seulement » : aucun défaut (' + I.Fictif1.def + ')');
  chk(I.Fictif2.def.includes('MENTEUR') && I.Fictif2.def.includes('CHANGE'), 'défaut écrit « menteur » gardé, « prend volontiers le change » lu dans les notes');
  chk(I.Fictif1.roles.join() === 'TETE,RAPP', 'deux emplois lus d\'un coup : ' + I.Fictif1.roles);
  chk(I.Fictif1.vues === 'DFG', 'les trois vues, la face par sa « caption » : ' + I.Fictif1.vues);
  await p.evaluate(() => { const d = MR.dogs.find(x => x.name === 'Fictif2'); for (const r of ['REQ', 'MEUTE', 'CHANGE_SUR', 'MEUTE']) mrSet(d.id, 'role', r); renderMeute(); });
  const R2 = await p.evaluate(() => mrRolesOf(MR.dogs.find(x => x.name === 'Fictif2')));
  chk(R2.join() === 'REQ,CHANGE_SUR', 'plusieurs emplois cochés à la main (et décochés) : ' + R2);
  chk(await p.evaluate(() => document.querySelectorAll('.mr-pv').length) === 3, 'les vues G / D / F sous la photo');
  const tip = await p.evaluate(() => [...document.querySelectorAll('.mr-tab th')].find(t => t.textContent === 'Eau').title); chk(/nage/.test(tip), 'la note « Eau » expliquée : ' + tip);
  await p.evaluate(() => document.querySelector('.mr-tab').scrollIntoView()); await p.waitForTimeout(300); await p.screenshot({ path: CAPT + 'meute_ecran_tableau.png' });
  await p.evaluate(() => mrShowPhotos(MR.dogs.find(x => x.name === 'Fictif1').id)); await p.waitForTimeout(400);
  chk(await p.evaluate(() => document.querySelectorAll('#mr-photos figure').length) === 4, 'la visionneuse : photo principale, profil gauche, profil droit, face');
  await p.screenshot({ path: CAPT + 'meute_ecran_photos.png' });
  await p.evaluate(() => mrClearAll()); fs.rmSync(TMP, { recursive: true, force: true });
  chk(!errs.length, 'pas d\'erreur JS ' + errs.slice(0, 3).join(' | '));
  console.log(ok ? 'TOUT BON' : 'ÉCHEC'); await b.close(); process.exit(ok ? 0 : 1); })();
