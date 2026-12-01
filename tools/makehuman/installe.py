# Met les corps dans le jeu : le corps principal (glb, à la place de « Human » dans glb-data) et les variantes (bloc human-var).
# Usage : python3 installe.py principal_q.glb variantes.json [jeu.html]
import json, base64, sys, os
glb, var = sys.argv[1], sys.argv[2]
html = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'simulateur_venerie_pro.html')
s = open(html, encoding='utf8').read()
tag = '<script id="glb-data" type="application/json">'; i = s.index(tag) + len(tag); j = s.index('</script>', i)
d = json.loads(s[i:j]); d['Human'] = base64.b64encode(open(glb, 'rb').read()).decode()
s = s[:i] + json.dumps(d, separators=(',', ':')) + s[j:]
V = open(var, encoding='utf8').read(); vtag = '<script id="human-var" type="application/json">'
if vtag in s: i = s.index(vtag) + len(vtag); j = s.index('</script>', i); s = s[:i] + V + s[j:]
else: k = s.index('</script>', s.index(tag)) + len('</script>'); s = s[:k] + '\n    ' + vtag + V + '</script>' + s[k:]
open(html, 'w', encoding='utf8').write(s); print('corps installés dans', os.path.abspath(html), '(%d Ko)' % (len(s.encode('utf8')) // 1024))
