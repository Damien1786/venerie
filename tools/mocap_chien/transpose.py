# La capture MANN (BVH) transposée sur le squelette du chien du jeu, image par image.
# Méthode « par directions » : chaque os du jeu est tourné (au plus court, depuis la pose que lui donne son parent)
# pour pointer comme le segment correspondant du chien capturé ; le bassin prend l'orientation entière (axe du dos + largeur des hanches).
# Les proportions du jeu sont gardées : seules les directions viennent de la capture.
import numpy as np, bvh, glb

SEG = {   # os du jeu ← segment de la capture (début, fin ; 'site:X' = bout de l'os X)
    'Spine': ('Spine', 'Spine1'), 'Chest': ('Spine1', 'Neck'), 'Neck': ('Neck', 'Head'), 'Head': ('Head', 'site:Head'),
    'Shoulder.L': ('LeftShoulder', 'LeftArm'), 'UpperArm.L': ('LeftArm', 'LeftForeArm'), 'Forearm.L': ('LeftForeArm', 'LeftHand'), 'Paw.L': ('LeftHand', 'site:LeftHand'),
    'Shoulder.R': ('RightShoulder', 'RightArm'), 'UpperArm.R': ('RightArm', 'RightForeArm'), 'Forearm.R': ('RightForeArm', 'RightHand'), 'Paw.R': ('RightHand', 'site:RightHand'),
    'Thigh.L': ('LeftUpLeg', 'LeftLeg'), 'Shin.L': ('LeftLeg', 'LeftFoot'), 'Foot.L': ('LeftFoot', 'site:LeftFoot'),
    'Thigh.R': ('RightUpLeg', 'RightLeg'), 'Shin.R': ('RightLeg', 'RightFoot'), 'Foot.R': ('RightFoot', 'site:RightFoot'),
    'Tail1': ('Tail', 'Tail1'), 'Tail2': ('Tail1', 'site:Tail1'),
}
ORDER = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Shoulder.L', 'UpperArm.L', 'Forearm.L', 'Paw.L', 'Shoulder.R', 'UpperArm.R', 'Forearm.R', 'Paw.R',
         'Thigh.L', 'Shin.L', 'Foot.L', 'Thigh.R', 'Shin.R', 'Foot.R', 'Tail1', 'Tail2', 'Tail3']
TIP = {'Paw.L': 0.1, 'Paw.R': 0.1, 'Foot.L': 0.161, 'Foot.R': 0.161}   # du poignet / du jarret au sol, dans la pose de liaison (unités du modèle)

def unit(v): return v / np.linalg.norm(v, axis=-1, keepdims=True)

def frame(a, l):   # repère orthonormé : a (axe principal), l (côté)
    e1 = unit(a); e2 = unit(l - (l * e1).sum(-1, keepdims=True) * e1); e3 = np.cross(e1, e2)
    return np.stack([e1, e2, e3], -1)

def swing(u, v):   # la rotation la plus courte qui porte u sur v (vecteurs unitaires)
    c = np.cross(u, v); s = np.linalg.norm(c); d = float(np.dot(u, v))
    if s < 1e-9: return np.eye(3) if d > 0 else rot_axis(np.array([1.0, 0, 0]) if abs(u[0]) < 0.9 else np.array([0, 1.0, 0]), np.pi)
    return rot_axis(c / s, np.arctan2(s, d))

def rot_axis(k, a):
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K

def mslerp(A, B, t):   # de la rotation A vers B, fraction t
    qa, qb = glb.m2q(A), glb.m2q(B)
    if np.dot(qa, qb) < 0: qb = -qb
    d = np.clip(np.dot(qa, qb), -1, 1); th = np.arccos(d)
    q = qa if th < 1e-6 else (np.sin((1 - t) * th) * qa + np.sin(t * th) * qb) / np.sin(th)
    return glb.q2m(q / np.linalg.norm(q))

def roty(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])

class Capture:
    def __init__(self, path):
        self.B = B = bvh.load(path); self.P, self.R = bvh.fk(B); self.dt = B['dt']; self.n = self.P.shape[0]
        self.ix = {n: i for i, n in enumerate(B['names'])}
        self.site = {B['names'][j]: bvh.site_pos(B, self.P, self.R, j) for j in B['sites']}
    def pt(self, name, f):   # f peut être fractionnaire : interpolation linéaire entre deux images
        A = self.site[name[5:]] if name.startswith('site:') else self.P[:, self.ix[name]]
        f0 = int(np.floor(f)); t = f - f0; f1 = min(self.n - 1, f0 + 1)
        return A[f0] if t < 1e-9 else A[f0] * (1 - t) + A[f1] * t
    def heading(self, f):   # le cap du corps : des hanches au cou, à plat
        v = self.pt('Neck', f) - self.pt('Hips', f); return np.arctan2(v[0], v[2])

MIRROR = lambda n: n[:-1] + ('R' if n.endswith('L') else 'L') if n[-2:] in ('.L', '.R') else n

class Rig:
    def __init__(self, glb_path):
        self.J, self.bin = glb.read(glb_path); self.K = glb.skeleton(self.J)
        K = self.K; self.Lb = {n: K[n]['R'] for n in ORDER}; self.Tb = {n: K[n]['T'] for n in ORDER}
        self.parent = {n: (self.J['nodes'][K[n]['parent']]['name'] if K[n]['parent'] is not None else None) for n in ORDER}
        self.Fg = frame(K['Hips']['W'][:, 1], K['Thigh.L']['P'] - K['Thigh.R']['P'])
        self.Wh = K['Hips']['W']
    def raw(self, C, f, yaw):
        """pour l'image f (cap yaw retiré) : le repère du bassin et, pour chaque os, la direction capturée dans le repère de son parent
        (le parent posé comme dans la pose de liaison du jeu, mais orienté comme la capture)"""
        H = roty(-yaw); p = lambda n: H @ C.pt(n, f)
        Fm = frame(p('Spine1') - p('Hips'), p('LeftUpLeg') - p('RightUpLeg'))
        return Fm, {n: unit(p(b) - p(a)) for n, (a, b) in SEG.items()}
    def calibrate(self, samples):
        """samples : [(capture, image, cap)] d'un chien debout, immobile. Le bassin moyen et, pour chaque os, la rotation fixe
        (dans le repère de son parent, déjà corrigé) qui amène la direction capturée moyenne sur celle de la pose de liaison du jeu ;
        gauche et droite symétriques. On procède par étages, du bassin vers les bouts."""
        raws = [self.raw(C, f, yaw) for C, f, yaw in samples]
        U, _, Vt = np.linalg.svd(np.mean([r[0] for r in raws], 0)); self.F0 = U @ Vt
        self.off = {}; depth = {'Hips': 0}
        for n in ORDER[1:]: depth[n] = depth[self.parent[n]] + 1
        for lev in range(1, max(depth.values()) + 1):
            bones = [n for n in ORDER if depth[n] == lev and n in SEG]
            acc = {n: [] for n in bones}
            for Fm, D in raws:
                W = self._chain(Fm, D, stop=lev)
                for n in bones: acc[n].append(W[self.parent[n]].T @ D[n])
            mean = {n: unit(np.mean(v, 0)) for n, v in acc.items()}
            for n in bones:
                m = mean[n]
                if n[-2:] in ('.L', '.R'): m = unit(m + mean[MIRROR(n)] * np.array([-1, 1, 1]))
                self.off[n] = swing(m, self.Lb[n][:, 1])
        return {n: np.degrees(np.arccos(np.clip(np.trace(R) * 0.5 - 0.5, -1, 1))) for n, R in self.off.items()}
    def _chain(self, Fm, D, stop=99, damp=None):
        damp = damp or {}
        W = {'Hips': Fm @ self.F0.T @ self.Wh}
        if 'Hips' in damp: W['Hips'] = mslerp(W['Hips'], self.Wh, damp['Hips'])
        L = {'Hips': W['Hips']}; depth = {'Hips': 0}
        for n in ORDER[1:]:
            pn = self.parent[n]; depth[n] = depth[pn] + 1
            if depth[n] >= stop: continue
            pw = W[pn]; Lc = self.Lb[n]
            if n in SEG and n in self.off: Lc = swing(Lc[:, 1], self.off[n] @ (pw.T @ D[n])) @ Lc
            if n in damp: Lc = mslerp(Lc, self.Lb[n], damp[n])   # adouci : ramené d'autant vers la pose de liaison
            W[n] = pw @ Lc; L[n] = Lc
        self._L = L; return W
    def pose(self, C, f, yaw, damp=None):
        """rotations locales (os → matrice) et monde pour l'image f de la capture, le cap yaw retiré ; damp : {os: part ramenée vers la pose de liaison}"""
        Fm, D = self.raw(C, f, yaw); W = self._chain(Fm, D, damp=damp); return self._L, W

def fk_rig(rig, L, hipT):
    """positions monde des articulations et des bouts de pattes pour des rotations locales L et la translation du bassin"""
    W, P = {}, {}
    for n in ORDER:
        par = rig.parent[n]
        if par is None or par not in W: W[n] = L[n]; P[n] = hipT
        else: W[n] = W[par] @ L[n]; P[n] = P[par] + W[par] @ rig.Tb[n]
    tips = {n: P[n] + W[n][:, 1] * TIP[n] for n in TIP}
    return W, P, tips
