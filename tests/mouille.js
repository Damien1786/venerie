// (v10.36) L'ANIMAL MOUILLÉ : frais, le poil est sec ; à l'épreuve, il fonce et se colle par mèches, d'autant plus que l'animal est fatigué. Le cerf et le chevreuil écument aussi, par moments ;
// jamais les autres. Il vient en une demi-minute, sèche en quelques minutes ; sorti de l'eau, il est mouillé tout de suite, sans écume ; un autre animal de la même espèce reste sec.
// Écrit captures/mouille.png (de gauche à droite : frais, éprouvé, sur ses fins, sur ses fins de près). ~1 min. Lancer : node tests/mouille.js [CERF,CHEVREUIL…]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'); const L = (process.argv[2] || 'CERF,BICHE,CHEVREUIL,SANGLIER,LOUP,RENARD,LIEVRE,LAPIN').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } }), errs = [], ko = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/mouillé|marques|vie|Shader|shader|GLSL|THREE\.WebGLProgram/.test(m.text()) && m.type() !== 'log') errs.push(m.text().slice(0, 500)); });
  await p.goto('file://' + path.resolve(__dirname, '..', process.env.FILE || 'simulateur_venerie_pro.html'), { timeout: 110000 }); await p.waitForFunction(() => window.MODELS_OK, null, { timeout: 90000 });
  const r = await p.evaluate(L => {
    const W = 480, H = 300, R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(W, H); R.outputEncoding = renderer.outputEncoding; const out = [], ko = [], ok = (c, m) => { if (!c) ko.push(m); };
    const C = document.createElement('canvas'); C.width = W * 4; C.height = H * L.length; const cx = C.getContext('2d'), Q = document.createElement('canvas'); Q.width = W; Q.height = H; const qx = Q.getContext('2d');
    L.forEach((nom, j) => { const sp = nom === 'BICHE' ? 'CERF' : nom, look = nom === 'BICHE' ? { tines: -1 } : null, S = new THREE.Scene(); S.background = new THREE.Color(0x8fa07c); S.add(new THREE.HemisphereLight(0xdfe8f2, 0x6a6048, 0.9)); const sun = new THREE.DirectionalLight(0xfff2d8, 1.1); sun.position.set(6, 8, 5); S.add(sun);
      const g = new THREE.Group(), m = buildAnimal(g, sp, look), ud = m.userData, M = ud.mouil; S.add(g); if (!M) { ko.push(nom + ' : pas de poil mouillé'); return; }
      const g2 = new THREE.Group(), m2 = buildAnimal(g2, sp, look), obj = { mesh: m, phase: 0 }; const lum = {};
      m.updateMatrixWorld(true); const B = new THREE.Box3().setFromObject(m), h = ud.baseY / 0.85, hd = boneOf(m, /^Head$/), nk = boneOf(m, /^Neck1?$/), cam = new THREE.PerspectiveCamera(30, W / H, 0.02, 200), v = new THREE.Vector3(), n = new THREE.Vector3();
      const vue = (k, f, pres) => { ud.gltf.fat = f; ud.gltf.lowS && (ud.gltf.lowS.w = 0); for (let i = 0; i < 40; i++) { epreuveTick(m, sp, f, 0.05, { on: true, vite: true, ecu: true }); ud.gltf.low = 0; animateGait(obj, 0, 0.05, null); } m.updateMatrixWorld(true);
        if (pres) { hd.getWorldPosition(v); nk.getWorldPosition(n); v.lerp(n, 0.45); cam.position.set(v.x + h * 1.9, v.y + h * 0.15, v.z + h * 0.7); cam.lookAt(v); } else { cam.position.set(h * 3.4, h * 0.95, h * 0.7); cam.lookAt(0, h * 0.5, 0); }
        R.render(S, cam); qx.drawImage(R.domElement, 0, 0); cx.drawImage(R.domElement, W * k, H * j); cx.fillStyle = '#fff'; cx.font = '15px sans-serif'; cx.fillText(nom + (pres ? ', de près' : ' ' + Math.round(f * 100) + ' %'), W * k + 8, H * j + 18);
        if (!pres) { const D = qx.getImageData(W * 0.36, H * 0.32, W * 0.28, H * 0.22).data; let s = 0, c = 0; for (let i = 0; i < D.length; i += 4) { if (D[i + 1] > D[i] + 3) continue; s += D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11; c++; } lum[f] = s / c; } return [M.U.uMou.value, M.U.uEcu.value]; };
      const a = vue(0, 0), c = vue(1, 0.45), z = vue(2, 1); vue(3, 1, true); const cv = sp === 'CERF' || sp === 'CHEVREUIL';
      ok(a[0] === 0 && a[1] === 0, nom + ' frais : mouillé'); ok(c[0] > 0.3 && c[0] < 0.95 && z[0] > 0.98, nom + ' : le poil ne se mouille pas peu à peu ' + c[0] + ' ' + z[0]); ok(cv ? z[1] > 0.9 : z[1] === 0, nom + ' : écume ' + z[1]);
      ok(lum[1] < lum[0] * 0.86 && lum[0.45] < lum[0] * 0.99, nom + ' : le poil ne fonce pas ' + JSON.stringify(lum)); ok(m2.userData.mouil.U.uMou.value === 0, nom + ' : un autre animal est mouillé aussi');
      // en chasse : le temps qu'il met à se mouiller, à sécher ; l'écume par moments
      let t1 = 0, t2 = 0, ec = 0, N = 0; const u2 = m2.userData; u2.gltf.fat = 1; while (u2.mouil.U.uMou.value < 0.8 && t1 < 200) { mouilTick(u2, sp, 1, 0.1); t1 += 0.1; } for (let i = 0; i < 18000; i++) { mouilTick(u2, sp, 1, 0.1); N++; if (u2.mouil.U.uEcu.value > 0.25) ec++; } while (u2.mouil.U.uMou.value > 0.2 && t2 < 2000) { mouilTick(u2, sp, 0, 0.1); t2 += 0.1; }
      ok(t1 > 15 && t1 < 60, nom + ' : mouillé en ' + t1); ok(t2 > 200 && t2 < 900, nom + ' : sec en ' + t2); ok(cv ? ec / N > 0.15 && ec / N < 0.92 : ec === 0, nom + ' : écume par moments ' + ec / N);
      mouilTick(u2, sp, 0, 1, true); wetLook(m2, 1); ok(u2.mouil.U.uMou.value === 1 && u2.mouil.U.uEcu.value === 0, nom + ' : sorti de l’eau'); wetLook(m2, 0); ok(u2.mouil.U.uMou.value < 0.01, nom + ' : séché');
      out.push(`${nom} : clarté du flanc ${lum[0].toFixed(0)} → ${lum[0.45].toFixed(0)} → ${lum[1].toFixed(0)} ; mouillé en ${t1.toFixed(0)} s, sec en ${(t2 / 60).toFixed(1)} min ; écume ${(100 * ec / N).toFixed(0)} % du temps`); });
    for (const k in SIGNE_FIN) ok(/mouill/.test(SIGNE_FIN[k]), k + ' : « mouillé » n’est pas dit');
    return { out, ko, png: C.toDataURL() }; }, L);
  const T = path.resolve(__dirname, '..', 'captures'); fs.mkdirSync(T, { recursive: true }); fs.writeFileSync(path.join(T, 'mouille.png'), Buffer.from(r.png.split(',')[1], 'base64')); ko.push(...r.ko);
  console.log(r.out.join('\n')); if (errs.length) console.log('erreurs : ' + errs.slice(0, 4).join(' | ')); console.log(ko.length || errs.length ? 'ÉCHEC\n - ' + ko.join('\n - ') : 'OK'); await b.close(); process.exit(ko.length || errs.length ? 1 : 0);
})().catch(e => { console.log('ÉCHEC', String(e).slice(0, 800)); process.exit(1); });
