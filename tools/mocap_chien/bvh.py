# Lecture d'un BVH et cinématique directe (numpy) : positions et rotations des articulations dans le monde, image par image
import numpy as np, re

def _euler_mat(order, ang):   # ang : (n, 3) en degrés, dans l'ordre des canaux
    n = ang.shape[0]; M = np.tile(np.eye(3), (n, 1, 1))
    for k, ax in enumerate(order):
        a = np.radians(ang[:, k]); c, s = np.cos(a), np.sin(a); R = np.tile(np.eye(3), (n, 1, 1))
        if ax == 'X': R[:, 1, 1] = c; R[:, 1, 2] = -s; R[:, 2, 1] = s; R[:, 2, 2] = c
        if ax == 'Y': R[:, 0, 0] = c; R[:, 0, 2] = s; R[:, 2, 0] = -s; R[:, 2, 2] = c
        if ax == 'Z': R[:, 0, 0] = c; R[:, 0, 1] = -s; R[:, 1, 0] = s; R[:, 1, 1] = c
        M = M @ R
    return M

def load(path):
    txt = open(path).read(); head, mot = txt.split('MOTION')
    names, parents, offsets, chans, sites = [], [], [], [], {}
    stack = []; tok = head.replace('{', ' { ').replace('}', ' } ').split(); i = 0; last = None
    while i < len(tok):
        t = tok[i]
        if t in ('ROOT', 'JOINT'):
            names.append(tok[i + 1]); parents.append(stack[-1] if stack else -1); offsets.append(None); chans.append([]); last = len(names) - 1; i += 2; continue
        if t == 'End':
            last = ('site', stack[-1]); i += 2; continue
        if t == '{': stack.append(last if not isinstance(last, tuple) else last); i += 1; continue
        if t == '}': stack.pop(); i += 1; continue
        if t == 'OFFSET':
            o = [float(x) for x in tok[i + 1:i + 4]]
            if isinstance(stack[-1], tuple): sites[stack[-1][1]] = o
            else: offsets[stack[-1]] = o
            i += 4; continue
        if t == 'CHANNELS':
            k = int(tok[i + 1]); chans[stack[-1]] = tok[i + 2:i + 2 + k]; i += 2 + k; continue
        i += 1
    # 'stack' contient des tuples pour les End Site : on a mis le tuple ('site', parent)
    lines = mot.strip().split('\n'); nf = int(lines[0].split()[1]); dt = float(lines[1].split()[2])
    data = np.array([[float(x) for x in l.split()] for l in lines[2:2 + nf]])
    return dict(names=names, parents=parents, offsets=np.array(offsets), chans=chans, sites=sites, data=data, dt=dt)

def fk(B, scale=0.01):
    """positions (n, J, 3) en mètres et rotations monde (n, J, 3, 3)"""
    n = B['data'].shape[0]; J = len(B['names']); col = 0
    P = np.zeros((n, J, 3)); R = np.zeros((n, J, 3, 3))
    for j in range(J):
        ch = B['chans'][j]; nc = len(ch); vals = B['data'][:, col:col + nc]; col += nc
        rot = [c[0] for c in ch if c.endswith('rotation')]; ri = [k for k, c in enumerate(ch) if c.endswith('rotation')]
        Rl = _euler_mat(rot, vals[:, ri])
        if any(c.endswith('position') for c in ch): tl = vals[:, [k for k, c in enumerate(ch) if c.endswith('position')]] * scale
        else: tl = np.tile(B['offsets'][j] * scale, (n, 1))
        p = B['parents'][j]
        if p < 0: R[:, j] = Rl; P[:, j] = tl
        else: R[:, j] = R[:, p] @ Rl; P[:, j] = P[:, p] + np.einsum('nij,nj->ni', R[:, p], tl)
    return P, R

def site_pos(B, P, R, j, scale=0.01):
    o = np.array(B['sites'][j]) * scale; return P[:, j] + np.einsum('nij,j->ni', R[:, j], o)
