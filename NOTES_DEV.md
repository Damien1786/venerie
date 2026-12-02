# Carnet de développement — Simulateur Vénerie Pro

Ce carnet sert à reprendre le développement d'une session à l'autre sans tout redécouvrir.
À donner (avec le fichier du jeu) au début de chaque nouvelle session de travail.

Version décrite : **v9.06** (2 décembre 2026).

---

## 1. Le projet en deux mots

Un simulateur de **vénerie** (chasse à courre) en 3D, en français, joué dans le navigateur.
Le joueur est le **piqueux** : il mène la meute, à pied (lapin, lièvre) ou à cheval (lièvre, renard, chevreuil, sanglier, cerf, loup).
Trois niveaux (Débutant, Intermédiaire, Expert), une chasse libre, un **mode carrière** sur plusieurs saisons, deux **chasses guidées**.

- **Tout tient dans un seul fichier** : `simulateur_venerie_pro.html` (≈ 9,7 Mo). Il s'ouvre en double-cliquant, dans Chrome, Edge ou Firefox, sans connexion.
- Moteur 3D : **Three.js r128**, inclus dans le fichier (avec le chargeur glTF et SkeletonUtils).
- Les modèles 3D (glb, en base64) et un son (mp3) sont inclus dans le fichier, dans deux blocs `<script type="application/json">`.

### Ce que le propriétaire du projet attend (à respecter)
- **Tout en français** : l'interface, les messages, les commentaires du code, et les réponses.
- **Le réalisme de la vénerie** passe avant tout : vocabulaire juste (voie, défaut, change, relancer, hallali, brisée, rapprocher, menée, récri, abois, curée…), comportements crédibles.
- **Photos Kynoweb** (robes des chiens) : protégées par le droit d'auteur. On s'en sert comme **modèles pour dessiner**, on ne les met **jamais** telles quelles dans le jeu.
- **Sons** : les enregistrements du propriétaire (YouTube, téléphone) sont à lui ; on peut les intégrer. Pas d'extracteur YouTube.
- Le jeu doit rester **jouable sur un ordinateur portable** (voir § 7).

---

## 2. Organiser le travail

- **Une version = une sauvegarde** : chaque livraison porte un numéro (v8.91) et un nom court (`v8.91_sologne_landes_troupeau`). Dans le dépôt Git, c'est **un commit dont le message commence par le numéro** (« v8.81 : … »). Les étiquettes Git ne peuvent pas être envoyées depuis les sessions Claude : on retrouve une version dans l'historique des commits (et le propriétaire peut, s'il le veut, créer une « Release » sur GitHub à partir d'un commit).
- **Livrer** : le fichier du jeu + des captures d'écran de ce qui a changé + un résumé en français de ce qui a changé et de ce qui reste à surveiller.
- **Modifier le fichier** : il fait 19 000 lignes, dont plusieurs lignes géantes (Three.js, les modèles en base64). Ne jamais l'ouvrir en entier.
  - On repère le code avec `grep -n` (les sections ont des titres `// --- TITRE ---`, voir § 3).
  - On modifie avec un petit script Python « chercher-remplacer » qui **vérifie que le texte cherché est unique** :
    ```python
    F = 'simulateur_venerie_pro.html'
    s = open(F, encoding='utf-8').read()
    def R(a, b, n=1):
        global s
        assert s.count(a) == n, (s.count(a), a[:90])
        s = s.replace(a, b)
    R("ancien texte exact", "nouveau texte")
    open(F, 'w', encoding='utf-8').write(s)
    ```
  - Attention aux chaînes brutes Python (`r"""…"""`) : un `\\n` y reste tel quel dans le JavaScript.
- **Tester après chaque modification** (voir § 6) : au minimum `tests/loaderr.js` (le fichier se charge sans erreur JavaScript).

---

## 3. La carte du fichier

Les numéros de ligne bougent à chaque modification : chercher plutôt le titre de section.

| Bloc | Contenu |
|---|---|
| l. 1-240 | CSS (`.overlay-screen`, `.car-*` pour la carrière, `#tuto-panel`, `#help-body`…) |
| l. 240-250 | Three.js r128, GLTFLoader, SkeletonUtils (lignes géantes, ne pas toucher) |
| `<script id="snd-data">` | sons intégrés (base64), clé `MEUTE_VUE` = le relancé à vue enregistré par le propriétaire |
| `<script id="glb-data">` | modèles glb intégrés (base64) : `Hare, WildBoar, Dog, FoxT, RedDeerStag, RedDeerHind, HorseWM, Human` |
| HTML | HUD (`#ui-layer`), menu (`#start-screen`), pause, aide (`#help-screen`), journal des messages (`#feed-log`), cartes (`#pack-map`, `#truck-map`), panneaux de carrière… |
| Le grand `<script>` | tout le jeu, par sections : |

Sections principales du grand script (titres à chercher) :

- `--- AUDIO ---`, `--- FANFARES DE TROMPE` (synthèse), `--- Voix des chiens`, `--- LA MEUTE ENTIÈRE` (boucles `PACKLOOP`), `--- BIBLIOTHÈQUE DE SONS RÉELS`
- `--- L'AIDE` (`HELP_TABS`), le fil des messages (`feedPush`, `FEED_ALL`, `openFeedLog`), le plein écran (`toggleFullscreen`)
- `--- NIVEAUX ---` : `LEVELS` (DEBUTANT / INTERMEDIAIRE / EXPERT : nez des chiens, portée d'identification, `lostMul`, `mapModes`…)
- `--- LE TERRITOIRE`, `--- PLUSIEURS TERRITOIRES` (cartes `MAPS` — 19 pays, dont la Sologne et les Landes de Gascogne ; `leafyK` = la part des feuillus dans les bois ; `MAP_FOR`, `pickMapFor`, `mapsFor`), terrains `LT` / `T_` (vitesse à pied, à cheval, des chiens, couvert, marque du pied)
- `--- RÉGLAGE GRAPHIQUE` : `GFX_LEVELS` (BAS / MOYEN / ELEVE : ombres, densité, herbe, effets, `smallD` = distance des petites plantes)
- `--- LA SAISON`, `L'ASSOLEMENT` (cultures selon la saison)
- `--- THREE.JS`, `--- LE CIEL`, `--- LES EFFETS D'IMAGE` (`POST`, `postRender`, résolution adaptative `DYNRES`)
- `--- VÉGÉTATION (instanciée)` : tuiles de 125 m `VEG_TILES`, `instanced()`, `streamWorld()` ; `--- L'HERBE DRUE ET LES FOUGÈRES` (`GRASS`, carrés de 12 m)
- `--- MODÈLES ANIMÉS (glTF)` : `EMBED`, `instModel`, `gltfGait` (allures), `addMouth` / `addJaw` / `setJaw` (gueule des chiens)
- `--- LES RACES DE CHIENS COURANTS` : `BREEDS` (robes peintes d'après les standards)
- La curée : la peau (`cureePeau`) et le pied d'honneur (`piedHonneurModel`) sont taillés dans le modèle de l'animal (`animalModel`), avec ses proportions et sa texture ; découpes par plans (`clipMats`, `clipUpdate`). ⚠️ Les modèles des animaux sont **quantifiés** : pour lire un sommet à la main, utiliser `attrK` et `skinnedWorld` (le `boneTransform` de Three.js r128 ne décompresse pas).
- `--- LA VIE DES GENS` (juste avant `buildHumanPerson` : `lifeCal`, `lifeTick`, `lifeGesture`, `lifeFocus`, `personsOf` — voir § 4)
- `--- LE CHEVAL` (à l'arrêt : `horseIdlePose` — il encense, il piaffe ; `horsesIdle(groupe, dt)` fait vivre les chevaux immobiles d'un groupe), `--- LES GENS` (`HUMAN`, `humanPoseBones` : poses SEAT/STAND ; `FIST` / `humanFist` : poings fermés sur les rênes), `--- LA TROMPE` (`trompeGeos` : la trompe d'Orléans, 3 tours et demi un peu superposés, ⌀ 40 cm ; repères `TROMPE.mouthL`, `bellL`, `bellDir` ; pavillon noir dedans), `--- LA LANIÈRE SOUPLE` (`makeLash`, `lashPhys` : fouet et flotte simulés)
- `--- JOURNAUX DE VOIE`, `--- LA VOIE DE L'ANIMAL DE MEUTE` (`Trail`, `mainLog`, odeur, rétention, champ odorant)
- `--- COMMANDES` : touches (`KEY_ACTIONS`, `KEYMAP` reconfigurable), manette, pause, `joinHunt` (J)
- `--- LE PIQUEUX`, `--- PHYSIOLOGIE`, `--- LES SAUTS DU CHEVAL` (`autoJump`, `startJump`, `landJump`), `--- LA CONDUITE DU CHEVAL` (`horseControl`), le **pilote automatique** (`autoRideDir`, `arPlan` : chemin le plus rapide sur une grille de 2 m ; aussi à pied), `--- AU BOIS` (juste après `slideMove` : contourner les troncs, pour l'animal, les chiens, le change — voir § 4), `--- LA VUE À LA TROISIÈME PERSONNE`
- `--- MODE CARRIÈRE` : `CAREER`, `saveCareer`, **emplacements de sauvegarde** (`SLOTS`, `careerSlotsScreen`), calendrier (`carCal*`), courrier (`carLetter*`), imprévus (`EVENTS`), les gens (`carGens*`), fil rouge (`LEGENDES`, `carFil*`), équilibre (`ECO`), élevage, infirmerie, salle des trophées
- `--- REJOUER SANS RECHARGER`, `--- FAIRE LE BOIS` (limier, rapport, cantons)
- `--- LE PIED` (`piedSpec`, `drawPrint`, `PIED_GUIDE`, `SP_PIED`), `--- LA LOUPE`, `--- EN CHASSE : … lire les voies` (`huntLoupe`, touches F ou L)
- `--- LA TROMPE` (fanfares de circonstance : `sonner`), `TAÏAUT`
- `--- L'ANIMAL DE MEUTE` : odeur, têtes et bois, `--- L'ALLURE ET LES RUSES` (doubles, rabats, crochets, change, hardes…), `updateAnimal`
- `--- LES CONSEILS DU VIEUX PIQUEUX` (`showTip`), `--- LA PREMIÈRE CHASSE GUIDÉE` (`TUTO`, `TUTO_PIED`, `TUTO_CHEVAL`, `startTutorial`)
- `--- LES SUIVEURS`, `--- AUTRES ANIMAUX` (congénères = le change), `LA HARDE QUI DÉBOULE`
- `--- LA MEUTE` : `HOUND_MODES`, `updatePack`, `startVoie`, `onTrueVoie`, `callPack` (R), `voicePack` (V), `rompreChiens` (Maj+C)
- `--- LE CAMION À CHIENS` (relais : `truckGoTo`, `updateTruck`, `RELAIS_RANGE`), `--- LES VALETS POSTÉS`
- `--- VOIE PERDUE` (`updateLostTimer`), `--- ABOIS`, `--- LA PRISE` (`startPrise`, `priseStep`, `prisePress`, `priseMeute`), `--- L'HALLALI` (`startHallaliScene`, `hallaliStep`, `endHallali`), `--- LES HONNEURS DU PIED` et `--- LA CURÉE` (une seule section : `honCands`, `startHonneurs`, `honChoose`, `honStep`, `honFin`, `piedHonneur`, `bombeMain` ; `cureeTete`, `startCuree`, `cureeStep`, `cureeFouet`, `cureeEntree`, `cureeEnsemble`, `cureeFin` ; touches : `halKey`, `halSkip`), `endGame`
- `--- MINI-CARTE` (`updateMinimap`), carte de la meute (`drawPackMap`, `packMapClick`), carte du camion (`drawTruckMap`)
- `--- BOUCLE` : `animate()`, `simStep(dt)` (un pas de jeu : joueur, animal, meute, suiveurs…)

### Le déroulement d'une chasse
`startGame()` → si le territoire n'est pas prêt : `bootReload()` écrit `sessionStorage['venerie-boot']` (animal, niveau, carte, graine, carrière, chasse guidée…) puis **recharge la page** → au chargement, `BOOT` relit ces réglages → `showReadyScreen()` → `startGame()` → éventuellement l'assemblée et le rapport → la chasse (`simStep` à chaque image) → `startPrise` ou les abois → `startHallaliScene` (hallali par terre) → `startHonneurs` (les honneurs du pied) → `startCuree` (la curée jouée) → `endHallali` → `endGame` (rapport, carnet, carrière). Espace ou « Passer » mène à l'étape suivante ; Échap va droit au rapport.

### Ce que le jeu garde dans le navigateur
- `localStorage` : `venerie-carriere-v1` (copie de la carrière active, relue au rechargement), `venerie-slot` (emplacement actif), `venerie-gfx`, `venerie-touches`, `venerie-volume`, `venerie-vue`, `venerie-conseils(-vus)`, `venerie-tuto-fait`, `venerie-bilans`, `venerie-carnet`, `venerie-meute`, `venerie-map`, `venerie-sons-gain`.
- IndexedDB : `venerie-carrieres` (les emplacements de carrière, 6 au plus), `venerie-sons` (sons importés), `venerie-modeles` (modèles importés).

---

## 4. Réglages d'équilibrage utiles

- **Le peuplement** (`FAUNE_MAP` par territoire, × 0,6 à 1,4 selon le jour ; `BOOT.faune` pour le forcer) : `state.faune = { f, cat: PAUVRE (< 0,72) | MOYEN | RICHE (> 1,25), change: f^1,4, riot: f, loin, nuit }`. Congénères × `change` (× 1,6 au lièvre et au lapin), autres animaux × `riot`, compagnie à la remise × 1,25 (vif) ou × 0,55 (pauvre), hardes ± 1 ; au pays pauvre la remise est plus loin (`loin`, jusqu'à × 1,6) et la voie de la nuit plus maigre (× 0,75). Affiché avec le temps (`fauneTxt`) et annoncé au début.
- **La météo** (tous les animaux) : `WEATHERS` (7 temps, dont `BROUILLARD` et `BISE`) ; l'écart à 1 de `scent` est multiplié par `WX_SENS` (lièvre 1,8, lapin 1,6, chevreuil 1,5, renard 1,45, cerf 1,3, sanglier et loup 1,25) ; l'effet du sol nu (`soilWx` : labour sec ou gelé, terre mouillée) par `SOIL_SENS` (1,3 à 1,8) ; la tenue de la voie (`scentLife`) : écart × 1,35 ; midi par temps sec × 0,82 (lièvre), 0,86 (petits), 0,9 (grands).
- **Le second souffle du cheval** (`rejoinBoost`) : à plus de 350 m de la tête (ou des chiens au change à plus de 300 m), au galop : +18 % (+12 % en sprint) et le souffle se refait ; 4 min, puis 3 min de repos.
- **Arrêter au change** (Maj+U) : 1 suiveur (2 si plus de 4 chiens au change), le plus proche (à cheval compte 2,5 fois moins loin), à 1,1 km au plus (500 m à pied) ; il coupe sur la fuite du change là où il arrivera avant les chiens, au grand galop (× 2,2) ; à 40 m, le fouet arrête les chiens au change à moins de 60 m (raté si `stopFail` : 35 % seulement) ; il les tient jusqu'à ce que vous veniez à 30 m (ou 3 min).
- **Le renard au roncier** (`foxLaps`) : 2 à 3,3 tours (rayon 22-45 m), ou exceptionnellement 5 à 9 (8 % × ruse) ; puis 70 % vers un autre fourré à 80-350 m (`foxNextFourre`), où il retourne (90 %), sinon son parti.
- Le lapin se chasse sur une carte de **1 km** (`SMALL_COUNTRY`). Les ronciers (`paintRonciers`) se sèment **champ par champ** (prés, friches, landes, pâtures ; les grands fourrés deviennent des friches) : la moitié des champs en ronceraie (ronciers de 1,5 à 5 m de rayon, à 5-14 m les uns des autres, 35 % soudés en massifs de 2 à 4), 30 % en ronciers épars (à 15-30 m), le reste nu — de l'ordre de 60 champs et 3 500 ronciers, ≈ 10 % du pays. Le lapin y passe de roncier en roncier (12 à 60 m, toutes les 30 à 80 s) et ne tient qu'**un ou deux champs** (`state.lapFields`).
- **Le second animal de la journée** (carrière) : après une prise en moins de 25 min (lapin), 45 (lièvre), 50 (renard), 60 (chevreuil) — jamais au loup, au cerf, au sanglier — le bilan propose « Découpler sur un second… » (`carSecondOk`, `carSecond`) : mêmes chiens frais (`carRoster`), pas de nouvelle quête ni d'invitation, 60 % du temps de la journée ; deux animaux au plus.
- **Le terrier habité** : en entrant au terrier, 40 % (lapin) ou 22 % (renard) × peuplement, un animal frais gicle 2 à 12 s plus tard (`freshBolt`) ; 1,8 s après, chaque chien à moins de 45 m part dessus à 45 % (75 % s'il est jeune).

- `LEVELS` : nez des chiens, portée d'identification, tolérance à la voie perdue (`lostMul`), ce que montrent les cartes (`mapModes`).
- `ECO` (carrière) : entretien, cotisations, réputation, objectifs par niveau. `CAL_MINE = 20` journées par saison.
- Chasse guidée : le lancer est retenu jusqu'à l'étape « Le lancer » (`tutoLancerI()`), garde-fou 10 min.
- Curée (`--- LA CURÉE`) : impatience de chaque chien `o.eager` = (0,12 à 0,26 m/s) × (1,5 − sagesse) × 1,25 s'il est jeune ; elle monte de 20 % par chien déjà sur la nappe (×2 au plus) et de 50 % une fois la fanfare finie. Un coup de fouet (« Derrière ! », 0,45 s entre deux) fait reculer de 1,1 m le chien le plus avancé et ses voisins (±0,55 rad). 45 % des chiens sur la nappe : la meute vole la curée. Le valet découvre la curée de lui-même 14 s après la fanfare et rappelle la meute (« Ensemble ! ») 18 s après. Pas de forhu (choix du propriétaire). Bilan : BELLE (aucun chien sur la nappe avant l'heure ; +1 réputation en carrière), CORRECTE (≤ 12 %), DESORDRE, VOLEE. Pas de curée au loup (`CUREE_NON`), ni passée avant de découvrir la curée.
- **Honneurs du pied, l'étiquette** (`honCands`, `honClaim`, `honVerdict`) : jusqu'à 6 candidats, dans le désordre. En carrière : votre hôte (si vous êtes invité), 0 à 2 maîtres d'équipage voisins (selon la renommée et l'amitié), 1 ou 2 personnalités (`NOTABLES`, ★ à ★★★, d'autant plus illustres que la renommée est haute), le propriétaire des terres de la prise (le bois → le propriétaire ; la plaine → un agriculteur, choisi par l'endroit), le maire, le suiveur qui a donné la dernière vue, votre valet. Droit au pied (`honClaim`) = 2 × renom + 5 hôte + 4 terres de la prise + 2 dernière vue + 1 nouveau venu + 1 voisin − 5 déjà honoré cette saison (`C.piedS`) − 2 de la maison. Verdict : BON (le meilleur), HONORABLE (à 1 point), IMPAIR (au-delà). Carrière : BON +1 renommée (+0,5 pour un ★★★), élu +10 ; HONORABLE +0,5, élu +8, l'oublié qui y prétendait −4 ; IMPAIR −1 (−1,5 si l'oublié est l'hôte ou un ★★★), élu +6, l'oublié −12 : un maître d'équipage ne vous invite plus jusqu'à la fin de la saison suivante (`C.froid`, lu par le courrier), un propriétaire ou un agriculteur se fâche (relations, terres, loyer) ; −0,5 de plus si l'élu avait déjà reçu un pied dans la saison. Sans choix en 25 s, le maître d'équipage désigne le meilleur (sans gain de renommée). Chasse libre : le même verdict, sans conséquence. Présentation 6 s au moins (la fanfare de l'animal). La tête sur la nappe : `TETE_CUT` (coupe de l'encolure), découpe par plans (`renderer.localClippingEnabled`, remis à faux en fin de scène si la salle des trophées est fermée). La posture « présenter » : `POSE_PRESENTE` (épaule, rentré, coude), appliquée par `hset`.
- **La vie des gens** (`--- LA VIE DES GENS`) : chaque personnage animé (`g.userData.anim`, squelette réglé par `hset`) peut recevoir `lifeTick(g, dt, { look, root, breathe, cont, arms })` à chaque image : la tête suit `look` (ou fait des coups d'œil), le corps (`root`) se tourne au-delà de 0,85 rad, `cont` = un geste qui dure ('CAUSE', 'RECOIT'), `lifeGesture(g, 'POINT' | 'SALUE', point, durée)` = un geste ponctuel. `lifeCal` étalonne une fois, sur un personnage témoin debout et un en selle, le sens de la tête et une table « réglages de l'épaule → direction de la main ». `lifeFocus(x, z, r)` : ce qui attire le regard (l'animal à moins de r, les chiens qui chassent, le piqueux à moins de 20 m).
  - Suiveurs (`followerLife`, à moins de 110 m) : regardent l'animal, les chiens, le piqueux ; montrent l'animal du bras quand ils le signalent ; saluent de la main le piqueux qui passe à moins de 14 m (une fois toutes les 150 s) ; 35 % des suiveurs à pied viennent par deux et causent à tour de rôle ; au dialogue (E), ils vous regardent et parlent avec les mains.
  - Valets postés : regardent la chasse, montrent l'animal quand ils sonnent la vue. Rendez-vous : on cause deux à deux, on regarde la meute, on se retourne vers vous. Hallali (`halLife`) : 3 à 7 suiveurs viennent voir (`HAL.spect`, dont des cavaliers à la chasse à cheval) ; tous suivent l'animal, puis le piqueux aux honneurs, puis la curée ; la personne honorée tend les mains et garde le pied.
- **La gueule au contact** (prise) : `mouthW(h)` (le bout du museau, mesuré), `reachTo(h, o, T, dt)` corrige la place du chien (`o.ox`, `o.oz`) et la plongée de sa tête (`G.dip`, 0 à 1,6 rad : cou × 0,6, tête × 0,45 ; ôtée au début de chaque image par `dipUndo`, posée en dernier par `dipApply` dans `gltfGait`, pour ne jamais se cumuler avec le galop) jusqu'à toucher le point visé : le rein de l'animal en course (`P.hgt` × 0,82), puis le haut de son flanc à terre (`priseBodyPt`, une ellipse `P.len` × `P.wid`). Mesures réelles par espèce (`DIM` dans `startPrise`) — la boîte englobante du modèle est fausse. À terre, chacun son tour (`o.turn`, 0,75 s d'écart, le plus proche d'abord ; le second rang attend) ; crocs refermés (mâchoire 0,14-0,24) une fois au contact. Couché, l'animal bascule sur le milieu de son corps (`P.q0`).
- **Porter l'animal** : le lièvre, le lapin, le renard par les quatre pattes dans une main, la tête en bas, le long de la jambe ; le chevreuil dans les bras.
- **Happer** (`houndSnapTick`) : un chien sur la voie à moins de 3,2 m de l'animal en course ouvre la gueule et la fait claquer, la tête tendue vers lui.
- **L'inclinaison dans les courbes** (`bankTick(S, wrap, root, dt)`, `bankSign`, `bankReset`) : tan(angle) = v·ω/g (comme une moto), × 0,85, au plus 0,5 rad (29°), lissée ; sur `root.rotation.z` du modèle, dans le sens (mesuré une fois par modèle) qui abaisse l'intérieur du virage. Chiens (dans `updatePack`), animal de meute, faune à moins de 250 m ; remis d'aplomb à la prise et à l'hallali.
- **Le galop** : chiens (`gallopOverlay`) — balancier de tout le corps par la hanche (nez en haut quand les postérieurs poussent, en bas quand les antérieurs reçoivent), le dos qui se plie d'autant plus que la vitesse monte, et le **chevauchement** (`sv`, de 6 à 15 m/s : la cuisse se porte loin en avant, le postérieur se pose devant l'antérieur ; la suspension s'allonge) ; gibier (`addLife`) — balancier de la hanche calé sur la foulée de l'animation du modèle (0,03 à 0,11 rad).
- **La démarche des gens** (`humanAnim` → `gaitPose`, v9.08) : cinq cycles capturés (bloc `human-gait` : `pas_lent`, `pas`, `grand_pas`, `trot`, `course`), mêlés selon la vitesse (la vitesse propre de chaque allure = foulée × hauteur de hanche / durée du cycle ; passage du pas à la course vers 2,1-2,4 m/s : `sm(0.1, 0.45, w)` ; au-delà de la course, foulée `× (V/v)^0,6` et buste penché). La tête suit à 60 %. Pour changer de clips : `tools/mocap/retarget.js` (liste `CLIPS`, les BVH CMU dans `$MOCAP_DIR`), puis `python3 tools/mocap/installe.py`. L'ancienne démarche par angles clés (`HG`, `hkf`) reste en secours si le bloc manque. Après la capture, `humanLegSet` resserre les cuisses (`ad`, rotation autour de l'axe avant) et les tourne vers l'extérieur (`yw`, autour de la verticale), le pied redressé à plat ; mesure : `pieds.js` (écart des chevilles et ouverture des pointes en appui).
- **Le relief des champs et le gîte en plaine** (v9.09) : `RELIEF_T` (hauteur des billons par sol), `CLOD_T` (mottes au m²), rayon `RELIEF.R` selon le réglage graphique (38/55/70 m). Un billon = une instance de 2,2 m (`ridgeGeo`, profil `ridgeF`), posée à la pente, bouts fermés au bord du champ seulement (`ridgeCapGeo`). `reliefRows(x, z)` donne le sillon sous un point (le fond = le milieu de la bande sombre peinte). Visibilité de l'animal tapi : `formeVis` contre `FORME_SEEN` (0,005 rad) ; `LIE_H` = hauteur couchée de chaque animal ; affiché jusqu'au bord du relief (au-delà, il ne dépasse plus des billons). Test : `node tests/gite.js` (SOL=PRAIRIE, ANIMAL=SANGLIER…).
- **Le drap** (`humanBake`) : lissage de Taubin (un pas λ = 0,62, un pas μ = −0,66) — il adoucit sans faire fondre les volumes (l'ancien lissage amincissait cuisses et mollets) ; culotte et pantalon un peu amples (`TH`). **La carrure** : les suiveurs en civil élargis de 5 à 18 % (`girth`), l'équipage de 3 %. **Les basques** : un ovale ajusté aux hanches, ouvert devant (1,85 rad), à peine évasé, jusqu'à mi-cuisse.
- **Les sauts** (chiens `houndJump`, animal `animalJump`) : trois temps (`jumpArc`) — montée nez en l'air (38 %), suspension à plat (24 %), descente nez en bas ; `root.rotation.x` > 0 = nez en bas (l'ancienne formule était inversée).
- Prise : `PRISE_V` (vitesse de l'animal coiffé), recrutement des chiens à 25 m puis 60 m, le valet relève l'animal si le piqueux n'est pas venu en 150 s.
- Camion : 25 m/s sur le goudron, 16 sur les chemins ; recalé sur la chasse toutes les 5 s ; relais possible à `RELAIS_RANGE = 650` m de la tête.
- Cheval : `slopeK` (pentes), `jumpSpd` (élan gardé au saut), `AR` (pilote : grille de 41 × 41 cases de 2 m, replanifié toutes les 0,45 s).
- **L'écart** (`horseSpook(kind, hound, src)`, causes : trompe, fouet, chiens, gibier qui déboule à moins de 22 m) : violence = (1 − dressage) × (0,35 + 0,45 × fougue) × cause (gibier 1,25, trompe 1, fouet 0,8, chiens 0,7) × âge (`horseYoungK` : ≤ 5 ans 1,35, ≥ 12 ans 0,8) × hasard (0,25 à 1,1) ; distance 0,35 + 5,5 × violence² m (d'un pas de côté à ~6 m), au-delà de 0,45 il pivote ; joué sur la durée (`horseShove`, appliqué dans `updatePlayer`). Mesures : jeune cheval vert 1 à 5,8 m, cheval moyen 0,4 à 1,3 m, vieux routier 0,4 m.
- **Le refus** (`horseObstacles`) : force = (1 − métier) × (0,35 + 0,5 × fougue) × âge × obstacle (eau 1,25, fossé 1,1) × hasard (0,3 à 1,3) − 0,15 × insistance. PETIT (< 0,35 : il pile, recule d'un pas, l'insistance aide beaucoup), GROS (il se dérobe de 1,5 à 4 m en pivotant), OBSTINÉ (≥ 0,7, jeune ou sans métier : `R.noGo`, il ne passera pas à cet endroit, 10 m autour, pendant 10 min ; le pilote automatique contourne, `arCellSpeed`).
- Graphismes : `GFX_LEVELS.*.smallD` (170 / 250 / 420 m), `DYNRES` (résolution adaptative jusqu'à 60 %).
- **Au bois** (`--- AU BOIS`) : les troncs, rochers, murs sont des cercles (`obs`, rangés par cases de 8 m dans `obsGrid`) ; le cercle d'un tronc (0,6 × sa taille, ≈ 1 m) est plus large que le tronc dessiné.
  - `obsMove` (le pas qui contourne) = `obsSteer` (tangente au bord ; le côté est gardé, aussi d'un tronc à l'autre : on longe comme un mur) + `obsPush` (se dégager) + `obsUnstick` (garde-fou : coincé, on change de côté ; au 3e essai, on passe outre 1,5 s). Utilisé par `moveDog` (tous les chiens), `priseMove`, `animStep` (l'animal qui se rabat, gagne sa remise, double, suit la harde).
  - `obsBend` : l'animal (et le change) suit une courbe tracée d'avance ; le point visé s'écarte du tronc en arrondi, du côté choisi en arrivant. Sa voie (l'odeur) suit ce détour, donc les chiens aussi.
  - `obsJump` : le saut de côté (double, contre-pied, tapi…) ne traverse pas un arbre et ne retombe pas dedans.
  - Un but au fond d'un tronc (> 20 cm) est ramené au bord (`moveDog`) ; un but juste contre (la voie) reste atteignable : les chiens valident un point de voie à 1,5 m.

---

## 5. Les modèles 3D

- Ajout : base64 dans `glb-data`, puis une entrée dans `EMBED` (échelle `k`, emplacement `slot`, options). L'ordre compte : le premier modèle qui convient à un emplacement l'emporte.
- **Simplifier un modèle** : `tools/simplifier_modele.mjs` (glTF-Transform + meshoptimizer). Commande type :
  `node tools/simplifier_modele.mjs HorseWM 0.35 0.002`
  ⚠️ **Ne pas « quantifier » les modèles repeints** (cheval, chiens) : la robe est peinte d'après les coordonnées des sommets, la quantification les change (les balzanes disparaissent).
- Le cheval réaliste a été simplifié de 77 000 à 28 000 triangles (v8.78) : aspect identique.
- **Les corps humains** (v8.92–v8.93) : des personnages **MakeHuman** (CC0), squelette « Game engine », fabriqués sans écran par `tools/makehuman/tout.sh` (voir `tools/makehuman/LISEZMOI.md`). Quatre corps : `piqueux` (le principal, celui du joueur ; 1,78 m, 40 ans), `ancien` (1,73 m, 64 ans, plus fort, cheveux gris), `jeune` (1,83 m, 30 ans), `cavaliere` (1,67 m, 35 ans, chignon sous la bombe). Les variantes ne stockent que leurs positions, leurs os et leur peau (bloc `human-var`, ≈ 330 Ko chacune) : même maillage, mêmes UV, mêmes poids. `HUMANS[clé]`, `humanUse(clé)` (recopie un corps dans `HUMAN` avant de bâtir), `humanPick(opts)` (`opts.body`, `opts.femme`, sinon au hasard), `bodyOfName(nom)` (les dames d'après le nom, les anciens d'après le titre). Le corps principal : pose en T, face à +x, gauche vers −z, 0,98 de haut — le repère de l'ancien corps Terra, sur lequel tout est réglé (`humanInit` : habillage par os et hauteurs ; `humanPoseBones` ; `lifeCal`). Une seule texture 1024 (peau + yeux + sourcils dans des coins libres). Le personnage se retouche dans `tools/makehuman/piqueux.mhm` (texte).
  - **La tenue de petite vénerie à pied** (`petiteVenerie()` : le lapin, le lièvre chassé à pied ; `opts.pv` pour forcer) : veste huilée olive, courte (basques à 0,4 au lieu de 0,92), col et poignets de velours côtelé brun ; pantalon de velours côtelé (côtes peintes dans `humanMat`, `C.velours`) ; bottes de caoutchouc vertes ; mains nues (`glove: null` = la peau) ; le petit gilet couleur mastic (jamais le rouge de l'équipage sous la veste ; les suiveurs : tattersall ou fauve) et la cravate blanche, dans l'ouverture en V ; la casquette anglaise (flat cap) de tweed pied-de-poule (`piedDePoule(k)` : l'équipage en roux et beige comme la Belfast de Stetson, les suiveurs en brun ou vert de campagne) : `humanCapForm(PZ, hb, hc, hr)` — une casquette de campagne « Hereford », d'après les photos du propriétaire (House of Bruar, Stetson Belfast) : des anneaux au tour de tête (allongés et pointus vers l'avant, `rxF`), entre le bandeau (`yB` derrière, juste au-dessus de la nuque ; `yF` devant, au-dessus des sourcils) et le dessus ; le dessus épouse le crâne de chaque corps — l'enveloppe convexe de son profil vu de côté (`PZ.geo`, plus 8 % de `hr` d'épaisseur), tendue jusqu'à la pointe avant : court et arrondi derrière, en ligne droite devant, la visière presque cachée ; le dessus rempli d'anneaux qui suivent ce profil ; le tissu posé à plat sur le pan. Les cheveux courts sont **peints sur la peau** (`humanHairPaint`, pour tous les corps et toutes les tenues : le dessus, les tempes en golfe, les pattes devant l'oreille, la nuque ; pas sur l'oreille) ; la couleur des cheveux est choisie une fois par personnage (`hairCol`) et sert aussi à la calotte en relief et au chignon ; la nuque en relief a disparu. Les cavaliers gardent la grande tenue.
  - `humanDrapTendu` (dans `humanBake`) : sur le devant du buste, la redingote passe tendue d'un pectoral à l'autre et tombe droit dessous (enveloppe convexe du profil, en travers puis de haut en bas ; au plus 6 cm) — sans quoi la poitrine des hommes se lisait comme celle d'une femme.
  - `HUMAN_SEG_K` (dans `humanInit`) : l'amincissement par segment d'os, à 1 (le corps MakeHuman est déjà mince ; l'ancien, musclé, était ramené à 0,74–0,9).

---

## 6. Tester

Les tests tournent avec **Playwright** (Chromium sans écran) : voir `tests/LISEZMOI.md`.
Sans carte graphique, le rendu est très lent : on fait avancer le jeu « à la main » (`state.isPaused = true; simStep(1/30)` en boucle) et on mesure, on capture.

| Script | Ce qu'il vérifie |
|---|---|
| `tests/loaderr.js` | le fichier se charge sans erreur JavaScript (à lancer après **chaque** modification) |
| `tests/autoride.js` | le pilote automatique (I) : temps dans les fourrés, distance à la meute, élan gardé aux sauts |
| `tests/prisetest.js` | la prise jouée de bout en bout (coiffé, mis bas, fouet, relevé, meute, hallali) |
| `tests/prisebois.js` | la prise au plus serré d'une futaie : chiens ou animal « dans » un tronc (doit rester à 0 ou presque) |
| `tests/corps.js` | (`ANIMAL=LAPIN` : la tenue de petite vénerie) le corps de près, en studio : de face, de profil, la tête, le buste, la marche, le sonneur à pied (profil, dos) et à cheval ; les quatre corps en tenue et en civil, leurs visages ; captures `corps_*.png` (`PREFIX=` pour comparer deux fichiers) |
| `tests/vie.js` | la vie des gens : le rendez-vous, un suiveur qui salue puis montre l'animal, un cavalier qui regarde passer la chasse ; captures `vie_*.png` |
| `tests/curee.js` | les honneurs du pied et la curée jouée par un robot (`MODE=bon`, `passif`, `echap` ; `ANIMAL=CERF` ; `DEBUG_BOMBE=1` : la bombe et le pied de près) : choix, verdict, bilan, rapport, captures `cu_*.png` (dont `cu_choix_ecran.png`, `cu_tete.png`, `cu_bombe.png`) |
| `tests/meneebois.js` | la menée au cœur d'une futaie : temps dans un tronc, meute sur la voie, plan vu de dessus (`captures/mb_plan.png`) |
| `tests/tuto.js`, `tests/tutoch.js` | les chasses guidées à pied et à cheval, étape par étape |
| `tests/piedtest2.js` | la lecture du pied (F) au change, en Expert |
| `tests/slots.js` | les emplacements de carrière |
| `tests/perfcount.js` | ce qui est dessiné à chaque image (triangles, appels de dessin) |
| `tests/sim14.js` | une chasse entière jouée par un robot (statistiques, ruses, durée) ; avec `MESBOIS=1`, le temps passé dans un tronc |
| `tests/seasons.js` | des saisons de carrière simulées (équilibre de l'économie) |

Pour les simulations sans scène finale : `window.NO_HALLALI_SCENE = true` (et `window.NO_PRISE = true`).

La forêt (position des arbres) change à chaque chargement, même à graine égale : pour comparer deux versions, faire plusieurs essais de chaque côté (`FILE=ancienne.html`).

---

## 7. Performance (portable)

Mesures v8.79 (chasse à cheval, réglage Moyen, même vue) : **245 000 triangles et 135 appels de dessin par image**, contre 1,45 million et 446 en v8.77.
Ce qui coûte le plus : la **végétation instanciée** (petites plantes en milliers d'exemplaires, avec transparence découpée). Règles :
- toute nouvelle plante petite (rayon < 2,6 m) est automatiquement limitée à `GFX.smallD` ; pour une exception, `opts.keepFar` ;
- pas de nouveau modèle lourd sans le simplifier ;
- le chargement : le décodage des modèles en pèse une bonne part ; la préparation du corps humain (`humanBake`) aussi, sans doute (non mesuré précisément).

---

## 8. Historique récent

- **v8.54 → v8.60** : carrière enrichie (calendrier de 20 journées, courrier, imprévus, personnages, fil rouge « Le Solitaire de la Combe », équilibrage, dissolution adoucie au cerf en Expert).
- **v8.61 → v8.69** : hallali courant progressif, sons réels de la meute, relancé à vue enregistré, modèles attendus au départ, loup, change et moutons, gîtes invisibles, étriers et bombe.
- **v8.70** : pilote automatique par le chemin le plus rapide, élan aux sauts, montées adoucies, pavillon noir, poings sur les rênes, camion plus rapide.
- **v8.71 → v8.72** : la prise jouée à pied, chiens visibles en Expert, carte M cliquable, fil des messages, plein écran, mains affinées, flotte souple, gueule ouverte.
- **v8.73** : « suivre la meute » (I) aussi à pied.
- **v8.74** : emplacements de sauvegarde (6 carrières).
- **v8.75 → v8.77** : chasses guidées à pied (lièvre) et à cheval (chevreuil), lancer retenu jusqu'à l'étape 6.
- **v8.78** : jeu allégé (12,1 → 9,7 Mo ; −83 % de triangles par image).
- **v8.79** : lire le pied (F ou L) là où passent les chiens, du haut du cheval aussi ; pied du chevreuil selon la classe.
- **v8.80 → v8.81** : écran d'aide (touches, légende des cartes, écran, niveaux), légende de la carte K.
- **v8.82** : la prise au bois — les chiens contournent les troncs (tangente au bord, côté gardé), leurs places autour de l'animal ou du piqueux ne tombent plus dans un tronc, l'animal coiffé évite les arbres ; à l'hallali, valet, sonneurs et chiens se placent hors des troncs. Mesure (`prisebois.js`) : de 37 à 4 572 « chien×pas » dans un tronc selon la forêt, à 0-1.
- **v9.10** : le lièvre au gîte ne se dresse plus à l'approche : il garde les oreilles couchées sur le dos ; tant que rien n'approche (rien à moins de 160 m), il les redresse parfois 2 à 6 s pour écouter (`state.ecouteT`, `G.ecoute`, `EAR_ECOUTE`), le corps toujours plaqué ; dès qu'un danger approche, il ne bouge plus une oreille. Les oreilles dressées dépassent un peu plus des billons (`formeVis`).
- **v9.11** : la chasse du lapin, plus vraie. Le lapin part comme une flèche (11 m/s) mais ne tient que 2-3 s, puis s'en va par petits bonds (4 m/s, arrêts fréquents) de roncier en roncier, peu devant les chiens (doubles dès 14 m d'avance) ; peu de fond. Une fois lancé, la meute mène au train du lapin (`HOUND_PACE.LAPIN` = 0,45, via `houndV()`/`houndSV()` : vitesses de menée, de vue, d'hallali courant) ; avant le lancer, le train ordinaire. Au roncier, les chiens ne le voient pas : la vue n'est prise qu'au dégagé (`lapClear`, couvert ≥ 0,5 ou bois dense sur la ligne = pas de vue, sauf à moins de 2,5 m). Il ne s'inquiète que de chiens proches (`pressR()` = 140 m). Sur ses fins, il ne tient plus le train de la meute nez à terre (au lieu de le suivre indéfiniment au roncier). Les chiens en défaut ou en quête à 3-5 m d'un animal forcé (le lapin, ou tout animal sur ses fins) le bourrent et reprennent la voie au plus frais (`chien-le-bourre`) — avant, un lapin arrêté dans le roncier pouvait rester des minutes sous le nez de la meute en défaut. Au gîte, la meute qui bat le roncier à moins de 55 m le fait débouler après 20-45 s (`state.rodeT`, `lapin-deboule`) ; et il part de lui-même à 150 s (240 s pour les autres). Mesures (8 chasses, INTERMEDIAIRE) : lancé à 23-92 s (avant : 2 fois sur 6 à 239 s), voie 0,3-1,1 km (avant 2-4 km), vitesse moyenne 4-6 m/s (avant 11-13), hallali courant ≈ 30-40 s, 8 prises sur 8 ; lièvre inchangé (3 prises, 15-21 min, 3-5 km).
- **v9.12** : le lièvre déploie ses ruses sans retomber dans les chiens. (0) Correctif : la v9.11 avait écrasé `BEHAV.LIEVRE` avec les réglages du lapin (au trot dès 30 m d'avance, arrêts fréquents) — rétabli. (1) Les doubles : la longueur du retour tient compte de la vitesse de rapprochement (il revient vers la meute pendant qu'elle vient à lui) : `D ≤ (avance − garde) / (1 + vChiens/vLièvre)`, garde = portée de vue des chiens + 5 m (au moins 45) ; jamais un double sous les yeux d'un chien. Pendant un double ou un contre-pied, s'il voit des chiens venir en face (traînards, chiens rappelés), il saute de côté aussitôt, à l'opposé (`double-coupé:chiens-en-face`). (2) Le rabat : seulement s'il sera encore hors de vue une fois tapi (même calcul) ; tapi, il tient serré (relevé à 3,5 m, et le bout de la voie n'est pas sa cachette) ; le contre-pied ne part que quand les chiens de tête sont au bout de sa voie, qu'aucun ne vient derrière (sur la voie ou à moins de 35 m) et que le plus proche est à plus de 24 m ; trop longtemps cerné, il s'en va de son côté (`rabat-s-en-va`). (3) La voie doublée (points `dbl`) : les chiens la démêlent nez à terre (× 0,6). (4) Pas de tapi ni de rabat à vue. (5) Correctif : le drapeau `atVue` d'un chien qui ne mène plus restait levé indéfiniment ; il est remis à zéro hors de la menée. (6) L'avance : le seuil au-delà duquel il se met au trot (110 m) varie par périodes de 50 à 140 s : une fois sur trois il « s'en va » jusqu'à 150-240 m (`BEHAV.leadVar`, `state.leadK`). Mesures (`RUSELOG=1`, 10-12 chasses INTERMEDIAIRE) : doubles relancés à vue dans les 10 s 33 % → 3-7 %, finis à moins de 25 m des chiens 11/39 → 1-2/90 ; rabats suivis du contre-pied relancés à vue ~80 % → 0-1/12 ; le lièvre rabattu encore relevé par les chiens qui cherchent (ou le piqueux) environ une fois sur quatre ; prises 6-7/12 en 28 min (inchangé) ; renard et lapin inchangés.
- **v9.13** : les chiens vont au pas, au trot et au galop d'après la **capture de mouvement d'un vrai chien** (MANN, Zhang, Starke, Komura, Saito, SIGGRAPH 2018, CC BY-NC 4.0 — usage non commercial, le jeu est gratuit ; mention au README, sur l'écran « Modèles 3D » et en tête du bloc des modèles). `tools/mocap_chien` (voir son LISEZMOI) transpose la capture sur le squelette du chien Terra « par directions », étalonnée sur la pose debout, découpe un cycle par allure et remplace les clips `Walk`/`Run` du modèle `Dog` par `Walk` (0,73 s, 1,16 m/s), `Trot` (0,47 s, 3,81 m/s, nouveau : avant, le chien passait du pas au galop) et `Gallop` (galop rotatoire à double suspension, 0,40 s, 6,43 m/s). Le loup, même modèle, en profite. Dans `gltfGait`, pour ces clips (`G.mc`, table `DOG_MOCAP`), la cadence monte moins vite que la vitesse (puissance 0,75 / 0,5 / 0,6 : la foulée s'allonge) ; le galop procédural (`gallopOverlay`) et le balancier ajouté d'`addLife` ne s'appliquent plus à eux (la capture a les siens) ; le reste (proportions des races, tête qui plonge, fouet, sauts) se pose par-dessus comme avant. Modèle `Dog` : 367 → 415 Ko.
- **v9.14** : la quête le nez à terre et le chien couché, toujours d'après la capture MANN (`tools/mocap_chien`). Nouveaux clips du modèle `Dog` : `Sniff` (au pas, le nez au ras de la voie, 0,93 s ; le rein voûté de la capture adouci de 60 %, option `damp`), `Lie` (couché en sphinx, tête levée), `LieSide` (couché sur le flanc, tête levée), `LieRest` (endormi, à plat sur le flanc) ; boucles de 3 à 4 s à 10 images/s. Dans `gltfGait` : au pas avec le nez à terre (`G.nose` > 0,55, < 2,2 m/s) → `Sniff`, et `noseDown` n'en rajoute presque plus ; `pose === 'LIE'` → `G.lieK` (sphinx ou flanc, tiré au sort par chien), et `lieRest` pour le fourbu (`G.lieDeep`) ; se coucher et se relever en 0,9 s. Couchés : les fourbus (`REPOS`), les chiens à la botte ou tenus immobiles depuis 12 à 52 s (`h.stillT`, `h.lieAfter`), près de la moitié de la meute au rendez-vous (`restLie`), et le loup au repos. Couché, la race aux membres plus longs n'est plus soulevée du sol (`dY` retiré au prorata du poids du clip couché) et ne porte plus le fouet en l'air. Le chien en quête ou en défaut qui tombe sur un bout de voie (`h.sniffT`) le travaille au pas (`CONFIG.sniffSpeed` = 1,3 m/s). Essayé et rejeté : la quête et les cercles du défaut au trot (`questPace` 0,55, `castPace` 0,6) — la quête ne trouvait plus le lièvre (lancé de lui-même à 240 s 3 fois sur 4), défauts plus longs, 1 prise sur 4 ; remis à 1. Mesures (`ALLURELOG=1`, nouveau dans sim14) : `Sniff` 7-28 % du temps en défaut, jusqu'à 9 % en quête, et sur les voies difficiles ; lièvre 4 prises sur 6 (v9.13 : 3 sur 6), renard 1 sur 2. `installe.py` compacte désormais le tampon du glb (les clips remplacés ne s'accumulent plus) ; modèle `Dog` 415 → 524 Ko. Le classement automatique de la capture prenait les chiens **assis** pour des couchés : il y a en fait beaucoup d'assis (voir le LISEZMOI).
- **v9.15** : le chien **assis**, d'après la capture MANN (clip `Sit` du modèle `Dog`, D1_003_KAN01_001). À la botte ou tenu, immobile : il s'assied au bout de 3 à 13 s (`h.sitAfter`), se couche au bout de 25 à 85 s (`h.lieAfter`) ; au rendez-vous, un tiers assis, un tiers couché (`G.restPose`). `gltfGait` prend la pose `'SIT'` ; fondu de 0,9 s. Dans `post()` du chien : assis, l'arrière-main garde la hauteur de la capture et l'avant-main bascule (`Spine`, l'encolure rend l'angle) jusqu'à ce que les pattes de devant touchent terre — sans cela, avec les membres allongés des races, elles flottaient de 8 cm ; le fouet n'est plus porté. La capture ne convient pas au sanglier, aux cervidés ni au lièvre (autres allures, autre anatomie).
- **v9.16** : le **renard** prend la capture du chien (c'est un canidé) : clips `Walk`, `Trot`, `Gallop`, `Lie`, `LieSide`, `Sit` mis dans le modèle `FoxT` (ses `Walk`, `Trot`, `Run` d'origine sont retirés). `installe.py` traite maintenant plusieurs modèles (`MODELES` : `Dog`, `FoxT`, chacun avec son échelle et ses clips ; `installe.py <BVH> FoxT` pour un seul). Dans le jeu, `MOCAP[fichier du modèle]` donne la vitesse propre des clips (renard : 0,67, 2,19, 3,69 m/s) ; `G.mc` vaut pour le renard aussi (cadence en puissance, pas de galop procédural). Au fourré (`HIDE`), il est couché, en sphinx ou sur le flanc ; arrêté plus de 2,5 s pour écouter la meute (`pose === 'STAND'`, `state.standT`), il s'assied. `tests/sim14.js` avec `ALLURELOG=1` compte aussi le temps du gibier dans chaque clip (`ANIMAL:…`).
- **v9.17** : le chien **prend le vent**, d'après la capture MANN (clip `Wind` du modèle `Dog`, D1_ex03_KAN02_013 26,4–28,2 s : arrêté, le nez haut, la tête qui balaie un peu). Au défaut (`toDefaut`), un chien fait sur trois (un jeune sur six), au plus une fois toutes les 25 s (`h.windCd`), s'arrête 1 à 2,5 s pour lever le nez avant de requêter (`h.windT` ; `moveDog` ne le fait pas avancer) ; arrêté ainsi, il prend le sentiment dans l'air de 10 m au lieu de 6 (`tryAirScent`). Un premier réglage (un sur deux, à chaque défaut, sans rien de plus) faisait perdre la menée : 2 lièvres pris sur 8, contre 3 sur 4 avant ; réglé : 5 sur 8, nez au vent 1 à 3 % du défaut. Immobile à la botte ou tenu, si le sentiment de l'animal lui arrive dans l'air (`airScentAt`), ou si l'animal est à moins de 60 m avant le lancer (`h.smellsAir`, revu toutes les 1,2 s), il reste debout le nez au vent au lieu de s'asseoir ou de se coucher. `gltfGait` prend la pose `'WIND'`. `installe.py` : refaire une partie des clips ne retire plus le `Walk` d'origine (seul le `Run` cède la place au `Gallop`).
