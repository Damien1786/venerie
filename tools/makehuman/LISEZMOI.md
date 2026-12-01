# Le corps humain du jeu, fabriqué avec MakeHuman

Le corps des veneurs, des suiveurs et des invités est un personnage **MakeHuman** (licence CC0 pour les personnages exportés d'une version officielle), avec le squelette **« Game engine »**, dont les os portent les noms du mannequin Unreal (`pelvis`, `spine_01`…`spine_03`, `neck_01`, `head`, `clavicle_l`, `upperarm_l`, `lowerarm_l`, `hand_l`, les doigts, `thigh_l`, `calf_l`, `foot_l`, `ball_l`, et `_r`).

MakeHuman tourne **sans écran** (Xvfb) ; un petit plugin charge le personnage, règle la taille, exporte en Collada et quitte. Le reste est fait par nos scripts.

## Les corps

| Fichier | Qui | Taille | Particularités |
|---|---|---|---|
| `piqueux.mhm` | le corps principal (le joueur, les veneurs) | 178 cm | 40 ans, mince, cavalier |
| `ancien.mhm` | les anciens (« le vieux Marcel », le colonel, le baron…) | 173 cm | 64 ans, plus fort, cheveux gris en jeu |
| `jeune.mhm` | un jeune homme (et l'enfant des honneurs, réduit) | 183 cm | 30 ans, grand, sportif |
| `cavaliere.mhm` | les dames (Mme, Mlle, « la comtesse »…) et, au hasard, une cavalière sur six | 167 cm | 35 ans, chignon sous la bombe en jeu |

Chez les hommes, les pectoraux et les mamelons sont réduits au minimum (`torso-muscle-pectoral`, `nipple-point`, `nipple-size` à −1) ; le jeu tend en plus le drap de la redingote sur le buste (`humanDrapTendu`).

Le corps principal est un glb complet (`Human` dans `glb-data`). Les trois autres n'en sont que des **variantes** (bloc `human-var`) : tous les corps MakeHuman ont le même maillage, les mêmes UV et les mêmes poids ; on ne garde que la place des sommets (entiers 16 bits), celle des os et la peau (JPEG) — environ 330 Ko chacun au lieu de 1 Mo (`variantes.mjs`, qui vérifie que la structure est bien la même). Le jeu les reconstruit à partir d'une copie du corps principal (`humanVariantes`).

## Tout refaire

```bash
tools/makehuman/tout.sh        # les quatre corps, les variantes, l'installation dans le jeu (installe.py)
```

## Ce que fait `fabrique.sh` (un corps)

1. **MakeHuman** charge `piqueux.mhm`, cherche la valeur du curseur *Height* qui donne la taille voulue (178 cm), exporte `piqueux.dae` et ses textures (`9_zz_venerie.py`).
2. **`dae2json.py`** lit le Collada : os (hiérarchie, matrices), maillages (corps, yeux, sourcils), UV, poids.
3. **`convert.js`** (three.js r128 dans Chromium) :
   - une seule texture 1024 : la peau, avec les yeux et les sourcils logés dans des coins libres de la carte UV (les sourcils posés sur la couleur du front) ;
   - un seul maillage animé ;
   - la **pose en T** (bras, avant-bras, mains à l'horizontale), cuite dans les sommets ;
   - tourné face à +x, la gauche vers −z, ramené à 0,98 de haut : le repère du corps précédent, sur lequel le jeu est réglé (habillage par zones d'os, poses, gestes) ;
   - les normales calculées sur la peau soudée (pas de couture).
4. **`quant.mjs`** (glTF-Transform) : normales, UV et poids en entiers ; les positions restent en flottants (le jeu repeint la tenue d'après elles). 1 133 → 724 Ko.
5. `installe.py` met le corps principal (base64, à la place de `Human` dans `glb-data`) et les variantes (bloc `human-var`) dans le jeu.

## Mettre en place (une fois par machine)

Tout se fait dans `$MH_DIR` (par défaut `/tmp/claude-0/mh`).

```bash
mkdir -p $MH_DIR && cd $MH_DIR
git clone --depth 1 https://github.com/makehumancommunity/makehuman
GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 https://github.com/dmaugis/makehuman-py3-assets assets
cp -rn assets/base/* makehuman/makehuman/data/
```

Les images des assets sont dans Git LFS : on ne télécharge que celles dont on a besoin (la peau, les yeux, les sourcils, les « litspheres »), directement :

```bash
cd $MH_DIR/makehuman/makehuman/data
for f in $(grep -rl --include=*.png "^version https://git-lfs" . | grep -E "litspheres|eyes/materials|eyebrow001|lightskinned_male_diffuse.png"); do curl -sS -o "$f" "https://media.githubusercontent.com/media/dmaugis/makehuman-py3-assets/master/base/${f#./}"; done
```

MakeHuman 1.x ne marche pas avec numpy 2 : un environnement Python 3.12 à part.

```bash
cd $MH_DIR && python3.12 -m venv venv && venv/bin/pip install "numpy<2" PyQt5 PyOpenGL
apt-get install -y xvfb libxcb-icccm4 libxcb-image0 libxcb-keysyms1 libxcb-render-util0 libxcb-xinerama0 libxcb-xkb1 libxkbcommon-x11-0 libgl1-mesa-dri libglu1-mesa
mkdir -p $MH_DIR/conv && cd $MH_DIR/conv && npm init -y && npm i three@0.128.0 @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4
```

Playwright (Chromium) sert aussi, comme pour les tests du jeu.

## Refaire les corps

```bash
tools/makehuman/tout.sh                                   # tous les corps, installés dans le jeu
tools/makehuman/fabrique.sh essai mon_perso.mhm 172       # un essai seul ($MH_DIR/out/essai_q.glb), sans l'installer
```

Puis `node tests/corps.js` (captures `captures/corps_*.png` : de face, de profil, la tête, la marche, le sonneur à pied et à cheval).

## Retoucher le personnage

`piqueux.mhm` est un fichier texte : les lignes `modifier` sont les curseurs de MakeHuman (0 à 1). Les principaux :

| Ligne | Valeur | Effet |
|---|---|---|
| `macrodetails/Gender` | 1.0 | homme |
| `macrodetails/Age` | 0.6 | ≈ 40 ans |
| `macrodetails-universal/Muscle` | 0.6 | cavalier, sportif |
| `macrodetails-universal/Weight` | 0.55 | mince |
| `macrodetails-proportions/BodyProportions` | 0.6 | jambes un peu longues |
| `macrodetails-height/Height` | (cherchée par le plugin) | la taille demandée en cm |

`skinMaterial` choisit la peau (`skins/…/….mhmat`) ; il faut alors en télécharger la texture comme ci-dessus.

⚠️ Pour qu'un nouveau corps puisse être une variante, il doit garder **les mêmes yeux (Low-Poly) et les mêmes sourcils (eyebrow001)**, et pas de vêtements, de cheveux ni de dents : sinon le nombre de sommets change (`variantes.mjs` le refuse).
