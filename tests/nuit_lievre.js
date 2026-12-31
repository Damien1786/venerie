// (v10.57) La nuit du lièvre : ce qu'il reste de la voie au gagnage et sur la retirée selon la nuit, les voies des autres lièvres, le lien entre le rapprocher et la menée.
// Usage : node tests/nuit_lievre.js '{"pluie":true}'   (sans argument : une nuit ordinaire) ; MAP=PLAINE, SAISON=HIVER, NIV=EXPERT
const { chromium } = require('playwright'), path = require('path'), N = JSON.parse(process.argv[2] || '{"pluie":false,"gel":false,"lune":false,"bouq":false,"inv":false}');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 500, height: 300 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 240000 });
  await p.evaluate(([M, S, L]) => { setMapChoice(M); sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 11, animal: 'LIEVRE', season: S, level: L, hareMount: 'CHEVAL', autostart: true, pick: { peuple: 'RICHE' } })); }, [process.env.MAP || 'PLAINE', process.env.SAISON || 'HIVER', process.env.NIV || 'INTERMEDIAIRE']);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(n => { window.FORCE_WX = 'COUVERT'; window.FORCE_VJ = 1; window.FORCE_NUIT = n; startGame(); }, N); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  const r = await p.evaluate(() => { state.isPaused = true; const m = CONFIG.houndMinQuality, part = L => L.length ? +(L.filter(q => trailQuality(q) > m).length / L.length).toFixed(2) : null, G = mainLog.filter(q => q.gag), R = mainLog.filter(q => q.ret), W = wildlife.filter(w => w.nuit);
    const near = W.filter(w => w.log.some(q => q.gag && Math.hypot(q.x - state.quete.x, q.z - state.quete.z) < 70)).length;
    const o = { nuit: state.nuit, long: state.nightLen, gagnage: part(G), retiree: part(R), n: [G.length, R.length], autres: W.length, memeChamp: near, qAutres: W.map(w => part(w.log)), pointsAutres: W.map(w => w.log.length), dit: nuitDit() };
    // le tirage : sur 4000 matins d'hiver
    const F = window.FORCE_NUIT, V = window.FORCE_VJ; window.FORCE_NUIT = undefined; window.FORCE_VJ = 0; const S = { pluie: 0, gel: 0, grande: 0, bas: 0, basBon: 0, haut: 0, hautBon: 0 }, w0 = state.weather, v0 = state.voieJour, n0 = state.nuit;
    for (let i = 0; i < 4000; i++) { state.weather = tirerTemps(); state.voieJour = 0.85 + 0.3 * Math.random(); const n = tirerNuit(); for (const k of ['pluie', 'gel', 'grande']) if (n[k]) S[k]++; if (n.K < 0.6) { S.bas++; if (state.voieJour > 1.02) S.basBon++; } if (n.K > 1.12) { S.haut++; if (state.voieJour > 1) S.hautBon++; } }
    state.weather = w0; state.voieJour = v0; state.nuit = n0; window.FORCE_NUIT = F; window.FORCE_VJ = V; o.tirage = S; return o; });
  console.log(JSON.stringify(r)); console.log('erreurs', errs.slice(0, 3)); await b.close(); })();
