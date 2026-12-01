# Créer le corps humain du jeu avec MakeHuman

> **Depuis la v8.92, ce n'est plus nécessaire** : MakeHuman tourne sans écran dans la session de développement, et le corps du jeu est fabriqué automatiquement (`tools/makehuman/fabrique.sh`, voir `tools/makehuman/LISEZMOI.md`). Ce guide reste utile pour créer un personnage à la main sur votre ordinateur (une variante, une cavalière) : enregistrez le `.mhm` (étape 6) et déposez-le dans `tools/makehuman/`, cela suffit.

But : un homme adulte réaliste, nu (le jeu l'habille en tenue), avec le squelette « Game engine », exporté en FBX, que j'intègre ensuite dans `simulateur_venerie_pro.html` à la place du corps actuel.

Les noms d'écrans sont ceux de l'interface **en anglais** (réglage par défaut). Si votre MakeHuman est en français, repassez-le en anglais dans *Settings > General > Language* pour suivre ce guide plus facilement.

---

## 0. Installer MakeHuman

1. Télécharger **MakeHuman 1.2** (ou 1.1.x) depuis le site officiel : makehumancommunity.org, rubrique *Download*.
   - Prendre une **version officielle** : c'est elle qui garantit la licence **CC0** des personnages exportés (libres de droits, sans obligation de citation).
2. L'installer et le lancer. Un personnage neutre, ni homme ni femme, apparaît au centre.

## 1. Réglages généraux (une fois pour toutes)

Onglet **Settings** :
- **Sliders** : cocher *Show slider values* (les valeurs s'affichent à côté des curseurs et peuvent être saisies au clavier).
- **General > Units** : *metric* (centimètres).

## 2. La silhouette : un piqueux d'une quarantaine d'années

Onglet **Modelling > Main** :

| Curseur | Valeur | Effet |
|---|---|---|
| Gender | **1.000** (100 % homme) | |
| Age | **0.600** environ | ≈ 38–40 ans |
| Muscle | **0.600** | cavalier, sportif sans être bodybuilder |
| Weight | **0.450** | plutôt mince |
| Height | à régler pour **≈ 178 cm** | la taille s'affiche dans *Modelling > Measure* |
| Proportions | **0.600** | proportions « idéales », jambes un peu longues |
| African / Asian / Caucasian | Caucasian **1.000** (ou à votre goût) | teinte et traits du visage |

Facultatif, onglet **Modelling > Face** : retoucher le nez, la mâchoire, les pommettes pour un visage plus marqué. Rien d'obligatoire : le jeu verra surtout le personnage à quelques mètres.

## 3. Les éléments du corps (onglet **Geometries**)

| Sous-onglet | Choix | Pourquoi |
|---|---|---|
| **Clothes** | **aucun** (tout décocher) | le jeu peint lui-même la redingote, la culotte, les bottes et les gants sur le corps |
| **Eyes** | **Low-Poly**, matériau *brown* (ou *blue*) | des yeux légers |
| **Hair** | **None** | le jeu ajoute ses cheveux et la bombe ; des cheveux MakeHuman passeraient au travers de la bombe |
| **Teeth** | **None** | invisibles en jeu, ils alourdissent le fichier |
| **Tongue** | **None** | idem |
| **Eyebrows** | garder **eyebrow001** | sans sourcils, le visage paraît étrange |
| **Eyelashes** | **None** | trop fins pour être vus, et leur transparence pose problème |
| **Topologies** | **None** (le maillage de base, le plus fin) | je l'allégerai moi-même au bon poids |

## 4. La peau (onglet **Materials**)

- **Skin** : *middleage lightskinned male* (ou *young lightskinned male* ; selon la version, le nom peut être *caucasian male*). Choisir une peau **avec texture** (vignette photographique), pas *default* qui est une simple couleur.
- Ne pas s'occuper de la résolution : je réduirai la texture moi-même.

## 5. Le squelette (onglet **Pose/Animate**)

- **Skeleton** : **Game engine**. C'est le point le plus important : ses os portent, normalement, les mêmes noms que ceux du jeu (`pelvis`, `spine_01`…`spine_03`, `neck_01`, `head`, `clavicle_l`, `upperarm_l`, `lowerarm_l`, `hand_l`, `thigh_l`, `calf_l`, `foot_l`, et de même côté droit `_r`). Je vérifierai sur l'export et ferai une table de correspondance si besoin.
- **Pose** : **None** (la pose de repos, bras légèrement écartés). Ne pas choisir de pose : le jeu anime lui-même le personnage.
- **Expression** : **None**.

## 6. Enregistrer le personnage (pour pouvoir le retoucher)

Onglet **Files > Save** : nommer le fichier `piqueux` et enregistrer. Vous obtenez `piqueux.mhm`, que vous pourrez recharger plus tard (*Files > Load*) si je vous demande une retouche.

## 7. Exporter

Onglet **Files > Export** :
1. Dans la liste des formats à gauche, choisir **Filmbox (fbx)**.
2. Options (colonne de droite) :
   - **Binary FBX** : coché ;
   - **Feet on ground** : coché ;
   - **Scale units** : **meter** ;
   - s'il existe une option *Hidden faces* : **décochée** (on ne veut pas la géométrie cachée sous les vêtements absents) ;
   - pas d'animation à exporter.
3. Nom du fichier : `piqueux`, puis cliquer sur les **...** ou *Export* pour enregistrer.

MakeHuman crée un fichier `piqueux.fbx` **et un dossier `textures`** à côté. Les deux sont nécessaires.

Si le FBX pose problème, refaire l'export en **Collada (dae)** avec les mêmes options : je saurai convertir l'un ou l'autre.

## 8. Me l'envoyer

1. Mettre `piqueux.fbx`, le dossier `textures` et `piqueux.mhm` dans un même dossier, puis le compresser en **piqueux.zip** (clic droit > *Compresser* / *Envoyer vers > Dossier compressé*).
2. Sur GitHub, dans le dépôt **venerie** :
   - choisir la branche **claude/busy-pascal-ydjbk8** (menu déroulant des branches en haut à gauche) ;
   - *Add file > Upload files* ;
   - glisser `piqueux.zip`, et dans le nom du fichier taper d'abord `modeles/` pour le ranger dans un dossier `modeles` (facultatif) ;
   - *Commit changes*.
3. Me dire dans la conversation que c'est déposé.

## Facultatif : une femme

Les femmes chassent aussi, à cheval ou à pied. Si vous le souhaitez, refaites les étapes 2 à 8 avec **Gender 0.000**, *Height* ≈ 166 cm, une peau *lightskinned female*, et le nom `amazone`. Le jeu pourra alors mêler hommes et femmes parmi les suiveurs, les invités et les boutons.

---

## Ce que je ferai ensuite

1. Convertir le FBX en glTF, contrôler le squelette (noms des os, pose de repos, échelle).
2. Fusionner corps, yeux et sourcils en un seul maillage animé, alléger le maillage et réduire la texture (objectif 1 à 2 Mo).
3. Le mettre à la place du corps actuel, refaire la peinture de la tenue par zones d'os, recaler les cheveux, la bombe, les basques et la trompe.
4. Recaler les gestes (marche, sonner, saluer, montrer du bras, tenir le pied) et refaire les captures avant/après.
