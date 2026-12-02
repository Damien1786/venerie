# Les images où le chien capturé se tient debout, immobile, les quatre pieds au sol, la tête dans l'axe
import numpy as np, transpose as T
def standing(C, step=10):
    out = []; n = C.n; P = C.P[:, 0]; w = int(0.25 / C.dt)
    for f in range(w, n - w, step):
        v = np.linalg.norm((P[f + w] - P[f - w])[[0, 2]]) / (2 * w * C.dt)
        feet = [C.site[s][f][1] for s in ('LeftHand', 'RightHand', 'LeftFoot', 'RightFoot')]
        yaw = C.heading(f); H = T.roty(-yaw); hd = T.unit(H @ (C.pt('site:Head', f) - C.pt('Head', f)))
        nk = C.P[f, C.ix['Neck']][1] - P[f][1]
        if v < 0.05 and P[f][1] > 0.44 and max(feet) < 0.05 and abs(hd[0]) < 0.25 and -0.45 < hd[1] < 0.1 and nk > -0.03:
            out.append((C, f, yaw))
    return out
