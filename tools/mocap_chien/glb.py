# Lecture et écriture d'un .glb (JSON + tampon binaire), et la pose de liaison du squelette (numpy)
import json, struct, numpy as np

def read(path):
    d = open(path, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]
    J = json.loads(d[20:20 + jl]); o = 20 + jl; bl = struct.unpack('<I', d[o:o + 4])[0]
    return J, bytearray(d[o + 8:o + 8 + bl])

def write(path, J, bin_):
    while len(bin_) % 4: bin_ += b'\0'
    J['buffers'][0]['byteLength'] = len(bin_)
    js = json.dumps(J, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    tot = 12 + 8 + len(js) + 8 + len(bin_)
    out = struct.pack('<III', 0x46546C67, 2, tot) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(bin_)) + b'BIN\0' + bytes(bin_)
    open(path, 'wb').write(out)

def q2m(q):   # quaternion (x, y, z, w) → matrice
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def m2q(M):   # matrice → quaternion (x, y, z, w)
    t = np.trace(M)
    if t > 0: s = 0.5 / np.sqrt(t + 1); return np.array([(M[2, 1] - M[1, 2]) * s, (M[0, 2] - M[2, 0]) * s, (M[1, 0] - M[0, 1]) * s, 0.25 / s])
    i = int(np.argmax([M[0, 0], M[1, 1], M[2, 2]])); j, k = (i + 1) % 3, (i + 2) % 3
    s = np.sqrt(1 + M[i, i] - M[j, j] - M[k, k]) * 2; q = np.zeros(4)
    q[i] = 0.25 * s; q[j] = (M[j, i] + M[i, j]) / s; q[k] = (M[k, i] + M[i, k]) / s; q[3] = (M[k, j] - M[j, k]) / s
    return q

def skeleton(J):
    """noeuds : nom → dict(i, parent, T, R (matrice locale), W (rotation monde), P (position monde)) dans le repère de la scène"""
    N = J['nodes']; par = {}
    for i, n in enumerate(N):
        for c in n.get('children', []): par[c] = i
    out = {}
    def world(i):
        n = N[i]; T = np.array(n.get('translation', [0, 0, 0]), float); R = q2m(n.get('rotation', [0, 0, 0, 1]))
        if i in par:
            pw = world(par[i]); W = pw['W'] @ R; P = pw['P'] + pw['W'] @ T
        else: W, P = R, T
        return dict(i=i, parent=par.get(i), T=T, R=R, W=W, P=P, name=n.get('name'))
    for i, n in enumerate(N): out[n.get('name')] = world(i)
    return out

def compact(J, bin_):
    """retire du tampon les vues que plus rien n'utilise (après avoir remplacé des clips) ; renvoie le nouveau tampon"""
    used_acc = set()
    for m in J.get('meshes', []):
        for p in m['primitives']:
            used_acc.update(p['attributes'].values())
            if 'indices' in p: used_acc.add(p['indices'])
            for t in p.get('targets', []): used_acc.update(t.values())
    for s in J.get('skins', []):
        if 'inverseBindMatrices' in s: used_acc.add(s['inverseBindMatrices'])
    for a in J.get('animations', []):
        for s in a['samplers']: used_acc.update([s['input'], s['output']])
    acc_map = {}; accs = []
    for i, a in enumerate(J['accessors']):
        if i in used_acc: acc_map[i] = len(accs); accs.append(a)
    used_bv = {a['bufferView'] for a in accs if 'bufferView' in a} | {im['bufferView'] for im in J.get('images', []) if 'bufferView' in im}
    bv_map = {}; bvs = []; out = bytearray()
    for i, v in enumerate(J['bufferViews']):
        if i not in used_bv: continue
        while len(out) % 4: out.append(0)
        o = v.get('byteOffset', 0); nv = dict(v); nv['byteOffset'] = len(out); out.extend(bin_[o:o + v['byteLength']])
        bv_map[i] = len(bvs); bvs.append(nv)
    for a in accs:
        if 'bufferView' in a: a['bufferView'] = bv_map[a['bufferView']]
    for im in J.get('images', []):
        if 'bufferView' in im: im['bufferView'] = bv_map[im['bufferView']]
    J['accessors'] = accs; J['bufferViews'] = bvs
    for m in J.get('meshes', []):
        for p in m['primitives']:
            p['attributes'] = {k: acc_map[v] for k, v in p['attributes'].items()}
            if 'indices' in p: p['indices'] = acc_map[p['indices']]
            if 'targets' in p: p['targets'] = [{k: acc_map[v] for k, v in t.items()} for t in p['targets']]
    for s in J.get('skins', []):
        if 'inverseBindMatrices' in s: s['inverseBindMatrices'] = acc_map[s['inverseBindMatrices']]
    for a in J.get('animations', []):
        for s in a['samplers']: s['input'] = acc_map[s['input']]; s['output'] = acc_map[s['output']]
    return out
