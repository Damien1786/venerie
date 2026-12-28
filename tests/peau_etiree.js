// (v10.20) La peau des membres pendant la foulée : de combien chaque arête du maillage s'allonge par rapport au modèle debout (pas, trot, galop, 16 instants par foulée).
// Un pan de peau resté accroché au tronc quand l'antérieur ou le postérieur se plie se voit à des arêtes trois, quatre fois trop longues.
// Usage : node tests/peau_etiree.js [CERF,SANGLIER…]   (FILE=autre version pour comparer) ; échoue si, au galop, plus de 1 % de la longueur d'arêtes du membre s'étire de plus de 2,5 fois.
const { chromium } = require('playwright'); const path = require('path');
const L = (process.argv[2] || 'CERF,BICHE,CHEVREUIL,SANGLIER,LIEVRE').split(','), MAX = 1;
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 320, height: 200 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 110000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 90000 });
  let ko = 0;
  for (const k of L) { const r = await p.evaluate(k => { const tpl = MODELS[k], w = instModel(tpl).wrap, G = w.userData.gltf, obj = { mesh: w, phase: 0 }; let sk = null; w.traverse(o => { if (o.isSkinnedMesh && (!sk || o.geometry.attributes.position.count > sk.geometry.attributes.position.count)) sk = o; });
      const g = sk.geometry.attributes, S = sk.skeleton, nm = S.bones.map(q => q.name), N = g.position.count, kp = attrK(g.position), kw = attrK(g.skinWeight), B = [], v = new THREE.Vector3();
      for (let i = 0; i < N; i++) B.push(v.fromBufferAttribute(g.position, i).multiplyScalar(kp).applyMatrix4(sk.bindMatrix).clone());
      const bp = n => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(S.boneInverses[nm.indexOf(n)]).invert()), D = Math.abs(bp('UpperArmL').z - bp('ThighL').z);
      // les arêtes des membres : au-dessous du coude (devant), du grasset (derrière), un peu de marge au-dessus
      const ix = sk.geometry.index, E = { devant: new Map(), derriere: new Map() }, yE = bp('ForearmL').y + 0.03 * D, yS = bp('ShinL').y + 0.03 * D, zm = (bp('ForearmL').z + bp('ShinL').z) / 2;
      for (let i = 0; i < ix.count; i += 3) for (const [a, c] of [[0, 1], [1, 2], [2, 0]]) { const p = ix.getX(i + a), q = ix.getX(i + c), y = Math.min(B[p].y, B[q].y), z = (B[p].z + B[q].z) / 2, av = z > zm; if (y > (av ? yE : yS)) continue; const l = B[p].distanceTo(B[q]); if (l < 0.004 * D) continue; E[av ? 'devant' : 'derriere'].set(Math.min(p, q) + '_' + Math.max(p, q), [p, q, l, 1]); }
      const sc = B[0], M = new THREE.Matrix4(), R = [], res = [];
      const skin = i => { const o = R[i]; o.set(0, 0, 0); for (let q = 0; q < 4; q++) { const we = [g.skinWeight.getX(i), g.skinWeight.getY(i), g.skinWeight.getZ(i), g.skinWeight.getW(i)][q] * kw; if (!we) continue; const bi = [g.skinIndex.getX(i), g.skinIndex.getY(i), g.skinIndex.getZ(i), g.skinIndex.getW(i)][q]; o.addScaledVector(v.copy(B[i]).applyMatrix4(BM[bi]), we); } }; let BM = [];
      for (let i = 0; i < N; i++) R.push(new THREE.Vector3());
      const need = new Set(); for (const m of Object.values(E)) for (const e of m.values()) { need.add(e[0]); need.add(e[1]); }
      const u = (() => { w.updateMatrixWorld(true); BM = S.bones.map((q, i) => new THREE.Matrix4().multiplyMatrices(q.matrixWorld, S.boneInverses[i])); return BM[0].getMaxScaleOnAxis(); })();
      for (const [al, vs] of [['pas', G.al ? G.al.walk[0] : 1], ['trot', (G.tr + G.gal) / 2], ['galop', G.al ? G.al.gallop[2] * 0.9 : 9]]) { for (let i = 0; i < 480; i++) animateGait(obj, vs, 1 / 120, null); const A = G.acts[G.cur], T = A.getClip().duration / A.timeScale; for (const m of Object.values(E)) for (const e of m.values()) e[3] = 1;
        for (let q = 0; q < 16; q++) { for (let j = 0; j < 4; j++) animateGait(obj, vs, T / 64, null); w.updateMatrixWorld(true); BM = S.bones.map((q, i) => new THREE.Matrix4().multiplyMatrices(q.matrixWorld, S.boneInverses[i])); for (const i of need) skin(i); for (const m of Object.values(E)) for (const e of m.values()) e[3] = Math.max(e[3], R[e[0]].distanceTo(R[e[1]]) / u / e[2]); }
        for (const [n, m] of Object.entries(E)) { let s = 0, t = 0, mx = 0; for (const e of m.values()) { t += e[2]; if (e[3] > 2.5) s += e[2]; mx = Math.max(mx, e[3]); } res.push([al, G.cur, n, 100 * s / t, mx, m.size]); } }
      return res; }, k);
    console.log(k); for (const [al, cur, n, pc, mx, sz] of r) { const bad = al === 'galop' && pc > MAX; if (bad) ko++; console.log(`   ${al.padEnd(6)}(${cur}) ${n.padEnd(9)} ${pc.toFixed(1).padStart(5)} % des arêtes étirées de plus de 2,5 fois, la pire ${mx.toFixed(1)} fois   (${sz} arêtes)${bad ? '   <<<' : ''}`); } }
  console.log(errs.length ? 'ERREURS ' + errs.slice(0, 3) : 'aucune erreur de page'); console.log(ko || errs.length ? 'ÉCHEC' : 'OK'); await b.close(); process.exit(ko || errs.length ? 1 : 0); })();
