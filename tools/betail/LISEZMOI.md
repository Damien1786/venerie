# Le bétail (v10.55)

Fabrique les vaches et les moutons du jeu à partir de `src/Cow.glb` et `src/Sheep.glb`.

**Source et licence** : projet Hollowpeak (github.com/ChasingFearTv/Hollowpeak, `sources/tripo/mute/`), licence MIT, Copyright (c) 2026 Martin Rodriguez ; modèles faits avec Tripo AI. La licence MIT demande de garder cette mention : elle est aussi dans le jeu (« Modèles 3D ») et dans le `README.md`.

1. `python3 tout.py SORTIE` (numpy, Pillow) : les proportions d'une bête adulte (`forme.py`), le squelette, les poids et les allures (`squelette.py`), les robes par race (`robes.py`).
2. `node reduire.mjs entree.glb sortie.glb TRIANGLES_PRES TRIANGLES_LOIN` : deux maillages sur le même squelette (de près, de loin).
3. Les fichiers obtenus vont en base 64 dans le bloc `<script id="betail-data">` du jeu.
