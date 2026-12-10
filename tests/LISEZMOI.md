# Les tests

Ils pilotent le jeu dans Chromium sans écran, avec **Playwright**, et font avancer la chasse « à la main » (`simStep(1/30)` en boucle, jeu en pause) parce que le rendu sans carte graphique est très lent.

## Installer

```bash
npm install playwright
npx playwright install chromium
```

## Lancer

Depuis la racine du dépôt :

```bash
node tests/loaderr.js
```

Le jeu testé est `simulateur_venerie_pro.html` à la racine ; les captures d'écran vont dans `captures/` (ignoré par Git).
Certains scripts acceptent un autre fichier avec la variable `FILE` (par exemple `FILE=ancienne_version.html node tests/perfcount.js`) et des arguments (animal, graine, durée) : voir le haut de chaque script.

| Script | Rôle | Durée indicative |
|---|---|---|
| `loaderr.js` | le fichier se charge sans erreur JavaScript — **après chaque modification** | 1 min |
| `autoride.js` | pilote automatique (I) : fourrés, distance à la meute, sauts | 10 min |
| `prisetest.js` | la prise jouée de bout en bout | 5 min |
| `prisebois.js` | la prise au bois : personne dans un tronc (`ANIMAL=CHEVREUIL`, `SEED=…`) | 2 min |
| `vie.js` | la vie des gens : rendez-vous, suiveur qui salue et montre l'animal, cavalier (`ANIMAL=…`) | 3 min |
| `harde.js` | la compagnie (ou la harde) qui déboule avec l'animal au lancer, la distance des hardes du pays (`ANIMAL=CERF`) | 3 min |
| `arret.js` | au change, un suiveur envoyé (Maj+U) arrête-t-il les chiens ? | 3 min |
| `renard_roncier.js` | le renard au roncier : durée des tours, de fourré en fourré | 4 min |
| `garenne.js` | le pays du lapin : la carte des ronciers champ par champ, une ronceraie vue du sol | 2 min |
| `second.js` | carrière : le second animal de la journée après une prise rapide (`ANIMAL=LAPIN`) | 5 min |
| `crocs.js` | la prise de près (v9.49) : le chien de tête longe l'animal, lui passe la tête par-dessus le dos et le saisit en travers des reins (hauteur de la gueule, `captures/crocs_coiffe.png`) ; à terre, la mêlée : quatre ou cinq chiens dessus à la fois, les autres derrière qui prennent la place (distance gueule-animal) ; l'animal porté tête en bas (`ANIMAL=RENARD`) | 4 min |
| `sauts.js` | un chien et le lièvre sautent une haie : hauteur et inclinaison en trois temps, photos de profil | 3 min |
| `galop.js` | chien et lièvre en cercle : inclinaison vers l'intérieur selon le rayon et la vitesse ; le galop de profil, au galop de chasse et à pleine vitesse | 3 min |
| `abois.js`, `abois_stats.js` | aux abois (sanglier) : peut-on avancer vers l'animal, en 1re et 3e personne (`BOIS=1`, `AVANT=1`) ; 40 abois au hasard au bois, combien de blocages (`APPUI_P=1` : P pressé aux abois) | 3 min |
| `charges.js` | aux abois (sanglier) : trois charges sans s'écarter (renversé 1/3, 2/3, puis la chasse s'arrête), un tronc entre l'animal et le piqueux brise la charge, l'animal qui bouge au ferme (30 s), le fusil de vénerie (refusé trop tôt, servi à 5 m, chien touché dans la ligne) ; captures `charges_renverse.png`, `charges_fusil.png` | 4 min |
| `gite.js` | au gîte en plaine : le lièvre au fond d'un sillon (ou dans sa forme), ce qu'on en voit de 6 à 50 m, en travers et le long des sillons ; captures normales et au zoom (`SOL=LABOUR`, `PRAIRIE`… ; `ANIMAL=SANGLIER` : arrêté en plein champ, il se voit) | 3 min |
| `marche.js` | la démarche de profil : 8 images par foulée, à la marche (1,4 m/s) et à la course (4 m/s), un suiveur et le piqueux | 2 min |
| `corps.js` | le corps humain en studio : face, profil, tête, marche, sonneur à pied et à cheval, avec la tenue du sonneur mesurée (bras qui tient la trompe presque tendu, 135 à 165°, main loin devant la bouche, poing sur la hanche, pavillon à droite ouvert vers l'arrière ; en selle, buste droit, bras tendu et fouet rangé ; v9.51 : joué dans l'ordre du jeu — le geste puis l'allure du cheval, au pas —, la main droite sur la couronne (< 15 cm de la prise) et les deux rênes dans la main gauche) — `TOUT BON` attendu (`PREFIX=…` pour comparer deux fichiers) | 3 min |
| `curee.js` | les honneurs du pied et la curée jouée (`MODE=bon`, `passif`, `echap` ; `ANIMAL=CERF`) | 3 min |
| `meneebois.js` | la menée au bois : temps dans un tronc, meute sur la voie, plan vu de dessus (`DUREE=60`) | 2 min |
| `tuto.js`, `tutoch.js` | chasses guidées à pied et à cheval | 10 min |
| `piedtest2.js` | lecture du pied (F) au change, en Expert | 10 min |
| `slots.js` | emplacements de carrière | 5 min |
| `perfcount.js` | triangles et appels de dessin par image | 10 min |
| `sim14.js` | une chasse entière jouée par un robot (`MESBOIS=1` : temps dans un tronc ; `MEUTE=1` : chiens fondus l'un dans l'autre ou dans l'animal, bouts de voie en pleine course, surallées, arrêts nets et leurs causes ; `HCLOG=1` : toutes les 3 s, l'approche avant le lancer puis l'animal forcé et le chien de tête ; `RUSELOG=1` : chaque ruse, l'avance au départ et à la fin, et si les chiens l'ont vu pendant ou juste après) ; `ALLURELOG=1` : le temps passé par les chiens dans chaque clip d'animation, par mode, et par le gibier (`ANIMAL`) (pas, trot, galop, nez à terre, assis, couché…) ; à la fin de chaque chasse, `SUIVI` : la distance du joueur au chien qui chasse le plus proche (médiane, 3/4, 9/10, part du temps à plus de 300 m, distance parcourue) ; `COUPE=1` : à pied, le robot coupe au court en dedans de la boucle (`coupeCourt()`) au lieu de courir derrière la meute | 10-30 min |
| `seasons.js` | des saisons de carrière simulées | variable |
| `reel.js` | un territoire réel téléchargé à l'IGN (réseau nécessaire ; `LIEU=nieulle`, `chize`, `braconne`) : statistiques du monde, carte, vues au rendez-vous, au bois et au bourg | 2 min |
| `reel_carriere.js` | la carrière « mon équipage » (calendrier réel de la Vallée de la Seudre) : création, deux journées sur la vraie carte, invitation et relation avec l'équipage ami | 5 min |
| `eau.js` | le passage de l'eau : profondeur d'un ruisseau et d'une rivière, chien et cheval les pieds dans l'eau ou à la nage, chien et cerf qui sautent le ruisseau, piqueux à cheval dans la rivière, pont sans eau. La vitesse dans l'eau selon le rapport profondeur / hauteur du corps (cheval, cerf, chien, lièvre, lapin dans 60 cm et 10 cm d'eau ; un chien lancé et le piqueux au galop dans le ruisseau et la rivière). L'allure de nage (v9.46) : chien cabré, cerf et cheval à la nage dans 1,60 m d'eau, cycle de l'antérieur, retour au trot au sec. Captures `captures/eau_*.png` | 2 min |
| `point_attaque.js` | le point d'attaque d'un lieu réel : coordonnées GPS sous cinq écritures, la carte du point (photo aérienne, forêts publiques, communes), le point gardé pour le lieu (et pour un lieu du calendrier de la carrière), le pays téléchargé autour du point, la limite de l'ACCA, le rendez-vous près du point (réseau nécessaire ; `SANS_RESEAU=1` pour la seule partie hors ligne). Captures `captures/point_attaque_*.png` | 2 min |
| `meteo.js` | la lumière d'un matin d'automne : brume du matin qui se lève, soleil bas, gelée blanche qui fond (variables METEO, SAISON, MAP, ANIMAL) ; captures `meteo_<METEO>_<heure>_<soleil ou dos>.png` | 2 min |
| `boue.js` | les pieds de l'animal dans la boue : nombre d'empreintes imprimées, vue du pré et à la loupe (ANIMAL, METEO, MAP, DUREE) | 2 min |
| `grace.js` | l'animal réfugié près des maisons, joué en jeu : le serre, rompre, aller voir les gens, relancer, attendre, gracier, servir — et ses conséquences en carrière (CHOIX) | 5 min |
| `batiments.js` | les bâtiments ne se traversent pas : l'animal lancé droit sur des maisons, la meute derrière (`ESSAIS`) | 2 min |
| `contourne.js` | (v9.51) tous les animaux contournent les bâtiments : `N` cas (40 par défaut), un départ d'un côté d'un bâtiment, l'arrivée de l'autre ; un chien (`obsMove`), l'animal de chasse (sa voie : `rebuildPathTowards`), la faune (`wildPath`), un suiveur à cheval ou à pied (`updateFollowers`) ; compte les pas dans un bâtiment (terrasses comprises) et les bloqués. BOCAGE graine 7, ou `MAP=REEL` (Nieulle-sur-Seudre) — `tout est bon` attendu | 4 min (REEL : 10 min) |
| `cartes.js` | les cartes M et Maj+K : molette, glisser, ＋/−, recentrer, Plan IGN en lieu réel (`MAP=BOCAGE` pour un pays inventé) | 3 min |
| `contre.js` | le contre-pied : probabilité selon l'angle et le vent, puis des chasses entières (`CHASSES`) | 10 min |
| `sabots.js` | les sabots selon le sol et l'allure, rendus hors ligne ; écrit `captures/sabots.wav` | 1 min |
| `perdu.js` | le chien perdu : hurlements, voix et pibole, la recherche du soir en camion (`MATIN=1` : et du lendemain) | 4 min |
| `jardins.js` | jardins et clôtures (v9.50) : des jardins sans route ni eau dedans, la clôture arrête le piqueux à pied et à cheval, les portails et portillons se traversent, les toits blanchissent sous la neige et pas sans (`captures/jardins.png`, `captures/jardins_neige.png`) | 3 min |
| `fourbu.js` | le chien fourbu (v9.49) : il ne peut plus que marcher (≤ 1,8 m/s), ne se couche pas d'un coup ; à bout, il se couche en rond ; resté seul en arrière, il se perd, erre, puis se couche en rond ; à la pibole il ne vient pas mais donne de la voix ; le soir, on va jusqu'à lui (`captures/fourbu_rond.png`) | 4 min |
| `botte.js` | la meute à la botte (Maj+R) : rompre la menée, contourner une maison au trot puis au galop (aucun chien dans un bâtiment), V à la brisée, R pour rallier, Maj+R pour découpler | 3 min |
| `mameute.js` | ma meute : import d'un export de carnet (meute fictive, JSON imbriqué, un chien réformé ignoré, champs de personnes écartés), photos et voix appariées par nom, rechargement, chasse libre avec « Ma meute » (voix enregistrées, babillard, récri annoncé avec photo), carrière « Mon équipage » | 5 min |
| `liste_jour.js` | la liste du jour : 15 à 30 chiens cochés en chasse libre et en carrière (bornes, liste pleine, chien au repos refusé, places complétées d'office, meute en chasse = la liste) ; import d'une sauvegarde de carnet fictive (photos dans `photos`, morts / cédés / extérieurs / retraités écartés, parents par identifiant, chiens partis retirés au réimport), photos par fichiers (nom n'importe où, HEIC signalée) ; ma meute dans une carrière ordinaire ; bouton 🏠 Accueil |
| `robe_photos.js` | (v9.53 : quatrième chien « blanc, quelques taches noires » ; recouvrement des taches noires par vue, `FILE=` pour comparer) la robe lue sur les photos : trois chiens 3D de robe connue photographiés de profil (gauche, droit) et de face sur un pré, relus par le jeu, repeints et comparés pixel à pixel (≥ 75 % par flanc) (v9.51 : 78–93 %, moyenne 87 % au lieu de 83 %) ; le flanc gauche peint d'après le profil gauche ; les vues légendées d'une sauvegarde de carnet et les fichiers « Nom_G / _D / _F » ; l'éditeur de robe |
| `robe_photos_dures.js` | La robe lue sur des photos difficiles : un chien 3D de robe connue sur un pré, du gravier (chien qui remplit le cadre), tenu à la main (jean, mains, laisse rouge), sous une ombre portée, devant un chenil (mur blanc, barreaux) ; le détourage comparé à la vraie silhouette (IoU ≥ 65 % sur chaque profil). `DOGS=all` pour trois robes, `SC=pre,gravier` pour choisir les décors. Captures `captures/robe_dures_*.png`. |
| `coulees.js` | haies et barrières : part des sauts par animal et par race (lièvre et renard passent le plus souvent dessous, lapin, beagle et basset toujours, chiens moyens six fois sur dix, grands chiens, cerf et chevreuil sautent) |
| `chute_tradition.js` | Tradition : minicarte et carte Maj+K présentes, sans chiens ; loupe de chasse (F) sans brisée ; chute : jeune cheval qui s'emballe (distance, sifflet de près et de loin, s'éloigne si on court) contre cheval fait (quelques foulées, revient toujours) ; captures `captures/v935_*.png` |
| `neige.js` | Neige au sol : temps « Neige au sol », pays blanc (part de sol clair), pieds du lièvre en groupes de galop qui s'espacent avec la vitesse, chute de neige (flocons) qui couvre les pieds d'avant ; intensité : quelques flocons → gros flocons (nombre, taille), bruine → forte averse (nombre de gouttes) ; captures `captures/neige_*.png` |
| `neige_glisse.js` | Neige molle ou durcie (gel du matin, neige fraîche) et le son du pas (sabot et piqueux mesurés hors ligne : feutré, la croûte crisse) ; pluie battante : la meute s'entend de moins loin, bruit de la pluie ; glissades du cheval sur neige durcie (lacets, galop droit, arrêts nets), neige mouillée qui botte, réception des sauts qui glisse | `captures/neige_glisse.json`, `captures/neige_glisse.png` |
| `vigne.js` | Vigne palissée (rangs à 2,60 m calés sur le sol peint, culée à chaque bout) ; à cheval jamais au travers d'un rang (poussé droit dessus au galop et au pas, en lacets, le long de l'inter-rang), on change de rang par la tournière ; culée serrée au galop (pris, chutes), au pas, au large ; chiens sous les rangs (ralentis) ; les fils les font trébucher (ralentis un instant), plus souvent l'hiver (releveurs au sol) et à travers une culée ; rarement pris pour de bon (debout, au plus 6 s), dégagés à pied ; boiteux à la marge, jamais couchés ni « coupés » pour la journée (v9.49) (deux chargements : automne, hiver) | `captures/vigne.json`, `captures/vigne_automne.png`, `captures/vigne_hiver.png` |
| `meute_abois.js` | Les abois du sanglier (sept, au bois) : la meute en arc devant l'animal (pas un anneau), tournée vers sa tête quand on sert, aucun chien fondu dans un autre ni dans l'animal, à distance des défenses, qui danse ; lièvre, lapin, renard, chevreuil coiffés, sanglier, cerf, loup aux abois (`JEU=` une version d'avant pour comparer) | 4 min |
| `meute_ecran.js` | L'écran « Ma meute » sur une meute fictive : « menteur » coché à tort retiré une fois au chargement, notes libres (« comportement », « rapidement ») sans faux défaut, défaut écrit gardé, plusieurs emplois (lus et cochés), les vues G / D / F sous la photo et la visionneuse, l'explication de la note « Eau ». Captures `captures/meute_ecran_*.png`. |
| `terrains.js` | Le rendu des terrains : couverts (moutarde, colza, phacélie) vus des quatre côtés sans touffes noires, roselière et joncs au marais, billons de l'hiver sous la gelée sans « boudins » blancs, cannes des ronciers (`JEU=` une version d'avant pour comparer) | 6 min |
| `hallali_tenu.js` | La prise d'un lièvre (ou lapin, renard) jusqu'au bout : hallali **tenu à bout de bras** par le piqueux (main à hauteur d'homme, l'animal pendu par les pattes arrière, sans écart entre la main et la prise), la meute qui saute autour, l'animal passé au valet pour les honneurs, puis la curée (fouet rendu, bras remis) et la fin | 4 min |
| `noms_chiens.js` | Le nom des chiens au-dessus d'eux en chasse et l'avis sur chacun (« à voir », « bon », « sûr », « douteux ») selon le niveau (`LV=DEBUTANT`, `INTERMEDIAIRE`, `EXPERT`) ; image dans `captures/noms_<LV>.png` | 3 min |
| `double_clic.js` | Trois clics sur « ENTRER DANS LE BOIS » pendant que les modèles chargent : le bouton passe en « ⏳ », la partie ne démarre qu'une fois et la page ne se recharge pas (`FILE=` une autre version pour comparer) | 3 min |
| `rejoindre_prise.js` | Loin de la prise (vers 500 m), la touche J ramène le joueur à 15–35 m de l'animal tenu, avant que le valet ne relève | 4 min |
| `acoups.js` | Les à-coups en chasse : chaque pas de simulation de plus de 40 ms, avec le temps propre de chaque fonction en cause (outil de mesure, pas un test réussi/échoué) | 6 min |
| `depart_meute.js` | Le départ de la chasse avec ma meute (meute fictive) : aucune longue tâche d'un seul tenant (sinon « Page ne répondant pas »), message de progression (image `captures/depart_meute.png`), puis une seconde chasse où les robes peintes sont reprises de la mémoire du navigateur | 6 min |
| `cheval_batiments.js` | (v9.53) À cheval contre les bâtiments : le piqueux poussé droit sur un mur (galop, pas, lacets) sous tous les angles, sur 30 bâtiments d'un pays de boqueteaux ; on compte les pas où le cavalier, ou la tête du cheval (1,3 m devant), est dans un mur (v9.52 : 891 et 2 183 sur 7 200 ; v9.53 : 0 et 0). `FILE=` pour comparer | 8 min |
| `meute_physique.js` | (v9.53) La meute en chasse, piqueux mené seul : paires de chiens dont les corps se chevauchent (par mode), chiens animés au trot ou au galop qui n'avancent pas depuis plus d'une seconde, les allures par mode (pas, trot, galop, quête nez à terre), et l'avance de l'animal sur le premier chien (médiane, moyenne, 9e décile). `ANIMAL=`, `MIN=6`, `FILE=` pour comparer | 15 min |
| `change.js` | (v9.54) Le change, joué : un animal frais de même espèce lancé devant la tête, 5 chiens dessus (dont un chien sûr). Vérifie les deux menées à leur place (`PACKLOOP.pos` / `posC` ; la menée enregistrée est prêtée de `MEUTE_VUE` si le jeu n'en a pas), le refus du chien sûr, le témoin (« Au change ! », message selon le niveau, dialogue), la loupe au point de change (pied fatigué / frais), rompre puis rallier, et la ligne du récit. `NIVEAU=EXPERT`, `HASARD=` (hasard fixé), `TEMOIN=0` (sans témoin désigné si le hasard n'en met pas). Résultats à lire (pas d'échec automatique) ; erreurs de la page à la fin. |
| `gfx_niveaux.js` | (v9.53) Les réglages graphiques comparés sur la même chasse (Moyen, Bas, Très bas par défaut ; `NIVEAUX=…`) : la page rechargée avec chaque réglage, la chasse jouée par le robot jusqu'à 1, 2 et 3 minutes, et à chaque fois objets dessinés, triangles, pixels dessinés et temps de rendu (moyenne de 5 images). Objets et triangles valent pour tout ordinateur ; le temps (rendu logiciel, sans carte graphique) ne vaut qu’en relatif. Les erreurs de la page sont listées à la fin. |
| `perf_rendu.js` | (v9.53) Ce qui pèse dans l'image en chasse : à 1, 2, 3 et 4 minutes, le temps de rendu, les objets dessinés, les triangles, puis ce que gagne l'image quand on cache chaque groupe de la scène, et les ombres. Outil de mesure, temps relatifs seulement (cacher un groupe peut forcer la recompilation des shaders) | 10 min |

Sans carte graphique, les temps mesurés ne valent pas pour un vrai ordinateur : seules les comparaisons entre versions comptent.
