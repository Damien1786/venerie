// La liste du jour (15 à 30 chiens) en chasse libre et en carrière ; import d'une sauvegarde brute du carnet (meute FICTIVE générée ici) :
// photos rangées dans « photos » avant « photo », chiens morts / cédés / extérieurs / retraités écartés, parents donnés par identifiant ;
// ma meute dans une carrière ordinaire déjà fondée ; bouton « 🏠 Accueil » dans la carrière.
// Usage : node tests/liste_jour.js ; captures : captures/liste_*.png
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/', TMP = require('os').tmpdir() + '/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  // une sauvegarde de carnet fictive : 40 fiches, 8 qui ne sont plus dans la meute
  const backup = await p.evaluate(() => {
    const ph = (h) => { const c = document.createElement('canvas'); c.width = 120; c.height = 90; const g = c.getContext('2d'); g.fillStyle = '#eee'; g.fillRect(0, 0, 120, 90); g.fillStyle = `hsl(${h},60%,35%)`; g.beginPath(); g.ellipse(60, 45, 40, 22, 0, 0, 7); g.fill(); return c.toDataURL('image/jpeg', 0.8); };
    const N = ['Alerte', 'Bandit', 'Cadence', 'Diamant', 'Églantine', 'Faraud', 'Gamine', 'Hardi', 'Ivoire', 'Jasmin', 'Kalif', 'Lutine', 'Majesté', 'Nectar', 'Orage', 'Pirate', 'Quartz', 'Rafale', 'Saphir', 'Tonnerre', 'Ultime', 'Vaillant', 'Wapiti', 'Xérès', 'Yole', 'Zéphyr', 'Arpège', 'Bijou', 'Clairon', 'Dragon', 'Écho', 'Fauvette', 'Galop', 'Hermine', 'Iroise', 'Jovial', 'Kermesse', 'Lyre', 'Mistral', 'Nomade'];
    const dogs = N.map((n, i) => ({ id: 'id' + i, name: n, sex: i % 2 ? 'F' : 'M', birth_date: `${2016 + (i % 9)}-0${1 + (i % 9)}-15`, color: ['blanc et noir', 'tricolore, grandes taches', 'bleu moucheté', 'blanc et noir, peu marqué'][i % 4],
      photos: i % 3 ? [{ id: 'x' + i, data: ph(i * 9), label: 'Profil' }] : [], photo: i % 3 === 0 ? ph(i * 9) : null, father_id: i > 4 ? 'id' + (i % 5) : '', mother_id: i > 4 ? 'id' + (1 + (i % 4)) : '',
      is_active: true, meute_status: 'chasse', owner_name: 'Personne Fictive', origin_breeder: 'Personne Fictive', qualities: i % 4 === 0 ? ['nez', 'voie_froide'] : i % 4 === 1 ? ['sagace'] : [] }));
    dogs[32].death_date = '2025-01-01'; dogs[33].exit_date = '2025-02-02'; dogs[34].is_external_ancestor = true; dogs[34].is_active = false; dogs[35].meute_status = 'retraite';
    dogs[36].meute_status = 'inactif'; dogs[29].birth_date = new Date(Date.now() - 150 * 864e5).toISOString().slice(0, 10); dogs[37].is_active = false; dogs[38].name = 'V Chienne'; dogs[39].death_date = '2024-04-04';
    return JSON.stringify({ _meta: { app: 'carnet-de-chasse' }, seasons: [{ id: 's', name: '2026-2027' }], dogs, hunts: [] });
  });
  fs.writeFileSync(TMP + 'sauvegarde_carnet_fictive.json', backup);
  await p.evaluate(() => { mrClearAll(); MR.dogs.push({ id: 'cvieux', name: 'Ancienimport', j: {}, def: [], role: '', pick: true }); openMeute(); }); await p.waitForTimeout(300);
  const inp = await p.$$('#meute-lib input[type=file]'); await inp[0].setInputFiles(TMP + 'sauvegarde_carnet_fictive.json');
  await p.waitForFunction(() => MR.dogs.length > 0 && /✔/.test(document.getElementById('meute-msg').textContent), null, { timeout: 20000 }); await p.waitForTimeout(800);
  console.log('import :', await p.evaluate(() => document.getElementById('meute-msg').textContent));
  console.log(await p.evaluate(() => `${MR.dogs.length} chiens, ${Object.keys(MRP).length} photos ; écartés présents ? ${MR.dogs.filter(d => /^(Galop|Hermine|Iroise|Jovial|Kermesse|Lyre|V Chienne|Nomade)$/.test(d.name)).map(d => d.name).join(',') || 'aucun'} ; Kalif : ${(d => `${d.sire} × ${d.dam}, nez ${mrN5(d.j.nez)}`)(MR.dogs.find(d => d.name === 'Kalif'))} ; personne : ${JSON.stringify(MR.dogs).includes('Fictive') ? '⚠ OUI' : 'non'}`));
  // réimport d'une liste où Alerte est morte entre-temps : elle quitte ma meute
  const B2 = JSON.parse(backup); B2.dogs[0].death_date = '2026-12-01'; fs.writeFileSync(TMP + 'sauvegarde_carnet_fictive2.json', JSON.stringify(B2));
  await inp[0].setInputFiles(TMP + 'sauvegarde_carnet_fictive2.json'); await p.waitForFunction(() => /retiré/.test(document.getElementById('meute-msg').textContent), null, { timeout: 20000 });
  console.log('réimport :', await p.evaluate(() => document.getElementById('meute-msg').textContent), '| Alerte encore là ?', await p.evaluate(() => MR.dogs.some(d => d.name === 'Alerte')));
  // photos par fichiers : nom du chien n'importe où, HEIC refusée
  const jpg = Buffer.from((await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 40; c.height = 40; c.getContext('2d').fillRect(0, 0, 20, 20); return c.toDataURL('image/jpeg'); })).split(',')[1], 'base64');
  fs.writeFileSync(TMP + '2021 Bandit profil.jpg', jpg); fs.writeFileSync(TMP + 'Cadence2.jpg', jpg); fs.writeFileSync(TMP + 'Diamant.heic', jpg);
  await inp[1].setInputFiles([TMP + '2021 Bandit profil.jpg', TMP + 'Cadence2.jpg', TMP + 'Diamant.heic']); await p.waitForTimeout(600);
  console.log('photos fichiers :', await p.evaluate(() => document.getElementById('meute-msg').textContent));
  // --- chasse libre : liste de 25, dont 10 cochés à la main
  await p.evaluate(() => { closeMeute(); setPackChoice('MAMEUTE'); openListe('free'); listeN(0, 25); listeClear(); for (const d of MR.dogs.slice(0, 10)) listeToggle(d.id); });
  await p.waitForTimeout(400); await p.screenshot({ path: CAPT + 'liste_libre.png' });
  console.log('chiot :', await p.evaluate(() => { const d = MR.dogs.find(x => x.name === 'Dragon'); return `Dragon ${mrMonths(d)} mois, trop jeune ${mrTooYoung(d)}, dans un tirage de 30 : ${(() => { LISTE.n = 30; LISTE.ids = []; return mrFreeList().some(x => x.id === d.id); })()} ; ancien import encore là : ${MR.dogs.some(x => x.name === 'Ancienimport')}`; }));
  console.log('libre :', await p.evaluate(() => { const R = mrFreeRoster(), ids = new Set(R.map(d => d.mr)); return `${R.length} chiens découplés (liste ${LISTE.n}), les 10 cochés dedans : ${LISTE.ids.every(id => ids.has(id))} ; carte : ${document.getElementById('pack-card') ? document.getElementById('pack-card').innerText.slice(0, 90) : '?'}`; }));
  console.log('bornes :', await p.evaluate(() => { listeN(0, 50); const a = LISTE.n; listeN(0, 3); const c = LISTE.n; listeN(0, 25); return `${a} / ${c}`; }));
  console.log('liste pleine :', await p.evaluate(() => { listeN(0, 15); listeAuto(); const k = LISTE.ids.length; const extra = MR.dogs.find(d => !LISTE.ids.includes(d.id)); listeToggle(extra.id); return `${k} cochés, ajout refusé : ${!LISTE.ids.includes(extra.id)} — ${document.getElementById('lj-msg').textContent}`; }));
  await p.evaluate(() => closeListe());
  // --- carrière ordinaire déjà fondée, puis ma meute dedans depuis l'écran « Ma meute » (carrière pas ouverte)
  await p.evaluate(async () => { localStorage.removeItem('venerie-carriere-v1'); CAREER.data = null; openCareer(); await new Promise(r => setTimeout(r, 600)); CAREER.ui0 = { mode: 'UNIQUE', voie: 'LIEVRE', level: 'INTERMEDIAIRE', monte: 'PIED', eq: 'Rallye Fictif' }; careerCreateScreen(); carCreate(); });
  await p.waitForTimeout(500);
  console.log('carrière fondée :', await p.evaluate(() => `${CAREER.data.equipage}, ${CAREER.data.kennel.length} chiens inventés ; bouton accueil : ${!!document.getElementById('car-home')}`));
  await p.screenshot({ path: CAPT + 'liste_carriere_accueil_btn.png' });
  await p.evaluate(() => { document.getElementById('car-home').click(); }); await p.waitForTimeout(800); await p.screenshot({ path: CAPT + 'liste_apres_accueil.png' });
  console.log('après 🏠 Accueil :', await p.evaluate(() => `carrière ouverte ${CAREER.on}, écran d'accueil carrière ${document.getElementById('start-screen').classList.contains('career')}, écran d'accueil visible ${getComputedStyle(document.getElementById('start-screen')).display !== 'none'} : « ${document.getElementById('start-screen').innerText.slice(0, 60).replace(/\s+/g, ' ')} »`));
  await p.evaluate(() => { CAREER.data = null; openMeute(); }); await p.evaluate(() => mrApplyCareerBtn()); await p.waitForTimeout(800);
  console.log('ma meute → carrière :', await p.evaluate(() => `${document.getElementById('meute-msg').textContent} | chenil ${CAREER.data.kennel.length}, tous réels ${CAREER.data.kennel.every(d => d.mr)}`));
  await p.evaluate(() => { closeMeute(); careerSlotsScreen(); }); await p.waitForTimeout(800);
  await p.evaluate(() => slotResume(slotActive())); await p.waitForTimeout(800);
  console.log('carrière reprise :', await p.evaluate(() => `${CAREER.data.equipage} : chenil ${CAREER.data.kennel.length}, réels ${CAREER.data.kennel.filter(d => d.mr).length}`));
  // la liste en carrière : 22 chiens dont 8 cochés ; un chien au repos refusé
  console.log('liste carrière :', await p.evaluate(() => { const C = CAREER.data; openListe('car'); listeN(0, 22); listeClear(); const K = C.kennel.slice(0, 9); K[8].rest = true; for (const d of K) listeToggle(d.id);
    const refus = document.getElementById('lj-msg').textContent; closeListe(); const R = carRoster(C, carPackN(C, GAME_TYPES.LIEVRE)), ids = new Set(R.map(d => d.id));
    return `${R.length} découplés (liste ${C.liste.n}), 8 cochés dedans : ${K.slice(0, 8).every(d => ids.has(d.id))}, au repos exclu : ${!ids.has(K[8].id)} — refus : « ${refus} »`; }));
  await p.evaluate(() => { CAREER.ui.tab = 'jour'; careerScreen(); }); await p.waitForTimeout(400);
  console.log('onglet journée :', await p.evaluate(() => [...document.querySelectorAll('#start-screen .car-row')].map(e => e.innerText.replace(/\s+/g, ' ')).filter(t => /^(Chiens|La liste)/.test(t)).join(' | ')));
  await p.screenshot({ path: CAPT + 'liste_carriere_jour.png' });
  await p.evaluate(() => openListe('car')); await p.waitForTimeout(400); await p.screenshot({ path: CAPT + 'liste_carriere.png' }); await p.evaluate(() => closeListe());
  // départ de la chasse : la meute en jeu = la liste
  await Promise.all([p.waitForNavigation({ timeout: 300000 }), p.evaluate(() => carStart())]);
  await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  await p.waitForFunction(() => document.getElementById('map-preview') || (typeof state !== 'undefined' && state.gameStarted), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_HALLALI_SCENE = true; window.NO_FILM = true; if (!state.gameStarted) startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 }); await p.waitForTimeout(1500);
  console.log('en chasse :', await p.evaluate(() => `${pack.length} chiens : ${pack.map(h => h.name).slice(0, 12).join(', ')}…`));
  console.log('erreurs', errs.slice(0, 6)); await b.close();
})();
