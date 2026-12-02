# Les allures des gens à pied, d'après de vraies captures de mouvement

Les veneurs, les valets et les suiveurs à pied marchent et courent avec des cycles enregistrés en **capture de mouvement**, tirés de la **CMU Graphics Lab Motion Capture Database** (mocap.cs.cmu.edu), dans la conversion BVH de B. Hahne (miroir : github.com/una-dinosauria/cmu-mocap).

Ces données sont libres d'usage, y compris commercial. Mention demandée : « The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. » (elle figure sur l'écran « Modèles 3D » du jeu et en tête du fichier).

## Les allures retenues

| Nom | Clip CMU | Cycle | Vitesse (hanche 0,93 m) |
|---|---|---|---|
| `pas_lent` | 07_04 (marche lente) | 1,53 s | 0,9 m/s |
| `pas` | 35_01 (marche) | 1,08 s | 1,2 m/s |
| `grand_pas` | 08_06 (marche vive) | 0,92 s | 1,85 m/s |
| `trot` | 35_17 (petite course) | 0,73 s | 2,9 m/s |
| `course` | 16_45 (course) | 0,70 s | 3,9 m/s |

## Refaire

```bash
mkdir -p /tmp/claude-0/mocap && cd /tmp/claude-0/mocap
for f in 007/07_04 035/35_01 008/08_06 035/35_17 016/16_45; do curl -sSO https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data/$f.bvh; done
cd - && node tools/mocap/retarget.js /tmp/claude-0/mocap   # → tools/mocap/allures.json
python3 tools/mocap/installe.py                            # → bloc <script id="human-gait"> du jeu
```

`CLIPS='[["nom","fichier",-1,"description"],…]' node tools/mocap/retarget.js` essaie d'autres clips sans toucher à la liste (l'index des clips est `cmu-mocap-index-text.txt` dans le même miroir).

## Ce que fait `retarget.js`

1. Lit le BVH (la première image est une pose en T face à +z) et calcule, image par image, la rotation de chaque articulation dans le monde.
2. Retire le cap (la direction de la marche).
3. Cherche un **demi-cycle** : deux instants a et b, à une demi-foulée l'un de l'autre, tels que la pose en b soit au plus près du **reflet** de la pose en a ; le cycle est ce demi-cycle suivi de son reflet (gauche et droite échangées) : l'allure est symétrique et la boucle se referme sans à-coup (l'écart restant est réparti sur le demi-cycle).
4. Cale l'origine du cycle sur l'attaque du talon gauche (toutes les allures sont en phase, le jeu peut les mêler).
5. Transpose sur le squelette du jeu : pour chaque os, la rotation depuis la pose en T, dans le monde, est reportée sur l'os correspondant (`pelvis` ← Hips, `thigh_l` ← LeftUpLeg, `calf_l` ← LeftLeg, `foot_l` ← LeftFoot, `ball_l` ← LeftToeBase, `spine_01/02/03` ← LowerBack/Spine/Spine1, `neck_01` ← Neck, `head` ← Head, `clavicle_l` ← LeftShoulder, `upperarm_l` ← LeftArm, `lowerarm_l` ← LeftForeArm, `hand_l` ← LeftHand, et à droite).
6. Place le bassin : la montée et la descente au fil du cycle (capturées), le balancement de côté, et une hauteur moyenne telle qu'au plus bas du cycle le pied d'appui touche le sol (le squelette du jeu est posé image par image).
7. Écrit 32 images par cycle (`allures.json`) ; `installe.py` les met dans le jeu en entiers 16 bits (≈ 39 Ko).
