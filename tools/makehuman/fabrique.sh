#!/bin/bash
# Fabrique le corps humain du jeu avec MakeHuman, sans écran : .mhm → Collada → JSON → glb (pose en T, une texture) → glb allégé → mis dans le jeu.
# Usage : tools/makehuman/fabrique.sh [NOM] [fichier.mhm] [TAILLE_CM]     (par défaut : piqueux, tools/makehuman/piqueux.mhm, 178)
# Prérequis : voir tools/makehuman/LISEZMOI.md (MakeHuman et ses assets clonés dans $MH_DIR, Python 3.12 + numpy<2 + PyQt5 + PyOpenGL, xvfb).
set -e
HERE=$(cd "$(dirname "$0")" && pwd); JEU=$(cd "$HERE/../.." && pwd)
NOM=${1:-piqueux}; MHM=$(realpath "${2:-$HERE/piqueux.mhm}"); CM=${3:-178}; R=${MH_DIR:-/tmp/claude-0/mh}; export MH_DIR=$R
mkdir -p "$R/out" "$R/conv"; cp "$HERE/9_zz_venerie.py" "$R/makehuman/makehuman/plugins/"; cp "$HERE/convert.js" "$HERE/quant.mjs" "$R/conv/"
curl -s -o /dev/null http://127.0.0.1:8765/ || (cd "$R" && nohup python3 -m http.server 8765 --bind 127.0.0.1 >/dev/null 2>&1 &) ; sleep 1
cd "$R/makehuman/makehuman"
VEN_MHM=$MHM VEN_OUT=$R/out VEN_NOM=$NOM VEN_CM=$CM VEN_FMT=dae LIBGL_ALWAYS_SOFTWARE=1 timeout 900 xvfb-run -a -s "-screen 0 1280x1024x24 +extension GLX" "$R/venv/bin/python" -W ignore makehuman.py > "$R/out/run_$NOM.log" 2>&1
grep VENERIE "$R/out/run_$NOM.log"
python3 "$HERE/dae2json.py" "$R/out/$NOM.dae" "$R/out/$NOM.json" > /dev/null
cd "$R/conv" && timeout 300 node convert.js "$NOM" && node quant.mjs "$R/out/${NOM}_jeu.glb" "$R/out/${NOM}_q.glb"
if [ "$NOM" = piqueux ] && [ -z "$NO_INSTALL" ]; then python3 - "$R/out/${NOM}_q.glb" "$JEU/simulateur_venerie_pro.html" <<'PY'
import json, base64, sys
glb, html = sys.argv[1], sys.argv[2]; s = open(html, encoding='utf8').read()
tag = '<script id="glb-data" type="application/json">'; i = s.index(tag) + len(tag); j = s.index('</script>', i)
d = json.loads(s[i:j]); d['Human'] = base64.b64encode(open(glb, 'rb').read()).decode()
open(html, 'w', encoding='utf8').write(s[:i] + json.dumps(d, separators=(',', ':')) + s[j:]); print('corps installé dans', html)
PY
fi
