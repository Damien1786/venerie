// Les variantes du corps, en compact : le maillage, les UV, les poids et le squelette sont ceux du corps principal (tous sortent de MakeHuman) ;
// on ne garde que les positions des sommets (entiers 16 bits), la place des os (mètres du modèle) et la peau (JPEG).
// Usage : node variantes.mjs principal_q.glb sortie.json nom:taille_cm:femme:fichier_jeu.glb ...
import fs from 'fs'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const [mainF, outF, ...vars] = process.argv.slice(2); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const prim = d => d.getRoot().listMeshes()[0].listPrimitives()[0];
const arr = (p, s) => { const a = p.getAttribute(s); const n = a.getCount(), k = a.getElementSize(), o = new Float32Array(n * k), e = []; for (let i = 0; i < n; i++) { a.getElement(i, e); for (let j = 0; j < k; j++) o[i * k + j] = e[j]; } return o; };
const main = await io.read(mainF), pm = prim(main), uvM = arr(pm, 'TEXCOORD_0'), jM = arr(pm, 'JOINTS_0'), wM = arr(pm, 'WEIGHTS_0'), idxM = pm.getIndices().getArray();
// les poids d'un sommet, os par os (l'ordre des quatre places ne compte pas)
const poids = (J, W, i) => { const m = {}; for (let k = 0; k < 4; k++) if (W[i * 4 + k] > 0.004) m[J[i * 4 + k]] = (m[J[i * 4 + k]] || 0) + W[i * 4 + k]; return m; };
const out = {};
for (const v of vars) { const [nom, cm, fem, f] = v.split(':'); const d = await io.read(f), p = prim(d);
  const uv = arr(p, 'TEXCOORD_0'), j = arr(p, 'JOINTS_0'), idx = p.getIndices().getArray(), P = arr(p, 'POSITION'), n = P.length / 3;
  let duv = 0; for (let i = 0; i < uv.length; i++) duv = Math.max(duv, Math.abs(uv[i] - uvM[i]));
  const w = arr(p, 'WEIGHTS_0'); let dj = 0; for (let i = 0; i < j.length / 4; i++) { const a = poids(jM, wM, i), b = poids(j, w, i); for (const o of new Set([...Object.keys(a), ...Object.keys(b)])) if (Math.abs((a[o] || 0) - (b[o] || 0)) > 0.01) { dj++; break; } }
  let di = 0; for (let i = 0; i < idx.length; i++) if (idx[i] !== idxM[i]) di++;
  if (uv.length !== uvM.length || duv > 1e-3 || dj || di) { console.log(nom, 'STRUCTURE DIFFÉRENTE', { duv, dj, di }); process.exit(1); }
  let mx = 0; for (const x of P) mx = Math.max(mx, Math.abs(x)); const k = mx / 32760, q = new Int16Array(n * 3); for (let i = 0; i < P.length; i++) q[i] = Math.round(P[i] / k);
  const bones = {}; for (const nd of d.getRoot().listNodes()) { const sk = d.getRoot().listSkins()[0]; if (!sk.listJoints().includes(nd)) continue; const m = nd.getWorldMatrix(); bones[nd.getName()] = [m[12], m[13], m[14]].map(x => +x.toFixed(5)); }
  const tex = d.getRoot().listTextures()[0];
  out[nom] = { cm: +cm, femme: fem === '1', n, k, pos: Buffer.from(q.buffer).toString('base64'), bones, tex: Buffer.from(tex.getImage()).toString('base64') };
  console.log(nom, `${n} sommets (UV identiques à ${duv.toExponential(1)} près), ${Object.keys(bones).length} os, peau ${(tex.getImage().byteLength / 1024).toFixed(0)} Ko, total ${(JSON.stringify(out[nom]).length / 1024).toFixed(0)} Ko`);
}
fs.writeFileSync(outF, JSON.stringify(out)); console.log('→', outF, (fs.statSync(outF).size / 1024).toFixed(0), 'Ko');
