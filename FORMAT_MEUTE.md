# Ma meute : le format d'import

L'écran **🐕 Ma meute (carnet)…** du menu importe les vrais chiens de l'équipage depuis un export du carnet de chasse.
**Tout reste dans le navigateur** (IndexedDB `venerie-meute`) : la liste, les jugements, les photos, les voix. Rien n'est écrit
dans le fichier du jeu, rien n'est envoyé. Les champs de personnes (propriétaire, naisseur, éleveur, contact, téléphone, adresse…)
sont ignorés à l'import.

## Le fichier

- **JSON**, de n'importe quelle forme : le jeu cherche dans le fichier la plus longue liste d'objets qui ont un nom.
  Un export complet de l'application convient donc tel quel (`{ "chenil": { "chiens": [ … ] } }`, `[ … ]`, etc.).
- **CSV** : une ligne par chien, la première ligne donne les colonnes ; séparateur `;`, `,` ou tabulation.
  Le bouton « Modèle CSV » télécharge un modèle vide.

Réimporter met à jour les chiens (reconnus par leur nom) sans effacer les jugements déjà saisis dans le jeu.
Une **sauvegarde complète du carnet** s'importe aussi telle quelle : les chiens morts (`death_date`), cédés (`exit_date`), retraités ou inactifs
(`meute_status`, `is_active`), les ancêtres et chiens extérieurs (`is_external_ancestor`) sont écartés, et les chiens qui ont quitté la meute
depuis le dernier import sont retirés de la liste. Les parents donnés par identifiant (`father_id`, `mother_id`) sont retrouvés, les qualités
cochées sur la fiche (`qualities` : nez, voie froide, sagace, finesse, voix, vitesse, endurance) donnent le jugement.

## Les champs reconnus (majuscules, accents et tirets indifférents)

| Champ | Noms de colonne acceptés | Valeurs |
|---|---|---|
| nom (obligatoire) | `nom`, `name`, `nomChien`, `chien`, `appel` | texte |
| sexe | `sexe`, `sex`, `genre` | `M`, `mâle`, `chien` / `F`, `femelle`, `lice`, `chienne` |
| naissance | `naissance`, `dateNaissance`, `né`, `birth`, `année` | `2021-03-12`, `12/03/2021`, `2021` |
| robe | `robe`, `couleur`, `pelage` | texte libre (voir plus bas) |
| père, mère | `pere`, `mere` (ou `sire`, `dam`) | le nom du chien (ou un objet `{ "nom": … }`) |
| lignée | `lignee`, `lignage`, `souche` | texte |
| origine | `origine`, `elevage`, `equipage`, `affixe` | texte (le nom de l'équipage ou de l'élevage, pas d'une personne) |
| race | `race` | « Ariégeois », « Beagle-harrier »… (sinon la race choisie dans l'écran) |
| statut | `statut`, `etat`, `actif` | `mort`, `réformé`, `vendu`, `donné`, `retraité`, `non`, `false` : le chien n'est pas importé |
| photo | `photo`, `photos`, `image`, `photoUrl` | une image en `data:image/…;base64,…`, une liste de photos (`[{ "data": … }]`, la première est prise), une adresse web, ou du base64 (sinon : bouton Photos) |
| jugement | `nez`, `sagesse`, `creance`, `voix`, `train` (ou `vitesse`), `fond`, `eau` | 1 à 5, 0 à 10, 0 à 1, ou un mot : excellent, très bon, bon, assez bon, moyen, faible, mauvais |
| emploi | `role`, `emploi` | chien de tête, rapprocheur, requêteur, sûr au change, chien de meute — **plusieurs à la fois** (« chien de tête, rapprocheur ») |
| défauts | `defauts`, `tares` (et `notes`) | texte libre : babillard, menteur, prend le change, part sur le chevreuil (riot), trop vite / passe la voie, manque de fond, pieds fragiles. Dans les **notes** libres, seules les tournures franches comptent (« menteur », « récri à faux », « prend le change », « part sur le chevreuil », « pieds fragiles »…) |

## Les notes de 1 à 5

- **Nez** : trouver et tenir la voie, même froide. **Sagesse** : ne pas s'emballer, ne pas se récrier sans voie, rester avec la meute.
- **Créance lièvre** : ne chasser que le lièvre. **Voix** : donner de la gorge, se faire entendre de loin. **Train** : la vitesse en chasse. **Fond** : tenir toute la journée.
- **Eau** : le chien va-t-il franchement à l'eau ? En chasse, devant un ruisseau, une rivière ou un étang sur la voie, chaque chien choisit de nager droit
  pour reprendre la voie sur l'autre rive, de longer les berges ou de faire le tour de l'étang : à 5, il nage presque toujours ; à 1, presque jamais.

Dans l'écran « Ma meute », plusieurs **emplois** et plusieurs **défauts** se cochent pour le même chien (un clic allume, un autre éteint).
La photo principale s'affiche avec, dessous, les vues **G** (profil gauche), **D** (profil droit) et **F** (face) ; un clic les montre en grand.
Les mêmes photos s'ouvrent aussi depuis la **liste du jour** (le 📷 sur la carte d'un chien) et depuis l'onglet **Chenil** de la carrière (clic sur la photo).
Le titre « Ma meute » porte la version du jeu (« version du jeu : v9.42 ») : si elle n'y est pas, c'est un ancien fichier qui est ouvert.

## La robe

La robe écrite est peinte sur le modèle du chien. Mots compris : `blanc et noir`, `tricolore`, `blanc et orange`, `citron`, `bleu`,
`gris`, `très marqué` / `peu marqué` / `presque blanc`, `grandes taches` / `petites taches`, `manteau`, `moucheté` (`tiqueté`,
`truité`), `tête noire`, `tête marquée feu`, `feu pâle` / `feu vif`, `sans feu`, `liste`.

## La robe d'après les photos

Avec une photo de **profil gauche** et une de **profil droit** (et de **face**), le jeu lit la robe du chien et la peint sur son modèle 3D, flanc par flanc :
le profil gauche peint le flanc gauche, le profil droit le flanc droit, la face donne la liste et les sourcils feu. Dans la sauvegarde du carnet, ce sont les photos
de la galerie légendées « Profil gauche », « Profil droit », « Face » ; en fichiers, `Fanfaro_G.jpg`, `Fanfaro_D.jpg`, `Fanfaro_F.jpg` (ou « Fanfaro profil gauche.jpg »).
Le chien debout, de profil, entier dans la photo, sur un fond qui tranche (pré, gravier) : c'est ce qui se lit le mieux. Chaque robe se vérifie dans « Ma meute »
(clic sur la vignette « Robe 3D ») : tracer un cadre autour du chien si une personne ou un autre chien gêne, retourner la tête, régler les seuils, ou garder la robe écrite.
Le détourage tient (v9.42) sur gravier, devant un mur blanc ou des barreaux, sous une ombre portée, avec des jambes ou des mains dans la photo ;
le jean, la laisse, le collier, la peau ne sont plus lus comme du feu. Une lecture **douteuse** (chien mal détouré, presque tout noir, presque tout feu)
n'est pas peinte d'office : le chien garde sa robe écrite et son bouton devient « ⚠ à vérifier ».

## Photos et voix

Nommez chaque fichier comme le chien (le nom peut être n'importe où : « 2021 Fanfaro profil.jpg »), puis chargez-les tous d'un coup (boutons Photos, Voix). Les photos HEIC d'iPhone ne sont pas lisibles par le navigateur : convertissez-les en JPEG.

- `Fanfaro.jpg`
- `Fanfaro recri.m4a` (le récri sur la voie chaude ; un fichier sans mot de type compte comme récri)
- `Fanfaro menee 2.wav`, `Fanfaro vue.mp3`, `Fanfaro hurle.m4a` (au perdu, à l'attache), `Fanfaro balance.wav` (au défaut), `Fanfaro abois.wav`

Quelques secondes où le chien est seul à donner de la voix suffisent. En chasse, chaque chien joue sa voix selon ce qu'il fait ;
un chien sans enregistrement garde une voix de synthèse.

## Exemple (JSON)

```json
{ "chiens": [
  { "nom": "Exemple", "sexe": "M", "naissance": "2021-03-12", "robe": "blanc et noir, tête noire, feu pâle aux joues",
    "pere": "Père", "mere": "Mère", "lignee": "lignée de …", "origine": "équipage de …",
    "nez": 4, "sagesse": 5, "creance": 4, "voix": 3, "train": 4, "fond": 4, "eau": 3, "role": "chien de tête", "defauts": "" }
] }
```

Le test `tests/mameute.js` importe une meute fictive (`tests/donnees_meute_fictive/`).
