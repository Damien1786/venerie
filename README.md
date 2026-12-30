# Simulateur Vénerie Pro

Un simulateur de **vénerie** (chasse à courre) en 3D, en français. Vous êtes le **piqueux** : vous menez la meute, à pied ou à cheval, du rapprocher à l'hallali.

## Jouer

Téléchargez `simulateur_venerie_pro.html` et ouvrez-le (double-clic) dans **Chrome**, **Edge** ou **Firefox**. Pas d'installation, pas de connexion : tout est dans le fichier.

Pour commencer : **🎓 Chasse guidée à pied** (le lièvre), puis **à cheval** (le chevreuil). L'écran **❓ Aide** (menu principal ou pause, Échap) donne les touches et la légende des cartes.

- Sept animaux : lapin, lièvre, renard, chevreuil, sanglier, cerf, loup.
- Trois niveaux : Débutant, Intermédiaire, Expert.
- Chasse libre, ou **carrière** sur plusieurs saisons (jusqu'à 6 carrières menées de front).

Sur un ordinateur portable qui peine : menu principal → Graphismes **Bas**.

## Développer

Voir **[NOTES_DEV.md](NOTES_DEV.md)** : l'organisation du fichier, la méthode de travail, les tests, l'équilibrage, l'historique et les idées en attente.

Chaque version est un commit dont le message commence par son numéro (« v8.81 : … ») : on peut revenir à n'importe laquelle depuis l'onglet **Commits** de GitHub.

| Dossier | Contenu |
|---|---|
| `simulateur_venerie_pro.html` | le jeu (tout-en-un) |
| `NOTES_DEV.md` | le carnet de développement |
| `tests/` | les tests automatiques (Playwright) — voir `tests/LISEZMOI.md` |
| `tools/` | outils (simplifier un modèle 3D, transposer des captures de mouvement : `tools/mocap`, `tools/mocap_chien`) |
| `apercus/` | quelques captures d'écran |

## Crédits

Three.js (MIT) · modèles animés du projet **Terra** (MIT, © 2026 The Terra Authors) · cheval « Realistic Animated Horse » de **WildMesh 3D** (Sketchfab, CC BY 4.0) · vaches et moutons d'après ceux du projet **Hollowpeak** (MIT, © 2026 Martin Rodriguez ; modèles faits avec Tripo AI), remodelés et animés (`tools/betail`) · allures des gens à pied : **CMU Graphics Lab Motion Capture Database** (mocap.cs.cmu.edu, financement NSF EIA-0196217) · allures et attitudes des chiens et du renard : capture de mouvement **MANN** (H. Zhang, S. Starke, T. Komura, J. Saito, SIGGRAPH 2018, CC BY-NC 4.0 — usage non commercial : le jeu est et reste gratuit) · poses couchées des cervidés, du lièvre et du sanglier : faites à la main (`tools/mocap_chien/pose_couche.py`) · sons de meute : enregistrements du propriétaire du projet.
