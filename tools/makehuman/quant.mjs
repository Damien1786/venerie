// Allège le glb du corps : normales, UV, poids et indices d'os en entiers (positions gardées en flottants : le jeu repeint d'après elles)
import fs from 'fs'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { quantize, prune, dedup } from '@gltf-transform/functions';
const [src, dst] = process.argv.slice(2); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS); const doc = await io.read(src);
await doc.transform(dedup(), quantize({ pattern: /^(NORMAL|TEXCOORD_0|JOINTS_0|WEIGHTS_0)$/, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8 }), prune());
await io.write(dst, doc); console.log((fs.statSync(src).size / 1024).toFixed(0), '→', (fs.statSync(dst).size / 1024).toFixed(0), 'Ko');
for (const t of doc.getRoot().listTextures()) console.log('texture', t.getMimeType(), (t.getImage().byteLength / 1024).toFixed(0), 'Ko');
