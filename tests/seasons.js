const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/'; require('fs').mkdirSync(CAPT, { recursive: true });
// simulation de carrières complètes (sans 3D) : plusieurs voies, plusieurs niveaux, plusieurs saisons
const { chromium } = require('playwright');
const CASES = JSON.parse(process.argv[2] || '[["LIEVRE","INTERMEDIAIRE"]]'), NS = +(process.argv[3] || 4), REPS = +(process.argv[4] || 2), PW = null, ECOX = process.argv[5] ? JSON.parse(process.argv[5]) : null;
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  page.on('dialog', d => d.accept());
  await page.goto(JEU + 'simulateur_venerie_pro.html');
  await page.waitForFunction(() => window.MODELS_READY, null, { timeout: 300000 });
  for (const [voie, level] of CASES) for (let rep = 0; rep < REPS; rep++) {
    const res = await page.evaluate(([voie, level, NS, PW, ECOX]) => {
      if (ECOX) Object.assign(ECO, ECOX);
      localStorage.removeItem('venerie-carriere-v1'); CAREER.data = null; openCareer(); CAREER.ui0 = { mode: 'UNIQUE', voie, level }; careerCreateScreen(); carCreate(); const C = CAREER.data;
      const PWIN = PW || { DEBUTANT: 0.72, INTERMEDIAIRE: 0.62, EXPERT: 0.52 };
      const out = []; let S = null;
      const newS = () => ({ season: C.season, caisse0: C.caisse, rep0: Math.round(C.rep), days: carDays(C), obj: C.obj ? C.obj.prises : 0, cmin: C.caisse, letters: 0, acc: 0, ev: 0, evk: [], fil: '', dep: 0 });
      const hunt = (win) => {   // une journée menée par le joueur : les effets principaux de la fin de chasse
        const an = carVoie(C), T = GAME_TYPES[an], SP = carDaySpecial(C), lm = CAR.lvlMul[C.level] || 1, age = Math.random() < 0.3 ? 1.4 : Math.random() < 0.3 ? 0.8 : 1;
        const R = { animal: an, special: SP ? SP.k : null, invite: C.invite && C.invite.lid ? C.invite.by : null }; const outx = { piqueux: [] };
        const spK = R.special === 'STHUBERT' ? 1.5 : R.invite ? 1.4 : 1;
        let dRep = carHuntRep(C, an, win, lm * age * spK, 0);
        const dCash = win ? Math.round(CAR.gainWin[an] * lm * ECO.gain / 10) * 10 : 0;
        if (R.special === 'STHUBERT') { C.stHubert = C.season; C.caisse += 600; }
        if (R.special === 'OUVERTURE') dRep += 1;
        if (R.special === 'FIL') { state.profile = legAlive(C) ? legProfile(C, null) : { legende: true }; state.chron = [{ k: pickOf(['eau', 'hourvari', 'change', 'remise']) }]; dRep += carFilAfterHunt(C, R, win, outx); S.fil += win ? 'P' : 'm'; }
        if (R.invite) { const lt = C.letters.find(x => x.id === C.invite.lid); if (lt) { lt.st = 'fait'; amiAdd(C, lt.by, win ? 8 : 3); } if (!win) dRep += 1; C.invite = null; }
        dRep = Math.round(dRep * 10) / 10; C.rep = Math.max(0, Math.min(100, C.rep + dRep)); C.caisse += dCash;
        for (const d of carRoster(C, T.pack)) { d.fat = Math.min(90, d.fat + 45 + Math.random() * 20); d.hunts++; if (win) d.prises++; }
        if (Math.random() < 0.15) { const d = pickOf(C.kennel.filter(x => !x.injury)); if (d) { d.injury = { why: 'blessé', days: 5 + Math.floor(Math.random() * 10), sev: 'LEGER', care: 'VET' }; C.caisse -= CAR.vet.hound; } }
        if (huntMount(an) === 'CHEVAL') { const h = carFreshestHorse(C); if (h) h.fat = Math.min(95, h.fat + 50); }
        C.stats.hunts++; if (win) C.stats.prises++; const SS = C.seasonStats; SS.hunts++; if (win) { SS.prises++; if (R.special === 'STHUBERT') SS.sth = true; if (age > 1.2) SS.vieux = true; }
        C.history.push({ season: C.season, date: calLbl(C.date), key: calKey(C.date), animal: an, win, min: 90, note: '' });
      };
      for (let guard = 0; guard < 600 && !C.ended && out.length < NS; guard++) {
        if (!S) S = newS();
        S.cmin = Math.min(S.cmin, C.caisse);
        if (C.event) { S.ev++; const k = C.event.k; if (!/^FIL/.test(k)) S.evk.push(k);
          const V = EVENTS[k], n = V.o.length; let i = Math.random() < 0.55 ? 0 : Math.floor(Math.random() * n);
          if (k === 'FIL_PIED') i = Math.random() < 0.6 ? 0 : Math.random() < 0.6 ? 1 : 2; if (k === 'FIL_DECISIF' || k === 'FIL_RUMEUR') i = 0;
          if (Math.random() < 0.1 && !/^FIL/.test(k)) i = -1; carEventChoose(i, i < 0); if (i < 0) { C.event = null; } }
        for (const l of carLetters(C).filter(l => l.st === 'attente' && !l.seen)) { l.seen = true; S.letters++; const r = Math.random(); const ch = r < 0.45 ? 'oui' : r < 0.6 && l.type === 'DECOUPLER' ? 'valet' : r < 0.92 ? 'non' : null; if (ch) { if (ch !== 'non') S.acc++; carLetter(l.id, ch); } }
        const SP = carDaySpecial(C);
        if (SP && SP.k === 'GEL') carGelDay();
        else {
          let p = PWIN[C.level] * (OBJ_ANIM[C.voie] || 1);
          if (SP && SP.k === 'FIL') p = p * 0.55 + 0.05 * Math.min(C.fil.know, 5);
          hunt(Math.random() < p); carNext();
        }
        if (C.season !== S.season) {   // fin de saison
          const SSd = (C.seasons || []).slice(-1)[0] || {};
          S.fil = (C.legendes || []).length ? C.legendes[C.legendes.length - 1].res : (C.fil && C.fil.season !== C.season ? C.fil.res : S.fil);
          S.leg = C.leg ? `${C.leg.nom} (${C.leg.age} ans, ${C.leg.res || 'court'}, couru ${C.leg.meets}, battu ${C.leg.escapes}, leçons ${JSON.stringify(C.leg.lecons)}, marque ${C.leg.markKnown ? 'connue' : '?'})` : '-'; S.prises = SSd.prises; S.ok = SSd.ok; S.caisse1 = C.caisse; S.rep1 = Math.round(C.rep); S.staff = C.gens ? C.gens.staff.length : 0; S.kennel = C.kennel.length; S.boutons = C.boutonsN;
          out.push(S); S = null; CAREER.ui.tab = 'jour'; careerScreen();
          if (C.fil && C.legendes && C.legendes.length) out[out.length - 1].fil = C.legendes[C.legendes.length - 1].res;
        }
      }
      return { voie, level, ended: C.ended || null, seasons: out.map(s => `S${s.season} j=${s.days} obj ${s.prises}/${s.obj}${s.ok ? '✔' : '✘'} rep ${s.rep0}→${s.rep1} caisse ${s.caisse0}→${s.caisse1} (min ${s.cmin}) lettres ${s.letters}/${s.acc} imprévus ${s.ev} légende:${s.fil || '-'} pers ${s.staff} chenil ${s.kennel} boutons ${s.boutons}\n      ⭐ ${s.leg}`) };
    }, [voie, level, NS, PW, ECOX]);
    console.log(`== ${res.voie} ${res.level}${res.ended ? ' FIN: ' + JSON.stringify(res.ended) : ''}`); res.seasons.forEach(s => console.log('  ' + s));
  }
  console.log(errs.slice(0, 5)); await browser.close();
})();
