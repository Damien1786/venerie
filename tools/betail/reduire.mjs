// Reduit le maillage : node reduire.mjs entree.glb sortie.glb trianglesPres trianglesLoin   (deux maillages sur le meme squelette : « pres » et « loin » ; la peinture est a part)
// npm install @gltf-transform/core @gltf-transform/functions meshoptimizer ; NODE_PATH ou dossier node_modules voisin
import { createRequire } from 'module'; import path from 'path'; import { pathToFileURL } from 'url';
const base = process.env.MODS || process.cwd(), req = createRequire(path.join(base, 'x.js')), imp = n => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await imp('@gltf-transform/core'), { weld, simplifyPrimitive, prune, weldPrimitive, resample, compactPrimitive } = await imp('@gltf-transform/functions'), { MeshoptSimplifier } = await imp('meshoptimizer');
await MeshoptSimplifier.ready; const [, , inp, out, a, b] = process.argv, io = new NodeIO(), doc = await io.read(inp), R = doc.getRoot();
for (const m of R.listMaterials()) m.setBaseColorTexture(null);
await doc.transform(weld({ tolerance: 0 })); const node = R.listNodes().find(n => n.getMesh()), m0 = node.getMesh(), n0 = m0.listPrimitives()[0].getIndices().getCount() / 3;
const m1 = m0.clone(); m1.listPrimitives().forEach(p => { m1.removePrimitive(p); const q = p.clone(); for (const s of q.listSemantics()) q.setAttribute(s, q.getAttribute(s).clone()); q.setIndices(q.getIndices().clone()); m1.addPrimitive(q); });
const f = doc.createNode('loin').setMesh(m1).setSkin(node.getSkin()); node.setName('pres'); R.listScenes()[0].addChild(f);
for (const [m, n] of [[m0, +a], [m1, +b]]) for (const p of m.listPrimitives()) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: n / n0, error: 0.05 });
await doc.transform(resample({ tolerance: 2e-4 }), prune({ keepAttributes: true }));
for (const m of R.listMeshes()) for (const p of m.listPrimitives()) { const N = p.getAttribute('NORMAL'); if (N && N.getArray() instanceof Float32Array) { const s = N.getArray(), t = new Int8Array(s.length); for (let i = 0; i < s.length; i++) t[i] = Math.round(Math.max(-1, Math.min(1, s[i])) * 127); N.setNormalized(true).setArray(t); } }
await io.write(out, doc); for (const n of R.listNodes()) if (n.getMesh()) console.log(n.getName(), n.getMesh().listPrimitives()[0].getIndices().getCount() / 3, 'triangles', n.getMesh().listPrimitives()[0].getAttribute('POSITION').getCount(), 'sommets');
