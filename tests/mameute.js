// Ma meute : import d'un export de carnet (JSON imbriqué, meute FICTIVE de tests/donnees_meute_fictive), photos et voix appariées par nom,
// robe peinte d'après la robe écrite, chasse libre avec « Ma meute », récri annoncé avec photo, babillard qui se récrie sans voie, carrière « Mon équipage ».
// Usage : node tests/mameute.js ; captures : captures/mameute_*.png
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', D = path.resolve(__dirname, 'donnees_meute_fictive') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('dialog', d => d.accept());
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  await p.evaluate(() => { mrClearAll(); openMeute(); }); await p.waitForTimeout(300);
  const inp = await p.$$('#meute-lib input[type=file]');
  await inp[0].setInputFiles(D + 'carnet_export.json'); await p.waitForFunction(() => MR.dogs.length > 0, null, { timeout: 20000 }); await p.waitForTimeout(500);
  console.log('import :', await p.evaluate(() => document.getElementById('meute-msg').textContent));
  await inp[1].setInputFiles(fs.readdirSync(D).filter(f => f.endsWith('.jpg')).map(f => D + f)); await p.waitForTimeout(800);
  console.log('photos :', await p.evaluate(() => document.getElementById('meute-msg').textContent));
  await inp[2].setInputFiles(fs.readdirSync(D).filter(f => f.endsWith('.wav')).map(f => D + f)); await p.waitForFunction(() => /voix/.test(document.getElementById('meute-msg').textContent), null, { timeout: 30000 });
  console.log('voix :', await p.evaluate(() => document.getElementById('meute-msg').textContent));
  console.log(await p.evaluate(() => MR.dogs.map(d => `${d.name} ${d.sex || '?'} ${d.born || d.year} ${mrAge(d)} ans · ${d.robe} · ${d.sire} × ${d.dam} · j=${['nez', 'sag', 'cre', 'voix', 'route', 'cote', 'lance'].map(k => d.j[k] == null ? '·' : mrN5(d.j[k])).join('')} · ${d.role} · [${d.def.join(',')}] · photo ${!!MRP[d.id]} · voix ${MRV[d.id] ? Object.keys(MRV[d.id]).join('+') : '-'}${JSON.stringify(d).match(/Personne|proprio|naisseur/i) ? ' ⚠ PERSONNE' : ''}`).join('\n')));
  console.log('robes :', await p.evaluate(() => MR.dogs.slice(0, 8).map(d => { const c = mrCoat(d.robe, 'ARIEGEOIS'); return `${d.name}: taches ${c.spots ? c.spots[1] : '-'} manteau ${c.mantleK || 0} moucheté ${c.ticks || 0} tête ${c.headBlack ? 'noire' : 'feu'} joues ${c.cheekTan ? 'feu' : '-'}`; }).join(' | ')));
  await p.screenshot({ path: CAPT + 'mameute_ecran.png' });
  // rechargement : tout revient de la base du navigateur
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 }); await p.waitForTimeout(2500);
  console.log('après rechargement :', await p.evaluate(() => `${MR.dogs.length} chiens, ${Object.keys(MRP).length} photos, ${Object.keys(MRV).length} chiens avec voix`));
  // chasse libre avec ma meute
  await p.evaluate(() => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: 'PLAINE', seed: 3, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'PIED', autostart: true })));
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => { setPackChoice('MAMEUTE'); window.NO_FILM = true; window.NO_HALLALI_SCENE = true; window.NO_PERDU = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log('meute en chasse :', await p.evaluate(() => `${huntBreed()} — ` + pack.map(h => `${h.name}${h.voice.own ? '🎙' : ''}${h.babil ? '(babil)' : ''}${h.mr ? '' : '(inventé!)'}`).join(', ')));
  console.log('qualités en chasse (v9.73, routes/côtés/lancer en 0..1) :', await p.evaluate(() => pack.filter(h => h.route != null || h.cote != null || h.lance != null).map(h => `${h.name} r${h.route} c${h.cote} l${h.lance}`).join(' · ') || 'AUCUNE ⚠'));
  await p.addStyleTag({ content: '#pause-screen,.tuto-box,#tuto-box{display:none!important}' });
  await p.evaluate(() => { state.isPaused = true; const c = camera.position; let x = 0, z = 0; for (const h of pack) { x += h.mesh.position.x; z += h.mesh.position.z; } x /= pack.length; z /= pack.length;
    const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1; c.x = x - dx / d * 9; c.z = z - dz / d * 9; c.y = groundHeight(c.x, c.z) + 2.2; camera.lookAt(x, groundHeight(x, z) + 0.3, z); });
  await p.waitForTimeout(1500); await p.screenshot({ path: CAPT + 'mameute_robes.png' });
  const r = await p.evaluate(() => { state.isPaused = true; const cards = []; const o = window.mrRecriCard; window.mrRecriCard = function (h, pr, bb) { const r = o(h, pr, bb); if (r) cards.push(`${h.name}${bb ? ' (sans voie)' : ''}: ${document.getElementById('mr-card').innerText.replace(/\n/g, ' ')}`); return r; };
    let own = 0; const pv = window.playHoundVoice; window.playHoundVoice = function (pos, v) { if (v && v.own) own++; return pv.apply(this, arguments); };
    for (let i = 0; i < 30 * 60 * 8 && !state.phase; i++) simStep(1 / 30);
    window.playHoundVoice = pv; window.mrRecriCard = o; return `8 min : ${cards.length} récris annoncés, ${state.babilN || 0} récris de babillard, ${own} voix enregistrées demandées\n  ` + cards.slice(0, 8).join('\n  '); });
  console.log(r);
  await p.evaluate(() => { state.isPaused = false; const h = pack.find(x => x.mr && MRP[x.mr]) || pack[0]; recriInfoCd = 0; mrRecriCard(h, null, false); }); await p.waitForTimeout(700); await p.screenshot({ path: CAPT + 'mameute_recri.png' });
  // carrière « Mon équipage » (sur une page neuve)
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 }); await p.waitForFunction(() => MR.dogs.length > 0 && Object.keys(MRP).length > 0, null, { timeout: 30000 });
  console.log(await p.evaluate(() => { localStorage.removeItem('venerie-carriere-v1'); CAREER.data = null; openCareer(); CAREER.ui0 = { mode: 'UNIQUE', voie: 'LIEVRE', level: 'INTERMEDIAIRE' }; carRealPreset(); carCreate(); const C = CAREER.data;
    const R = carRoster(C, GAME_TYPES.LIEVRE.pack), byId = {}; for (const d of C.kennel) byId[d.id] = d;
    return `carrière ${C.equipage} : chenil ${C.kennel.length} chiens (${C.kennel.map(d => d.name).join(', ')}), race ${C.breed}, meute du jour ${R.length}\n  ` + C.kennel.slice(0, 6).map(d => `${d.name} ${d.age} ans, nez ${d.nez.toFixed(2)} sag ${d.sag.toFixed(2)} cre ${creOf(d, 'LIEVRE').toFixed(2)} tares ${taresOf(d).join(',') || '-'} père ${d.sire && byId[d.sire] ? byId[d.sire].name : d.parents ? d.parents[0] + ' (ext.)' : '?'}`).join('\n  '); }));
  await p.evaluate(() => { CAREER.ui.tab = 'chenil'; careerScreen(); }); await p.waitForTimeout(500); await p.screenshot({ path: CAPT + 'mameute_chenil.png' });
  console.log('erreurs', errs.slice(0, 6)); await b.close(); })();
