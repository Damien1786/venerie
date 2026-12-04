# Les allures du chien, d'après une vraie capture de mouvement

Les chiens de la meute (et le loup, qui est le même modèle repeint ; et le renard, voir plus bas) vont **au pas, au trot et au galop** avec des cycles tirés de la capture de mouvement d'un vrai chien, enregistrée pour l'article :

> H. Zhang, S. Starke, T. Komura, J. Saito, « Mode-Adaptive Neural Networks for Quadruped Motion Control », SIGGRAPH 2018 (projet AI4Animation, github.com/sebastianstarke/AI4Animation).

Licence des données : **CC BY-NC 4.0**, c'est-à-dire usage **non commercial**, avec mention des auteurs. Le jeu est gratuit et le reste : la mention figure dans le README (Crédits), sur l'écran « Modèles 3D » du jeu et dans le commentaire en tête du bloc des modèles. **Si le jeu devait un jour être vendu, il faudrait retirer ces clips** (ou obtenir l'accord des auteurs).

## Les allures retenues

| Clip | Capture | Cycle | Vitesse propre (chien du jeu, ×1,32) |
|---|---|---|---|
| `Walk` (pas) | D1_ex03_KAN02_012, 48,32–49,05 s | 0,73 s | 1,16 m/s |
| `Trot` | D1_010_KAN01_004, 3,77–4,23 s | 0,47 s | 3,81 m/s |
| `Gallop` (galop rotatoire, double suspension) | D1_010_KAN01_004, 0,45–0,85 s | 0,40 s | 6,43 m/s |
| `Sniff` (au pas, le nez à terre) | D1_055_KAN01_001, 209,63–210,57 s | 0,93 s | 0,71 m/s |
| `Lie` (couché en sphinx, tête levée) | D1_ex02_KAN02_001, 39,73–43,68 s | boucle de 3,95 s | — |
| `LieSide` (couché sur le flanc, tête levée) | D1_061z_KAN01_003, 81,68–84,68 s | boucle de 3,0 s | — |
| `LieRest` (endormi, à plat sur le flanc) | D1_071_KAN02_002, 22,73–25,68 s | boucle de 2,95 s | — |
| `Sit` (assis) | D1_003_KAN01_001, 10,58–15,03 s | boucle de 4,45 s | — |
| `Wind` (arrêté, le nez au vent) | D1_ex03_KAN02_013, 26,43–28,18 s | boucle de 1,75 s | — |

Le jeu garde les clips `Idle`, `Eat` et `Death` du modèle Terra ; `Walk` et `Run` d'origine sont remplacés.

Dans `Sniff`, le rein voûté du chien capturé est adouci de 60 % (bassin et `Spine` ramenés d'autant vers la pose de liaison : option `damp`), sinon le chien du jeu fait le gros dos. Les boucles couchées sont à 10 images/s et gardent la hauteur capturée (c'est le corps qui porte, pas les pattes).

Dans le jeu : le chien en quête ou en défaut qui tombe sur un bout de voie (`h.sniffT`) le travaille au pas (`CONFIG.sniffSpeed`), avec `Sniff` ; sur une voie fine ou de nuit au pas, aussi. Les chiens à la botte ou tenus qui attendent sans bouger **s'asseyent** (`Sit`) au bout de 3 à 13 s, puis **se couchent** au bout de 25 à 85 s (`Lie` ou `LieSide`, tiré au sort par chien) ; les fourbus dorment à plat (`LieRest`) ; au rendez-vous, environ un tiers de la meute est assis, un tiers couché, le reste debout ; le loup au repos se couche. Pour s'asseoir, se coucher et se relever, le fondu dure 0,9 s. **Le nez au vent** (`Wind`) : au défaut, un chien fait sur trois (un jeune sur six), au plus une fois toutes les 25 s, s'arrête 1 à 2,5 s pour prendre le vent avant de requêter, et prend alors le sentiment dans l'air de plus loin ; à la botte ou tenu, immobile, il reste debout le nez au vent tant que le sentiment de l'animal lui arrive dans l'air (ou que l'animal est tout près, avant le lancer), au lieu de s'asseoir. Assis, l'arrière-main reste à la hauteur de la capture et c'est l'avant-main qui bascule un peu (l'encolure rend l'angle) pour que les pattes de devant touchent terre : le chien capturé et les nôtres n'ont pas les mêmes proportions. Au-delà de la vitesse propre d'un clip, la cadence monte moins vite que la vitesse (puissance 0,75 au pas, 0,5 au trot, 0,6 au galop) : la foulée s'allonge, comme chez le vrai chien. Le galop « procédural » d'avant (gallopOverlay) ne s'applique plus à ces clips.

## Les autres animaux couchés : des poses faites à la main

Il n'y a pas de capture de cerf, de lièvre ni de sanglier couchés. `pose_couche.py` fabrique donc une pose à la main et la met en clip `Lie` dans les modèles Terra du jeu :

| Modèle | Animal | Pose |
|---|---|---|
| `RedDeerHind`, `RedDeerStag` | biche, chevreuil ; cerf | à la reposée : sur le sternum, membres repliés sous le corps, tête haute qui se tourne lentement (boucle de 16 s) |
| `Hare` | lièvre, lapin | au gîte : ramassé, les longs pieds à plat vers l'avant, l'encolure rentrée, la tête basse (les oreilles, le jeu les couche) |
| `WildBoar` | sanglier | à la bauge : roulé sur le flanc droit (74°), les membres fléchis |

**Tenu par les pattes de derrière** (clip `Hang`, `Hare` et `FoxT`) : le lièvre, le lapin, le renard relevés à la prise. La pose est décrite à plat, la tête vers l'avant, et le jeu la fait pendre : le corps tiré droit par son poids, les pattes de derrière tendues et réunies (jarrets à 3 cm l'un de l'autre, dans la main), les pattes de devant qui pendent le long de la tête (l'épaule n'est pliée qu'à 50° : plus, la peau du modèle se déchire en palette), les oreilles qui tombent, le fouet du renard qui retombe le long du dos. Le clip `Death` d'origine des modèles Terra sert à l'animal mis bas (il s'effondre sur le flanc).

Le même script fait aussi le clip `Rise` (se relever, joué une fois quand l'animal remis part) : le cervidé se lève de l'arrière d'abord, agenouillé devant un instant (1,0 s) ; le sanglier roule sur le ventre, s'assied sur l'arrière, puis se lève (0,7 s). Pour les poses intermédiaires, l'inclinaison du bassin est cherchée de sorte que l'avant et l'arrière touchent le sol ensemble. Le lièvre n'en a pas : il déboule d'un coup.

La pose est décrite par la direction de chaque os dans le repère du modèle (y en haut, z vers l'avant, x à gauche) ; le côté droit est le miroir du gauche, sauf indication. Le sanglier est décrit debout, puis le bassin roule sur le flanc et tous les os suivent. Le corps est ensuite descendu, par dichotomie, jusqu'à ce que le point le plus bas de la peau (skinning calculé avec numpy) touche le sol.

```bash
python3 tools/mocap_chien/pose_couche.py                 # tous
python3 tools/mocap_chien/pose_couche.py Hare WildBoar   # quelques-uns
```

## Refaire

```bash
mkdir -p /tmp/claude-0/mann && cd /tmp/claude-0/mann
curl -sSLO https://starke-consult.de/AI4Animation/SIGGRAPH_2018/MotionCapture.zip && unzip -q MotionCapture.zip   # → mocap/*.bvh (51 fichiers)
cd - && python3 tools/mocap_chien/installe.py /tmp/claude-0/mann/mocap
```

`installe.py` repart des modèles `Dog` et `FoxT` tels qu'ils sont dans le jeu, recalcule les clips et les y remet (s'ils y sont déjà, ils sont remplacés). Il faut `numpy`.

## Comment c'est fait

- `bvh.py` lit un BVH (60 images/s, centimètres, y en haut ; le chien capturé a la hanche à 0,47 m) et fait la cinématique directe.
- `glb.py` lit et écrit le `.glb`, et calcule la pose de liaison du squelette du jeu (os orientés selon leur y local).
- `calib.py` trouve les images où le chien capturé se tient **debout, immobile**, les quatre pieds au sol, la tête dans l'axe.
- `transpose.py` transpose une image de la capture sur le squelette du jeu, **par directions** :
  - le bassin prend l'orientation entière de celui de la capture (axe du dos et largeur des hanches) ;
  - chaque autre os est tourné, au plus court, pour pointer comme le segment correspondant de la capture (`Thigh.L` ← LeftUpLeg→LeftLeg, `Shin.L` ← LeftLeg→LeftFoot, `Foot.L` ← LeftFoot→bout du pied, `Shoulder.L` ← LeftShoulder→LeftArm, `UpperArm.L` ← LeftArm→LeftForeArm, `Forearm.L` ← LeftForeArm→LeftHand, `Paw.L` ← LeftHand→bout de la main, `Spine`, `Chest`, `Neck`, `Head`, `Tail1`, `Tail2`, et à droite) ;
  - un **étalonnage** sur la pose debout corrige la différence d'anatomie : pour chaque os, une rotation fixe, dans le repère de son parent, amène la direction moyenne capturée (chien debout) sur celle de la pose de liaison du jeu ; elle est symétrique gauche-droite et se calcule étage par étage, du bassin vers les pattes. Debout, le chien du jeu retrouve ainsi sa pose ; en mouvement, il fait les gestes du chien capturé avec ses propres proportions.
- `cycles.py` cherche, dans un passage d'allure régulière, deux instants à une foulée d'écart dont les poses (et les vitesses) sont au plus près, retire le cap (la direction de la course, et le léger virage), ramène le cycle à 30 images/s, referme la boucle (l'écart restant est réparti sur le cycle) et place le bassin : sa montée et sa descente capturées (à l'échelle 0,42 / 0,45), son avance et son balancement autour du mouvement moyen, et une hauteur telle que les pattes d'appui touchent le sol (médiane du pied le plus bas au pas et au trot, 30ᵉ centile au galop, qui a ses temps de suspension).

## Ce que contient encore la capture (pour plus tard)

51 fichiers, environ 43 minutes : arrêt (≈ 13 min), pas (≈ 11 min), à terre (≈ 10 min : **beaucoup d'assis** — hanches à 6-10 cm, avant-main levée, D1_003 à D1_010, D1_057, D1_086 vers 70 s, D1_ex03_KAN02_013 —, et du couché : D1_ex02, D1_061, D1_061z_003, D1_071 sur le flanc), arrêt le nez au vent ou au sol (≈ 5 min), marche le nez à terre (≈ 2 min en petits bouts : D1_047z_KAN01_005, D1_055 vers 206-212 s, D1_ex06_KAN02_001), trot (≈ 1 min), galop (≈ 13 s, D1_010_*). Attention : un premier classement automatique prenait les assis pour des couchés ; regarder le dos (`Spine1`) et le nez, pas seulement les hanches.

## Le renard

Le renard est un canidé : la capture du chien lui va. Il reçoit `Walk`, `Trot`, `Gallop`, `Lie`, `LieSide` et `Sit` (modèle `FoxT`, échelle 0,86 ; vitesses propres 0,67, 2,19 et 3,69 m/s). Dans le jeu, il est couché au fourré, et il s'assied quand il s'arrête plus de 2,5 s pour écouter la meute. `installe.py` traite les deux modèles (table `MODELES`) ; `python3 tools/mocap_chien/installe.py <BVH> FoxT` n'en refait qu'un.

## Et le reste du gibier ?

Les modèles Terra du gibier ont le même squelette que le chien (`Hips`, `Spine`, `Chest`, `Neck`, `Thigh.L`…), donc la transposition marche techniquement sur tous. Mais le sanglier, les cervidés et le lièvre ne se meuvent pas comme un chien (le lièvre et le chevreuil bondissent, le cerf se couche les membres repliés sous lui, le sanglier a le dos raide) : il leur faudrait leur propre capture, et il n'en existe pas de libre à notre connaissance.
