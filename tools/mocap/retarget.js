// Les allures des gens à pied, d'après de vraies captures de mouvement (CMU Graphics Lab Motion Capture Database, conversion BVH de B. Hahne,
// libres d'usage, y compris commercial : « The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. »)
//
// Pour chaque clip : on lit le BVH, on calcule la rotation de chaque os dans le monde, on retire le cap (le sujet marche dans une direction quelconque),
// on découpe un cycle (d'une attaque du talon gauche à la suivante), on le ramène à N images, on le referme en boucle,
// et on le transpose sur le squelette du jeu (même pose en T : la rotation de l'os depuis la pose en T, dans le monde, est reportée telle quelle).
// Sortie : tools/mocap/allures.json (puis installe.py le met dans le jeu, bloc <script id="human-gait">).
//
// Usage : node tools/mocap/retarget.js [dossier des BVH] (par défaut $MOCAP_DIR ou /tmp/claude-0/mocap)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const DIR = process.argv[2] || process.env.MOCAP_DIR || '/tmp/claude-0/mocap';
const JEU = 'file://' + path.resolve(__dirname, '..', '..') + '/simulateur_venerie_pro.html';
// les allures retenues : [nom, fichier, n° du cycle (0 = le premier entier), description]
const CLIPS = JSON.parse(process.env.CLIPS || 'null') || [
    ['pas_lent', '07_04', -1, 'marche lente (sujet 7)'],
    ['pas', '35_01', -1, 'marche (sujet 35)'],
    ['grand_pas', '08_06', -1, 'marche vive (sujet 8)'],
    ['trot', '35_17', -1, 'petite course (sujet 35)'],
    ['course', '16_45', -1, 'course (sujet 16)']
];
const N = 32;   // images par cycle
(async () => {
    const bvh = {}; for (const c of CLIPS) bvh[c[1]] = fs.readFileSync(path.join(DIR, c[1] + '.bvh'), 'utf8');
    const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(JEU, { timeout: 240000 }); await p.waitForFunction(() => typeof HUMAN !== 'undefined' && HUMAN.ready && HUMAN.root && HUMANS.piqueux, null, { timeout: 300000 });
    const out = await p.evaluate(([CLIPS, bvh, N]) => {
        const T3 = THREE, log = [];
        // --- le BVH ---
        function parse(txt) {
            const tk = txt.split(/\s+/).filter(Boolean); let i = 0; const J = [], stack = []; let chan = 0;
            while (tk[i] !== 'MOTION') { const t = tk[i++];
                if (t === 'ROOT' || t === 'JOINT') { const j = { name: tk[i++], parent: stack.length ? stack[stack.length - 1] : -1, off: null, ch: [], c0: 0 }; J.push(j); stack.push(J.length - 1); }
                else if (t === 'End') { i++; stack.push(-2); }
                else if (t === 'OFFSET') { const o = [+tk[i], +tk[i + 1], +tk[i + 2]]; i += 3; const top = stack[stack.length - 1]; if (top >= 0 && !J[top].off) J[top].off = o; }
                else if (t === 'CHANNELS') { const n = +tk[i++], top = stack[stack.length - 1]; J[top].ch = tk.slice(i, i + n); J[top].c0 = chan; chan += n; i += n; }
                else if (t === '}') stack.pop(); }
            i++; i++; const nf = +tk[i++]; i += 2; const ft = +tk[i++]; const F = [];
            for (let f = 0; f < nf; f++) { F.push(tk.slice(i, i + chan).map(Number)); i += chan; }
            return { J, F, ft };
        }
        // les rotations (monde) et positions de chaque articulation, image par image
        function fk(B, f) {
            const row = B.F[f], W = [], P = [];
            for (let k = 0; k < B.J.length; k++) { const j = B.J[k]; let ex = 0, ey = 0, ez = 0, pos = new T3.Vector3(...j.off); const q = new T3.Quaternion();
                for (let c = 0; c < j.ch.length; c++) { const v = row[j.c0 + c], n = j.ch[c];
                    if (n === 'Xposition') pos.x = v; else if (n === 'Yposition') pos.y = v; else if (n === 'Zposition') pos.z = v;
                    else { const ax = n[0] === 'X' ? new T3.Vector3(1, 0, 0) : n[0] === 'Y' ? new T3.Vector3(0, 1, 0) : new T3.Vector3(0, 0, 1); q.multiply(new T3.Quaternion().setFromAxisAngle(ax, v * Math.PI / 180)); } }
                if (j.parent < 0) { W[k] = q; P[k] = pos; } else { W[k] = W[j.parent].clone().multiply(q); P[k] = pos.applyQuaternion(W[j.parent]).add(P[j.parent]); } }
            return { W, P };
        }
        // --- le squelette du jeu (pose en T, repère du modèle : x vers l'avant, y en haut, −z à gauche) ---
        const root = T3.SkeletonUtils.clone(HUMAN.root); root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.set(1, 1, 1); root.updateMatrixWorld(true);
        const TB = []; root.traverse(o => { if (o.isBone) TB.push(o); });
        const by = {}; TB.forEach(o => by[o.name] = o);
        const wq = o => o.getWorldQuaternion(new T3.Quaternion()), wp = o => o.getWorldPosition(new T3.Vector3());
        log.push(`rig : pelvis y ${wp(by.pelvis).y.toFixed(3)}, ball_l ${wp(by.ball_l).toArray().map(v => v.toFixed(2))}, foot_l ${wp(by.foot_l).toArray().map(v => v.toFixed(2))}, hand_l ${wp(by.hand_l).toArray().map(v => v.toFixed(2))}, head ${wp(by.head).toArray().map(v => v.toFixed(2))}`);
        const MAP = { pelvis: 'Hips', thigh_l: 'LeftUpLeg', calf_l: 'LeftLeg', foot_l: 'LeftFoot', ball_l: 'LeftToeBase', thigh_r: 'RightUpLeg', calf_r: 'RightLeg', foot_r: 'RightFoot', ball_r: 'RightToeBase',
            spine_01: 'LowerBack', spine_02: 'Spine', spine_03: 'Spine1', neck_01: 'Neck', head: 'Head',
            clavicle_l: 'LeftShoulder', upperarm_l: 'LeftArm', lowerarm_l: 'LeftForeArm', hand_l: 'LeftHand', clavicle_r: 'RightShoulder', upperarm_r: 'RightArm', lowerarm_r: 'RightForeArm', hand_r: 'RightHand' };
        const BONES = Object.keys(MAP).filter(n => by[n]);
        log.push('os du jeu : ' + TB.map(o => o.name + '<' + (o.parent && o.parent.name)).filter(s => !/index|middle|ring|pinky|thumb/.test(s)).join(' '));
        const Wb = {}; for (const n of BONES) Wb[n] = wq(by[n]);
        const hipM = wp(by.pelvis).y - wp(by.ball_l).y;   // la hauteur de la hanche au-dessus de la plante (modèle)
        const footY = { foot_l: wp(by.foot_l).y, ball_l: wp(by.ball_l).y, foot_r: wp(by.foot_r).y, ball_r: wp(by.ball_r).y }, pel0 = by.pelvis.position.clone(), qB = {}; TB.forEach(o => qB[o.name] = o.quaternion.clone());
        // du repère BVH (x à gauche, y en haut, z en avant) au repère du modèle (−z à gauche, y en haut, x en avant)
        const C = new T3.Quaternion().setFromRotationMatrix(new T3.Matrix4().makeBasis(new T3.Vector3(0, 0, -1), new T3.Vector3(0, 1, 0), new T3.Vector3(1, 0, 0))), Ci = C.clone().invert();
        const res = { N, bones: BONES, hipM: +hipM.toFixed(4), clips: {} };
        const MIR = n => n.endsWith('_l') ? n.slice(0, -2) + '_r' : n.endsWith('_r') ? n.slice(0, -2) + '_l' : n;
        const M = q => new T3.Quaternion(q.x, -q.y, -q.z, q.w);   // le reflet gauche-droite (plan du dos ; x à gauche dans le repère du sujet)
        for (const [name, file, which, desc] of CLIPS) {
            const B = parse(bvh[file]), idx = {}; B.J.forEach((j, k) => idx[j.name] = k);
            const fr = []; for (let f = 0; f < B.F.length; f++) fr.push(fk(B, f));
            const T0 = fr[0], hipH = T0.P[idx.Hips].y - Math.min(T0.P[idx.LeftToeBase].y, T0.P[idx.LeftFoot].y);
            const p1 = fr[1].P[idx.Hips], p2 = fr[fr.length - 1].P[idx.Hips], d0 = new T3.Vector3(p2.x - p1.x, 0, p2.z - p1.z).normalize();
            // les attaques du talon : le pied le plus en avant des hanches (lissé sur ±40 ms ; deux attaques du même pied à plus de 0,4 s ; la pose en T et la mise en route exclues)
            const strikes = foot => { const fwd = f => fr[f].P[idx[foot]].clone().sub(fr[f].P[idx.Hips]).dot(d0);
                const W = Math.round(0.04 / B.ft), sv = []; for (let f = 0; f < fr.length; f++) { let s = 0, n = 0; for (let k = Math.max(1, f - W); k <= Math.min(fr.length - 1, f + W); k++) { s += fwd(k); n++; } sv.push(f < 1 ? -1e9 : s / n); }
                const gap = Math.round(0.4 / B.ft), st = [];
                for (let f = 6; f < fr.length - 1; f++) { let mx = true; for (let k = Math.max(6, f - gap / 2 | 0); k <= Math.min(fr.length - 1, f + (gap / 2 | 0)); k++) if (sv[k] > sv[f]) { mx = false; break; } if (mx && (!st.length || f - st[st.length - 1] >= gap)) st.push(f); }
                return st.filter(f => f > 7 && f < fr.length - 2); };
            const sL = strikes('LeftFoot'), sR = strikes('RightFoot');
            // le demi-cycle : deux instants a et b, à une demi-foulée l'un de l'autre, tels que la pose en b soit au plus près du reflet de la pose en a
            // (le cycle = de a à b, puis le reflet de a à b : la jonction est alors douce aux deux bouts, et l'allure symétrique)
            const H0 = new T3.Quaternion().setFromUnitVectors(d0, new T3.Vector3(0, 0, 1)), JN = BONES.map(n => idx[MAP[n]]), JM = BONES.map(n => idx[MAP[MIR(n)]]);
            const Dp = fr.map(F => BONES.map((n, k) => H0.clone().multiply(F.W[JN[k]]).multiply(T0.W[JN[k]].clone().invert())));
            const WGT = BONES.map(n => /pelvis|spine|thigh|calf|upperarm/.test(n) ? 1.5 : /head|neck|ball|hand/.test(n) ? 0.5 : 1);
            const dist2 = (fa, fb) => { let e = 0; for (let k = 0; k < BONES.length; k++) { const q = M(Dp[fa][BONES.indexOf(MIR(BONES[k]))]), r = Dp[fb][k]; const c = Math.min(1, Math.abs(q.dot(r))); e += WGT[k] * (2 * Math.acos(c)) ** 2; } return e; };
            const hp0 = sL.length && sR.length ? Math.abs(sR.find(r => r > sL[0]) - sL[0]) || 0.38 / B.ft : 0.38 / B.ft;
            let best = null; const f0 = Math.round(0.12 / B.ft), lo = Math.round(0.22 / B.ft), hi = Math.round(0.85 / B.ft);
            for (let fa = f0; fa < fr.length - lo; fa++) for (let fb = fa + lo; fb <= Math.min(fr.length - 2, fa + hi); fb++) {
                const e = dist2(fa, fb) * (1 + 0.6 * Math.abs((fb - fa) - hp0) / hp0) * (1 + 0.3 * Math.abs((fa + fb) / 2 - fr.length / 2) / fr.length);
                if (!best || e < best[0]) best = [e, fa, fb]; }
            if (!best) { log.push(`${name} (${file}) : pas de demi-cycle`); continue; }
            let a, b2, mode = 'demi + reflet'; [, a, b2] = best;
            const half = mode !== 'entier', d = fr[b2].P[idx.Hips].clone().sub(fr[a].P[idx.Hips]).setY(0).normalize();
            const H = new T3.Quaternion().setFromUnitVectors(d, new T3.Vector3(0, 0, 1)), left = new T3.Vector3(d.z, 0, -d.x);
            const seg = (b2 - a) * B.ft, segD = fr[b2].P[idx.Hips].clone().sub(fr[a].P[idx.Hips]).dot(d);
            const dur = half ? 2 * seg : seg, dist = half ? 2 * segD : segD;
            const at = x => { const f0 = Math.floor(x), f1 = Math.min(fr.length - 1, f0 + 1); return { f0, f1, t: x - f0 }; };
            const Dsrc = (jn, x) => { const { f0, f1, t } = at(x), s = idx[jn]; return H.clone().multiply(fr[f0].W[s].clone().slerp(fr[f1].W[s], t)).multiply(T0.W[s].clone().invert()); };
            const hipAt = x => { const { f0, f1, t } = at(x); return fr[f0].P[idx.Hips].clone().lerp(fr[f1].P[idx.Hips], t); };
            const lat = x => hipAt(x).sub(fr[a].P[idx.Hips]).dot(left), latC = (lat(a) + lat(b2)) / 2;
            // le demi-cycle, en N/2 + 1 images, dans le repère du sujet (cap retiré) : D (rotation depuis la pose en T) de chaque os, hanche, pied gauche
            const NH = N / 2, hD = [], hR = [], hF = [];
            for (let i = 0; i <= NH; i++) { const x = a + (i / NH) * (b2 - a), hp = hipAt(x);
                hD.push(BONES.map(n => Dsrc(MAP[n], x)));
                hR.push([(hp.y - T0.P[idx.Hips].y) / hipH, (lat(x) - latC) / hipH]);
                const fp = (() => { const { f0, f1, t } = at(x); return [fr[f0].P[idx.LeftFoot].clone().lerp(fr[f1].P[idx.LeftFoot], t), fr[f0].P[idx.RightFoot].clone().lerp(fr[f1].P[idx.RightFoot], t)]; })();
                hF.push([fp[0].sub(hp).dot(d), fp[1].sub(hp).dot(d)]); }
            // la jonction : la pose en b doit être le reflet de la pose en a — l'écart est réparti sur le demi-cycle
            const KM = BONES.map(n => BONES.indexOf(MIR(n)));
            const jerr = BONES.map((n, k) => 2 * Math.acos(Math.min(1, Math.abs(hD[NH][k].dot(M(hD[0][KM[k]]))))) * 180 / Math.PI);
            for (let k = 0; k < BONES.length; k++) { const Ei = M(hD[0][KM[k]]).multiply(hD[NH][k].clone().invert());   // E⁻¹ : ce qui ramène hD[NH] sur le reflet de hD[0]
                for (let i = 1; i <= NH; i++) hD[i][k] = new T3.Quaternion().slerp(Ei, i / NH).multiply(hD[i][k]); }
            { const cv = hR[0][0] - hR[NH][0], cl = -(hR[0][1] + hR[NH][1]); for (let i = 1; i <= NH; i++) { hR[i][0] += cv * i / NH; hR[i][1] += cl * i / NH; } }
            // le cycle entier : le demi-cycle, puis son reflet (gauche et droite échangées)
            const cD = [], cR = [], cLF = [];
            for (let i = 0; i < N; i++) { if (i < NH) { cD.push(hD[i]); cR.push(hR[i]); cLF.push(hF[i][0]); } else { const h = i - NH; cD.push(BONES.map((n, k) => M(hD[h][KM[k]]))); cR.push([hR[h][0], -hR[h][1]]); cLF.push(hF[h][1]); } }
            // l'origine du cycle : l'attaque du talon gauche (le pied gauche le plus en avant), pour que toutes les allures soient en phase
            let sh = 0; for (let i = 1; i < N; i++) if (cLF[i] > cLF[sh]) sh = i;
            const Q = {}; BONES.forEach(n => Q[n] = []); const R = [];
            for (let ii = 0; ii < N; ii++) { const i = (ii + sh) % N, Wt = {};
                BONES.forEach((n, k) => { Wt[n] = C.clone().multiply(cD[i][k]).multiply(Ci).multiply(Wb[n]); });
                for (const n of BONES) { const par = by[n].parent; const pw = par && Wt[par.name] ? Wt[par.name] : par && par.isBone ? wq(par) : null; Q[n].push(pw ? pw.clone().invert().multiply(Wt[n]) : Wt[n].clone()); }
                R.push(cR[i]); }
            for (const n of BONES) Q[n].push(Q[n][0]); R.push(R[0]);
            const clip = { file, desc, dur: +dur.toFixed(4), stride: +(dist / hipH).toFixed(4), q: {}, root: [] };
            const clo = jerr;
            for (const n of BONES) { const A = Q[n], err = A[N].clone().multiply(A[0].clone().invert()), ei = err.clone().invert(), q = [];
                for (let i = 0; i < N; i++) { const c = new T3.Quaternion().slerp(ei, i / N).multiply(A[i]); if (i && c.dot(new T3.Quaternion(...q.slice(-4))) < 0) { c.x = -c.x; c.y = -c.y; c.z = -c.z; c.w = -c.w; } q.push(+c.x.toFixed(4), +c.y.toFixed(4), +c.z.toFixed(4), +c.w.toFixed(4)); }
                clip.q[n] = q; }
            const lat0 = R.slice(0, N).reduce((s, r) => s + r[1], 0) / N, v0 = R.slice(0, N).reduce((s, r) => s + r[0], 0) / N;
            // les pieds au sol : le squelette du jeu dans chaque pose ; le bassin descend (ou monte) pour que, au plus bas du cycle, le pied d'appui touche le sol
            const low = []; for (let i = 0; i < N; i++) { for (const n of BONES) by[n].quaternion.set(...clip.q[n].slice(i * 4, i * 4 + 4)); by.pelvis.position.copy(pel0); root.updateMatrixWorld(true);
                low.push(Math.min(...Object.keys(footY).map(k => wp(by[k]).y - footY[k])) + (R[i][0] - v0) * hipM); }
            TB.forEach(o => o.quaternion.copy(qB[o.name])); by.pelvis.position.copy(pel0); root.updateMatrixWorld(true);
            const cst = -Math.min(...low);
            for (let i = 0; i < N; i++) clip.root.push(+((R[i][0] - v0) * hipM + cst).toFixed(4), +((R[i][1] - lat0) * hipM).toFixed(4));
            clip.flight = +(Math.max(...low) - Math.min(...low)).toFixed(4);
            res.clips[name] = clip;
            const worst = clo.map((v, k) => [v, BONES[k]]).sort((u, v) => v[0] - u[0]).slice(0, 3).map(([v, n]) => `${n} ${v.toFixed(1)}°`).join(', ');
            log.push(`${name} (${file}) : ${(B.F.length * B.ft).toFixed(2)} s ; ${mode} ${a}→${b2} (écart ${Math.sqrt(best[0] / BONES.length * 180 / Math.PI * 180 / Math.PI).toFixed(1)}°, talon à ${sh}/${N}) : cycle ${dur.toFixed(2)} s, foulée ${(dist / hipH).toFixed(2)} × hanche, ≈ ${(dist / hipH * 0.93 / dur).toFixed(2)} m/s (hanche 0,93 m) ; hanche ${(Math.min(...R.map(r => r[0])) * 100).toFixed(1)}…${(Math.max(...R.map(r => r[0])) * 100).toFixed(1)} %, balancement ±${(Math.max(...R.map(r => Math.abs(r[1] - lat0))) * 100).toFixed(1)} % ; jonction (avant reprise) ${worst} ; bassin ${(cst * 100 / hipM).toFixed(1)} % de la hanche`);
        }
        return { res, log };
    }, [CLIPS, bvh, N]);
    console.log(out.log.join('\n')); if (errs.length) console.log('erreurs', errs.slice(0, 5));
    fs.writeFileSync(path.join(__dirname, 'allures.json'), JSON.stringify(out.res));
    console.log('allures.json :', fs.statSync(path.join(__dirname, 'allures.json')).size, 'octets');
    await b.close();
})();
