# Lit l'export Collada de MakeHuman (piqueux.dae) et en tire un JSON simple : os (hiérarchie, matrices), maillages (sommets, UV, faces, poids)
import sys, json, xml.etree.ElementTree as ET
src, dst = sys.argv[1], sys.argv[2]
NS = {'c': 'http://www.collada.org/2005/11/COLLADASchema'}
r = ET.parse(src).getroot()
f = lambda s: [float(x) for x in s.split()]
i_ = lambda s: [int(x) for x in s.split()]
def q(e, path): return e.find(path, NS)
srcs = {s.get('id'): s for s in r.iter('{%s}source' % NS['c'])}
def arr(sid):
    s = srcs[sid.lstrip('#')]; fa = q(s, 'c:float_array'); na = q(s, 'c:Name_array'); na = na if na is not None else q(s, 'c:IDREF_array')
    return f(fa.text) if fa is not None else na.text.split()
out = {'bones': [], 'meshes': []}
# les os : le graphe de la scène
vs = q(r, 'c:library_visual_scenes/c:visual_scene')
def walk(n, parent, ancest):
    m = q(n, 'c:matrix'); M = f(m.text) if m is not None else [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
    if n.get('type') == 'JOINT':
        out['bones'].append({'name': n.get('sid') or n.get('name'), 'parent': parent, 'm': M}); parent = n.get('sid') or n.get('name')
    else:
        out.setdefault('nodes', []).append({'name': n.get('name'), 'm': M, 'ancest': ancest})
    for c in n.findall('c:node', NS): walk(c, parent, ancest + [n.get('name')])
for n in vs.findall('c:node', NS): walk(n, None, [])
geos = {g.get('id'): g for g in r.iter('{%s}geometry' % NS['c'])}
for ctl in r.iter('{%s}controller' % NS['c']):
    sk = q(ctl, 'c:skin'); g = geos[sk.get('source').lstrip('#')]; mesh = q(g, 'c:mesh')
    bsm = f(q(sk, 'c:bind_shape_matrix').text)
    jin = {i.get('semantic'): i.get('source') for i in q(sk, 'c:joints').findall('c:input', NS)}
    joints = arr(jin['JOINT']); ibm = arr(jin['INV_BIND_MATRIX'])
    vw = q(sk, 'c:vertex_weights'); wsrc = [i.get('source') for i in vw.findall('c:input', NS) if i.get('semantic') == 'WEIGHT'][0]
    W = arr(wsrc); vc = i_(q(vw, 'c:vcount').text); v = i_(q(vw, 'c:v').text)
    weights = []; k = 0
    for c in vc:
        lst = []
        for _ in range(c): lst.append([v[k], W[v[k+1]]]); k += 2
        lst.sort(key=lambda a: -a[1]); lst = lst[:4]; s = sum(w for _, w in lst) or 1
        weights.append([[j, w / s] for j, w in lst])
    pl = q(mesh, 'c:polylist'); ins = pl.findall('c:input', NS); nin = max(int(i.get('offset')) for i in ins) + 1
    vsrc = q(mesh, 'c:vertices'); posid = [i.get('source') for i in vsrc.findall('c:input', NS) if i.get('semantic') == 'POSITION'][0]
    off = {i.get('semantic'): int(i.get('offset')) for i in ins}; uvsrc = [i.get('source') for i in ins if i.get('semantic') == 'TEXCOORD'][0]
    pc = i_(q(pl, 'c:vcount').text); p = i_(q(pl, 'c:p').text); polys = []; k = 0
    for c in pc:
        polys.append([[p[(k + j) * nin + off['VERTEX']], p[(k + j) * nin + off['TEXCOORD']]] for j in range(c)]); k += c
    mat = pl.get('material')
    out['meshes'].append({'name': g.get('name') or g.get('id'), 'material': mat, 'bsm': bsm, 'joints': joints, 'ibm': ibm, 'pos': arr(posid), 'uv': arr(uvsrc), 'polys': polys, 'weights': weights})
# les textures de chaque maillage
imgs = {i.get('id'): q(i, 'c:init_from').text for i in r.iter('{%s}image' % NS['c'])}
out['images'] = imgs
json.dump(out, open(dst, 'w'))
print(len(out['bones']), 'os ;', [(m['name'], len(m['pos']) // 3, len(m['polys']), m['material']) for m in out['meshes']], imgs, [ (n['name'], n['m'][:3], n['ancest']) for n in out.get('nodes', [])])
