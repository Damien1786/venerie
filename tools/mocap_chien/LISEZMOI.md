# Les allures du chien, d'après une vraie capture de mouvement

Les chiens de la meute (et le loup, qui est le même modèle repeint) vont **au pas, au trot et au galop** avec des cycles tirés de la capture de mouvement d'un vrai chien, enregistrée pour l'article :

> H. Zhang, S. Starke, T. Komura, J. Saito, « Mode-Adaptive Neural Networks for Quadruped Motion Control », SIGGRAPH 2018 (projet AI4Animation, github.com/sebastianstarke/AI4Animation).

Licence des données : **CC BY-NC 4.0**, c'est-à-dire usage **non commercial**, avec mention des auteurs. Le jeu est gratuit et le reste : la mention figure dans le README (Crédits), sur l'écran « Modèles 3D » du jeu et dans le commentaire en tête du bloc des modèles. **Si le jeu devait un jour être vendu, il faudrait retirer ces clips** (ou obtenir l'accord des auteurs).

## Les allures retenues

| Clip | Capture | Cycle | Vitesse propre (chien du jeu, ×1,32) |
|---|---|---|---|
| `Walk` (pas) | D1_ex03_KAN02_012, 48,32–49,05 s | 0,73 s | 1,16 m/s |
| `Trot` | D1_010_KAN01_004, 3,77–4,23 s | 0,47 s | 3,81 m/s |
| `Gallop` (galop rotatoire, double suspension) | D1_010_KAN01_004, 0,45–0,85 s | 0,40 s | 6,43 m/s |

Le jeu garde les clips `Idle`, `Eat` et `Death` du modèle Terra ; `Walk` et `Run` d'origine sont remplacés. Au-delà de la vitesse propre d'un clip, la cadence monte moins vite que la vitesse (puissance 0,75 au pas, 0,5 au trot, 0,6 au galop) : la foulée s'allonge, comme chez le vrai chien. Le galop « procédural » d'avant (gallopOverlay) ne s'applique plus à ces clips.

## Refaire

```bash
mkdir -p /tmp/claude-0/mann && cd /tmp/claude-0/mann
curl -sSLO https://starke-consult.de/AI4Animation/SIGGRAPH_2018/MotionCapture.zip && unzip -q MotionCapture.zip   # → mocap/*.bvh (51 fichiers)
cd - && python3 tools/mocap_chien/installe.py /tmp/claude-0/mann/mocap
```

`installe.py` repart du modèle `Dog` tel qu'il est dans le jeu, recalcule les trois clips et les y remet (s'ils y sont déjà, ils sont remplacés). Il faut `numpy`.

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

51 fichiers, environ 43 minutes : arrêt (≈ 13 min), pas (≈ 11 min), couché (≈ 10 min), arrêt le nez au vent ou au sol (≈ 5 min), marche le nez à terre (≈ 2 min, D1_047z_KAN01_005, D1_ex06_KAN02_001, D1_ex05_KAN02_001), trot (≈ 1 min), galop (≈ 13 s, D1_010_*), quelques assis (D1_031, D1_058). De quoi faire un jour la quête le nez à terre, le chien qui se couche au rendez-vous ou qui s'assied.
