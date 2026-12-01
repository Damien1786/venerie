#!/bin/bash
# Refait tous les corps (le piqueux, l'ancien, le jeune, la cavalière), en tire les variantes et les met dans le jeu.
set -e; HERE=$(cd "$(dirname "$0")" && pwd); R=${MH_DIR:-/tmp/claude-0/mh}; O=$R/out
for v in "piqueux 178" "ancien 173" "jeune 183" "cavaliere 167"; do set -- $v; "$HERE/fabrique.sh" $1 "$HERE/$1.mhm" $2 | grep -E "VENERIE hauteur|→"; done
cp "$HERE/variantes.mjs" "$R/conv/" && (cd "$R/conv" && node variantes.mjs $O/piqueux_q.glb $O/variantes.json ancien:173:0:$O/ancien_jeu.glb jeune:183:0:$O/jeune_jeu.glb cavaliere:167:1:$O/cavaliere_jeu.glb)
python3 "$HERE/installe.py" $O/piqueux_q.glb $O/variantes.json ${1:+"$1"}
