// v10.37 : le volcelest du lièvre et du lapin. Planche de dessin (sol ferme → terre molle, devant et derrière, bond, ongle perdu, lapin), et mesures :
// au sol ferme seuls les trous des ongles sont noirs ; dans la terre molle le poil fonce aussi le fond ; trois ongles devant, serrés ; quatre derrière, dont un bien en arrière (v10.38).
// Lancer : node tests/volcelest_lievre.js   (capture : captures/volcelest_lievre.png)
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/simulateur_venerie_pro.html', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
require('fs').mkdirSync(CAPT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1000, height: 700 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.goto(JEU, { timeout: 240000 }); await p.waitForFunction(() => typeof drawPrint === 'function', null, { timeout: 60000 });
  let ko = 0; const chk = (c, m) => { console.log((c ? '  ok    ' : '  ÉCHEC ') + m); if (!c) ko++; };
  const r = await p.evaluate(() => {
    const L = piedSpec('LIEVRE', { age: 'ADULTE' }), J = piedSpec('LAPIN', { age: 'ADULTE' }), T = {};
    const lit = (P, k) => { const c = document.createElement('canvas'); c.width = c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#b0a080'; x.fillRect(0, 0, 400, 400); drawPrint(x, P, 200, 200, k, true); const d = x.getImageData(0, 0, 400, 400).data; let noir = 0, fonce = 0, y1 = 0, y0 = 400;
      for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; if (l < 45) { noir++; const y = (i / 4 / 400) | 0; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } else if (l < 125) fonce++; } return { noir, fonce, long: (y1 - y0) / k }; };
    const F = { single: true, isFore: true, L: L.L * 0.74, W: L.W * 0.8 }, H = { single: true, isHind: true };
    T.avF = lit({ ...L, ...F, mou: 0 }, 40); T.arF = lit({ ...L, ...H, mou: 0 }, 40); T.arM = lit({ ...L, ...H, mou: 1 }, 40); T.arP = lit({ ...L, ...H, mou: 0, mark: 'ONGLE' }, 40); T.na = LIEVRE_ONGLES.AV.length; T.nr = LIEVRE_ONGLES.AR.length; T.L = L.L;
    T.gl = galopDe(L); T.gj = galopDe(J); T.gc = galopDe(piedSpec('CERF', { cls: 'DC' }));
    const c = document.createElement('canvas'); c.width = 1320; c.height = 900; const x = c.getContext('2d'); x.fillStyle = '#222'; x.fillRect(0, 0, 1320, 900);
    const cases = [['sol ferme, derrière posé devant', { ...L, mou: 0, pose: 'DEVANT', ecarte: 0.92 }], ['terre molle, derrière resté derrière', { ...L, mou: 1, pose: 'DERRIERE' }], ['un pied de devant seul, tendre', { ...L, mou: 0.4, pose: 'AV' }], ['un pied de derrière, ongle perdu', { ...L, mou: 0.1, mark: 'ONGLE', pose: 'AR' }], ['lapin, sol ferme', { ...J, mou: 0 }], ['lièvre las, terre tendre', { ...L, mou: 0.4, ecarte: 1.34, pose: 'DERRIERE' }]];
    // (v10.67) la mise en place : l'un derrière l'autre, ou un seul ; les ongles plus petits au sol ferme ; écartés par la fatigue
    { const n = {}; for (let i = 0; i < 2000; i++) { const q = lievrePose(L, i * 1.37, i * 0.71, 1); n[q] = (n[q] || 0) + 1; } T.poses = n; let d = 0; for (let i = 0; i < 2000; i++) if (lievrePose(L, i * 1.37, i * 0.71, 0.1) === 'DERRIERE') d++; T.las = d; T.marque = [...Array(300).keys()].some(i => lievrePose({ ...L, mark: 'ONGLE' }, i, i * 2, 1) === 'AV');
      T.deux = lit({ ...L, pose: 'DEVANT', mou: 0 }, 25).long; T.seul = lit({ ...L, pose: 'AV', mou: 0 }, 25).long; T.avM = lit({ ...L, ...F, mou: 1 }, 40); const larg = ec => { const c = document.createElement('canvas'); c.width = c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#b0a080'; x.fillRect(0, 0, 400, 400); drawPrint(x, { ...L, ...H, mou: 0, ecarte: ec }, 200, 200, 40, true); const d = x.getImageData(0, 0, 400, 400).data; let a = 400, b = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 135) { const X = (i / 4) % 400; a = Math.min(a, X); b = Math.max(b, X); } return (b - a) / 40; }; T.larg = [larg(0.92), larg(1.34)]; }
    cases.forEach(([n, P], i) => { const q = document.createElement('canvas'); q.width = q.height = 640; const y = q.getContext('2d'); y.setTransform(2, 0, 0, 2, 0, 0); loupeSol(y, 320, [104, 96, 90]); drawPrint(y, { ...P, noms: true }, 160, 141, 320 * 0.55 / Math.max(printLen(P, true), 7), true); const X = 10 + (i % 3) * 330, Y = 30 + (i / 3 | 0) * 440; x.drawImage(q, X, Y, 320, 320); x.fillStyle = '#fff'; x.font = '18px sans-serif'; x.fillText(n, X, Y - 8); });
    [[L, false, 0.4], [L, true, 0.85]].forEach(([P, las, m], i) => { const X = 1010 + i * 155; x.fillStyle = '#8d7f70'; x.fillRect(X, 30, 145, 290); x.drawImage(bondTexture(P, las, m).image, X, 30, 145, 290); x.fillStyle = '#fff'; x.fillText(las ? 'bond, à bout' : 'bond', X, 22); });
    T.img = c.toDataURL(); return T; });
  require('fs').writeFileSync(CAPT + 'volcelest_lievre.png', Buffer.from(r.img.split(',')[1], 'base64'));
  chk(r.avF.noir > 60 && r.avF.noir < 2500, `devant, sol ferme : quelques trous noirs seulement (${r.avF.noir} points sur 160 000)`);
  chk(r.arM.fonce > r.arF.fonce * 3, `derrière : la terre molle marque le poil (${r.arF.fonce} → ${r.arM.fonce} points foncés)`);
  chk(r.na === 3 && r.nr === 4, `trois ongles devant, quatre derrière (${r.na}, ${r.nr})`);
  chk(r.arF.long > 0.6 * r.L, `derrière : un trou bien en arrière des trois autres (${r.arF.long.toFixed(1)} cm du premier au dernier)`);
  chk(r.avF.long < 0.5 * r.L * 0.74, `devant : les trous serrés en tête du pied (${r.avF.long.toFixed(1)} cm)`);
  chk(r.arP.noir < r.arF.noir * 0.9, `l'ongle perdu : un trou de moins derrière (${r.arF.noir} → ${r.arP.noir})`);
  chk(r.gl === 1 && r.gj === 0.62 && !r.gc, `le bond : lièvre ${r.gl}, lapin ${r.gj}, cerf aucun`);
  chk(r.poses.AV > 200 && r.poses.AR > 200 && r.poses.DEVANT > 2 * r.poses.DERRIERE && r.las > r.poses.DERRIERE * 2 && !r.marque, `la mise en place : ${JSON.stringify(r.poses)} ; à bout, derrière resté en arrière ${r.las} fois sur 2000`);
  chk(r.deux > 1.1 * r.L && r.seul < 0.5 * r.L, `deux pieds l'un derrière l'autre (${r.deux.toFixed(1)} cm), un seul (${r.seul.toFixed(1)} cm)`);
  chk(r.avF.noir < 0.62 * r.avM.noir, `les ongles plus petits au sol ferme (${r.avF.noir} contre ${r.avM.noir} en terre molle)`);
  chk(r.larg[1] > r.larg[0] * 1.2, `les ongles écartés par la fatigue (${r.larg.map(v => v.toFixed(2)).join(' → ')} cm)`);
  chk(!errs.length, 'aucune erreur ' + errs.slice(0, 3).join(' | ')); await b.close(); process.exit(ko ? 1 : 0); })();
