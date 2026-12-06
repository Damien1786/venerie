// Les sabots selon le sol et l'allure : on rend hors ligne (OfflineAudioContext) le pas, le trot et le galop sur chaque sol,
// on mesure la brillance (centre de gravité du spectre) et la durée des coups, et l'on écrit un fichier son à écouter : captures/sabots.wav
// Usage : node tests/sabots.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), JEU = 'file://' + path.resolve(__dirname, '..') + '/', CAPT = path.resolve(__dirname, '..', 'captures') + '/';
(async () => { const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(JEU + 'simulateur_venerie_pro.html', { timeout: 240000 }); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const SR = 44100, SOLS = ['ROUTE', 'CHEMIN', 'FUTAIE', 'TAILLIS', 'PRE', 'CHAMP', 'CHAUME', 'LABOUR', 'EAU', 'PIERRE'];
    const ALL = { pas: { f: 0.9, b: [[0, .95], [.25, 1], [.5, .9], [.75, 1]], v: 1.5 }, trot: { f: 1.4, b: [[0, 1, 1], [.5, 1, 1]], v: 4.5 }, galop: { f: 1.9, b: [[.56, 1], [.71, 1.15, 1], [.86, 1.1]], v: 13 } };
    const out = [], parts = [];
    for (const sol of SOLS) for (const [al, A] of Object.entries(ALL)) {
      const dur = 3, off = new OfflineAudioContext(1, SR * dur, SR), H = {}, hit = new Function('audioCtx', 'masterGain', 'HEAR', 'return ' + hoofHit.toString())(off, off.destination, H);
      // on remplace currentTime par un décalage : chaque coup est posé à son temps dans la foulée
      let T = 0; const hitAt = (t, ...a) => { const ct = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime'); Object.defineProperty(off, 'currentTime', { value: t, configurable: true }); hit(...a); };
      const g = 0.055 + 0.075 * Math.min(1, A.v / 14);
      for (let s = 0; s * (1 / A.f) < dur - 0.4; s++) for (const [bt, k, di] of A.b) { const t = (s + bt) / A.f; if (t > dur - 0.3) continue; hitAt(t, sol, g * k, al === 'galop' ? 1 : al === 'trot' ? 0.7 : 0.45, false); if (di) hitAt(t, sol, g * k * 0.7, 0.7, false, 0.015); }
      const buf = await off.startRendering(), d = buf.getChannelData(0);
      // brillance : passages par zéro (≈ 2 × fréquence moyenne) ; énergie ; longueur des coups (au-dessus de 10 % du pic)
      let zc = 0, e = 0, pk = 0, lng = 0; for (let i = 1; i < d.length; i++) { if ((d[i] >= 0) !== (d[i - 1] >= 0) && Math.abs(d[i]) > 1e-4) zc++; e += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); }
      for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > pk * 0.1) lng++;
      out.push(`${sol.padEnd(8)} ${al.padEnd(6)} brillance ≈ ${Math.round(zc / dur / 2)} Hz, énergie ${(Math.sqrt(e / d.length) * 1000).toFixed(1)}, pic ${pk.toFixed(2)}, sonore ${(lng / SR / dur * 100).toFixed(1)} % du temps`);
      parts.push(Array.from(d.subarray(0, SR * 2.2)).map(x => x / Math.max(0.3, pk) * 0.8));
    }
    return { out, parts };
  });
  console.log(r.out.join('\n'));
  // le fichier à écouter : tous les sols, pas puis trot puis galop, 2,2 s chacun
  const pcm = [].concat(...r.parts), SR = 44100, buf = Buffer.alloc(44 + pcm.length * 2); buf.write('RIFF', 0); buf.writeUInt32LE(36 + pcm.length * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(pcm.length * 2, 40);
  pcm.forEach((x, i) => buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x * 32767))), 44 + i * 2)); fs.writeFileSync(CAPT + 'sabots.wav', buf);
  console.log('erreurs', errs.slice(0, 5)); await b.close(); })();
