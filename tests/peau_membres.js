// (v9.80) node tests/peau_membres.js [ANIMAL] : la peau des membres des modèles (avant-bras→patte, jambe→pied) — les sommets du bas du membre encore attachés au tronc (poitrine, bassin),
// cause des éclats au bout des pattes du lièvre. Par modèle et par membre : sommets en défaut / sommets du membre. Avec FILE=… on compare à une version antérieure.
const { chromium } = require('playwright');
const A = process.argv[2] || 'LIEVRE', FILE = require('path').resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html');
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + FILE, { timeout: 240000 }); await p.waitForTimeout(200);
  await p.evaluate(a => sessionStorage.setItem('venerie-boot', JSON.stringify({ map: pickMapFor(a), seed: 4, animal: a, level: 'INTERMEDIAIRE', hareMount: 'PIED', autostart: true })), A);
  await p.reload({ timeout: 240000 }); await p.waitForFunction(() => document.getElementById('map-preview'), null, { timeout: 300000 }); await p.evaluate(() => { window.NO_FILM = true; startGame(); }); await p.waitForFunction(() => state.gameStarted, null, { timeout: 300000 });
  console.log(await p.evaluate(() => { const out = [], seen = new Set();
    for (const slot in MODELS) { const tpl = MODELS[slot]; if (!tpl || !tpl.scene || seen.has(tpl.scene) || slot === 'CHEVAL' || slot === 'LOUP') continue; seen.add(tpl.scene);
      tpl.scene.updateMatrixWorld(true);
      tpl.scene.traverse(o => { if (!o.isSkinnedMesh) return; const g = o.geometry.attributes, S = o.skeleton, kw = attrK(g.skinWeight), kp = attrK(g.position), N = g.position.count, names = S.bones.map(b => b.name);
        const bp = S.boneInverses.map(m => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(m).invert()));
        const idx = re => names.findIndex(n => re.test(n)); const lat = n => /[._]?[LR]$/.test(n) || /Left|Right/.test(n);
        const chains = []; for (const s of ['L', 'R']) for (const [A, B] of [['Forearm', 'Paw|Hand|Hoof|Foot'], ['Shin|Calf|LowerLeg', 'Foot|Hoof']]) { const ia = idx(new RegExp('^(' + A + ')[._]?' + s + '$')), ib = names.findIndex((n, i) => new RegExp('^(' + B + ')[._]?' + s + '$').test(n) && S.bones[i].parent === S.bones[ia]); if (ia >= 0 && ib >= 0) chains.push([ia, ib, A[0] + s]); }
        let line = slot + ' / ' + (tpl.embed || '?') + ' / ' + o.name + ' : ' + N + ' sommets, chaînes ' + chains.map(c => c[2]).join(',') + (chains.length < 4 ? ' — OS : ' + names.slice(0, 60).join(' ') : '');
        const v = new THREE.Vector3(), I = new THREE.Vector4(), Wt = new THREE.Vector4(), d = new THREE.Vector3(), r = new THREE.Vector3();
        for (const [ia, ib, tag] of chains) { const a = bp[ia], b = bp[ib], L2 = a.distanceToSquared(b), L = Math.sqrt(L2); let n = 0, bad = 0, mx = 0, sum = 0; const hist = {};
          for (let i = 0; i < N; i++) { v.fromBufferAttribute(g.position, i).multiplyScalar(kp).applyMatrix4(o.bindMatrix); d.subVectors(b, a); r.subVectors(v, a); const t = r.dot(d) / L2; if (t < 0.45 || t > 2.5) continue;
            
            I.fromBufferAttribute(g.skinIndex, i); Wt.fromBufferAttribute(g.skinWeight, i).multiplyScalar(kw); let ax = 0, lw = 0; for (let k = 0; k < 4; k++) { const w = Wt.getComponent(k), bi = I.getComponent(k); if (w > 0.001 && (bi === ia || bi === ib || S.bones[ia].parent === S.bones[bi])) lw += w; } if (lw < 0.2) continue; n++; for (let k = 0; k < 4; k++) { const w = Wt.getComponent(k); if (w > 0.001 && !lat(names[I.getComponent(k)])) { ax += w; if (t > 0.5) hist[names[I.getComponent(k)]] = (hist[names[I.getComponent(k)]] || 0) + 1; } }
            if (ax > 0.08) { bad++; sum += ax; mx = Math.max(mx, ax); } }
          line += ' | ' + tag + ' ' + bad + '/' + n + (bad ? ' (moy ' + (sum / bad).toFixed(2) + ', max ' + mx.toFixed(2) + ') L=' + L.toFixed(2) + ' ' + JSON.stringify(hist) : ''); }
        out.push(line); }); }
    return out.join('\n'); }));
  console.log('ERR', errs.slice(0, 3)); await b.close(); })();
