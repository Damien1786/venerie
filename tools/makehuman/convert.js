// MakeHuman (JSON tiré du Collada) → glb au format du corps du jeu : un seul maillage animé, une seule texture,
// pose en T, face vers +x, gauche vers −z, 0,98 de haut (comme le corps Terra qu'il remplace).
// Usage : node convert.js NOM  (lit MH_DIR/out/NOM.json et ses textures, servis par http://127.0.0.1:8765 = MH_DIR ; écrit MH_DIR/out/NOM_jeu.glb et l'atlas)
const { chromium } = require('playwright'); const fs = require('fs');
const NOM = process.argv[2] || 'piqueux', OUT = (process.env.MH_DIR || '/tmp/claude-0/mh') + '/out/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage();
  p.on('console', m => console.log('>', m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:8765/conv/');
  await p.setContent(`<script src="/conv/node_modules/three/build/three.min.js"></script><script src="/conv/node_modules/three/examples/js/exporters/GLTFExporter.js"></script>`);
  await p.waitForFunction(() => window.THREE && THREE.GLTFExporter);
  const r = await p.evaluate(async (NOM) => {
    const D = await (await fetch('/out/' + NOM + '.json')).json();
    const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = '/out/' + src.replace('./', ''); });
    const tex = {}; for (const k in D.images) tex[k] = await img(D.images[k]);
    const log = [];
    // 1. le squelette de MakeHuman (décimètres), et les maillages liés dessus
    const bones = {}, list = [];
    for (const bd of D.bones) { const bo = new THREE.Bone(); bo.name = bd.name === 'Root' ? 'root' : bd.name; const m = new THREE.Matrix4().set(...bd.m); m.decompose(bo.position, bo.quaternion, bo.scale); bones[bd.name] = bo; list.push(bo); if (bd.parent) bones[bd.parent].add(bo); }
    const holder = new THREE.Group(); holder.add(bones[D.bones[0].name]); holder.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(list); const bi = {}; D.bones.forEach((bd, k) => bi[bd.name] = k);
    // 2. la texture : la peau en 1024, les yeux et les sourcils logés dans des coins libres de la carte UV
    const TS = 1024, atlas = document.createElement('canvas'); atlas.width = atlas.height = TS; const ax = atlas.getContext('2d');
    const skinKey = Object.keys(D.images).find(k => /skin|diffuse/.test(k) && !/eye/.test(k)), eyeKey = Object.keys(D.images).find(k => /eye_png|_eye/.test(k)), browKey = Object.keys(D.images).find(k => /eyebrow/.test(k));
    ax.drawImage(tex[skinKey], 0, 0, TS, TS);
    const base = D.meshes.find(m => /base/.test(m.name)), occ = new Uint8Array(64 * 64);
    for (const P of base.polys) { let u0 = 1, u1 = 0, v0 = 1, v1 = 0; for (const [, ti] of P) { const u = base.uv[ti * 2], v = 1 - base.uv[ti * 2 + 1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      for (let x = Math.floor(u0 * 64) - 1; x <= Math.floor(u1 * 64) + 1; x++) for (let y = Math.floor(v0 * 64) - 1; y <= Math.floor(v1 * 64) + 1; y++) if (x >= 0 && y >= 0 && x < 64 && y < 64) occ[y * 64 + x] = 1; }
    const free = (w, h) => { for (let y = 0; y + h <= 64; y++) for (let x = 0; x + w <= 64; x++) { let ok = true; for (let j = 0; j < h && ok; j++) for (let i = 0; i < w && ok; i++) if (occ[(y + j) * 64 + x + i]) ok = false; if (ok) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) occ[(y + j) * 64 + x + i] = 1; return [x / 64, y / 64, w / 64, h / 64]; } } return null; };
    const rects = {}; rects[skinKey] = [0, 0, 1, 1];
    rects[eyeKey] = free(8, 8) || free(6, 6) || free(4, 4); rects[browKey] = free(8, 4) || free(6, 3) || free(4, 2);
    log.push('coins libres : yeux ' + JSON.stringify(rects[eyeKey]) + ', sourcils ' + JSON.stringify(rects[browKey]));
    // le fond des sourcils : la couleur de la peau du front, là où ils se posent
    const brow = D.meshes.find(m => /eyebrow/.test(m.name));
    if (brow && rects[browKey]) { let cx = 0, cy = 0, cz = 0, n = brow.pos.length / 3; for (let i = 0; i < n; i++) { cx += brow.pos[i * 3]; cy += brow.pos[i * 3 + 1]; cz += brow.pos[i * 3 + 2]; } cx /= n; cy /= n; cz /= n;
      let best = 0, bd = 1e9; for (const P of base.polys) for (const [vi, ti] of P) { const d = (base.pos[vi * 3] - cx) ** 2 + (base.pos[vi * 3 + 1] - cy - 0.15) ** 2 + (base.pos[vi * 3 + 2] - cz) ** 2; if (d < bd) { bd = d; best = ti; } }
      const px = ax.getImageData(Math.floor(base.uv[best * 2] * TS), Math.floor((1 - base.uv[best * 2 + 1]) * TS), 1, 1).data; const [x, y, w, h] = rects[browKey].map(v => v * TS);
      ax.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`; ax.fillRect(x, y, w, h); ax.drawImage(tex[browKey], x, y, w, h); }
    if (rects[eyeKey]) { const [x, y, w, h] = rects[eyeKey].map(v => v * TS); ax.drawImage(tex[eyeKey], x, y, w, h); }
    // 3. une seule géométrie : un sommet par couple (position, UV) ; les faces en triangles
    const keyM = { 'piqueux-base': skinKey }; const P = [], UV = [], J = [], W = [], idx = [], orig = []; let nv = 0; const S = 0.1;
    for (const m of D.meshes) { const tk = /eyebrow/.test(m.name) ? browKey : /low_poly|eye/.test(m.name) && !/base/.test(m.name) ? eyeKey : skinKey, R = rects[tk]; if (!R) { log.push('sans place : ' + m.name); continue; }
      const map = new Map(), ji = m.joints.map(n => bi[n]);
      for (const poly of m.polys) { const ids = poly.map(([vi, ti]) => { const k = vi + ':' + ti; let id = map.get(k); if (id === undefined) { id = nv++; map.set(k, id);
            P.push(m.pos[vi * 3] * S, m.pos[vi * 3 + 1] * S, m.pos[vi * 3 + 2] * S); UV.push(R[0] + m.uv[ti * 2] * R[2], R[1] + (1 - m.uv[ti * 2 + 1]) * R[3]);
            const w = m.weights[vi]; for (let k2 = 0; k2 < 4; k2++) { J.push(w[k2] ? ji[w[k2][0]] : 0); W.push(w[k2] ? w[k2][1] : 0); } orig.push(m.name + ':' + vi); } return id; });
        for (let k = 1; k + 1 < ids.length; k++) idx.push(ids[0], ids[k], ids[k + 1]); } }
    log.push(`${nv} sommets, ${idx.length / 3} triangles`);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); geo.setIndex(idx);
    // les os sont en décimètres : on les met en mètres
    list.forEach(bo => bo.position.multiplyScalar(S)); holder.updateMatrixWorld(true);
    const sm = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial()); holder.add(sm); sm.bind(skel); holder.updateMatrixWorld(true);
    // 4. la pose en T : bras, avant-bras et main dans l'axe de l'épaule, à l'horizontale
    const wpos = n => bones[n].getWorldPosition(new THREE.Vector3());
    const aim = (n, child, t) => { const bo = bones[n]; holder.updateMatrixWorld(true); const d = wpos(child).sub(wpos(n)).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(d, t);
      const pq = bo.parent.getWorldQuaternion(new THREE.Quaternion()), wq = bo.getWorldQuaternion(new THREE.Quaternion()); bo.quaternion.copy(pq.invert().multiply(q.multiply(wq))); holder.updateMatrixWorld(true); };
    for (const [s, sx] of [['l', 1], ['r', -1]]) { const t = new THREE.Vector3(sx, 0, 0); aim('upperarm_' + s, 'lowerarm_' + s, t); aim('lowerarm_' + s, 'hand_' + s, t); aim('hand_' + s, 'middle_01_' + s, t); }
    // 5. on cuit la pose : les sommets à leur place en T ; puis le tout tourné face à +x et ramené à 0,98 de haut
    const v = new THREE.Vector3(), np = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { v.fromBufferAttribute(geo.attributes.position, i); sm.boneTransform(i, v); np.set([v.x, v.y, v.z], i * 3); }
    let ymax = 0; for (let i = 0; i < nv; i++) ymax = Math.max(ymax, np[i * 3 + 1]); const K = 0.98 / ymax;
    const G = new THREE.Matrix4().makeRotationY(Math.PI / 2).multiply(new THREE.Matrix4().makeScale(K, K, K)), GR = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
    for (let i = 0; i < nv; i++) { v.fromArray(np, i * 3).applyMatrix4(G); np.set([v.x, v.y, v.z], i * 3); }
    // le nouveau squelette : chaque os à sa place (pose en T, tourné, mis à l'échelle), sans échelle propre
    const W2 = {}; list.forEach(bo => { const p = bo.getWorldPosition(new THREE.Vector3()).applyMatrix4(G), q = GR.clone().multiply(bo.getWorldQuaternion(new THREE.Quaternion())); W2[bo.name] = { p, q }; });
    const nb = {}, nlist = []; list.forEach(bo => { const n2 = new THREE.Bone(); n2.name = bo.name; nb[bo.name] = n2; nlist.push(n2); });
    list.forEach(bo => { const n2 = nb[bo.name], w = W2[bo.name]; if (bo.parent && bo.parent.isBone) { const pw = W2[bo.parent.name]; const pi = pw.q.clone().invert(); n2.position.copy(w.p).sub(pw.p).applyQuaternion(pi); n2.quaternion.copy(pi.multiply(w.q)); nb[bo.parent.name].add(n2); } else { n2.position.copy(w.p); n2.quaternion.copy(w.q); } });
    // les normales sur la peau soudée (pas de couture aux bords des UV)
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(np, 3)); g2.setAttribute('uv', geo.attributes.uv); g2.setAttribute('skinIndex', geo.attributes.skinIndex); g2.setAttribute('skinWeight', geo.attributes.skinWeight); g2.setIndex(idx);
    { const key = new Map(), wid = new Int32Array(nv); let nw = 0; for (let i = 0; i < nv; i++) { const k = orig[i]; let w = key.get(k); if (w === undefined) key.set(k, w = nw++); wid[i] = w; }
      const acc = new Float32Array(nw * 3), a = new THREE.Vector3(), bb = new THREE.Vector3(), c = new THREE.Vector3();
      for (let t = 0; t < idx.length; t += 3) { a.fromArray(np, idx[t] * 3); bb.fromArray(np, idx[t + 1] * 3); c.fromArray(np, idx[t + 2] * 3); bb.sub(a); c.sub(a); bb.cross(c); for (const q of [idx[t], idx[t + 1], idx[t + 2]]) { acc[wid[q] * 3] += bb.x; acc[wid[q] * 3 + 1] += bb.y; acc[wid[q] * 3 + 2] += bb.z; } }
      const nor = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { a.fromArray(acc, wid[i] * 3).normalize(); nor.set([a.x, a.y, a.z], i * 3); } g2.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); }
    const atex = new THREE.CanvasTexture(atlas); atex.flipY = false; atex.format = THREE.RGBFormat; atex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshStandardMaterial({ map: atex, roughness: 0.8, metalness: 0 }); mat.name = 'peau';
    const scene = new THREE.Scene(), sm2 = new THREE.SkinnedMesh(g2, mat); sm2.name = 'corps'; const rootB = nb[list[0].name]; scene.add(rootB); scene.add(sm2); scene.updateMatrixWorld(true); sm2.bind(new THREE.Skeleton(nlist));
    const Wp = n => nb[n].getWorldPosition(new THREE.Vector3()).toArray().map(x => x.toFixed(3)).join(',');
    for (const n of ['pelvis', 'neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'middle_01_l', 'upperarm_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l']) log.push(n + ' ' + Wp(n));
    window._scene = scene; window._atlas = atlas;
    const glb = await new Promise(res => new THREE.GLTFExporter().parse(scene, res, { binary: true, embedImages: true }));
    const u8 = new Uint8Array(glb); let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
    return { log: log.join('\n'), glb: btoa(s), atlas: atlas.toDataURL('image/png') };
  }, NOM);
  console.log(r.log);
  fs.writeFileSync(OUT + NOM + '_jeu.glb', Buffer.from(r.glb, 'base64')); fs.writeFileSync(OUT + NOM + '_atlas.png', Buffer.from(r.atlas.split(',')[1], 'base64'));
  console.log('glb', (fs.statSync(OUT + NOM + '_jeu.glb').size / 1024).toFixed(0), 'Ko');
  await b.close();
})();
