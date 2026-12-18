# Les animaux couchés, faits à la main : une pose décrite par la direction de chaque os (repère du modèle : y en haut, z vers l'avant,
# x à gauche), mise en clip « Lie » dans les modèles du jeu : les cervidés à la reposée (RedDeerHind : la biche, et le chevreuil qui en est tiré ;
# RedDeerStag : le cerf), le lièvre au gîte (Hare), le sanglier à la bauge, couché sur le flanc (WildBoar).
# Le corps est descendu jusqu'à ce que la peau (calculée par le skinning) touche le sol.
# Usage : python3 tools/mocap_chien/pose_couche.py [modèles…]   (TMPDIR pour les fichiers de travail ; OUT pour écrire ailleurs que dans le jeu)
import sys, os, json, base64, struct, numpy as np
ici = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ici)
import glb
JEU = os.path.join(ici, '..', '..', 'simulateur_venerie_pro.html')

def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
def swing(u, v):   # la rotation la plus courte qui porte u sur v
    u, v = unit(u), unit(v); c = np.cross(u, v); s = np.linalg.norm(c); d = float(np.dot(u, v))
    if s < 1e-9: return np.eye(3) if d > 0 else -np.eye(3)
    k = c / s; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); a = np.arctan2(s, d)
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def roty(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rotz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])

# à la reposée : couché sur le sternum ; les antérieurs repliés (l'avant-bras vers l'avant et le bas, le canon replié en arrière sous le poitrail),
# les postérieurs repliés sous le corps (la cuisse en avant, le jarret en arrière au sol, le canon vers l'avant), un peu écartés ; l'encolure droite, la tête haute
CERVIDE = {
    'UpperArm.L': [0.10, -0.70, -0.70], 'Forearm.L': [0.08, -0.50, 0.86], 'Paw.L': [0.05, -0.10, -0.99],
    'Thigh.L': [0.30, -0.50, 0.81], 'Shin.L': [0.18, -0.35, -0.92], 'Foot.L': [0.10, -0.04, 0.99],
    'Neck1': [0, 0.90, 0.44], 'Neck2': [0, 0.93, 0.36], 'Head': [0, -0.30, 0.95],
    'Tail1': [0, -0.75, -0.66],
}
# au gîte : plaqué au sol, au fond de sa forme (v9.83-v9.84, d'après des photos de lièvres au gîte) : le dos en dôme, la croupe au plus haut ;
# la tête en extension, le cou allongé vers l'avant et le bas, le menton posé à terre entre les pattes de devant ;
# les pattes de devant à plat, allongées dans le prolongement de la tête ; les pattes de derrière repliées sous lui
# (la cuisse vers l'avant et le bas, le jarret en arrière, les longs pieds à plat) ;
# les oreilles plaquées sur le cou et le dos (le jeu les redresse à demi quand il écoute)
LIEVRE = {
    'Hips': [0, 0.05, 1], 'Spine': [0, -0.08, 1], 'Chest': [0, -0.35, 0.95], 'Neck': [0, -0.85, 0.53], 'Head': [0, -0.1, 1],
    'UpperArm.L': [0.04, -0.9, 0.42], 'Forearm.L': [0.02, -0.12, 0.99], 'Paw.L': [0, -0.03, 1],
    'Thigh.L': [0.15, -0.6, 0.78], 'Shin.L': [0.05, -0.12, -0.99], 'Foot.L': [0.03, -0.04, 1],
    'Ear.L': [0.2, 0.35, -0.92], 'Tail1': [0, 0.05, -1],
}
# à la bauge, couché sur le flanc (la pose est décrite comme debout, puis tout le corps roule sur le côté) : les membres fléchis, ramenés sous lui comme un porc qui dort,
# ceux du dessus un peu en avant de ceux du dessous ; la hure posée à terre, la queue molle
SANGLIER = {
    'Neck': [0, -0.20, 0.98], 'Head': [0, -0.32, 0.95],
    'UpperArm.L': [0, -0.80, 0.60], 'Forearm.L': [0, -0.85, -0.25], 'Paw.L': [0, -0.45, -0.89],
    'UpperArm.R': [0, -0.90, 0.44], 'Forearm.R': [0, -0.75, 0.10], 'Paw.R': [0, -0.60, -0.80],
    'Thigh.L': [0, -0.65, 0.76], 'Shin.L': [0, -0.62, -0.78], 'Foot.L': [0, -0.85, 0.15],
    'Thigh.R': [0, -0.85, 0.53], 'Shin.R': [0, -0.55, -0.83], 'Foot.R': [0, -0.90, -0.10],
    'Tail1': [0, -0.6, -0.8], 'Tail2': [0, -0.75, -0.66], 'Tail3': [0, -0.9, -0.44],
}
# relevé, tenu par les pattes de derrière, la tête en bas (clip « Hang ») : la pose est décrite comme si l'animal était couché à plat, la tête vers l'avant (+z) ;
# le jeu le fait pendre, l'avant vers le sol. Le corps tiré droit par son poids, les pattes de derrière tendues et réunies dans la main, les pattes de devant
# qui pendent devant le poitrail, la tête dans l'alignement, les oreilles qui tombent ; le fouet du renard retombe le long du dos
LIEVRE_PENDU = {
    'Hips': [0, 0.02, 1], 'Spine': [0, 0, 1], 'Chest': [0, -0.03, 1], 'Neck': [0, -0.02, 1], 'Head': [0, -0.08, 1],
    'Ear.L': [0.22, 0.25, 0.94], 'Thigh.L': [-0.17, -0.06, -0.98], 'Shin.L': [-0.16, 0.0, -0.99], 'Foot.L': [-0.05, 0.04, -1],
    'UpperArm.L': [0.05, -0.78, 0.62], 'Forearm.L': [0.02, -0.45, 0.89], 'Paw.L': [0, -0.25, 0.97],   # (l'épaule ne se plie pas plus sans déchirer la peau)
    'Tail1': [0, 0.5, -0.87],
}
RENARD_PENDU = dict(LIEVRE_PENDU, **{'Thigh.L': [-0.16, -0.05, -0.99], 'Shin.L': [-0.14, 0.0, -0.99], 'Foot.L': [-0.04, 0.04, -1], 'Ear.L': [0.3, 0.3, 0.9],
    'Tail1': [0, 0.75, 0.66], 'Tail2': [0, 0.3, 0.95], 'Tail3': [0, 0.12, 0.99]})
HANG = {'Hare': LIEVRE_PENDU, 'FoxT': RENARD_PENDU}
def mirror(d): return [-d[0], d[1], d[2]]
for P in (CERVIDE, LIEVRE, SANGLIER, LIEVRE_PENDU, RENARD_PENDU):
    for n in list(P):
        if n.endswith('.L') and n[:-2] + '.R' not in P: P[n[:-2] + '.R'] = mirror(P[n])
TETE = [(0, 0.0), (4, 0.35), (8, 0.0), (12, -0.28), (16, 0.0)]   # la tête qui se tourne lentement, de temps en temps
# modèle : (pose, roulis du corps (sur le flanc droit : le côté gauche en haut), tête qui tourne ?)
POSES = {'RedDeerHind': (CERVIDE, 0, TETE), 'RedDeerStag': (CERVIDE, 0, TETE),
         'Hare': (LIEVRE, 0, [(0, 0.0), (16, 0.0)]), 'WildBoar': (SANGLIER, np.radians(74), [(0, 0.0), (8, 0.04), (16, 0.0)])}

SETTLE_Q = {'Hare': 1.0}

def acc(J, b, i):
    A = J['accessors'][i]; V = J['bufferViews'][A['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[A['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32, 5122: np.int16, 5120: np.int8}[A['componentType']]; sz = np.dtype(dt).itemsize
    off = V.get('byteOffset', 0) + A.get('byteOffset', 0); st = V.get('byteStride', n * sz)
    raw = np.frombuffer(bytes(b[off:off + st * (A['count'] - 1) + n * sz]), np.uint8)
    out = np.lib.stride_tricks.as_strided(raw, (A['count'], n * sz), (st, 1)).copy().view(dt).reshape(A['count'], n)
    out = out.astype(float)
    if A.get('normalized'): out /= {5122: 32767, 5120: 127, 5123: 65535, 5121: 255}[A['componentType']]
    return out

def mat4(R, T): M = np.eye(4); M[:3, :3] = R; M[:3, 3] = T; return M

class Model:
    def __init__(self, path):
        self.J, self.bin = glb.read(path); J = self.J; self.N = J['nodes']; self.K = glb.skeleton(J)
        self.par = {}
        for i, n in enumerate(self.N):
            for c in n.get('children', []): self.par[c] = i
        sk = J['skins'][0]; self.joints = sk['joints']; self.ibm = acc(J, self.bin, sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
        p = J['meshes'][0]['primitives'][0]['attributes']
        self.pos = acc(J, self.bin, p['POSITION']); self.jw = acc(J, self.bin, p['JOINTS_0']).astype(int); self.ww = acc(J, self.bin, p['WEIGHTS_0'])
        self.name = {i: n.get('name') for i, n in enumerate(self.N)}; self.idx = {v: k for k, v in self.name.items()}
        # le noeud qui porte le maillage : sa matrice monde (le skinning s'y rapporte)
        self.order = []; seen = set()
        def visit(i):
            if i in seen: return
            if i in self.par: visit(self.par[i])
            seen.add(i); self.order.append(i)
        for i in range(len(self.N)): visit(i)
    def local(self, i):
        n = self.N[i]; return np.array(n.get('translation', [0, 0, 0]), float), glb.q2m(n.get('rotation', [0, 0, 0, 1])), np.array(n.get('scale', [1, 1, 1]), float)
    def solve(self, pose, yawHead=0.0, roll=0.0):
        """rotations locales qui donnent aux os de « pose » ces directions (repère monde du modèle) ; les autres gardent leur rotation de liaison"""
        Wr, L = {}, {}
        for i in self.order:
            T, R, S = self.local(i); pw = Wr[self.par[i]] if i in self.par else np.eye(3)
            W = pw @ R; nm = self.name[i]; Rr = rotz(roll)
            if nm == 'Hips' and roll: W = Rr @ W   # tout le corps roule sur le flanc
            if nm in pose:
                d = Rr @ unit(pose[nm]);
                if nm in ('Neck2', 'Head') and yawHead: d = Rr @ roty(yawHead * (0.5 if nm == 'Neck2' else 1)) @ Rr.T @ d
                W = swing(W[:, 1], d) @ W
            Wr[i] = W; L[i] = pw.T @ W
        return L
    def globals(self, L, hipsT=None):
        G = {}
        for i in self.order:
            T, R, S = self.local(i)
            if hipsT is not None and self.name[i] == 'Hips': T = hipsT
            M = mat4(L.get(i, R), T) @ np.diag([*S, 1]); G[i] = (G[self.par[i]] @ M) if i in self.par else M
        return G
    def skin(self, G):
        Mj = np.array([G[j] @ self.ibm[k] for k, j in enumerate(self.joints)])
        P = np.c_[self.pos, np.ones(len(self.pos))]; out = np.zeros((len(P), 4))
        for c in range(4): out += self.ww[:, c:c + 1] * np.einsum('nij,nj->ni', Mj[self.jw[:, c]], P)
        return out[:, :3]   # un maillage à squelette ne suit pas son propre noeud (les matrices inverses de liaison portent tout)

FRONT = ('UpperArm', 'Forearm', 'Paw'); HIND = ('Thigh', 'Shin', 'Foot')
def side(names): return [n + x for n in names for x in ('.L', '.R')]

class Settle:
    """le corps posé au sol : la translation du bassin qui met la peau la plus basse au niveau du sol de la pose debout"""
    def __init__(self, M):
        self.M = M; hi = M.idx['Hips']; self.hi = hi; self.T0 = M.local(hi)[0]
        sk0 = M.skin(M.globals({})); self.base = sk0[:, 1].min(); self.sk0 = sk0
        dom = M.jw[np.arange(len(M.jw)), M.ww.argmax(1)]; nm = [M.name[M.joints[k]] for k in dom]   # l'os qui porte chaque sommet
        self.front = np.array([n in side(FRONT) for n in nm]); self.hind = np.array([n in side(HIND) for n in nm])
    def put(self, L, q=None):   # q : le centile de la peau posé au sol (le lièvre : quelques sommets de l'aisselle, tirés par l'avant-bras replié, passent sous terre)
        M = self.M; par = M.par[self.hi]; Gp = M.globals(L)[par]; up = np.linalg.inv(Gp[:3, :3]) @ np.array([0, 1, 0]); q = SETTLE_Q.get(getattr(M, 'label', ''), q)
        def low(dy): y = M.skin(M.globals(L, self.T0 + up * dy))[:, 1]; return (np.percentile(y, q) if q else y.min()) - self.base
        lo, hi_ = -1.5, 0.5
        for _ in range(44):
            mid = (lo + hi_) / 2
            if low(mid) > 0: hi_ = mid
            else: lo = mid
        return self.T0 + up * hi_
    def gap(self, L, hT):   # de combien l'avant est plus haut que l'arrière (les deux devraient porter)
        sk = self.M.skin(self.M.globals(L, hT))[:, 1]; return sk[self.front].min() - sk[self.hind].min()

def stand_dirs(M, parts):   # les directions des os dans la pose debout (de liaison)
    G = M.globals({}); out = {}
    for n in side(parts):
        if n in M.idx: W = G[M.idx[n]][:3, :3]; out[n] = list(W[:, 1] / np.linalg.norm(W[:, 1]))
    return out

def pitched(M, S, pose, roll=0.0, lo=-0.7, hi=0.7):
    """le bassin incliné (l'avant plus bas : angle < 0) de sorte que l'avant et l'arrière portent tous deux"""
    best = None
    for p in np.linspace(lo, hi, 29):
        P = dict(pose); P['Hips'] = [0, np.sin(p), np.cos(p)]; L = M.solve(P, 0, roll); hT = S.put(L); g = abs(S.gap(L, hT))
        if best is None or g < best[0]: best = (g, p, L, hT)
    print(f"   bassin incliné de {np.degrees(best[1]):.0f}° (écart avant/arrière {best[0] * 100:.1f} cm)")
    return best[2], best[3]

def make(path, label):
    POSE, roll, tete = POSES[label]; M = Model(path); M.label = label; S = Settle(M)
    keys = [(t, M.solve(POSE, yaw, roll)) for t, yaw in tete]
    hipsT = S.put(keys[0][1]); keys = [(t, L, hipsT) for t, L in keys]
    G = M.globals(keys[0][1], hipsT); P = {M.name[i]: G[i][:3, 3] for i in G}; base = S.base
    sk = M.skin(G); print(f"{label} : peau de la pose debout de {S.sk0[:, 1].min():.3f} à {S.sk0[:, 1].max():.3f} ; couché : de {sk[:, 1].min() - base:.3f} à {sk[:, 1].max() - base:.3f}, bassin à {P['Hips'][1] - base:.3f}, tête à {P['Head'][1] - base:.3f}")
    return M, S, keys

# SE RELEVER (clip « Rise », joué une fois quand l'animal remis part) : le cervidé se lève de l'arrière d'abord, agenouillé devant un instant,
# puis se dresse ; le sanglier (comme le porc) roule du flanc sur le ventre, se dresse sur l'avant, assis un instant, puis lève l'arrière
def rise_keys(M, S, label, lieL, lieT):
    stand = (M.solve({}), S.T0)
    if label.startswith('RedDeer'):
        kneel = dict(stand_dirs(M, HIND)); kneel.update({'UpperArm.L': [0.08, -0.85, -0.52], 'Forearm.L': [0.05, -0.96, 0.28], 'Paw.L': [0.05, -0.12, -0.99],
                    'UpperArm.R': [-0.08, -0.85, -0.52], 'Forearm.R': [-0.05, -0.96, 0.28], 'Paw.R': [-0.05, -0.12, -0.99],
                    'Neck1': [0, 0.85, 0.53], 'Neck2': [0, 0.9, 0.44], 'Head': [0, -0.25, 0.97]})
        print(f'  {label}, agenouillé devant :'); kL, kT = pitched(M, S, kneel, 0, -0.75, 0.05)
        return [(0, lieL, lieT), (0.45, kL, kT), (1.0, stand[0], stand[1])], 1.0
    if label == 'WildBoar':
        fold = {k: v for k, v in CERVIDE.items() if k.split('.')[0] in FRONT + HIND}
        ster = M.solve(fold); sT = S.put(ster)
        sit = dict(stand_dirs(M, FRONT)); sit.update({k: v for k, v in fold.items() if k.split('.')[0] in HIND})
        print(f'  {label}, assis :'); aL, aT = pitched(M, S, sit, 0, -0.05, 0.75)
        return [(0, lieL, lieT), (0.22, ster, sT), (0.42, aL, aT), (0.7, stand[0], stand[1])], 0.7
    return None, 0

def put_clip(M, keys, name, bones_by):
    J, b = M.J, M.bin
    def add(arr, typ):
        arr = np.asarray(arr, np.float32); off = len(b); b.extend(arr.tobytes())
        while len(b) % 4: b.append(0)
        J['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes})
        a = {'bufferView': len(J['bufferViews']) - 1, 'componentType': 5126, 'count': int(arr.shape[0]), 'type': typ}
        if typ == 'SCALAR': a['min'] = [float(arr.min())]; a['max'] = [float(arr.max())]
        J['accessors'].append(a); return len(J['accessors']) - 1
    J['animations'] = [a for a in J['animations'] if a['name'] != name]
    t = add(np.array([k[0] for k in keys], float), 'SCALAR'); sm, ch = [], []
    bones = sorted(i for i in keys[0][1] if M.name[i] in bones_by)
    for i in bones:
        q = [glb.m2q(L[i]) for _, L, _ in keys]
        for k in range(1, len(q)):
            if np.dot(q[k], q[k - 1]) < 0: q[k] = -q[k]
        sm.append({'input': t, 'output': add(np.array(q), 'VEC4'), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': i, 'path': 'rotation'}})
    sm.append({'input': t, 'output': add(np.array([k[2] for k in keys]), 'VEC3'), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': M.idx['Hips'], 'path': 'translation'}})
    J['animations'].append({'name': name, 'samplers': sm, 'channels': ch, 'extras': {'source': 'pose faite à la main (' + {'Rise': 'se relever', 'Hang': 'tenu par les pattes de derrière'}.get(name, 'couché') + ')'}})
    M.bin = glb.compact(J, b)

if __name__ == '__main__':
    S = open(JEU, encoding='utf8').read(); tag = '<script id="glb-data" type="application/json">'
    i = S.index(tag) + len(tag); j = S.index('</script>', i); data = json.loads(S[i:j]); tmpd = os.environ.get('TMPDIR', '/tmp')
    for key in sys.argv[1:] or list(POSES) + [k for k in HANG if k not in POSES]:
        raw = base64.b64decode(data[key]); tmp = os.path.join(tmpd, key + '_pose.glb'); open(tmp, 'wb').write(raw)
        if key in POSES:
            M, St, keys = make(tmp, key); POSE = POSES[key][0]
            moving = set(POSE) | {'Hips', 'Spine', 'Chest', 'Shoulder.L', 'Shoulder.R'}
            rk, _ = rise_keys(M, St, key, keys[0][1], keys[0][2])
            put_clip(M, keys, 'Lie', moving)
            if rk: put_clip(M, rk, 'Rise', moving | set(side(FRONT + HIND)) | {'Neck', 'Neck1', 'Neck2', 'Head', 'Tail1', 'Tail2', 'Tail3'})
        else: M = Model(tmp)
        if key in HANG:
            H = M.solve(HANG[key]); T0 = M.local(M.idx['Hips'])[0]; G = M.globals(H); fp = {n: G[M.idx[n]][:3, 3] for n in ('Foot.L', 'Foot.R', 'Hips', 'Head')}
            print(f"{key} pendu : jarrets à {np.round(fp['Foot.L'], 3)} et {np.round(fp['Foot.R'], 3)} (écart {np.linalg.norm(fp['Foot.L'] - fp['Foot.R']) * 100:.1f} cm), du jarret à la tête {np.linalg.norm(fp['Head'] - (fp['Foot.L'] + fp['Foot.R']) / 2):.2f}")
            put_clip(M, [(0, H, T0), (1, H, T0)], 'Hang', set(HANG[key]) | {'Shoulder.L', 'Shoulder.R'})
        glb.write(tmp, M.J, M.bin)
        data[key] = base64.b64encode(open(tmp, 'rb').read()).decode(); print(key, ':', len(raw), '→', len(base64.b64decode(data[key])), 'octets ; clips', [a['name'] for a in M.J['animations']])
    S = S[:i] + json.dumps(data, separators=(',', ':')) + S[j:]
    open(os.environ.get('OUT', JEU), 'w', encoding='utf8').write(S)
