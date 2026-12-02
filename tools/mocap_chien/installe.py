# Les allures du chien d'après la capture MANN, mises dans les modèles « Dog » (chiens, loup) et « FoxT » (renard) du jeu (bloc <script id="glb-data">).
# Usage : python3 tools/mocap_chien/installe.py [dossier des BVH MANN] [Dog FoxT …]   (par défaut, tous les modèles de MODELES)   (voir LISEZMOI.md)
# Remplace les clips Walk et Run du modèle par Walk, Trot et Gallop tirés de la capture, et ajoute Sniff (la quête nez à terre), Lie, LieSide et LieRest (couché), Sit (assis), Wind (le nez au vent) ; garde Idle, Eat et Death.
import sys, os, json, base64, struct, re, numpy as np
ici = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ici)
import transpose as T, cycles, calib, glb
JEU = os.path.join(ici, '..', '..', 'simulateur_venerie_pro.html')
DIR = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('MANN_DIR', '/tmp/claude-0/mann/mocap')
FPS = 30
# [nom du clip, fichier, de, à (s), période min, max (s), sol, options]
# (les boucles immobiles, « fps » à part : on cherche deux poses voisines de période min à max, peu de mouvement entre les deux)
ALLURES = [
    ('Walk', 'D1_ex03_KAN02_012', 42.3, 51.0, 0.5, 1.3, 'median', {}),
    ('Trot', 'D1_010_KAN01_004', 2.9, 6.0, 0.3, 0.8, 'median', {}),
    ('Gallop', 'D1_010_KAN01_004', 0.0, 1.6, 0.25, 0.7, 30, {}),
    ('Sniff', 'D1_055_KAN01_001', 208.7, 211.9, 0.6, 1.6, 'median', {'damp': {'Hips': 0.6, 'Spine': 0.6}}),   # la quête, le nez à terre, au pas (le rein voûté de la capture, adouci de 60 %)
    ('Lie', 'D1_ex02_KAN02_001', 1.0, 44.0, 4.0, 8.0, 'capture', {'loop': True, 'fps': 10}),   # couché en sphinx, la tête levée
    ('LieSide', 'D1_061z_KAN01_003', 81.0, 86.7, 3.0, 5.0, 'capture', {'loop': True, 'fps': 10}),   # couché sur le flanc, la tête levée
    ('LieRest', 'D1_071_KAN02_002', 15.0, 26.9, 3.0, 6.0, 'capture', {'loop': True, 'fps': 10}),   # endormi, à plat sur le flanc (le chien fourbu)
    ('Sit', 'D1_003_KAN01_001', 0.5, 15.5, 3.0, 6.0, 'capture', {'loop': True, 'fps': 10}),   # assis
    ('Wind', 'D1_ex03_KAN02_013', 25.7, 29.6, 1.5, 3.7, 'median', {'loop': True, 'fps': 15}),   # arrêté, le nez haut : il prend le vent (la tête balaie un peu)
]
# les modèles du jeu qui reçoivent la capture : échelle dans le jeu, clips (None : tous). Le renard est un canidé : la capture du chien lui va ;
# le loup est le modèle Dog repeint. Pas le lièvre, le sanglier ni les cervidés (autres allures, autre anatomie).
MODELES = {'Dog': (1.32, None), 'FoxT': (0.86, ['Walk', 'Trot', 'Gallop', 'Lie', 'LieSide', 'Sit'])}
CALIB = ['D1_001_KAN01_001', 'D1_ex05_KAN02_001', 'D1_061_KAN01_001']

def build(rig, keep=None, k=1.32):
    smp = []
    for nm in CALIB: smp += calib.standing(T.Capture(os.path.join(DIR, nm + '.bvh')))
    rig.calibrate(smp); out = {}
    for name, fn, t0, t1, pmin, pmax, ground, opt in ALLURES:
        if keep and name not in keep: continue
        opt = dict(opt); loop = opt.pop('loop', False); fps = opt.pop('fps', FPS)
        C = T.Capture(os.path.join(DIR, fn + '.bvh')); e, a, b = (cycles.find_loop if loop else cycles.find_cycle)(C, t0, t1, pmin, pmax)
        N = max(8, round((b - a) * C.dt * fps))
        c = cycles.make_clip(rig, C, a, b, N, ground=ground, **opt); c.update(src=f'MANN {fn} {a * C.dt:.2f}–{b * C.dt:.2f} s'); out[name] = c
        print(f"{name} : {c['src']}, cycle {c['dur']:.3f} s ({N} images), {c['speed_model']:.2f} unités/s (×{k} = {c['speed_model'] * k:.2f} m/s dans le jeu), "
              f"bassin {min(h[1] for h in c['hips']):.3f}…{max(h[1] for h in c['hips']):.3f}, pied le plus bas {min(c['low']):.3f}…{max(c['low']):.3f}")
    return out

def put_clips(J, bin_, rig, clips):
    """ajoute les clips au glb (accessoires et vues dans le même tampon) et retire Walk et Run d'origine"""
    def add(arr, typ):
        arr = np.asarray(arr, np.float32); off = len(bin_); bin_.extend(arr.tobytes())
        while len(bin_) % 4: bin_.append(0)
        J['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes})
        acc = {'bufferView': len(J['bufferViews']) - 1, 'componentType': 5126, 'count': int(arr.shape[0]), 'type': typ}
        if typ == 'SCALAR': acc['min'] = [float(arr.min())]; acc['max'] = [float(arr.max())]
        J['accessors'].append(acc); return len(J['accessors']) - 1
    J['animations'] = [a for a in J['animations'] if a['name'] not in clips and not (a['name'] == 'Run' and 'Gallop' in clips)]   # le Run d'origine cède la place au Gallop ; on garde Idle, Eat, Death
    node = {J['nodes'][i]['name']: i for i in range(len(J['nodes']))}
    for name, c in clips.items():
        N = c['N']; t = add(np.arange(N + 1) * c['dur'] / N, 'SCALAR'); ch, sm = [], []
        for n in T.ORDER:
            q = np.array(c['q'][n]); sm.append({'input': t, 'output': add(q, 'VEC4'), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': node[n], 'path': 'rotation'}})
            tr = np.array(c['hips']) if n == 'Hips' else np.tile(rig.Tb[n], (N + 1, 1))
            if n == 'Hips': tr = tr + np.array([rig.Tb['Hips'][0], 0, rig.Tb['Hips'][2]])
            sm.append({'input': t, 'output': add(tr, 'VEC3'), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': node[n], 'path': 'translation'}})
        J['animations'].append({'name': name, 'channels': ch, 'samplers': sm, 'extras': {'source': c['src'] + ' (CC BY-NC 4.0)'}})

if __name__ == '__main__':
    S = open(JEU, encoding='utf8').read(); tag = '<script id="glb-data" type="application/json">'
    i = S.index(tag) + len(tag); j = S.index('</script>', i); data = json.loads(S[i:j])
    for M, (k, keep) in MODELES.items():
        if len(sys.argv) > 2 and M not in sys.argv[2:]: continue
        raw = base64.b64decode(data[M]); tmp = os.path.join(os.environ.get('TMPDIR', '/tmp'), M + '_orig.glb'); open(tmp, 'wb').write(raw)
        rig = T.Rig(tmp); J, bin_ = rig.J, rig.bin
        if any(a['name'] == 'Gallop' for a in J['animations']): print(M, ': déjà installé, on repart du modèle tel quel (les clips sont remplacés)')
        clips = build(rig, keep, k); J['animations'] = [a for a in J['animations'] if a['name'] not in clips and not (a['name'] == 'Run' and 'Gallop' in clips)]; bin_ = glb.compact(J, bin_)
        put_clips(J, bin_, rig, clips); glb.write(tmp, J, bin_)
        data[M] = base64.b64encode(open(tmp, 'rb').read()).decode()
        print('modèle', M, ':', len(raw), '→', len(base64.b64decode(data[M])), 'octets ; clips', [a['name'] for a in J['animations']])
    S = S[:i] + json.dumps(data, separators=(',', ':')) + S[j:]
    open(os.environ.get('OUT', JEU), 'w', encoding='utf8').write(S)
