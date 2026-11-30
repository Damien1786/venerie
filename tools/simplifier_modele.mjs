// Simplifier un modèle glb intégré au jeu (glTF-Transform + meshoptimizer).
// Installation : npm install @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer
// Usage : node tools/simplifier_modele.mjs HorseWM 0.35 0.002   (nom du modèle dans glb-data, part des sommets gardée, erreur tolérée)
// Le résultat (tools/<nom>_<ratio>.glb) se remet ensuite en base64 dans le bloc glb-data du jeu.
// ⚠️ Pas de quantize() sur les modèles repeints (cheval, chiens) : la robe est peinte d'après les coordonnées des sommets.
import fs from 'fs';
import { WebIO } from '@gltf-transform/core';
import { weld, simplify, prune, dedup, resample, quantize } from '@gltf-transform/functions';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
const html = fs.readFileSync(new URL('../simulateur_venerie_pro.html', import.meta.url), 'utf8');
const tag = '<script id="glb-data" type="application/json">', i = html.indexOf(tag) + tag.length, j = html.indexOf('</script>', i);
const data = JSON.parse(html.slice(i, j));
const name = process.argv[2] || 'HorseWM', ratio = +(process.argv[3] || 0.35), err = +(process.argv[4] || 0.002);
const io = new WebIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.readBinary(new Uint8Array(Buffer.from(data[name], 'base64')));
const count = d => d.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + p.getAttribute('POSITION').getCount(), 0), 0);
const tri = d => d.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + (p.getIndices() ? p.getIndices().getCount() / 3 : 0), 0), 0);
console.log(name, 'avant', count(doc), 'sommets', tri(doc), 'triangles');
await MeshoptSimplifier.ready;
await doc.transform(resample({ tolerance: 1e-4 }), dedup(), weld({ tolerance: 0.0001 }), simplify({ simplifier: MeshoptSimplifier, ratio, error: err, lockBorder: false }), prune());
const out = await io.writeBinary(doc);
console.log(name, 'après', count(doc), 'sommets', tri(doc), 'triangles', (data[name].length * 3 / 4 / 1024).toFixed(0), '→', (out.length / 1024).toFixed(0), 'Ko');
fs.writeFileSync(new URL(`./${name}_${ratio}.glb`, import.meta.url), out);
