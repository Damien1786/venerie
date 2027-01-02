// (v10.80) Les chiens ne restent plus bloqués et ne reculent plus : fossés (à sec, en eau), rangées de troncs serrés, cul-de-sac de troncs, haies.
//  On trace une voie toute droite qui passe l'obstacle, douze chiens à la voie derrière ; on relève en combien de temps ils sont passés, et ce qu'ils ont fait à reculons (déplacement à l'opposé du nez).
//  Chaque cas est joué dans les quatre directions : le défaut d'avant (le cap lu à l'envers) ne se montrait que pour la moitié des caps.
// Usage : node tests/chiens_bloques.js   (FILE=… pour une autre copie du jeu ; MAP=…)
const { chromium } = require('playwright'); const path = require('path');
const JEU = 'file://' + path.resolve(__dirname, '..') + '/' + (process.env.FILE || 'simulateur_venerie_pro.html');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 800, height: 500 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await p.goto(JEU, { timeout: 240000 });
  await p.evaluate(M => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: M, seed: 7, animal: 'LIEVRE', level: 'DEBUTANT', hareMount: 'CHEVAL', autostart: true, season: 'AUTOMNE' })), process.env.MAP || 'BOCAGE');
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 });
  await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted && !START_BUSY, null, { timeout: 300000 });
  const r = await p.evaluate(() => { renderer.render = () => {}; state.isPaused = true; const L = CONFIG.mapLimit - 200, out = {}, DT = 1 / 30;
    const sec = (x, z) => { const t = getTerrainData(x, z); return !t.water && !t.ditch && t !== T_.FOURRE && t !== T_.HAIE && !fenceMap[cellIdx(x, z)] && !(VINES.size && vineSysAt(x, z)); };
    const libre = (x, z, r) => obsFree(x, z, r);
    state.hasLaunched = true; animalGroup.position.set(L, 0, L); animalGroup.visible = false; state.animalState = 'FLUSH';
    const joue = (x, z, ux, uz, D0, D1) => { mainLog.length = 0; for (let s = -25; s <= D1 + 60; s += 1) mainLog.push({ x: x + ux * s, z: z + uz * s, t: state.elapsed, q: 1, f: 1, s: 1, str: 1 });
      const P = pack.slice(0, 12); pack.forEach((h, i) => { h.jp = null; h.hj = null; h.av = {}; if (i >= 12) { h.mesh.position.set(-L, 0, -L + i * 3); h.mode = 'CAMION'; return; } const k = (i / 3 | 0) * 1.4 + 2, e = (i % 3 - 1) * 0.9; h.mesh.position.set(x - ux * k - uz * e, 0, z - uz * k + ux * e); lookFlat(h.mesh, h.mesh.position.x + ux, h.mesh.position.z + uz); h.stamina = 100; h.fourbu = null; h.stunT = 0; h.wireT = 0; h.prey = null; });
      let rec = 0, t = 0; const fin = new Map(), cible = mainLog.length - 1;
      for (; t < 30 && fin.size < P.length; t += DT) { state.elapsed += DT; for (const h of P) { if (fin.has(h)) continue; const q = h.mesh.position, s = (q.x - x) * ux + (q.z - z) * uz; if (s > D1) { fin.set(h, t); continue; } h._ox = q.x; h._oz = q.z; let i = Math.max(h._i || 0, Math.round(s + 25) + 2); i = Math.min(cible, i); const pt = mainLog[i]; h.mode = 'VOIE'; moveDog(h, pt.x + uz * (h.lane || 0), pt.z - ux * (h.lane || 0), houndV() * (h.vigor || 1), DT); }
        packSeparate(); for (const h of P) { if (fin.has(h)) continue; const q = h.mesh.position, a = h.mesh.rotation.y, l = h.mesh.getWorldDirection(new THREE.Vector3()), av = ((q.x - h._ox) * l.x + (q.z - h._oz) * l.z); if (av < -0.25 * DT) rec += -av; houndJump(h, q, DT); } }
      return { n: fin.size, t: Math.max(0, ...fin.values(), fin.size < P.length ? 30 : 0), rec }; };
    const DIR = [[0, 1], [0, -1], [1, 0], [-1, 0]], ajoute = (c, o) => { const q = out[c] || (out[c] = { cas: 0, passes: 0, tous: 0, tMax: 0, rec: 0, recMax: 0, ex: [] }); q.cas++; q.passes += o.n; q.tous += 12; q.tMax = Math.max(q.tMax, +o.t.toFixed(1)); q.rec = +(q.rec + o.rec).toFixed(1); q.recMax = Math.max(q.recMax, +o.rec.toFixed(1)); if (o.n < 12 && q.ex.length < 3) q.ex.push(o.ou); };
    // un pré nu
    const pre = () => { for (let n = 0; n < 60000; n++) { const x = (Math.random() * 2 - 1) * L, z = (Math.random() * 2 - 1) * L; let ok = true; for (let a = -30; a <= 45 && ok; a += 5) for (let e = -30; e <= 45 && ok; e += 5) if (!sec(x + a, z + e) || !libre(x + a, z + e, 2)) ok = false; if (ok) return { x, z }; } return null; };
    const PR = pre() || { x: 0, z: 0 };
    const pose = T => T.map(([x, z, r]) => { const k = ((x + GOFF) / 8 | 0) * 4096 + ((z + GOFF) / 8 | 0); let c = obsGrid.get(k); if (!c) obsGrid.set(k, c = []); const o = { x, z, r }; c.push(o); return [c, o]; }), ote = A => A.forEach(([c, o]) => c.splice(c.indexOf(o), 1));
    for (const [ux, uz] of DIR) { const at = (a, e, r) => [PR.x + ux * a - uz * e, PR.z + uz * a + ux * e, r];
      ajoute('pré nu', { ...joue(PR.x, PR.z, ux, uz, 0, 30), ou: '' });
      let A = pose([-1.6, -0.8, 0, 0.8, 1.6].map(e => at(10, e, 0.35))); ajoute('5 troncs côte à côte', { ...joue(PR.x, PR.z, ux, uz, 0, 22), ou: ux + ',' + uz }); ote(A);
      A = pose([[12, -1.4], [12, -0.7], [12, 0], [12, 0.7], [12, 1.4], [11.2, -1.7], [11.2, 1.7], [10.4, -1.9], [10.4, 1.9]].map(([a, e]) => at(a, e, 0.35))); ajoute('cul-de-sac de troncs', { ...joue(PR.x, PR.z, ux, uz, 0, 24), ou: ux + ',' + uz }); ote(A);
      A = pose([-3, -2.2, -1.4, -0.6, 0.6, 1.4, 2.2, 3].map(e => at(10, e, 0.3))); ajoute('porte étroite entre troncs', { ...joue(PR.x, PR.z, ux, uz, 0, 22), ou: ux + ',' + uz }); ote(A); }
    // les vrais fossés du pays : en travers, puis de biais ; et les ruisseaux
    let nF = 0, nE = 0; for (let n = 0; n < 200000 && (nF < 16 || nE < 12); n++) { const x = (Math.random() * 2 - 1) * L, z = (Math.random() * 2 - 1) * L, t = getTerrainData(x, z), f = t.ditch, e = t.water === 1 || t.water === 2; if (!f && !e || f && nF >= 16 || e && nE >= 12) continue;
      const [ux, uz] = DIR[(f ? nF : nE) % 4], x0 = x - ux * 12, z0 = z - uz * 12; if (!sec(x0, z0)) continue; let w = 0, ok = false; for (let s = 12; s < 30; s += 0.5) if (sec(x0 + ux * s, z0 + uz * s)) { ok = true; w = s; break; } if (!ok) continue; if (buildings.length && occSeg(x0, z0, x0 + ux * (w + 8), z0 + uz * (w + 8), 2)) continue;
      ajoute(f ? 'fossé' : 'eau (≤ 18 m)', { ...joue(x0, z0, ux, uz, 0, w + 6), ou: Math.round(x) + ',' + Math.round(z) }); if (f) nF++; else nE++; }
    return out; });
  let bad = errs.length > 0; for (const k in r) { const o = r[k], ok = o.passes === o.tous && o.tMax < 20 && o.rec / o.tous < 0.8; if (!ok) bad = true; console.log(ok ? '✔' : '✘', k.padEnd(28), `${o.cas} cas, ${o.passes}/${o.tous} chiens passés, le dernier en ${o.tMax} s ; à reculons ${(o.rec / o.tous).toFixed(2)} m par chien`, o.ex.join(' ')); }
  console.log('erreurs', errs.slice(0, 3)); console.log(bad ? 'À REVOIR' : 'TOUT EST BON'); await b.close(); process.exit(bad ? 1 : 0); })();
