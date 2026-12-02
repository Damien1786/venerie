# Met les allures (tools/mocap/allures.json, sorties de retarget.js) dans le jeu : bloc <script id="human-gait">, avant le bloc human-var.
# Les rotations (quaternions) en entiers 16 bits (× 32767), les déplacements du bassin en 1/10 000 de modèle, en base64.
import json, base64, struct, os, re
ici = os.path.dirname(os.path.abspath(__file__)); jeu = os.path.join(ici, '..', '..', 'simulateur_venerie_pro.html')
A = json.load(open(os.path.join(ici, 'allures.json'), encoding='utf8'))
b64 = lambda vals, k: base64.b64encode(struct.pack('<%dh' % len(vals), *[max(-32767, min(32767, round(v * k))) for v in vals])).decode()
out = {'N': A['N'], 'bones': A['bones'], 'hipM': A['hipM'], 'clips': []}
for name, c in A['clips'].items():
    q = []
    for n in A['bones']: q += c['q'][n]
    out['clips'].append({'name': name, 'src': 'CMU ' + c['file'], 'dur': c['dur'], 'stride': c['stride'], 'flight': c.get('flight', 0), 'root': b64(c['root'], 1e4), 'q': b64(q, 32767)})
txt = json.dumps(out, separators=(',', ':'))
S = open(jeu, encoding='utf8').read()
tag = '<script id="human-gait" type="application/json">'
blk = tag + txt + '</script>\n'
if tag in S:
    i = S.index(tag); j = S.index('</script>', i) + len('</script>\n'); S = S[:i] + blk + S[j:]
else:
    i = S.index('<script id="human-var"'); k = S.rfind('\n', 0, i) + 1; S = S[:k] + '    ' + blk + S[k:]
open(jeu, 'w', encoding='utf8').write(S)
print('allures installées :', len(txt), 'octets,', ', '.join(f"{c['name']} ({c['src']})" for c in out['clips']))
