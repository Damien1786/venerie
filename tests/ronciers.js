// (v9.70) Les ronciers du lapin : des massifs confluents, des ronciers moyens et des touffes isolées, assez proches pour que le lapin passe de l'un à l'autre.
// Sur deux territoires au lapin, on regroupe les cases de roncier (FOURRE) des champs en ronciers d'un seul tenant (8-voisinage),
// puis on mesure : leur nombre, leur taille (m²), la part de surface dans des massifs (> 40 m²), et pour chacun la distance au roncier le plus proche
// (le découvert à traverser), et la part des champs couverte de ronces. Attendu : des tailles variées (touffes < 5 m² ET massifs > 40 m²), la moitié au moins
// des ronciers à 8 m ou moins d'un voisin, au moins 15 % de la surface des champs en ronces, et des ronces dans 7 champs sur 10 au moins (v9.69 : trop clairsemé).
// Usage : node tests/ronciers.js [fichier=simulateur_venerie_pro.html]
const { chromium } = require('playwright'); const path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.argv[2] || 'simulateur_venerie_pro.html');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
  for (const [map, seed] of [['PLAINE', 11], ['BOCAGE', 12]]) {
    const p = await b.newPage({ viewport: { width: 800, height: 500 } }); p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto(JEU); await p.waitForTimeout(200);
    await p.evaluate(([m, s]) => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: m, seed: s, animal: 'LAPIN', level: 'DEBUTANT', hareMount: 'PIED', autostart: true })), [map, seed]);
    await p.reload({ timeout: 240000 }); await p.waitForFunction(() => typeof landMap !== 'undefined' && document.getElementById('map-preview'), null, { timeout: 300000 });
    const r = await p.evaluate(() => { const N = MAPN, F = T_.FOURRE.id, ok = new Set([T_.PRAIRIE.id, T_.JACHERE.id, T_.PATURE.id, T_.LANDE.id, F]);
      const lab = new Int32Array(N * N).fill(-1), comp = []; const st = [];
      for (let k = 0; k < N * N; k++) { if (landMap[k] !== F || lab[k] >= 0) continue; const b = blocks[parcelMap[k]]; if (!b || !ok.has(b.type.id)) continue;   // les ronciers des champs (pas les fourrés des bois)
        const id = comp.length; let n = 0; lab[k] = id; st.push(k);
        while (st.length) { const q = st.pop(); n++; const i = q % N, j = q / N | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= N || c >= N) continue; const m = c * N + a; if (landMap[m] === F && lab[m] < 0) { lab[m] = id; st.push(m); } } }
        comp.push(n); }
      // le découvert au plus proche voisin : une propagation depuis tous les ronciers à la fois (jusqu'à 40 m) ; deux fronts qui se rencontrent donnent l'écart
      const D = new Uint8Array(N * N), L = new Int32Array(N * N).fill(-1), gap = new Float32Array(comp.length).fill(99); let Q = [];
      for (let k = 0; k < N * N; k++) if (lab[k] >= 0) { L[k] = lab[k]; Q.push(k); }
      for (let d = 0; d < 40 && Q.length; d++) { const nq = [];
        for (const q of Q) { const i = q % N, j = q / N | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= N || c >= N) continue; const m = c * N + a;
            if (L[m] < 0) { L[m] = L[q]; D[m] = d + 1; nq.push(m); } else if (L[m] !== L[q]) { const g = D[m] + D[q] + 1 - 1; if (g < gap[L[q]]) gap[L[q]] = g; if (g < gap[L[m]]) gap[L[m]] = g; } } }
        Q = nq; }
      const sz = comp.slice().sort((a, b) => a - b), q = f => sz.length ? sz[Math.floor(f * (sz.length - 1))] : 0, G = Array.from(gap).sort((a, b) => a - b), tot = comp.reduce((s, v) => s + v, 0);
      return { n: comp.length, tot, p50: q(0.5), p90: q(0.9), max: q(1), petits: comp.filter(v => v < 5).length, massifs: comp.filter(v => v > 40).length, partMassifs: tot ? Math.round(100 * comp.filter(v => v > 40).reduce((s, v) => s + v, 0) / tot) : 0,
        ...(() => { let A = 0, nF = 0, nR = 0, cov = []; for (const b of blocks) { if (b.n < 400 || !ok.has(b.type.id)) continue; let f = 0; for (let z = Math.floor(b.z0); z <= b.z1; z++) for (let x = Math.floor(b.x0); x <= b.x1; x++) { const k = cellIdx(x, z); if (parcelMap[k] === b.id && landMap[k] === F) f++; }
          A += b.n; nF++; if (f > 0.02 * b.n) nR++; cov.push(f / b.n); } cov.sort((a, b) => a - b); return { couv: A ? Math.round(100 * tot / A) : 0, champsTot: nF, champsR: nR, couvMed: cov.length ? Math.round(100 * cov[cov.length >> 1]) : 0 }; })(),
        gapMed: G.length ? G[Math.floor(G.length / 2)] : 99, gap8: G.length ? Math.round(100 * G.filter(v => v <= 8).length / G.length) : 0, gap15: G.length ? Math.round(100 * G.filter(v => v <= 15).length / G.length) : 0, champs: window._ronciers };
    });
    console.log(`${map} : ${r.n} ronciers (${r.tot} m²) dans ${r.champsR} champs sur ${r.champsTot} (couvert : ${r.couv} % de la surface des champs, médiane par champ ${r.couvMed} %) · taille médiane ${r.p50} m², 9e décile ${r.p90} m², le plus grand ${r.max} m² · ${r.petits} touffes < 5 m², ${r.massifs} massifs > 40 m² (${r.partMassifs} % de la surface) · découvert jusqu'au voisin : médiane ${r.gapMed} m, ≤ 8 m pour ${r.gap8} %, ≤ 15 m pour ${r.gap15} %`);
    if (!(r.petits > 0 && r.massifs > 0 && r.gap8 >= 50 && r.couv >= 15 && r.champsR >= 0.7 * r.champsTot)) { bad++; console.log('   ← pas assez varié, ou trop clairsemé'); }
    await p.close();
  }
  console.log(bad ? `ÉCHEC (${bad})` : 'OK — ronciers variés, confluents ou isolés, à portée les uns des autres'); await b.close(); process.exit(bad ? 1 : 0); })();
