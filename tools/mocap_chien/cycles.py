# Découpe d'un cycle d'allure dans une capture, et fabrication du clip (rotations locales des os du jeu, translation du bassin)
import numpy as np, transpose as T, glb

def wrap(a): return (a + np.pi) % (2 * np.pi) - np.pi

def features(C, f):
    """la pose de la capture à l'image f, cap retiré : bouts des pattes et têtes relatifs au bassin, et hauteur du bassin"""
    yaw = C.heading(f); H = T.roty(-yaw); h = C.pt('Hips', f)
    pts = ['site:LeftHand', 'site:RightHand', 'site:LeftFoot', 'site:RightFoot', 'LeftForeArm', 'RightForeArm', 'LeftLeg', 'RightLeg', 'site:Head', 'Tail1']
    v = [H @ (C.pt(p, f) - h) for p in pts]; return np.concatenate(v + [[h[1]]])

def find_cycle(C, t0, t1, pmin, pmax, avoid_turn=True):
    """deux instants a < b (en images) dans [t0, t1] secondes, une période d'écart, les poses (et leurs vitesses) au plus près"""
    f0, f1 = max(2, int(t0 / C.dt)), min(C.n - 3, int(t1 / C.dt)); F = {f: features(C, f) for f in range(max(2, f0 - 2), f1 + 3)}
    V = lambda f: F[f + 2] - F[f - 2]
    best = None
    for a in range(f0 + 2, f1):
        for b in range(a + int(pmin / C.dt), min(f1, a + int(pmax / C.dt)) + 1):
            e = np.sum((F[a] - F[b]) ** 2) + 0.5 * np.sum((V(a) - V(b)) ** 2)
            if avoid_turn: e += 0.05 * wrap(C.heading(b) - C.heading(a)) ** 2
            e *= 1 + 0.15 * (b - a) * C.dt / pmin   # le cycle le plus court l'emporte à égalité
            if best is None or e < best[0]: best = (e, a, b)
    return best

def qmul(a, b):
    x1, y1, z1, w1 = a; x2, y2, z2, w2 = b
    return np.array([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2])
def qinv(q): return np.array([-q[0], -q[1], -q[2], q[3]])
def qslerp_id(q, t):   # de l'identité à q, fraction t
    if q[3] < 0: q = -q
    ang = 2 * np.arccos(np.clip(q[3], -1, 1)); s = np.sin(ang / 2)
    if s < 1e-9: return np.array([0, 0, 0, 1.0])
    ax = q[:3] / s; return np.concatenate([ax * np.sin(ang * t / 2), [np.cos(ang * t / 2)]])

def make_clip(rig, C, a, b, N, ground='median', scale=None, keep_y=1.0, surge=1.0, sway=1.0, damp=None):
    """le cycle de a à b (images), en N intervalles ; la boucle est refermée (écart réparti sur le cycle)"""
    s = scale or rig.K['Hips']['T'][1] / 0.45   # unités du modèle par mètre de capture (hanche du jeu 0,42 ; du chien capturé ≈ 0,45 au-dessus du sol)
    pa, pb = C.pt('Hips', a), C.pt('Hips', b); disp = pb - pa
    moving = np.linalg.norm(disp[[0, 2]]) > 0.05
    ha, hb = C.heading(a), C.heading(b)
    yaw_c = np.arctan2(disp[0], disp[2]) if moving else C.heading((a + b) / 2)
    dyaw = wrap(hb - ha)
    Q = {n: [] for n in T.ORDER}; R = []; info = []
    for i in range(N + 1):
        x = a + (b - a) * i / N; yaw = yaw_c + (i / N - 0.5) * dyaw
        L, W = rig.pose(C, x, yaw, damp)
        for n in T.ORDER: Q[n].append(glb.m2q(L[n]))
        h = T.roty(-yaw_c) @ (C.pt('Hips', x) - pa); lin = T.roty(-yaw_c) @ disp * i / N
        R.append([sway * (h[0] - lin[0]) * s, (C.pt('Hips', x)[1] - 0.02) * s, surge * (h[2] - lin[2]) * s])
    R = np.array(R); R[:, 0] -= R[:N, 0].mean(); R[:, 2] -= R[:N, 2].mean()
    # la boucle : la dernière image doit égaler la première
    for n in T.ORDER:
        q = Q[n]
        for i in range(1, N + 1):
            if np.dot(q[i], q[i - 1]) < 0: q[i] = -q[i]
        E = qmul(q[0], qinv(q[N]))
        for i in range(1, N + 1): q[i] = qmul(qslerp_id(E, i / N), q[i]); q[i] /= np.linalg.norm(q[i])
        q[N] = q[0].copy()
    dR = R[0] - R[N]
    for i in range(N + 1): R[i] += dR * i / N
    # le sol : la hauteur du bassin telle que les pattes d'appui touchent terre
    low = []
    for i in range(N):
        L = {n: glb.q2m(Q[n][i]) for n in T.ORDER}; hip = rig.K['Hips']['T'].copy(); hip[0] += R[i, 0]; hip[1] = R[i, 1]; hip[2] += R[i, 2]
        _, _, tips = T.fk_rig(rig, L, hip); low.append(min(t[1] for t in tips.values()))
    low = np.array(low)
    c = -np.median(low) if ground == 'median' else 0.0 if ground == 'capture' else -np.percentile(low, ground)
    ym = R[:N, 1].mean(); R[:, 1] = ym + keep_y * (R[:, 1] - ym) + c
    if ground == 'fit': R[:N, 1] -= low + c; R[N, 1] = R[0, 1]
    # couché (ground == 'capture') : la hauteur capturée telle quelle — c'est le corps qui porte, pas les pattes
    dur = (b - a) * C.dt; dist = np.linalg.norm(disp[[0, 2]]) * s
    return dict(dur=dur, N=N, q={n: np.array(Q[n]).tolist() for n in T.ORDER}, hips=R.tolist(), speed_model=dist / dur, low=(low + c).tolist())

def find_loop(C, t0, t1, L0, L1, step=3, still=0.02):
    """une boucle immobile (chien couché, assis…) : deux instants a < b, de L0 à L1 secondes d'écart, aux poses au plus près ; still pénalise le mouvement"""
    fr = list(range(max(2, int(t0 / C.dt)), min(C.n - 3, int(t1 / C.dt)), step)); F = np.array([features(C, f) for f in fr])
    mv = np.array([np.abs(F[min(len(F) - 1, i + 10)] - F[i]).sum() for i in range(len(F))]); best = None
    for i in range(len(F)):
        for j in range(i + int(L0 / (C.dt * step)), min(len(F), i + int(L1 / (C.dt * step)) + 1)):
            e = np.sum((F[i] - F[j]) ** 2) + still * mv[i:j].mean()
            if best is None or e < best[0]: best = (e, fr[i], fr[j])
    return best
