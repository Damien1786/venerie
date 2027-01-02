const { chromium } = require('playwright');
const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
const animal = process.argv[2] || 'LIEVRE', runs = +(process.argv[3] || 1), level = process.argv[4] || 'DEBUTANT', maxT = +(process.argv[5] || 0), verbose = process.argv[6] === 'v';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  for (let r = 0; r < runs; r++) {
    const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message + ' @ ' + (e.stack||'').split('\n').slice(1,3).join(' ')));
    await page.goto(JEU + (process.env.FILE || 'simulateur_venerie_pro.html') + ''); await page.waitForTimeout(200); if (process.env.FT) await page.evaluate(() => window.FORCE_TERRIER = true); if (process.env.TERRE_OPT) await page.evaluate(o => window.TERRE_OPT = o, process.env.TERRE_OPT);
    await page.evaluate(([a, l, hm, M, S, SD, PK]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M || pickMapFor(a), season: S || undefined, seed: SD ? +SD : (Math.random() * 1e9) | 0, animal: a, level: l, hareMount: hm || 'PIED', autostart: true, pick: PK ? JSON.parse(PK) : undefined })), [animal, level, process.env.HM, process.env.MAP, process.env.SEASON, process.env.SEED, process.env.PICK]);   // (v10.00) PICK='{"peuple":"TRES_VIF","force":"EXCEPTION"}'   // SEED=n : le même territoire d'un essai à l'autre
    await page.reload({ timeout: 240000 }); await page.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 180000 });
    if (process.env.FT) await page.evaluate(() => window.FORCE_TERRIER = true); if (process.env.TERRE_OPT) await page.evaluate(o => window.TERRE_OPT = o, process.env.TERRE_OPT);
    if (process.env.WX) await page.evaluate(k => { window.FORCE_WX = k; }, process.env.WX);   // (v10.00) WX=COUVERT|SEC|BISE… : forcer le temps du jour
    if (process.env.VJ) await page.evaluate(v => { window.FORCE_VJ = +v; }, process.env.VJ);
    if (process.env.NUIT) await page.evaluate(v => { window.FORCE_NUIT = JSON.parse(v); }, process.env.NUIT);   // (v10.57) la nuit du lièvre : NUIT='{"pluie":true}', '{"lune":true}', '{"K":0.4,"inv":true}'
    if (process.env.COIFFEK) await page.evaluate(k => Object.values(LEVELS).forEach(L => L.coiffeGite = k), +process.env.COIFFEK);   // (v9.78) forcer les coiffés (gîte, relancer) pour voir le déroulé
    await page.evaluate(() => { window.BOT_EFFORT = true; window.NO_FILM = true; });
    if (process.env.REATT) await page.evaluate(() => { window.BOT_REATT = true; }); if (+process.env.REATT > 1) await page.evaluate(T => { window.BOT_REATT_T = T; }, +process.env.REATT);
    await page.evaluate(() => { window.NO_RECHERCHE = true; });   // (v10.82) un chien manque à la retraite : le jeu se met en pause et pose la question ; le robot, qui ne voit pas la pause, rejouait l'hallali
    if (process.env.FILMCHK) await page.evaluate(() => { const _eg = endGame; window.endGame = endGame = (w, m, n) => { if (!window._egA) window._egA = [w, m, n]; return _eg(w, m, n); }; let last = -1; window._frc = () => { if (state.elapsed - last >= 0.25 && state.phase !== 'FILM') { last = state.elapsed; filmRec(); } }; });
    if (process.env.PASSIVE) await page.evaluate(() => { window.PASSIVE = true; });
    // (v9.82) IQSTAT=1 : chaque seconde de fuite (animal lancé, FLUSH ou TIRED), sous ses pieds : couvert, tenue de la voie, pente ; hors de vue du chien le plus proche par le relief
    if (process.env.IQSTAT) await page.evaluate(() => { const Q = window._iqS = { n: 0, cov: 0, fac: 0, up: 0, dn: 0, crt: 0, hnd: 0 }; let last = -1;
      window._iqf = () => { if (state.elapsed - last < 1 || !state.hasLaunched || !['FLUSH', 'TIRED'].includes(state.animalState)) return; last = state.elapsed; const a = animalGroup.position, t = getTerrainData(a.x, a.z);
        Q.n++; Q.cov += Math.max(woodDensity(a.x, a.z), t.cover || 0); Q.fac += Math.min(1, t.factor); Q.hnd += t.hound;
        const V = state.paceV; if (V) { const l = Math.hypot(V.x, V.z) || 1, g = (groundHeight(a.x + V.x / l * 3, a.z + V.z / l * 3) - groundHeight(a.x - V.x / l * 3, a.z - V.z / l * 3)) / 6; if (g > 0.04) Q.up++; else if (g < -0.04) Q.dn++; }
        const h = nearestHound(a, onTrueVoie); if (h && h.mesh.position.distanceTo(a) < 200 && !lineOfSight(h.mesh.position, a)) Q.crt++; }; });
    if (process.env.NOIQ) await page.evaluate(() => { window.NO_IQ = true; });   // (v9.82) sans l'intelligence de chasse (route au hasard, pente sans effet) : pour comparer
    if (process.env.LAG) await page.evaluate(() => { window.LAG = true; });
    if (process.env.ETRANGER) await page.evaluate(v => { window.FORCE_ETRANGER = v !== '0'; }, process.env.ETRANGER);   // (v9.87) ETRANGER=0 : jamais étranger (il boucle)   // (v9.85) le lièvre est un bouquin étranger : il tire droit
    await page.evaluate(() => { const _sb = showBanner; window.showBanner = showBanner = (t, d) => { if (/dérobe/.test(t)) window._derobe = (window._derobe || 0) + 1; _sb(t, d); }; });
    if (process.env.BOIS) { const rb = await page.evaluate(() => { startBois('VALETS'); const r = BOIS.reports[Math.floor(Math.random() * BOIS.reports.length)] || null; const info = r ? `${r.who}: ${r.name} ${r.right ? 'juste' : 'FAUX'} comp=${r.cand.comp} vidé=${r.cand.exited} (${BOIS.reports.length} brisées)` : 'aucune brisée'; decoupleHere(r); return info + ' -> ' + state.profile.name + ' nuit=' + state.nightLen + 'm'; }); console.log('  BOIS', rb); }
    else await page.evaluate(() => startGame());
    await page.waitForFunction(() => state.gameStarted, null, { timeout: 300000 }).catch(() => {});
    await page.evaluate(() => { window._prof = {}; for (const n of ['findCover', 'breakSight', 'rebuildPathFrom', 'rebuildPathTowards', 'extendMainPath', 'ultimateRuse', 'startDouble', 'crochet', 'startTapiFin', 'startRoadRuse', 'startWaterRun', 'startRabat', 'retainTick', 'houndLead', 'threatInfo', 'circumstance', 'showAlert', 'showBanner', 'bstat', 'chron', 'playFanfare', 'updateDouble', 'nextPathPoint', 'edgeSteer', 'updateCircumstances', 'updatePack', 'updateAnimal']) { const f = window[n]; if (typeof f !== 'function') continue; window[n] = function () { const t = performance.now(); const r = f.apply(this, arguments); const d = performance.now() - t; const P = window._prof[n] || (window._prof[n] = { n: 0, tot: 0, mx: 0 }); P.n++; P.tot += d; if (d > P.mx) P.mx = d; return r; }; } });
    // (v10.03) PHYS=1 : les bugs physiques des suiveurs et du cavalier — à chaque image : suiveur dans un obstacle (hors saut), cavalier qui passe une haie, une barrière, un fossé sans sauter,
    //  bond de plus d'un mètre d'une image à l'autre, suiveur qui veut avancer et reste sur place plus de 8 s ; le joueur à cheval qui passe un obstacle sans sauter, ou dans un obstacle
    if (process.env.PHYS) await page.evaluate(() => { const P = window._phS = { n: 0, fN: 0, dans: {}, sansSaut: {}, bond: 0, coince: 0, jN: 0, jSans: {}, jDans: {}, ex: [] };
      const why = (x, z, m) => { const k = cellIdx(x, z), t = LT[landMap[k]]; if (gardenMap[k] === 2) return 'jardin'; if (fenceMap[k] && !m) return 'clôture'; if (t.water === 2) return 'eau'; if (m && t.horse === 0) return 'fourré';
        if (buildings.length && bldInside(x, z, m ? 0.95 : 0.6)) return 'bâtiment'; return 'tronc/rocher'; };
      const ex = (k, x, z) => { if (P.ex.length < 30) P.ex.push(k + '@' + Math.round(x) + ',' + Math.round(z)); };
      window._phys = () => { P.n++; const c = camera.position;
        for (const f of followers) { if (!f.mesh) continue; if (!f.mesh.visible) { f._pl = { x: f.x, z: f.z, t: 0 }; continue; } P.fN++; const air = f.jump && f.jump.t >= 0, L = f._pl || (f._pl = { x: f.x, z: f.z, t: 0 });
          const d = Math.hypot(f.x - L.x, f.z - L.z); if (d > 1 && !air) { P.bond++; ex('bond' + d.toFixed(1) + ':' + f.mode + (f.mounted ? '/cav' : '/pied') + ' de ' + LT[landMap[cellIdx(L.x, L.z)]].name + ' à ' + LT[landMap[cellIdx(f.x, f.z)]].name + (f.jump ? ' saut' + f.jump.t.toFixed(2) : '') + ' vis' + (f.mesh.visible ? 1 : 0), f.x, f.z); }
          if (!air && isBlocked(f.x, f.z, 1.5, f.mounted)) { const w = why(f.x, f.z, f.mounted); P.dans[w] = (P.dans[w] || 0) + 1; if (Math.random() < 0.02) ex('dans:' + w + (f.mounted ? '/cav' : '/pied'), f.x, f.z); }
          const jk = jumpKindAt(f.x, f.z); if (jk && jk !== 'eau1' && !f.jump && d > 0.02) { const w = jk + (f.mounted ? '/cav' : '/pied'); P.sansSaut[w] = (P.sansSaut[w] || 0) + 1; if (Math.random() < 0.05) ex('sansSaut:' + w + ' v' + (d * 30).toFixed(1) + ' ' + f.mode + (jumpKindAt(L.x, L.z) ? ' déjàDessus' : ' entre') + (f.jumpCd > 0 ? ' cd' : '') + ' ' + LT[landMap[cellIdx(f.x, f.z)]].name, f.x, f.z); }
          const wants = ['MOVE', 'RAPPORT', 'ARRETER'].includes(f.mode) || (f.mode === 'SUIVRE' && f.going);
          if (wants && d < 0.01) { L.t += 1 / 30; if (L.t > 8) { P.coince++; ex('coincé:' + f.mode + (f.mounted ? '/cav ' : '/pied ') + LT[landMap[cellIdx(f.x, f.z)]].name + ' saut:' + (jumpKindAt(f.x, f.z) || '-') + ' bloqué:' + (isBlocked(f.x, f.z, 1.5, f.mounted) ? why(f.x, f.z, f.mounted) : 'non') + ' but:' + Math.round(Math.hypot(f.tx - f.x, f.tz - f.z)) + 'm chemin:' + (f.path ? f.pi + '/' + f.path.length : '-') + ' stuck:' + (f.stuck || 0).toFixed(1) + ' jump:' + (f.jump ? f.jump.t.toFixed(2) : '-') + ' cd:' + (f.jumpCd || 0).toFixed(1), f.x, f.z); L.t = -30; } } else if (L.t > 0) L.t = 0; else if (L.t < 0) L.t += 1 / 30;
          L.x = f.x; L.z = f.z; }
        if (isMounted() && !state.fallAnim && !state.inBoat) { P.jN++; const jk = jumpKindAt(c.x, c.z);
          if (jk && jk !== 'eau1' && !(state.jumpT > 0) && (state.playerSpeed || 0) > 0.3) { P.jSans[jk] = (P.jSans[jk] || 0) + 1; if (Math.random() < 0.05) ex('joueurSansSaut:' + jk, c.x, c.z); }
          if (!(state.jumpT > 0) && isBlocked(c.x, c.z, playerCfg().radius2, true)) { const w = why(c.x, c.z, true); P.jDans[w] = (P.jDans[w] || 0) + 1; } } }; });
    // (v10.80) CHIENS=1 : les chiens bloqués ou qui reculent. Par chien et par image : « recule » (il se déplace à l'opposé de son nez, sur 0,3 s et plus) ;
    //  « bloqué » (sur 4 s, il a voulu faire plus de 3 m et n'a pas quitté un cercle de 1 m) : durée, mode, terrain, troncs autour ; « redite » : à la voie, il revient de plus de 12 m sur ce qu'il a mené
    if (process.env.CHIENS) await page.evaluate(() => { const D = window._dgS = { s: 0, rec: {}, bl: {}, blS: 0, blMax: 0, redite: {}, ex: [] }; const add = (o, k, v) => o[k] = +((o[k] || 0) + v).toFixed(2);
      const ou = p => { const t = getTerrainData(p.x, p.z); let n = 0; obsEach(p.x, p.z, o => { if (Math.hypot(o.x - p.x, o.z - p.z) < o.r + 1) n++; }); return (t.ditch ? 'fossé' : t.water ? 'eau' + t.water : t === T_.HAIE ? 'haie' : t === T_.FOURRE ? 'fourré' : t.wood ? 'bois' : 'sec') + (n ? '+tronc' + Math.min(n, 3) : '') + (fenceMap[cellIdx(p.x, p.z)] ? '+clôture' : ''); };
      const sv0 = startVoie; window.startVoie = startVoie = function (h, i, prey) { const q = h._dg; if (q && !prey && i < q.hi - 12 && state.hasLaunched) { const st = (new Error().stack || '').split('\n').slice(2, 5).map(l => (l.match(/at (\S+)/) || [])[1]).join('<'); D.par = D.par || {}; const k = h.mode + ':' + st + ' last' + (h.lastIdx < q.hi - 12 ? '<' : '='); D.par[k] = (D.par[k] || 0) + 1; } return sv0.apply(this, arguments); };
      window._dgf = () => { const dt = 1 / 30; for (const h of pack) { const p = h.mesh.position; if (['CAMION', 'PRISE', 'TENU', 'BOTTE', 'REPOS', 'PERDU', 'ABOIS'].includes(h.mode) || state.inAbois || state.prise) { h._dg = null; continue; }
        const q = h._dg || (h._dg = { x: p.x, z: p.z, r: 0, h: [], w: 0, hi: 0, b: 0 }); D.s += dt; const dx = p.x - q.x, dz = p.z - q.z, mv = Math.hypot(dx, dz), a = h.mesh.rotation.y; q.x = p.x; q.z = p.z; if (mv > 2) { q.h = []; q.w = 0; continue; }
        const av = (dx * Math.sin(a) + dz * Math.cos(a)) / dt; if (av < -0.25 && (h.speedNow || 0) > 0.3) { q.r += dt; if (q.r > 0.3) add(D.rec, h.mode + '/' + ou(p), q.r > 0.3 + dt * 1.5 ? dt : q.r); } else q.r = 0;
        q.h.push([p.x, p.z, (h.speedNow || 0) * dt]); q.w += (h.speedNow || 0) * dt; if (q.h.length > 120) { q.w -= q.h.shift()[2]; const A = q.h[0]; let m = 0; for (let i = 0; i < q.h.length; i += 10) m = Math.max(m, Math.hypot(q.h[i][0] - p.x, q.h[i][1] - p.z));
          if (q.w > 3 && m < 1) { q.b += dt; add(D.bl, h.mode + '/' + ou(p), dt); D.blS += dt; D.blMax = Math.max(D.blMax, q.b); if (q.b > 2 && !q.ex && D.ex.length < 12) { q.ex = 1; D.ex.push(h.mode + '/' + ou(p) + '@' + Math.round(p.x) + ',' + Math.round(p.z) + ' v' + (h.speedNow || 0).toFixed(1)); } } else { q.b = 0; q.ex = 0; } }
        if (h.mode === 'VOIE' && !h.prey && state.hasLaunched) { if (q.dir === h.dir && h.dir > 0) { if (h.idx < q.hi - 12) { add(D.redite, ou(p) + (q.m !== 'VOIE' ? '/' + q.m : ''), 1); q.hi = h.idx; } q.hi = Math.max(q.hi, h.idx); } else q.hi = h.idx; q.dir = h.dir; } q.m = h.mode; } }; });
    // MESBOIS=1 : combien de temps l'animal et les chiens passent « dans » un tronc (chiens et animal en mouvement seulement)
    if (process.env.MESBOIS) await page.evaluate(() => { const M = window._mbS = { n: 0, an: 0, anIn: 0, dn: 0, dIn: 0, dMax: 0, aMax: 0 };
      const pen = (x, z, r) => { let e = 0; const gi = (x + GOFF) / 8 | 0, gj = (z + GOFF) / 8 | 0;   // (sans obsEach : marche aussi sur les versions d'avant)
        for (let i = gi - 1; i <= gi + 1; i++) for (let j = gj - 1; j <= gj + 1; j++) for (const o of obsGrid.get(i * 4096 + j) || []) e = Math.max(e, o.r + r - Math.hypot(x - o.x, z - o.z)); return e; };
      window._mb = () => { M.n++; const a = animalGroup.position;
        if (['FLUSH', 'TIRED', 'DOUBLE', 'RABAT', 'REMISE'].includes(state.animalState) && state.animSpeed > 0.5) { M.an++; const e = pen(a.x, a.z, 0.2); if (e > 0.15) M.anIn++; M.aMax = Math.max(M.aMax, e); }
        for (const h of pack) if (h.mesh.visible && !['CAMION', 'REPOS', 'TENU', 'PRISE'].includes(h.mode) && (h.speedNow || 0) > 1) { M.dn++; const e = pen(h.mesh.position.x, h.mesh.position.z, 0.2); if (e > 0.15) M.dIn++; M.dMax = Math.max(M.dMax, e); } }; });
    // MEUTE=1 : les chiens fondus les uns dans les autres ou dans l'animal ; au bout de la voie, s'ils s'arrêtent net ou suraillent
    if (process.env.MEUTE) await page.evaluate(() => { const M = window._mtS = { n: 0, pile: 0, tas3: 0, inAnim: 0, an: 0, vd: 0, net: 0, stop: 0, stopN: 0, pend: [], why: {}, nwhy: {} }, BR = { SANGLIER: 0.95, CERF: 1.1, LOUP: 0.75, CHEVREUIL: 0.7, RENARD: 0.45, LIEVRE: 0.38, LAPIN: 0.28 };
      window._mt = () => { M.n++; const L = pack.filter(h => h.mesh.visible && !['CAMION', 'PRISE', 'TENU', 'BOTTE', 'REPOS'].includes(h.mode) && !h.hj), a = animalGroup.position;
        let pile = false, tas = false; for (let i = 0; i < L.length; i++) { let k = 0; const p = L[i].mesh.position; for (let j = 0; j < L.length; j++) if (j !== i) { const q = L[j].mesh.position, d = Math.hypot(p.x - q.x, p.z - q.z); if (d < 0.4) { pile = true; k++; if (j > i) { const w = [L[i].mode, L[j].mode].sort().join('+') + '/' + state.animalState + (state.phase ? '/' + state.phase : ''); M.why[w] = (M.why[w] || 0) + 1; } } } if (k >= 2) tas = true; }
        if (pile) M.pile++; if (tas) M.tas3++;
        if (animalGroup.visible && !state.prise && state.animalState !== 'TERRE' && state.animalState !== 'HIDE') { M.an++; const r = (BR[selectedAnimal] || 0.6) * 0.8; if (L.some(h => Math.hypot(h.mesh.position.x - a.x, h.mesh.position.z - a.z) < r)) M.inAnim++; }
        for (const h of L) { const was = h._mtM; h._mtM = h.mode;
          if (was === 'VOIE' && h.mode === 'DEFAUT' && (h.lastSpeed || h._mtV || 0) > 3.5) { M.vd++; M.pend.push({ h, x: h.mesh.position.x, z: h.mesh.position.z, t: 0, r: (h.surall ? 'sur' + (h.surall.wind ? '-vent' : '') : h.water ? 'eau' : h.field ? 'champ' : h.percer ? 'percer' : h.windT > 0 ? 'vent' : 'autre') + ':' + Math.round(h.lastSpeed || h._mtV || 0) }); }
          if (h.mode === 'VOIE' && !h.prey && (h.speedNow || 0) < 0.3 && animalGroup.position.distanceTo(h.mesh.position) > 25) { h._mtS = (h._mtS || 0) + 1 / 30; if (h._mtS > 1 && !h._mtC) { h._mtC = 1; M.stopN++; } } else { h._mtS = 0; h._mtC = 0; }
          h._mtV = h.speedNow || 0; }
        M.pend = M.pend.filter(e => { e.t += 1 / 30; const q = e.h.mesh.position; e.run = (e.run || 0) + Math.hypot(q.x - e.x, q.z - e.z); e.x = q.x; e.z = q.z; if (e.t < 1.2) return true; const d = e.run; if (d < 2.5) { M.net++; const r = e.r.split(':')[0]; M.nwhy[r] = (M.nwhy[r] || 0) + 1; } return false; }); }; });
    // RUSELOG=1 : chaque ruse (double, rabat, contre-pied) : l'avance au départ et à la fin, et si un chien prend la vue pendant ou dans les 20 s qui suivent
    if (process.env.RUSELOG) await page.evaluate(() => { const R = window._ru = { list: [], cur: null, watch: null };
      const ld = () => { const a = animalGroup.position; let m = 1e9; for (const h of pack) if (onTrueVoie(h) || h.mode === 'DEFAUT') m = Math.min(m, h.mesh.position.distanceTo(a)); return m; };
      window._rup = () => { const st = state.animalState, on = st === 'DOUBLE' || st === 'RABAT' || (st === 'HIDE' && !!state.rabat), t = state.elapsed, vue = pack.some(h => h.atVue);
        if (on && !R.cur) { R.cur = { k: st === 'RABAT' ? 'rabat' : state.dbl && state.dbl.tapiFin ? 'tapi' : state.dbl && state.dbl.contre ? 'contre' : 'double', t0: t, l0: ld(), lmin: 1e9, vuP: false, q: 0 };
          const h = nearestHound(animalGroup.position, onTrueVoie); R.cur.q = h ? +(h.q || 0).toFixed(2) : -1; }
        if (R.cur) { R.cur.lmin = Math.min(R.cur.lmin, ld()); if (vue) R.cur.vuP = true; if (st === 'DOUBLE' && state.dbl && state.dbl.contre && R.cur.k === 'rabat') R.cur.k = 'rabat+contre'; }
        if (!on && R.cur) { R.cur.l1 = ld(); R.cur.dur = t - R.cur.t0; R.cur.st1 = st; { const a = animalGroup.position, nh = pack.filter(h => !['REPOS', 'TENU', 'CAMION'].includes(h.mode)).sort((x, y) => x.mesh.position.distanceTo(a) - y.mesh.position.distanceTo(a))[0]; R.cur.par = `piqueux ${Math.round(camera.position.distanceTo(a))}m, chien ${nh ? Math.round(nh.mesh.position.distanceTo(a)) + 'm ' + nh.mode : '-'}`; } R.list.push(R.cur); R.watch = R.cur; R.cur = null; }
        if (R.watch && !R.cur) { const w = R.watch; if (vue && w.vuA == null) { w.vuA = +(t - w.t0 - w.dur).toFixed(1); w.vuD = Math.round(ld()); } if (t - w.t0 - w.dur > 20) R.watch = null; } }; });
    // RUSELEAD=1 (v9.57) : à chaque ruse qui part (double, rabat, contre-pied), l'avance sur le premier chien de la voie, et le chien le plus proche (toute la meute)
    if (process.env.RUSELEAD) await page.evaluate(() => { const L = window._rl = []; const near = () => { const a = animalGroup.position; let m = 1e9; for (const h of pack) if (!['REPOS', 'TENU', 'CAMION'].includes(h.mode)) m = Math.min(m, h.mesh.position.distanceTo(a)); return m; };
      for (const [k, n] of [['double', 'startDouble'], ['rabat', 'startRabat'], ['contre', 'startContrePied']]) { const f0 = window[n]; if (typeof f0 !== 'function') continue;
        window[n] = function () { const st0 = state.animalState, l = houndLead(), d = near(), r = f0.apply(this, arguments); if (state.animalState !== st0 || r === true) L.push({ k, t: Math.round(state.elapsed), l: Math.round(l), d: Math.round(d), fin: st0 === 'TIRED' || state.enduAnim < 20 }); return r; }; } });
    // HCLOG=1 : toutes les 3 s, l'animal forcé (état, vitesse, fond, couvert) et le chien de tête sur la voie (distance, vitesse, mode)
    if (process.env.ALLURELOG) await page.evaluate(() => { const A = window._al = {}; const f0 = animateGait;   // le temps passé par chaque chien dans chaque clip, par mode
        animateGait = function (obj, v, dt, pose) { const r = f0(obj, v, dt, pose); const G = obj.mesh && obj.mesh.userData.gltf; if (G && obj.voice) { const k = obj.mode + ':' + G.cur; A[k] = (A[k] || 0) + dt; } else if (G && obj === animObj) { const k = 'ANIMAL:' + G.cur; A[k] = (A[k] || 0) + dt; } return r; }; });   // et le gibier (ANIMAL)
    if (process.env.HCLOG) await page.evaluate(() => { let n = 0; window._hcl = []; window._hcp = () => { if (++n % 90) return; const st = state.animalState;
      if (!state.hasLaunched) { const a = animalGroup.position, act = pack.filter(h => !['CAMION', 'REPOS', 'TENU'].includes(h.mode)), h = act.sort((u, v) => u.mesh.position.distanceTo(a) - v.mesh.position.distanceTo(a))[0];
        const md = {}; for (const q of act) md[q.mode] = (md[q.mode] || 0) + 1;
        window._hcl.push(`${Math.round(state.elapsed)}s avant lancer ${getTerrainData(a.x, a.z).key} | chien le + près ${h ? h.mesh.position.distanceTo(a).toFixed(1) + 'm ' + h.mode + ' idx ' + h.idx + '/' + mainLog.length + ' v=' + (h.speedNow || 0).toFixed(1) : '-'} ${JSON.stringify(md)} piqueux ${camera.position.distanceTo(a).toFixed(0)}m`); return; }
      if (!['FLUSH', 'TIRED', 'DOUBLE'].includes(st)) return;
      const a = animalGroup.position, h = nearestHound(a, onTrueVoie), t = getTerrainData(a.x, a.z);
      if (state.hc && !h) { const md = {}; for (const q of pack) md[q.mode] = (md[q.mode] || 0) + 1; const n = pack.reduce((b, q) => !b || q.mesh.position.distanceTo(a) < b.mesh.position.distanceTo(a) ? q : b, null); window._hcl.push(`   meute ${JSON.stringify(md)} plus près ${n ? n.mesh.position.distanceTo(a).toFixed(1) + "m " + n.mode + " idx " + n.idx + "/" + mainLog.length : "-"} ${state.hc.t > 40 ? "" : ""}`); }
      window._hcl.push(`${Math.round(state.elapsed)}s ${st}${state.hc ? ' hc' + state.hc.cro + '/' + state.hc.max + ' f' + (state.hc.t | 0) : ''} v=${(state.animSpeed || 0).toFixed(1)} fond=${state.enduAnim.toFixed(0)} ${t.key} | chien ${h ? h.mesh.position.distanceTo(a).toFixed(1) + 'm v=' + (h.speedNow || 0).toFixed(1) + ' ' + h.mode + (h.atVue ? ' VUE' : '') : '-'}`); }; });
    // FACE=1 : (v9.71) l'animal qui revient sur les chiens : il court droit sur un chien à moins de 12 m (épisodes, par minute de fuite, et dans quel état)
    // (v9.85) LOOPS=1 : la forme de la fuite, une mesure par seconde de fuite : le plus loin du lancer, et chaque boucle (il s'éloigne d'au moins 200 m puis revient à moins de 40 % de ce plus loin, près de son point de départ) avec son plus grand écart
    // (v10.71) FRAIS=1 : un piqueux qui prend le lièvre frais dès qu'il s'en propose un (FRAIS=0 : on compte seulement les occasions)
    if (process.env.FRAIS) await page.evaluate(f => { window._fr = { n: 0, l: null, pris: 0 }; window._frais = () => { const w = state.frais; if (w && w !== _fr.l) { _fr.n++; if (f) { fraisKey(); _fr.pris = state.nFrais; } } _fr.l = state.frais; }; }, process.env.FRAIS === '1');
    if (process.env.LOOPS === '2') await page.evaluate(() => { window._lpLine = 1; });   // (v9.87) LOOPS=2 : avec le numéro de ligne de l'appel
    if (process.env.LOOPS) await page.evaluate(() => { const L = window._lpS = { a0: null, a: null, mx: 0, far: 0, loops: [], last: -1, path: 0, p: null, n: 0 };
      L.rb = {}; for (const fn of ['rebuildPathFrom', 'rebuildPathTowards']) { const f0 = window[fn]; window[fn] = eval(fn + ' = function (...A) { if (state.hasLaunched) { const sl = ((new Error().stack || "").split("\\n")[2] || "").trim(), c = (sl.split(" ")[1] || "?") + (window._lpLine ? ":" + ((sl.match(/:(\\d+):\\d+\\)?$/) || [])[1] || "?") : ""); L.rb[c] = (L.rb[c] || 0) + 1; } return f0(...A); }'); }   // qui refait la voie, et combien de fois
      window._lpf = () => { if (state.elapsed - L.last < 1 || !state.hasLaunched || state.prise || !['FLUSH', 'TIRED', 'DOUBLE', 'RABAT'].includes(state.animalState)) return; L.last = state.elapsed; const q = animalGroup.position, P = { x: q.x, z: q.z };
        if (!L.a0) { L.a0 = P; L.a = P; } if (L.n % 2 === 0) (L.tr || (L.tr = [])).push(window._lpLine && state.loop ? [Math.round(P.x), Math.round(P.z), +state.loop.acc.toFixed(2), Math.round(state.loop.R), state.loop.free || 0, state.animalState + (state.animalState === 'DOUBLE' && state.dbl ? ':' + (['contre', 'water', 'rail', 'road', 'filer', 'tapiFin'].filter(k => state.dbl[k]).join('+') || 'double') : '')] : [Math.round(P.x), Math.round(P.z), state.ronde ? Math.round(state.ronde.r) : 0, state.ronde ? Math.round(state.ronde.c.x) : 0, state.ronde ? Math.round(state.ronde.c.z) : 0]); if (L.p) L.path += Math.hypot(P.x - L.p.x, P.z - L.p.z); L.p = P; L.n++;
        L.far = Math.max(L.far, Math.hypot(P.x - L.a0.x, P.z - L.a0.z)); const d = Math.hypot(P.x - L.a.x, P.z - L.a.z); L.mx = Math.max(L.mx, d);
        if (L.mx > 200 && d < 0.4 * L.mx) { L.loops.push(Math.round(L.mx)); L.a = P; L.mx = 0; } }; });
    if (process.env.FACE) await page.evaluate(() => { const F = window._fcS = { run: 0, face: 0, ep: 0, by: {}, on: false, last: null };
      window._fc = () => { const a = animalGroup.position, L = F.last; F.last = { x: a.x, z: a.z }; const st = state.animalState;
        if (!L || !['FLUSH', 'TIRED', 'DOUBLE', 'RABAT'].includes(st) || !state.hasLaunched || state.prise) { F.on = false; return; }
        const vx = a.x - L.x, vz = a.z - L.z, vl = Math.hypot(vx, vz); if (vl < 1 / 30) { F.on = false; return; } F.run += 1 / 30;
        let on = false; for (const h of pack) { if (!h.mesh.visible || ['CAMION', 'REPOS', 'TENU', 'PRISE'].includes(h.mode)) continue; const dx = h.mesh.position.x - a.x, dz = h.mesh.position.z - a.z, d = Math.hypot(dx, dz);
          if (d < 12 && d > 0.5 && (dx * vx + dz * vz) / (d * vl) > 0.5) { on = true; break; } }
        if (on) { F.face += 1 / 30; if (!F.on) { F.ep++; const k = st + (state.ronde ? '+ronde' : '') + (state.rabat ? '+rabat' : '') + (state.hc ? '+hc' : ''); F.by[k] = (F.by[k] || 0) + 1; } } F.on = on; }; });
    // QUAL=lance=5,cote=1,route=3 (v9.73) : tous les chiens reçoivent ces notes de « Ma meute » (1 à 5) ; on compte leurs défauts sur les routes et le temps qu'ils y tiennent la voie
    if (process.env.QUAL) await page.evaluate(q => { const Q = {}; for (const kv of q.split(',')) { const [k, v] = kv.split('='); Q[k] = (+v - 1) / 4; } for (const h of pack) { Object.assign(h, Q); delete h.flankK; }
      const acc = {}; const tick = (k, dt) => { acc[k] = (acc[k] || 0) + dt; if (acc[k] >= 1) { acc[k] -= 1; bstat(k); } };
      const _uv = updateHoundVoie; window.updateHoundVoie = updateHoundVoie = (h, dt) => { const pt = houndLog(h)[h.idx]; if (pt && !h.prey && h.dir > 0) tick(pt.night ? 'q:voie-nuit-s' : 'q:voie-s', dt); if (pt && !h.prey && h.dir > 0 && typeof ptRoad === 'function' && ptRoad(pt)) tick(ptRoad(pt) === 2 ? 'q:voie-goudron-s' : 'q:voie-chemin-s', dt); return _uv(h, dt); };
      const _td = toDefaut; window.toDefaut = toDefaut = h => { const pt = houndLog(h)[h.idx]; if (pt && h.mode === 'VOIE' && !h.prey && typeof ptRoad === 'function' && ptRoad(pt)) bstat(ptRoad(pt) === 2 ? 'q:défaut-goudron' : 'q:défaut-chemin'); return _td(h); }; }, process.env.QUAL);
    await page.waitForTimeout(100);
    const out = await page.evaluate(({maxT, verbose, process_env_NAIVE, process_env_COUPE}) => {
      state.isPaused = true; document.getElementById('pause-screen').style.display = 'none';
      const ev = {}; const add = s => { ev[s] = (ev[s] || 0) + 1; };
      const fan = []; const _pf = playFanfare; window.playFanfare = playFanfare = (k, src) => { fan.push(k + (src ? '*' : '')); };
      const _sa = showAlert; window.showAlert = showAlert = (tx) => { if (/FERME ROULANT|ROMPT|REFUSE|CHUTE|HARDE|COMPAGNIE|À DEUX|SÉPARENT|TAPI|SÉPARE|SEUL/.test(tx)) add(tx.slice(0, 26)); _sa(tx); };
      const _ta = tryAirScent; window.tryAirScent = tryAirScent = (h, m) => { const r = _ta(h, m); if (r) add('air'); return r; };
      const _tr = tryRallyToPack; window.tryRallyToPack = tryRallyToPack = (h) => { const r = _tr(h); if (r) add('rallie-meute'); return r; };
      window._modes = {}; { const _sd = startDouble; window.startDouble = startDouble = () => { const b = state.animalState; _sd(); add('dbl-appel:' + (state.animalState === 'DOUBLE' && b !== 'DOUBLE' ? 'ok' : 'non') + ':' + Math.round(threatInfo().d / 50) * 50); }; } window._spdS = []; { const _ua = updateAnimal; window.updateAnimal = updateAnimal = (dt) => { _ua(dt); if (state.hasLaunched && state.elapsed - (window._avT || -9) >= 2) { window._avT = state.elapsed; const _h = nearestHound(animalGroup.position, onTrueVoie), A = animalGroup.position, n = pack.filter(h => onTrueVoie(h)).length; (window._av = window._av || []).push([Math.round(state.elapsed - state.launchT), state.animalState, _h ? Math.round(_h.mesh.position.distanceTo(A)) : -1, _h && mainLog[_h.idx] ? Math.round(state.elapsed - mainLog[_h.idx].t) : -1, +(state.animSpeed || 0).toFixed(1), _h ? +(_h.speedNow || 0).toFixed(1) : -1, _h ? +(_h.q || 0).toFixed(2) : -1, n, Math.round(state.enduAnim), getLandId(A.x, A.z)]); } if (state.animalState === 'FLUSH' && Math.random() < 0.05) { window._spdS.push(state.animSpeed); (window._ld = window._ld || []).push(houndLead()); { const _h = nearestHound(animalGroup.position, onTrueVoie); if (_h && mainLog[_h.idx]) (window._lt = window._lt || []).push(state.elapsed - mainLog[_h.idx].t); } (window._en = window._en || []).push([Math.round(state.elapsed - (state.launchT || 0)), Math.round(state.enduAnim)]); } if (state.ronde && Math.random() < 0.05) { const a = animalGroup.position; (window._rd = window._rd || []).push([Math.hypot(a.x - state.ronde.c.x, a.z - state.ronde.c.z), woodDensity(a.x, a.z), state.ronde.r]); } }; }
      if (typeof crochet === 'function') { const _cr = crochet; window.crochet = crochet = (p) => { add('crochet'); return _cr(p); }; }
      if (typeof injureHound === 'function') { const _ih = injureHound; window.injureHound = injureHound = (h, w, d) => { add('blessé-charge'); return _ih(h, w, d); }; }
      const _pp = playPibole; window.playPibole = playPibole = () => add('pibole');
      { const _aj = animalJump; let was = false; window.animalJump = animalJump = (a, dt) => { const y = _aj(a, dt); const j = y > 0.05; if (j && !was) add('saut-animal'); was = j; return y; }; }
      if (typeof startRailRuse === 'function') { const _srr = startRailRuse; window.startRailRuse = startRailRuse = () => { add('rail-essai'); const a = animalGroup.position; let dm = 1e9; for (const p of RAIL.pts) dm = Math.min(dm, Math.hypot(p.x - a.x, p.z - a.z)); add('rail-dist<' + (dm < 700 ? 'ok' : 'loin')); const r = _srr(); if (r) add('rail-ok'); return r; }; }
      const log = [];
      const T = GAME_TYPES[selectedAnimal]; if (window.FORCE_TERRIER) state.foxWillGoToGround = true; let boltT = null, terreT = null; const limit = maxT || (state.dayTotal || T.timeLimit) + 5;
      let t = 0, ms = 0, steps = 0, vTimer = 0, rTimer = 0, prevSt = '';
      const face = (x, z) => { const c = camera.position; camera.rotation.y = Math.atan2(-(x - c.x), -(z - c.z)); };
      while (state.gameStarted && t < limit) {
        const c = camera.position; keys.w = keys.s = keys.a = keys.d = keys.shift = keys.dig = false; state.isSniffing = false;
        if (!state.inAbois && state.animalState === 'BAYED' && state.bayDeep && !state.inBoat) {
          // abois en eau profonde : aller chercher la barque
          const b = boats.slice().sort((u, v) => Math.hypot(u.x - c.x, u.z - c.z) - Math.hypot(v.x - c.x, v.z - c.z))[0];
          if (b) { face(b.x, b.z); keys.w = Math.hypot(b.x - c.x, b.z - c.z) > 5; keys.shift = true; if (!keys.w) { toggleBoat(); add('barque'); } }
        } else if (state.inBoat && !state.inAbois) {
          const a = animalGroup.position; face(a.x, a.z); keys.w = true;
          if (state.animalState !== 'BAYED') { toggleBoat(); }
        } else if (state.inAbois) {
          const a = animalGroup.position, s = serveStatus();
          // viser le corps
          const ty = a.y + animObj.mesh.userData.baseY; const dx = a.x - c.x, dz = a.z - c.z, hd = Math.hypot(dx, dz);
          camera.rotation.y = Math.atan2(-dx, -dz); camera.rotation.x = Math.atan2(ty - c.y, hd); { const T = typeof viseCoeur === 'function' && viseCoeur(); if (T && s.r < 4.5) { camera.rotation.y = Math.atan2(-(T.x - c.x), -(T.z - c.z)); camera.rotation.x = Math.atan2(T.y - c.y, Math.hypot(T.x - c.x, T.z - c.z)); } camera.updateMatrixWorld(true); }   // (v10.59) au défaut de l'épaule
          if (state.aboisPhase === 'CHARGE') { if (s.r < 7 && !window._dodged) { handleDodge(1); window._dodged = true; } }
          else { window._dodged = false;
            if (s.ang < 60) { keys.d = true; if (s.r < 7) keys.s = true; }
            else if (s.ang > 120) keys.a = true;
            else if (s.r > CONFIG.serveRange - 0.3) keys.w = true;
            else if (state.serveCooldown <= 0) { tryServe(); add('dague'); } }
        } else if (state.useTruck && state.hasLaunched && pack.some(h => h.mode === 'CAMION')) {
          // le bot fait venir le camion, puis découple la meute
          if (!window._truckCalled) { window._truckCalled = true; const L = truckComeToMe(); add('camion-appelé:' + Math.round(L) + 'm'); window._truckT = t; }
          const dT = Math.hypot(truck.x - c.x, truck.z - c.z); face(truck.x, truck.z); keys.w = dT > 8; activeBody().effort = 75;
          if (dT < 12 && !truck.path) { releaseTruck(); add('meute-découplée@' + Math.round(t) + 's'); }
        } else if (isHorseHunt() && !isMounted() && parkedHorse.visible && state.animalState !== 'TERRE') {
          // le bot retourne à son cheval
          const ph = parkedHorse.position; face(ph.x, ph.z); keys.w = true; keys.shift = true;
          if (Math.hypot(ph.x - c.x, ph.z - c.z) < 6) { toggleMount(); add('remonte'); }
        } else if (state.animalState === 'TERRE' && state.terre) {
          const Tt = state.terre, tt = state.terrierTarget, d = terrierDog, P = Tt.pit;
          window._tAct = (window._tAct || 0) - 1 / 30;
          const R = window._TR && window._TR.Tt === Tt ? window._TR : (window._TR = { Tt, todo: null, best: null, ref: 0, wait: 0, opt: window.TERRE_OPT || 'SILENCE', far: 45 });
          const go = (x, z, r) => { const dd = Math.hypot(x - c.x, z - c.z); face(x, z); keys.w = dd > r; keys.shift = dd > 30; return dd <= r; };
          const once = k => { if (!R['_' + k]) { R['_' + k] = 1; add(k); } };
          if (Tt.lap || Tt.kind !== 'TERRIER') {   // furet, abris : comme avant
            const goal = { x: tt.hx, z: tt.hz }, dist = Math.hypot(goal.x - c.x, goal.z - c.z); face(goal.x, goal.z); keys.w = dist > 1.2; keys.shift = dist > 30;
            if (dist < 2.5 && window._tAct <= 0) { window._tAct = 0.6;
              const wantDog = Tt.lap || ((Tt.kind === 'EPAVE' || Tt.kind === 'RUINE' || (Tt.kind === 'PAILLER' && !Tt.small)) && Tt.dog && !Tt.dogUsed);
              if (Tt.phase === 'IMPOSSIBLE' || (Tt.canAbandon && (Tt.pokes > 25 || (Tt.kind === 'PAILLER' && !Tt.small)))) { once('rompu-' + Tt.kind + ':' + (Tt.why || '').slice(0, 30)); sendTerrierDog(); }
              else if (wantDog) { if (d && d.mode === 'HEEL') { once('chien-terre-' + Tt.kind); sendTerrierDog(); } }
              else { once('action-' + Tt.kind); terreAction(); } }
          } else if (Tt.phase === 'IMPOSSIBLE' || Tt.phase === 'ROC') { once('impossible:' + (Tt.why || 'roc').slice(0, 40)); if (window._tAct <= 0) { window._tAct = 1; sendTerrierDog(); } }
          else if (Tt.phase === 'ATTENTE') { if (go(tt.hx, tt.hz, 2.5) && d && d.mode === 'HEEL' && window._tAct <= 0) { window._tAct = 0.6; once('chien-terre'); sendTerrierDog(); } }
          else if (Tt.phase === 'SONDE') {
            if (!R.todo) { R.todo = []; for (let r = 2; r <= 7.5; r += 1.8) { const n = Math.round(r * 1.6); for (let i = 0; i < n; i++) { const an = i / n * 6.283; R.todo.push({ x: tt.x + Math.cos(an) * r, z: tt.z + Math.sin(an) * r }); } } R.best = null; R.ref = 0; R.nEar = 0; }
            if (Tt.ear) { R.lt = (R.lt || 0) + 1 / 30; if (Tt.earLvl != null && R.lt > 2.2) { const k = Tt.earLvl; if (!R.best || k > R.best.k) R.best = { x: c.x, z: c.z, k }; R.lt = 0; R.nEar++; terreEar(); } }
            else if (state.earK > 0.01) {}
            else if (R.todo.length) { const q = R.todo[0]; if (go(q.x, q.z, 0.35)) { R.todo.shift(); terreEar(); R.lt = 0; once('oreille-au-sol'); } }
            else if (R.ref < 2 && R.best) { R.ref++; const b = R.best; for (let i = 0; i < 8; i++) { const an = i / 8 * 6.283; R.todo.push({ x: b.x + Math.cos(an) * 1.0 / R.ref, z: b.z + Math.sin(an) * 1.0 / R.ref }); } }
            else if (R.best) { const b = R.best, dx = b.x - tt.x, dz = b.z - tt.z, dl = Math.hypot(dx, dz) || 1, sx = b.x - dx / dl * 1.15, sz = b.z - dz / dl * 1.15;
              if (go(sx, sz, 0.25)) { face(b.x, b.z); keys.w = false; add('tranchee:' + R.nEar + 'ecoutes,niv=' + b.k.toFixed(2) + ',ecart=' + Math.hypot(b.x - Tt.spot.x, b.z - Tt.spot.z).toFixed(1) + 'm'); terreShiftF(); R.todo = null; } }
          } else if (Tt.phase === 'DIG' && P) {
            const bx = P.x - P.ax * (P.hl + 0.55), bz = P.z - P.az * (P.hl + 0.55);
            if (go(bx, bz, 0.4)) { face(P.x, P.z); keys.w = false; if (!state.terreStroke && window._tAct <= 0) { window._tAct = 0.2; terreAction(); } }
          } else if (Tt.phase === 'GALERIE' && P) {
            once('galerie@' + Math.round(Tt.depth) + 'cm'); const ex = P.x + P.ax * (P.hl - 0.55), ez = P.z + P.az * (P.hl - 0.55);
            if (go(ex, ez, 0.2)) { keys.w = false; face(P.x + P.ax * 5, P.z + P.az * 5); if (window._tAct <= 0) { window._tAct = 1; terreAction(); once('chien-retire'); } }
          } else if (Tt.phase === 'DEGAGE' && P) {
            if (!R.botte && window._tAct <= 0) { window._tAct = 1; botteKey(); R.botte = 1; add('botte:' + pack.filter(h => h.mode === 'BOTTE').length); }
            R.wait += 1 / 30;
            if (R.opt === 'SILENCE' && R.wait < 150) { const H = Tt.holdPt, ox = H ? P.x - H.x : 1, oz = H ? P.z - H.z : 0, ol = Math.hypot(ox, oz) || 1;
              if (go(P.x + ox / ol * 18, P.z + oz / ol * 18, 1)) once('silence'); }
            else { if (R.opt === 'SILENCE') { R.opt = 'PINCES'; add('pas-gicle-pinces'); }
              const ex = P.x + P.ax * (P.hl - 0.55), ez = P.z + P.az * (P.hl - 0.55);
              if (go(ex, ez, 0.2)) { keys.w = false; face(P.x + P.ax * 5, P.z + P.az * 5); if (window._tAct <= 0) { window._tAct = 1.5; if (pack.some(h => h.mode === 'ABOIS')) botteKey(); terreShiftF(); } } }
          } else if (Tt.phase === 'PINCES') { once('pinces'); if (!Tt.pinGrab && Math.sin(Tt.pinPh) > 0.85 && window._tAct <= 0) { window._tAct = 0.4; terreAction(); } }
          else if (Tt.phase === 'PORTE' && P) { once('porte');
            const H = Tt.holdPt, ox = H ? P.x - H.x : 1, oz = H ? P.z - H.z : 0, ol = Math.hypot(ox, oz) || 1;
            if (go(P.x + ox / ol * R.far, P.z + oz / ol * R.far, 1.5) && window._tAct <= 0) { window._tAct = 1; const ph = Tt.phase; terreAction(); if (state.terre && state.terre.phase === ph) R.far += 10; else add('relache@' + Math.round(R.far) + 'm'); } }
        } else if (state.animalState === 'TERRE' && terrierDog) {
          const tt = state.terrierTarget, d = terrierDog, goal = d.digSpot ? d.digSpot : { x: tt.hx, z: tt.hz };
          const dist = Math.hypot(goal.x - c.x, goal.z - c.z);
          face(goal.x, goal.z); keys.w = dist > (d.digSpot ? 1.5 : 6); keys.shift = dist > 30;
          if (!d.digSpot && dist < 8 && d.mode === 'HEEL') sendTerrierDog();
          if (d.digSpot && dist < 2.5) keys.dig = true;
        } else {
          const onV = pack.filter(h => h.mode === 'VOIE' && !h.prey);
          let tx, tz;
          if (state.animalState === 'BAYED') { tx = animalGroup.position.x; tz = animalGroup.position.z; }
          else if (!state.hasLaunched && state.quete && state.quete.giteHint) { tx = animalGroup.position.x; tz = animalGroup.position.z; if (rTimer <= 0 && onV.length && Math.hypot(onV[0].mesh.position.x - c.x, onV[0].mesh.position.z - c.z) > 45) { callPack(); rTimer = 25; add('rappel-vers-le-gîte'); } }   // (v10.61) l'homme du pays a dit où il est gîté : on y va, en rappelant les chiens
          else if (onV.length) { tx = onV.reduce((s,h)=>s+h.mesh.position.x,0)/onV.length; tz = onV.reduce((s,h)=>s+h.mesh.position.z,0)/onV.length; window._lastV = { x: tx, z: tz }; }
          else if (!state.hasLaunched) { const lv = state.quete && state.quete.giteHint ? animalGroup.position : window._lastV || (state.quete ? state.quete : c); tx = lv.x; tz = lv.z; if (state.quete && !window._lastV && !window._qArr && Math.hypot(tx - c.x, tz - c.z) < 30) { window._qArr = 1; add('gagnage@' + Math.round(t) + 's'); } }   // (v9.79) en quête : le robot mène la meute au gagnage
          else { const rep = state.reports.filter(r => r.genuine && state.elapsed - r.t < 90).pop();
                 if (rep) { tx = rep.x; tz = rep.z; } else if (mainLog.length) { const pt = mainLog[mainLog.length - 1]; tx = pt.x; tz = pt.z; } else { tx = animalGroup.position.x; tz = animalGroup.position.z; } }
          const cc = process_env_COUPE && typeof coupeCourt === 'function' ? coupeCourt() : null; if (cc) { tx = cc.x; tz = cc.z; window._ccT = (window._ccT || 0) + 1 / 30; }   // COUPE=1 : il coupe au court, en dedans de la boucle
          const d = Math.hypot(tx - c.x, tz - c.z);
          face(tx, tz); keys.w = d > (cc ? 14 : 25); const B = activeBody();
          if (cc) { B.effort = d > 60 ? 62 : 48; keys.shift = false; }
          else if (process_env_NAIVE) { B.effort = 85; keys.shift = d > 80 || state.animalState === 'BAYED'; }
          else if (window.LAG) { B.effort = 60; keys.shift = false; } else { B.effort = B.fond < 30 ? 55 : d > 200 ? 85 : d > 90 ? 78 : d > 40 ? 70 : 60; keys.shift = (d > 120 && B.anaer > 60) || (state.animalState === 'BAYED' && d < 150 && B.anaer > 20); }
          vTimer -= 1/30; rTimer -= 1/30;
          window._rmT = (window._rmT || 0) - 1/30;
          if (!window.PASSIVE && window._rmT <= 0 && pack.some(h => h.mode === 'VOIE' && h.prey && h.mesh.position.distanceTo(c) < 35)) { rompreChiens(); window._rmT = 8; add('rompre'); }
          const idx = findTrailNear(mainLog, c.x, c.z, CONFIG.voiceTrailDist, 0, 0.15);
          const lost = pack.filter(h => !(h.mode === 'VOIE' && !h.prey) && !['REPOS','ABOIS','TENU'].includes(h.mode)).length;
          if (!window.PASSIVE && idx >= 0 && lost >= Math.max(2, pack.length * 0.2) && vTimer <= 0) { voicePack(); vTimer = 6; add('V'); }
          if (!window.PASSIVE && rTimer <= 0 && pack.filter(h => h.mode === 'VOIE' && h.prey && h.prey.identified).length >= 2) { callPack(); rTimer = 25; add('R'); }
        }
        window._stk = window._stk || { x: c.x, z: c.z, t: 0, side: 1, esc: 0 };
        const S = window._stk; S.t += 1/30;
        if (S.esc > 0) { S.esc -= 1/30; camera.rotation.y += S.side * 1.4; keys.w = true; }
        if (S.t > 2) { const moved = Math.hypot(c.x - S.x, c.z - S.z); if ((keys.w) && moved < 1.5) { S.side = -S.side; S.esc = 1.5; S.n = (S.n || 0) + 1; } else S.n = 0; S.x = c.x; S.z = c.z; S.t = 0;
          if (S.n >= 5 && !state.inAbois) { const v = pack.filter(h => h.mode !== 'REPOS'); const h = v[Math.floor(Math.random() * v.length)] || { mesh: animalGroup };
            let px = h.mesh.position.x + 8, pz = h.mesh.position.z + 8; for (let k = 0; k < 20 && isBlocked(px, pz); k++) { px += (Math.random() - 0.5) * 20; pz += (Math.random() - 0.5) * 20; }
            if (!isBlocked(px, pz)) { c.x = px; c.z = pz; add('teleport-bot'); } S.n = 0; } }
        { const B = activeBody(); window._minF = Math.min(window._minF ?? 100, B.fond); if (B.bout) add('~A-BOUT'); if (keys.shift && canSprint(B)) add('~sprint'); window._dist = (window._dist||0) + state.playerSpeed/30; }
        if (isMounted() && state.moveDir && state.playerSpeed > 2.5 && !(state.jumpT > 0)) { const ob = obstacleAheadDist(state.moveDir, 14); if (ob) { const tti = ob.d / state.playerSpeed; if (tti < 0.33 && tti > 0.14) jumpKey(); } }
        { const v = pack.filter(h => h.mode === 'VOIE' && !h.prey); if (v.length) { window._hH = (window._hH || 0) + v.filter(h => h.haut).length; window._hN = (window._hN || 0) + v.length; } if (state.retain) window._ret = (window._ret || 0) + 1/30; }
        if (state.hc) { if (!window._hcT0) window._hcT0 = t; window._hcLast = t; window._hcCro = state.hc.cro; window._hcMax = state.hc.max; if (steps % 60 === 0) (window._hcLd = window._hcLd || []).push(Math.round(houndLead())); }
        if (state.hcBurst > 0 && !window._hb) { window._hb = 1; (window._hcLd = window._hcLd || []).push('R'); } if (!(state.hcBurst > 0)) window._hb = 0;
        if (window.BOT_REATT_T && state.hasLaunched && !state.nAttaque && state.elapsed > state.launchT + window.BOT_REATT_T && !state.inAbois && !state.prise) { const r = reattaqueOffer('essai'); if (r) window.BOT_REATT_T = 0; }   // REATT=300 : comme si le défaut final tombait 300 s après le lancer
        { const q = document.getElementById(window.BOT_REATT ? 'reatt-oui' : 'reatt-non'); if (q) { (window._reat = window._reat || []).push(Math.round(state.elapsed)); q.click(); state.isPaused = false; if (!state.gameStarted) break; } }   // (v10.74) le défaut final : REATT=1, on attaque un autre lièvre
        const t0 = performance.now(); simStep(1/30); if (window._frais) window._frais(); if (window._mb) window._mb(); if (window._phys) window._phys(); if (window._dgf) window._dgf(); if (window._mt) window._mt(); if (window._hcp) window._hcp(); if (window._rup) window._rup(); if (window._fc) window._fc(); if (window._frc) window._frc(); if (window._iqf) window._iqf(); if (window._lpf) window._lpf(); { const dd = performance.now() - t0; ms += dd; window._mx = Math.max(window._mx || 0, dd); if (dd > 12) window._slow = (window._slow || 0) + 1; if (dd > 60) (window._spk = window._spk || []).push(`${Math.round(dd)}ms@${Math.round(t)}s ${state.animalState}${state.hc ? ' hc' : ''}${state.seekCover ? ' couvert' : ''} log=${mainLog.length} pts=${mainCurve.points.length} chron=${(state.chron || []).length}`); }; steps++; t += 1/30;
        if (state.hasLaunched && !window._launchT) { window._launchT = t; add('lancé@' + Math.round(t) + 's'); }
        { const R = window._rlS = window._rlS || { n: 0, last: state.relanceT || 0, prev: null, why: [], hideT: 0 }, st = state.animalState;   // (v9.72) les relancers : combien, et d'où venait la remise
          if (state.hasLaunched && st === 'HIDE' && R.prev && R.prev !== 'HIDE') { R.cause = R.prev + (state.tapiFin ? '/tapiFin' : state.waterHide ? '/eau' : state.tapiPres ? '/frais' : state.rabat ? '/rabat' : '') + '@' + Math.round(t) + 's e' + Math.round(state.enduAnim); R.hideT = t; }
          if (state.relanceT && state.relanceT !== R.last) { R.last = state.relanceT; R.n++; R.why.push((R.cause || '?') + ' ' + Math.round(t - R.hideT) + 's'); R.cause = null;
            { const a0 = animalGroup.position, sec = new Set(); let n6 = 0, n10 = 0, dm = 99; for (const h of pack) { if (h.prey || !/VOIE|DEFAUT|QUETE|RALLIE/.test(h.mode)) continue; const d = Math.hypot(h.mesh.position.x - a0.x, h.mesh.position.z - a0.z); dm = Math.min(dm, d); if (d > 10) continue; n10++; if (d < 6) n6++; sec.add(Math.floor((Math.atan2(h.mesh.position.z - a0.z, h.mesh.position.x - a0.x) + Math.PI) / (Math.PI / 4)) & 7); }
              R.why[R.why.length - 1] += ` [<6m ${n6}, <10m ${n10}, secteurs ${sec.size}, plus près ${dm.toFixed(1)}${state.relCoiffe ? ', COIFFE' : ''}]`; }   // (v9.78) les chiens autour de lui quand il part
          }
          R.prev = st; }
        if (steps % 30 === 0 && typeof agAt === 'function') { const A = window.__al || (window.__al = { n: 0, hors: 0, md: 0, m: {} }); for (const f of followers) if ((f.mode === 'MOVE' || f.mode === 'RAPPORT' || f.mode === 'SUIVRE') && f.moving > 0) { A.n++; const M = A.m[f.mode] || (A.m[f.mode] = [0, 0, 0]); M[0]++; if (!agAt(f.x, f.z)) { A.hors++; M[1]++; const q = agNearest(f.x, f.z, 12), e = q ? Math.hypot(q[0] * 8 - HALF + 4 - f.x, q[1] * 8 - HALF + 4 - f.z) : 99; if (e > 9) M[2]++; A.md = Math.max(A.md, e); if (e > 12 && (A.log || (A.log = [])).length < 6) A.log.push(f.mode + (f.mounted ? ' cav' : ' pied') + ' e=' + Math.round(e) + ' pi=' + f.pi + '/' + (f.path ? f.path.length : '-') + ' dWp=' + (f.path && f.path[f.pi] ? Math.round(Math.hypot(f.path[f.pi].x - f.x, f.path[f.pi].z - f.z)) : '-') + ' jump=' + !!(f.jump && f.jump.t >= 0) + ' ' + getTerrainData(f.x, f.z).key); } } }   // (v9.80) les suiveurs en mouvement restent-ils sur les allées ?
        if (state.hasLaunched && steps % 30 === 0) { const c = camera.position, v = pack.filter(h => h.mode === 'VOIE' || h.mode === 'DEFAUT');   // le suivi : le joueur et la tête de la meute
          if (v.length) (window._sv = window._sv || []).push(Math.min(...v.map(h => Math.hypot(h.mesh.position.x - c.x, h.mesh.position.z - c.z)))); }
        if (state.animalState === 'TIRED' && !window._tiredT) window._tiredT = t;
        const st = state.animalState; if (st !== prevSt) { if (st === 'TERRE') terreT = t; if (prevSt === 'TERRE') boltT = t; add(st); prevSt = st; }
        if (pack.some(h => h.mode === 'VOIE' && h.prey && h.prey.same)) add('~change');
        if (pack.some(h => h.mode === 'VOIE' && h.prey && !h.prey.same)) add('~riot');
        if (pack.some(h => h.mode === 'REPOS')) add('~fourbu'); if (pack.some(h => h.mode === 'BOTTE')) add('~botte'); if (state.fermeDepart && state.animalState === 'BAYED') add('~ferme-départ'); if (wildlife.some(w => w.compagnie) && !window._comp) { window._comp = 1; add('compagnie:' + wildlife.filter(w => w.compagnie).length); } if (state.hasLaunched && !['HIDE','BAYED','TERRE'].includes(state.animalState) && !pack.some(h => onTrueVoie(h) && h.dir > 0)) { add('~sansVoie'); for (const h of pack) { const k = h.mode + (h.percer ? '-percer' : '') + (h.mode==='VOIE' && h.prey ? '-change' : ''); window._modes[k] = (window._modes[k] || 0) + 1; } } if (state.lostTimer > 15) add('~alerte-perdue'); for (const h of pack) if (h.injured && !h._inj) { h._inj = 1; add('blessé:' + h.injured.why); }
        if (state.animalState === 'BAYED' && window._prevSt2 !== 'BAYED') add('ferme'); window._prevSt2 = state.animalState;
        if (state.dbl && state.dbl.water && !window._wr) { add('prend-l-eau'); window._wr = true; } if (!state.dbl) window._wr = false;
        if (state.waterHide && !window._wh) { add('tapi-dans-l-eau'); window._wh = true; } if (!state.waterHide) window._wh = false;
        for (const h of pack) if (h.water && !h._wseen) { h._wseen = true; add('chien-' + h.water.plan); } else if (!h.water) h._wseen = false;
        if (state.bayDeep && state.animalState === 'BAYED') add('~abois-eau-profonde');
        if (verbose && steps % 1800 === 0) { const a = animalGroup.position; const nd = Math.min(...pack.map(h => h.mesh.position.distanceTo(a)));
          log.push(`t=${Math.round(t)} ${state.animalState} [${activeBody().kind} fond=${Math.round(activeBody().fond)} sprint=${Math.round(activeBody().anaer)} hr=${Math.round(activeBody().hr)} cons=${activeBody().effort}] fond=${Math.round(state.enduAnim)}/${Math.round(state.enduAnimMax)} chien=${nd.toFixed(0)}m joueur=${a.distanceTo(c).toFixed(0)}m voie=${pack.filter(h=>h.mode==='VOIE'&&!h.prey).length} déf=${pack.filter(h=>h.mode==='DEFAUT').length} chg=${pack.filter(h=>h.prey).length} énergie=${Math.round(pack.reduce((s,h)=>s+h.stamina,0)/pack.length)} perdu=${Math.round(state.lostTimer)}`); }
      }
      Object.keys(ev).forEach(k => { if (k[0] === '~') ev[k] = Math.round(ev[k] / 30) + 's'; });
      { const S = window._spdS || []; const m = S.reduce((a, b) => a + b, 0) / (S.length || 1), sd = Math.sqrt(S.reduce((a, b) => a + (b - m) ** 2, 0) / (S.length || 1)); ev.voie = (state.hareDist / 1000).toFixed(1) + ' km'; ev.allure = (window._ld ? 'avance médiane ' + Math.round(window._ld.slice().sort((a,b)=>a-b)[window._ld.length>>1]) + ' m (9e décile ' + Math.round(window._ld.slice().sort((a,b)=>a-b)[Math.floor(window._ld.length*.9)]) + ' m, max ' + Math.round(Math.max(...window._ld)) + ' m ; en temps : médiane ' + Math.round((window._lt||[0]).slice().sort((a,b)=>a-b)[(window._lt||[0]).length>>1]) + ' s, 9e décile ' + Math.round((window._lt||[0]).slice().sort((a,b)=>a-b)[Math.floor((window._lt||[0]).length*.9)]) + ' s) — ' : '') + JSON.stringify(state.bstats || {}) + (window._rd ? ` lapiner: ${window._rd.length} échantillons, dist max ${Math.round(Math.max(...window._rd.map(q => q[0])))} m (r=${Math.round(window._rd[0][2])}), au bois ${Math.round(100 * window._rd.filter(q => q[1] > 0.35).length / window._rd.length)} %` : '') + ` vitesse moy ${m.toFixed(1)} écart ${sd.toFixed(1)} m/s (${S.length})`; }
      const BB = state.body; ev.modes = JSON.stringify(window._modes); ev.physio = `fondMin=${Math.round(window._minF)} piqueux=${Math.round(BB.foot.fond)}% cheval=${Math.round(BB.horse.fond)}% dist=${Math.round(window._dist)}m`;
      ev.hallali = window._hcT0 ? `début ${Math.round(window._hcT0)}s, fin ${Math.round(t)}s (${Math.round(t - window._hcT0)}s), crochets ${window._hcCro}/${window._hcMax}, avance [${(window._hcLd || []).slice(-30).join(',')}]` : 'aucun'; ev.prof = Object.entries(window._prof || {}).filter(([k, v]) => v.mx > 15).map(([k, v]) => `${k}: max ${Math.round(v.mx)} ms (${v.n})`).join(' | '); ev.pics = (window._spk || []).slice(0, 12).join(' ; '); ev.lent = `max ${Math.round(window._mx || 0)} ms, ${window._slow || 0} pas > 12 ms`; ev.teteHaute = Math.round(100 * (window._hH || 0) / Math.max(1, window._hN || 0)) + '%'; ev.retenue = Math.round(window._ret || 0) + 's'; ev.defauts = (state.defauts || []).join(',') + (state.quietT > 20 ? ' +' + Math.round(state.quietT) : ''); ev.taille = CONFIG.mapSize; ev.carte = MAP_KEY; ev.derobe = window._derobe || 0; ev.rapp = pack.filter(h => h.rapp).length; ev.auCamion = pack.filter(h => h.mode === 'CAMION').length; ev.durHallali = window._tiredT ? Math.round(t - window._tiredT) + 's' : '-'; ev.rapprocher = Math.round(state.nightLen) + 'm'; ev.change = wildlife.filter(w => w.same).length;
      return { rail: (typeof RAIL !== 'undefined' ? RAIL.pts.length + ' m de voie ferrée, ' : '') + ((state.chron || state.journal || []).filter ? '' : '') + 'ruses rail=' + (state.chron || []).filter(c => c.k === 'rail').length + ' (défauts ensuite : ' + (state.chron || []).filter((c, i, A) => c.k === 'defaut' && A.slice(0, i).some(d => d.k === 'rail' && c.t - d.t < 90)).length + ')', suiv: followers.length + ' suiveurs, adresse moy. ' + (followers.reduce((a, f) => a + f.skill, 0) / Math.max(1, followers.length)).toFixed(2) + ', rapports ' + (state.reports || []).length + ' (lui ' + (state.reports || []).filter(r => r.genuine).length + ')' + ', portés au piqueux ' + ((state.rapStats || {}).n || 0) + (state.rapStats && state.rapStats.n ? ' (en ' + Math.round(state.rapStats.dt / state.rapStats.n) + ' s en moy.)' : '') + ' ; ' + Object.keys(state.bstats || (typeof BSTAT !== 'undefined' ? BSTAT : {})).filter(k => /^suiveur:/.test(k)).map(k => k.slice(8) + '=' + (state.bstats || BSTAT)[k]).join(' ') + ' ; en route hors allée ' + (window.__al ? window.__al.hors + '/' + window.__al.n + ' (écart max ' + Math.round(window.__al.md) + ' m ; par mode [n, hors case, à plus de 9 m] ' + JSON.stringify(window.__al.m) + ' ' + (window.__al.log || []).join(' | ') + ')' : '?') + ' superposés ' + followers.filter(f => followers.some(o => o !== f && Math.hypot(o.x - f.x, o.z - f.z) < 2)).length, prof: state.profile ? state.profile.name + ' (fond x' + state.profile.robust.toFixed(2) + ', ' + state.profile.habit + ')' : '', t: Math.round(t), fin: state.gameStarted ? '(en cours)' : document.getElementById('start-screen').innerText.split('\n').filter(Boolean).slice(0,2).join(' — '),
        terrier: (state.rattaque ? `rattaques=${state.rattaque} (${state.rattaqueWhy}) ` : '') + (terreT ? `terré à ${Math.round(terreT)}s, sauté à ${Math.round(boltT||0)}s, fin à ${Math.round(t)}s (${boltT ? Math.round(t - boltT) + ' s après le saut' : '-'})` : 'pas de terrier'), hd: (state.chron||[]).filter(e=>/harde|change/.test(e.k)).map(e=>e.k+'@'+Math.round(e.t)).join(',') + ' | fin@' + Math.round(window._tiredT||0) + ' ' + JSON.stringify(Object.fromEntries(Object.entries(state.bstats||{}).filter(([k])=>/ultime|tapi|fins|file-devant|passe-dessus|comprend|glisser|bourre|coiff|encercl|dans-les-chiens/.test(k)))), ms: (ms/steps).toFixed(2), ev: JSON.stringify(ev), fan: fan.join(','), log };
    }, {maxT, verbose, process_env_NAIVE: !!process.env.NAIVE, process_env_COUPE: !!process.env.COUPE});
    if (verbose) out.log.forEach(l => console.log('   ' + l));
    console.log('RELANCERS', await page.evaluate(() => { const R = window._rlS || { n: 0, why: [] }; return R.n + (state.hideMax != null ? ' (compte ' + state.hideMax + ')' : '') + ' : ' + R.why.join(' | '); }));
    // (v9.82) FILMCHK=1 : la chasse est enregistrée (comme en jeu, toutes les 0,25 s), puis le film est déroulé image par image ;
    // à chaque image, le sujet est-il caché à la caméra (relief, tronc, couronne, mur) ? la caméra est-elle dans un tronc ?
    if (process.env.FILMCHK) console.log('FILMCHK', await page.evaluate(() => {
      const hit = (x, y, z) => { const g = groundHeight(x, z); if (y < g + 0.25) return 'relief'; let h = null;
        obsEach(x, z, o => { if (h) return; const d = Math.hypot(x - o.x, z - o.z); if (o.b || o.r >= 1.4) { if (d < o.r + 0.2 && y < g + (o.b ? 6 : 3)) h = 'mur'; return; }
          const sc = Math.max(0.42, o.r / 0.6); if (d < 0.45 * sc + 0.15 && y < g + 6 * sc) h = 'tronc'; else { const u = d / (2.8 * sc), v = (y - g - 6.6 * sc) / (2.8 * sc); if (u * u + v * v < 1) h = 'couronne'; } }); return h; };
      const why = (P, W) => { const dx = W.x - P.x, dy = W.y - P.y, dz = W.z - P.z, L = Math.hypot(dx, dy, dz); if (L < 1.2) return null; const n = Math.min(40, Math.ceil(L / 0.6));
        for (let i = 1; i <= n; i++) { const k = i / n; if (k * L < 1.0 || (1 - k) * L < camera.near) continue;
          const h = hit(P.x + dx * k, P.y + dy * k, P.z + dz * k); if (h) return h; } return null; };   // (ce qui est en deçà du plan de coupe n'est pas dessiné)
      const A = window._egA || [false, 'La chasse n’est pas finie', false]; if (!FILM.rec) return 'pas d’enregistrement';
      if (!filmStart(A[0], A[1], false, true)) return 'film non lancé';
      const out = { n: 0, cache: 0, par: {}, dansTronc: 0, plans: {}, run: 0, long: 0, max: 0 }; let k = 0;
      while (FILM.on && k++ < 30 * 400) { filmStep(1 / 30); const g = FILM.cur; if (!g || !FILM.on) continue; out.n++;
        const w = why(FILM.v1, camera.position), key = g.rig || g.cam || '?'; const pl = out.plans[key] || (out.plans[key] = [0, 0]); pl[0]++;
        if (w) { out.cache++; out.par[w] = (out.par[w] || 0) + 1; pl[1]++; out.run++; out.max = Math.max(out.max, out.run); if (out.run === 30) out.long++; } else out.run = 0;
        const c = camera.position, h0 = hit(c.x, c.y, c.z); if (h0 === 'tronc' || h0 === 'mur') out.dansTronc++; }
      return `${out.n} images de film ; sujet caché ${out.cache} (${(100 * out.cache / (out.n || 1)).toFixed(1)} %) ${JSON.stringify(out.par)} ; caméra dans un tronc ou un mur ${out.dansTronc} ; caché plus d'une seconde d'affilée : ${out.long} fois (au plus ${(out.max / 30).toFixed(1)} s) ; par caméra [images, cachées] ${JSON.stringify(out.plans)}`; }));
    if (process.env.IQSTAT) console.log('IQSTAT', await page.evaluate(() => { const Q = window._iqS, n = Math.max(1, Q.n), p = v => (100 * v / n).toFixed(0) + ' %';
      return `${Q.n} s de fuite : couvert moyen ${(Q.cov / n).toFixed(2)}, tenue de la voie ${(Q.fac / n).toFixed(2)}, vitesse des chiens sur ce sol ${(Q.hnd / n).toFixed(2)} ; en montée ${p(Q.up)}, en descente ${p(Q.dn)} ; caché du chien de tête par le relief ${p(Q.crt)} ; ruses de terrain ${JSON.stringify(Object.fromEntries(Object.entries(state.bstats || {}).filter(([k]) => /^iq-/.test(k))))}`; }));
    if (process.env.FRAIS) console.log('FRAIS', await page.evaluate(() => JSON.stringify([_fr, (state.anciens || []).map(a => [Math.round(a.t), a.e]), (state.chron || []).filter(e => e.k === 'frais').map(e => Math.round(e.t) + ' ' + e.txt)])));
    if (process.env.LOOPS) console.log('LOOPS', await page.evaluate(() => { const L = _lpS; return `${L.n} s de fuite, ${(L.path / 1000).toFixed(1)} km ; le plus loin du lancer ${Math.round(L.far)} m ; boucles (plus grand écart au départ de chacune, m) : [${L.loops.join(', ')}]${L.mx > 0 ? ' + en cours ' + Math.round(L.mx) : ''} ; profil : ${state.profile.name} ${state.profile.habit}${state.profile.etranger ? ' étranger' : ''} ; voie refaite par ${JSON.stringify(L.rb)} ; ${JSON.stringify(Object.fromEntries(Object.entries(state.bstats || {}).filter(([k]) => /boucle|retour|rabat|crochet|double|vieille|bonne-voie/.test(k))))} ; ${wildlife.filter(w => w.same).length + 1} lièvres au pays (${state.faune ? state.faune.cat : '?'})`; }));
    // (v10.70) la part de sa fuite où il repasse, dans le même sens, à moins de 8 m d'une voie qu'il a faite plus d'une minute avant ; et le plus grand écart au lancer de chaque boucle
    if (process.env.LOOPS) console.log('REPASSE', await page.evaluate(() => { const T = []; for (let i = state.launchIdx || 0; i < mainLog.length; i++) { const q = mainLog[i], l = T[T.length - 1]; if (q.night) continue; if (!l || Math.hypot(q.x - l.x, q.z - l.z) > 4) T.push({ x: q.x, z: q.z, t: q.t }); }
      let n = 0, rev = 0; const dir = i => { const a = T[Math.max(0, i - 2)], b = T[Math.min(T.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; };
      for (let i = 0; i < T.length; i++) { const [ux, uz] = dir(i); let m = 0, r = 0; for (let j = 0; j < i; j++) { if (T[i].t - T[j].t < 60) break; if (Math.hypot(T[i].x - T[j].x, T[i].z - T[j].z) < 8) { const [vx, vz] = dir(j), c = ux * vx + uz * vz; if (c > 0.6) m = 1; else if (c < -0.6) r = 1; } } n += m; rev += r; }
      const B = state.bstats || {}; return `${T.length ? (100 * n / T.length).toFixed(1) : 0} % dans le même sens, ${T.length ? (100 * rev / T.length).toFixed(1) : 0} % à contresens ; ${JSON.stringify(Object.fromEntries(Object.entries(B).filter(([k]) => /passage|deux-li|fou|rappel/.test(k))))}`; }));
    if (process.env.AVANCE) require('fs').writeFileSync(process.env.AVANCE, JSON.stringify(await page.evaluate(() => window._av || [])));   // AVANCE=fichier.json : toutes les 2 s après le lancer : temps, état, avance (m, s), vitesse du lièvre, du chien de tête, sentiment, chiens à la voie, fond, terrain
    if (process.env.LOOPS && process.env.TRACE) require('fs').writeFileSync(process.env.TRACE, JSON.stringify(await page.evaluate(() => ({ tr: _lpS.tr || [], lim: CONFIG.pathLimit, profil: state.profile.name, habit: state.profile.habit, etranger: !!state.profile.etranger, loop: state.loop ? { n: state.loop.n, R: Math.round(state.loop.R) } : null }))));   // TRACE=fichier.json : la voie du lièvre, un point toutes les 2 s de fuite
    if (process.env.FACE) console.log('FACE', await page.evaluate(() => { const F = _fcS, m = F.run / 60; return `retours sur les chiens : ${F.ep} épisodes en ${m.toFixed(1)} min de fuite (${(F.ep / Math.max(0.1, m)).toFixed(2)}/min), ${(100 * F.face / Math.max(1, F.run)).toFixed(1)} % du temps ; ${JSON.stringify(F.by)}`; }));
    if (process.env.MEUTE) console.log('MEUTE', await page.evaluate(() => { const M = _mtS, pc = (a, b) => (100 * a / Math.max(1, b)).toFixed(2) + ' %';
        return `chiens fondus (deux à moins de 40 cm) ${pc(M.pile, M.n)} des pas, en tas (trois et plus) ${pc(M.tas3, M.n)} ; un chien dans l'animal ${pc(M.inAnim, M.an)} des pas où on le voit ; bout de voie en pleine course : ${M.vd}, dont arrêtés net (moins de 2,5 m parcourus en 1,2 s) ${M.net} ; surallées ${(state.bstats || {})['chien-suralle'] || 0} (+${(state.bstats || {})['chien-suralle-double'] || 0} sur un double) ; chiens « sur la voie » plantés plus d'une seconde ${M.stopN}\n   fondus par modes : ${JSON.stringify(Object.entries(M.why).sort((u, v) => v[1] - u[1]).slice(0, 8))}\n   arrêts nets, causes : ${JSON.stringify(M.nwhy)}`; }));
    if (process.env.CHIENS) console.log('CHIENS', await page.evaluate(() => JSON.stringify(window._dgS)));
    if (process.env.PHYS) console.log('PHYS', await page.evaluate(() => JSON.stringify(window._phS)));
    if (process.env.MESBOIS) console.log('BOIS-MESURE', await page.evaluate(() => { const M = _mbS; return `animal en course dans un tronc : ${(100 * M.anIn / Math.max(1, M.an)).toFixed(2)} % des pas (pire ${M.aMax.toFixed(2)} m) ; chiens en mouvement dans un tronc : ${(100 * M.dIn / Math.max(1, M.dn)).toFixed(2)} % (pire ${M.dMax.toFixed(2)} m)`; }));
    if (process.env.RUSELEAD) console.log('AVANCE-RUSES', await page.evaluate(() => { const L = window._rl, ok = L.filter(r => !r.fin), s = ok.map(r => r.l).sort((a, b) => a - b);
      return `${L.length} ruses (${ok.length} hors fins de chasse) ; avance min ${s[0] ?? '-'} médiane ${s.length ? s[s.length >> 1] : '-'} m ; ` + L.map(r => `${r.k}@${r.t}s ${r.l}m (chien ${r.d}m)${r.fin ? ' fin' : ''}`).join(' · '); }));
    if (process.env.RUSELOG) console.log('RUSES', (await page.evaluate(() => window._ru.list.map(r => `${r.k}@${Math.round(r.t0)}s q${r.q} avance ${Math.round(r.l0)}→${Math.round(r.l1)} (min ${Math.round(r.lmin)}) ${Math.round(r.dur)}s → ${r.st1}${r.vuP ? ' VU-PENDANT' : ''}${r.vuA != null ? ' VU+' + r.vuA + 's@' + r.vuD + 'm' : ''}${r.k === 'rabat' ? ' [' + r.par + ']' : ''}`))).join('\n   '));
    if (process.env.ALLURELOG) console.log('ALLURES', await page.evaluate(() => { const A = window._al, T = {}; for (const k in A) { const [m, c] = k.split(':'); T[m] = (T[m] || 0) + A[k]; }
        return Object.keys(A).sort().map(k => `${k} ${Math.round(A[k])}s (${Math.round(100 * A[k] / T[k.split(':')[0]])} %)`).join(' · '); }));
    if (process.env.HCLOG) console.log((await page.evaluate(() => window._hcl)).join('\n'));
    // (v10.00) la première ruse permise (après le lancer), les courses sur chemin (m), les ruses retenues avant, le premier parti devenu l'animal de chasse
    console.log('PREMIERE-RUSE', await page.evaluate(() => { const B = state.bstats || {}, rr = Object.keys(B).filter(k => /^ruse-retenue|^chemin:|premier-parti|dérobé|répit/.test(k)).map(k => k + ' ' + B[k]).join(', ') + ` ; temps ${state.weather && state.weather.key} voieJour ${(state.voieJour || 1).toFixed(2)} W ${wxScent('LIEVRE').toFixed(2)} ; lièvres ${state.faune && state.faune.nLiev}`;
      return `lancé à ${Math.round(state.launchT ?? -1)} s ; ruses permises ${state.ruseFreeAt != null ? Math.round(state.ruseFreeAt - state.launchT) + ' s après' : 'jamais (compte ' + Math.round(state.ruseFreeT || 0) + ', horloge ' + Math.round(state.ruseClock || 0) + ')'} ; chemins ${JSON.stringify(state.roadRunLog || [])} ; ${rr}`; }));
    console.log('SUIVI', await page.evaluate(() => { const S = (window._sv || []).slice().sort((a, b) => a - b), q = k => S.length ? Math.round(S[Math.floor(k * (S.length - 1))]) : '-';
        return `joueur → chien le plus proche qui chasse : médiane ${q(0.5)} m, 3/4 ${q(0.75)} m, 9/10 ${q(0.9)} m ; à plus de 300 m (hors de voix) ${S.length ? Math.round(100 * S.filter(x => x > 300).length / S.length) : '-'} % du temps ; parcouru ${((window._dist || 0) / 1000).toFixed(1)} km${window._ccT ? `, dont ${Math.round(window._ccT / 60)} min à couper au court` : ''}${state.coupeSaid ? ' ; conseil « coupez au court » donné' : ''}`; }));
    if (process.env.REATT) console.log('REATTAQUE', await page.evaluate(() => `à ${JSON.stringify(window._reat || [])} s ; ${state.nFautes || 0} faute(s) ; ${(state.chron || []).filter(e => ['lance', 'quete', 'faute', 'pris', 'perdu'].includes(e.k)).map(e => Math.round(e.t) + 's ' + e.txt).join(' | ')}`));
    console.log('HARDE', out.hd); console.log('SUIVEURS', out.suiv); console.log('RAIL', out.rail); console.log(`RES ${animal} ${level} ${/VICTOIRE|PRIS|hallali/i.test(out.fin) ? 'PRIS' : 'RATÉ'} ${Math.round(out.t/60)}min voie=${JSON.parse(out.ev).voie} déf=[${JSON.parse(out.ev).defauts}] carte=${JSON.parse(out.ev).carte}/${JSON.parse(out.ev).taille} | ${out.fin.slice(0,110)}`); console.log('   TERRIER: ' + out.terrier); console.log('   ' + out.prof); console.log(`[${animal} ${level} #${r+1}] ${Math.floor(out.t/60)}min${out.t%60}s | ${out.fin} | ${out.ms} ms/pas\n   ${out.ev}\n   fanfares: ${out.fan}${errors.length ? '\n   ERREURS: ' + errors.slice(0,3).join(' ; ') : ''}`);
    await page.close();
  }
  await browser.close();
})();
