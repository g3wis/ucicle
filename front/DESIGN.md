# Ucicle : système de design « La feuille et les plaques »

Écrit à partir du code livré (pas des intentions). Chaque règle cite le fichier qui la porte. Le
contrat de direction (« La feuille et les plaques », palette « Route de jour », validé le
2 décembre 2026) et ses décisions sont dans `.bunshin/` (local, ignoré par git) : `direction.md`,
`decisions-2.md` (D1 à D7), `decisions-3.md` (E1 à E6), `decisions-4.md` (F1 à F8). Les décisions
plus anciennes de l’index (« index D7 », « index E7 »…) sont dans
`.bunshin/archive-index-2026-11/decisions/`. Ce fichier en est la version tenue à jour ; quand le
code s’écarte d’un de ces documents, c’est le code qui est décrit ici. Le code garde la trace des
décisions dans ses commentaires.

## L’idée

Chaque chiffre d’une course est une petite plaque de Tyvek frappée en Archivo (un numéro d’étape,
une année, une classe, un dossard), et chaque page de course est une feuille officielle des
commissaires posée sur la route : la feuille d’arrivée, avec une colonne que personne d’autre
n’imprime, ce que l’index de chaque coureur a fait ce jour-là. On suit un coureur de feuille en
feuille, d’étape en étape, d’édition en édition.

Le sol est la route en plein soleil (claire), les objets sont du Tyvek imprimé à l’encre, et un
seul jaune, celui des motos de l’assistance neutre, marque ce qui est en cours.

Les pages de course (`/courses/`, le calendrier `/calendrier/`) rejoignent l’index (l’accueil, le
classement, les pages coureur, la méthode, la recherche) et le jeu (`/jeu/`), avec leurs jumelles
sous `/en/`. Le jeu reste « Le dossard » : un tableau de départ où chaque essai est un dossard
épinglé et le coureur mystère un dossard au numéro caché. L’index reste « La liste des engagés » :
chaque coureur classé porte son rang comme numéro de dossard. Tout le site, jeu compris, est passé
au clair.

## Couleurs (`assets/scss/_tokens.scss`, palette « Route de jour »)

Les noms des tokens sont ceux de « Le dossard » : `--tarmac` est le sol, quelle que soit sa valeur
(`_tokens.scss:5-7`). Contrastes : ceux du commentaire du fichier, et « calculé » quand le fichier
ne le dit pas (calcul WCAG exact sur les deux valeurs).

| Token | Valeur | Rôle | Contraste |
|---|---|---|---|
| `--tarmac` | #dcdcd5 | le sol : fond de page (`html`, `body`, `_base.scss`), fond des panneaux du jeu | |
| `--tarmac-raised` | #cfcfc7 | survol d’un lien de navigation non courant (`_header.scss`), bouton ouvert | |
| `--tarmac-hover` | #c6c6be | survol d’un bouton secondaire, d’un bouton icône, d’un lien de pagination | |
| `--tarmac-rule` | #b9b9b0 | filets décoratifs : bord des objets (`--object-edge`), bas de l’en-tête, filets entre les lignes d’une feuille, séparateurs d’une bande imprimée | décoratif |
| `--tarmac-line` | #6f737a | limite d’interface : pointillés des cases vides du jeu, plaque de communiqué, bord du champ de recherche, barres obliques du fil d’Ariane | 3,5:1 sur le sol |
| `--on-tarmac` | #111316 | texte sur le sol | 13,5:1 |
| `--on-tarmac-2` | #4b5058 | texte secondaire sur le sol | 5,9:1 |
| `--tyvek` | #fdfcf8 | feuilles, bandes, dossards, plaques, barre de navigation, barre d’étapes | |
| `--tyvek-shade` | #efeee7 | pied de page ; une plaque posée sur une feuille ; ligne survolée ou atteinte par son ancre ; bouton « Menu » ouvert | |
| `--ink` | #111316 | texte sur Tyvek ; colonne du numéro ; bandes d’encre ; bandes des mois du calendrier | 18,1:1 sur Tyvek |
| `--ink-2` | #3c4048 | texte secondaire sur Tyvek (équipe, écart, en-têtes de colonnes) | 10,1:1 sur Tyvek |
| `--ink-line` | #7d838b | filets d’une ligne imprimée, règles du graphique, soulignement du nom du vainqueur | 3,7:1 sur Tyvek |
| `--on-ink`, `--on-ink-2` | #fdfcf8, #c3c6cc | texte Tyvek sur l’encre ; texte secondaire sur l’encre (mot « Étape » au-dessus du numéro) | 18,1:1 (calculé) ; 10,9:1 |
| `--accent`, `--on-accent` | #ffcf33, #111316 | ce qui est en cours (voir ci-dessous) | encre sur jaune 12,6:1 |
| `--accent-edge` | #b8901a | le bord de 1 px de tout aplat jaune : le jaune sur le sol n’a que 1,07:1 | |
| `--same`, `--on-same` | #1d5fd1, #fff | jeu seulement : « comme le coureur mystère » | blanc dessus 5,8:1 ; 4,2:1 sur le sol (limite seulement) |
| `--red` | #c8102e | jeu seulement : dossard 5, défaite (X/5) | 5,7:1 sur Tyvek ; 4,3:1 sur le sol (grands chiffres et contours seulement) |
| `--red-on-tarmac` | #b30e29 | jeu seulement : le 5 et le X des stats sur le sol (`_score.scss`, `_stats.scss`) | 5,1:1 sur le sol |
| `--pin`, `--pin-dark` | #8a9098, #5e646c | épingles (fils, chape) | décoratif |
| `--focus-on-tarmac`, `--focus-on-tyvek` | #111316, #111316 | anneau de focus à l’encre, sur le sol comme sur Tyvek (`--focus`, 3 px, décalé de 2 px, `_base.scss`) | |

Deux tokens sont déclarés sans être utilisés par aucune feuille : `--tyvek-bright` (#fff) et
`--focus-on-ink` (#fdfcf8).

Ombres et bords (`_tokens.scss:33-37`) : `--shadow-hard` `0 1px 0 rgb(0 0 0 / 35%)` (l’ombre dure
d’un objet imprimé), `--shadow-hard-raised` `0 2px 0 rgb(0 0 0 / 45%)` (au survol),
`--object-edge` `1px solid var(--tarmac-rule)` (le Tyvek n’a que 1,34:1 sur le sol, calculé : une
feuille, une plaque, la grille d’étapes portent ce bord en plus de l’ombre), `--scrim` pour le
fond d’une feuille modale.

Le jaune (`--accent`, toujours avec `--accent-edge` ou un texte à l’encre) marque seulement :
- la section courante de la navigation (`_header.scss:320-325`, avec un filet d’encre de 3 px en
  pied pour ne pas la dire par le jaune seul ; dans la feuille du menu, un filet d’encre de 4 px à
  gauche, `_header.scss:244-248`) et la recherche courante (`.site-search-link[aria-current]`) ;
- la plaque courante (`.plate-current`, `_plate.scss:68-76`) : l’étape de la barre d’étapes et de
  la grille, l’année de l’édition, la saison du calendrier ;
- le numéro du vainqueur sur une feuille d’arrivée (`.fs-winner .fs-numeral`, `_sheet.scss:614-619`),
  la première place d’un podium (`.edition-podium .fs-numeral[data-first]`), une victoire dans les
  résultats d’un coureur (`.result-rank[data-first]`, `_rider.scss:735-768`) ;
- une course « En course » : sa plaque de dates dans le calendrier (`_calendar.scss:97-107`) et
  dans « Cette semaine » de l’accueil (`WeekRace.astro`, `.plate-current`) ;
- le filet « Aujourd’hui » du calendrier (`_calendar.scss:429-460`) ;
- le bouton principal (`.button-primary`, `_buttons.scss`) et la page courante de la pagination
  (`_ranking.scss`, `.pager-link[aria-current]`).

Jamais une évolution, une classe, un écart, une couleur de texte ni un grand aplat.

Règles :
- Un état n’est jamais dit par la couleur seule (remplissage, icône, texte, ou un filet d’encre).
- Hors du jeu, pas de couleur sémantique : une évolution se dit par son signe, une flèche et une
  phrase pour les lecteurs d’écran (`Delta.astro`, ▲ ▼ =, « +5,9 », « −3,2 » avec le signe moins
  U+2212 de `formatDelta`, `src/i18n/format.ts`), à l’encre (`.delta`, `_strip.scss`).
- Le bleu et le rouge restent dans le jeu (voir « Jeu »). Aucune page de l’index ni de course n’en
  porte : le bloc du jeu de l’accueil est le petit dossard mystère, sans cases (`HomeView.astro`,
  `.home-game-bib`).
- `@media (forced-colors: active)` rend des contours réels : dossards et champ du jeu
  (`_base.scss`), lignes de résultat de l’accueil (`_home.scss`), champs de recherche et option
  active (`_search.scss`), page courante de la pagination (`_ranking.scss`), cases et bandes du jeu
  (`_bib.scss`, `_cells.scss`, `_mystery.scss`, `_game.scss`, `_stats.scss`).
- `<meta name="theme-color" content="#fdfcf8">` : la barre du navigateur prend le Tyvek de la barre
  de navigation (`Base.astro`).

## Typographie

Deux faces, auto-hébergées par @fontsource (`app.scss`), les deux fichiers du premier écran
préchargés (`Base.astro`). Aucune autre face.

- **Archivo Variable** (`@fontsource-variable/archivo/wdth.css`, axe de largeur) : `--font-bib`.
  - Largeur `--stretch-numeral` (62 %) et graisse 900, les numéros : la marque (`.brand-word`,
    `_header.scss`), le chiffre d’une plaque (`.plate-figure`, `_plate.scss`), le numéro de la tête
    de feuille (`.sheet-numeral-figure`, `_sheet.scss`), la place d’une feuille d’arrivée
    (`.fs-numeral`), le numéro du dossard du vainqueur et du dossard coureur (`.bib-number`), le
    rang d’une bande (`.strip-rank`, `_strip.scss`), la place dans les résultats d’un coureur
    (`.result-rank`), le jour d’une course du calendrier (`.cal-date-start`), le score du jeu.
  - Largeur `--stretch-band` (75 %) et graisse 800, en capitales espacées (0,02 à 0,1 em) : la
    navigation (`_header.scss`), les titres (`.page-title`, `.section-title`, `_page.scss` ;
    `.sheet-title`, `_sheet.scss`), la bande de la tête de feuille (`.sheet-band`), les en-têtes de
    colonnes, l’équipe sous un nom (`.fs-team`, `.strip-team`), la barre d’étapes, les bandes
    d’encre (`.bib-band`, `.bib-foot`, `.cal-band`), le nom du vainqueur épinglé
    (`.sheet-winner-name`) et, sur le même modèle, le nom du dossard coureur (`.rider-name`,
    décision F8, `_rider.scss`), le nom d’une course WorldTour ou ProSeries dans le calendrier
    (décision F2, `_calendar.scss:225-235`), l’évolution (`.delta`), le mot au-dessus d’une plaque
    (`.plate-band`).
  - Les chiffres de l’index sont en Archivo bande 800, chiffres tabulaires (index D7) : l’index
    d’une bande, la ligne imprimée du dossard coureur, le tableau des saisons, la méthode,
    `.delta`. Exception de fait, sur la feuille d’arrivée : la colonne « Index après » (`.fs-after`),
    l’écart et le temps du vainqueur n’ont pas de famille propre et s’impriment dans la police de
    texte, en chiffres tabulaires (`.finish-sheet`, `_sheet.scss`).
- **Atkinson Hyperlegible Next Variable** : `--font-text`, tout le reste (phrases, libellés, noms
  de coureurs sur une feuille, dans une liste et dans le calendrier, valeurs des cases du jeu). Son
  zéro barré est gardé : c’est le trait de lisibilité pour lequel la face a été choisie (refusé à
  nouveau en D1, « Declined »).
- Sur une feuille d’arrivée seulement, le nom s’imprime « NOM Prénom » (le nom de famille en
  capitales, `.fs-family`, la convention du chronométreur) ; partout ailleurs « Prénom Nom ».
- Échelle : `--fs-2xs` 12 px à `--fs-xl` `clamp(1.75rem, 1.25rem + 2.5vw, 2.5rem)` ; les plaques
  `--fs-plate-sm` 13 px et `--fs-plate-md` 20 px ; le numéro de tête de feuille
  `clamp(3.5rem, 2.75rem + 3vw, 5.5rem)`, plus petit à 3, 4 ou 5 chiffres (`[data-digits]`) ; le
  jeu garde `--fs-bib-number`, `--fs-mystery`, `--fs-mystery-hero`, `--fs-score`.
- Chiffres tabulaires (`font-variant-numeric: tabular-nums`) partout où des valeurs s’alignent :
  plaques, feuilles d’arrivée, tableaux, bandes.
- Espaces : une unité garde une espace insécable U+00A0 (« 1,76 m », « 66 kg » : `&#160;` dans
  `RiderView.astro`, index E7), parce qu’Archivo dessine U+202F avec une largeur nulle. Le
  séparateur de milliers français d’`Intl` (`formatIndex`, `src/i18n/format.ts`) est U+202F : en
  Archivo un nombre de quatre chiffres s’imprime donc sans espace visible, alors que le même nombre
  en Atkinson garde son espace fine (« 4 020 coureurs »).
- Écarts et temps (`formatGap`, `formatRaceTime`, `src/i18n/format.ts`) : « +32″ », « +1′31″ »,
  « 3h58′08″ », avec les primes U+2032 et U+2033.

## Surfaces

- **La route** (`--tarmac`) : le sol de toutes les pages. Titres, lignes calculées, texte courant,
  tableaux de la méthode et du dossard coureur s’y impriment directement.
- **La barre de navigation** : le sol monté d’une marche, une barre de Tyvek avec un filet de 1 px
  `--tarmac-rule` en bas (`.site-header`, `_header.scss`). Le pied de page est sur `--tyvek-shade`
  avec le même filet en haut (`_footer.scss`).
- **La feuille** (`.sheet`, `_sheet.scss:25-40`) : Tyvek, bord `--object-edge`, rayon `--r-sheet`
  (6 px), ombre dure. Une page de course est une feuille : tête, vainqueur, ordre d’arrivée,
  abandons, tampon de provenance. La liste des courses, les mois du calendrier (une feuille par
  mois, décision E4), la saison ouverte d’un coureur, les feuilles de la méthode et d’À propos sont
  aussi des feuilles.
- **La tête de feuille** (`.sheet-head`) : à gauche la colonne d’encre du numéro (`.sheet-numeral`) :
  le mot en type de bande (« Étape », « Prologue », « Édition », « Saison ») au-dessus du chiffre ;
  à droite, sur le Tyvek, la bande, le titre, la ligne imprimée, les plaques.
- **Les plaques** (`.plate`, voir « Plaques »), petites, rigides, en Tyvek.
- **Les bandes de Tyvek** (`.strip`, `_strip.scss`) : une par coureur dans une liste des engagés.
  Rayon `--r-strip` (4 px), ombre dure, hauteur minimale 56 px ; la colonne d’encre du rang.
- **Les dossards** (`.bib`, `_bib.scss`) : rayon `--r-bib` (6 px), ombre dure, bande d’encre en haut
  et pied d’encre avec l’équipe. Le jeu (essais, coureur mystère), le dossard coureur, le dossard du
  vainqueur d’une page de course, le petit dossard mystère de l’accueil.
- **Les bandes d’encre** : le haut et le pied d’un dossard, le titre d’un groupe de la liste des
  courses (collant sous l’en-tête), la bande d’un mois du calendrier (collante, `_calendar.scss:391-416`),
  le titre d’une section d’À propos, le résumé d’une saison ouverte.
- **Les filets** : entre les valeurs d’une ligne imprimée, entre les lignes d’une feuille
  (`--tarmac-rule`, 1 px), sous l’en-tête d’un tableau (`--ink`, 2 px). Jamais une boîte autour de
  chaque valeur. Une bande imprimée qui passe à la ligne ne commence jamais par un filet : chaque
  partie porte son filet à gauche et la bande rogne son bord gauche (`.sheet-band`,
  `_sheet.scss:137-161` ; la ligne des 2e et 3e de la page d’une course, `_series.scss`).
- **Le communiqué** (`.communique`, `Communique.astro`) : une petite feuille au filet pointillé
  `--tarmac-line`, le titre « Communiqué » en type de bande, une phrase factuelle.
  Une étape sans classement individuel (contre-la-montre par équipes, annulée, non publiée) ; la
  page 404 et la 500 en reprennent la forme (`NotFoundView.astro`).

## Espacement, rayons, mise en page

- Pas de 4 px : `--sp-1` 4 à `--sp-7` 48.
- Rayons : `--r-cell` 2 px (une plaque, un bloc de correspondance du jeu, la place d’une feuille ;
  jamais une pastille), `--r-strip` 4 px (une bande), `--r-bib` 6 px, `--r-sheet` 6 px (une
  feuille), `--r-control` 8 px (un champ, un bouton, un lien de navigation).
- Gouttières `max(16px, env(safe-area-inset-*))`. Contenu max `--content-max` 1040 px pour tout le
  site (`.race-page`, `_sheet.scss` ; `.index-page`, `_page.scss`). En-tête collant de `--header-h`
  56 px, 64 px à partir de 1024 px (`_tokens.scss:121-126`). Barre d’étapes `--stage-bar-h` 52 px.
  Ligne de feuille d’au moins `--sheet-row-min` 44 px.
- Plaques : `--plate-sm-h` 22 px, `--plate-md-h` 32 px (`--plate-md-min` 2,25 rem de large).
- Une liste des engagés garde une mesure de 48rem (`.start-list`, `.ranking-list`) ; le texte
  courant 62 à 65 caractères (`.page-lede`, `.index-lede`, `.method-text`, `.communique`).
- Les ancres tombent sous l’en-tête collant : `scroll-padding-top` de la racine (`_base.scss`), plus
  un `scroll-margin-top` sur une ligne de feuille, un mois et le filet « Aujourd’hui ».

### Par largeur

| Largeur | Ce qui change | Fichier |
|---|---|---|
| 390 px (référence) | une colonne ; la barre d’étapes est fixée en bas de l’écran, le pied de page lui laisse sa hauteur | `_sheet.scss:18-23`, `938-947` |
| moins de 360 px | la colonne « Dos. » d’une feuille d’arrivée disparaît ; la marque passe à 1,5rem ; la nation d’une bande disparaît | `_sheet.scss:793-805`, `_header.scss:270-278`, `_strip.scss` |
| moins de 375 px | trois plaques d’années dans la tête d’une édition | `_sheet.scss:1382-1386` |
| moins de 380 px | la pagination n’imprime que la page courante entre la première et la dernière | `_ranking.scss`, `Pagination.astro` |
| moins de 400 px | la colonne du numéro de la tête de feuille se resserre à 4,5rem, son chiffre réduit, le titre en `clamp()` ; sur `/jeu/`, l’icône de recherche de l’en-tête laisse la place à Aide et Stats (D6) | `_sheet.scss:756-791`, `_header.scss:280-287` |
| moins de 480 px | le nom d’une feuille d’arrivée devient « NOM P. », l’équipe passe sur deux lignes au plus (E2, F3) ; quatre plaques d’années (E6) ; un événement de championnat s’écrit par sa plaque (« CLM ») dans la barre d’étapes | `_sheet.scss:715-754`, `1376-1380`, `996-1004` |
| moins de 640 px | les cellules d’une feuille d’arrivée se resserrent, le code de nation quitte la ligne (il reste dit aux lecteurs d’écran) | `_sheet.scss:685-708` |
| moins de 720 px | le résumé « Hausse / Baisse » tient en deux lignes réglées, son titre caché ; la date et la plus forte hausse du tableau des étapes passent sous le vainqueur ; les groupes de la liste des courses sont une bande de liens qui défile de côté | `_sheet.scss:334-466`, `1334-1345`, `_races.scss` |
| à partir de 720 px | le dossard du vainqueur et son résumé côte à côte ; filets entre les valeurs de la ligne imprimée ; « En course » et « Prochaine course » côte à côte ; les honneurs de la page d’une course côte à côte | `_sheet.scss:193-204`, `889-910`, `_calendar.scss`, `_series.scss` |
| à partir de 768 px | la colonne « Vainqueur » du calendrier, titrée une fois sous la bande du mois (E4) ; panneaux du jeu à droite ; graphique de 260 px | `_calendar.scss`, `_panel.scss`, `_rider.scss` |
| à partir de 1024 px | voir ci-dessous | |
| à partir de 1200 px | la table des matières de la méthode devient un rail à droite, collant si la fenêtre fait au moins 640 px de haut | `_method.scss` |

À partir de 1024 px (index D5 : chaque page finit sur un seul bord droit, celui de la colonne) :
- En-tête : une seule rangée de 64 px, la marque, les quatre sections, le champ de recherche
  (13,5rem), la langue derrière un filet vertical ; Aide et Stats écrits en toutes lettres sur
  `/jeu/` (`_header.scss:289-373`).
- Barre d’étapes : collante sous l’en-tête, sur toute la largeur, sa rangée intérieure alignée sur
  la feuille ; la grille d’étapes descend sous elle (`_sheet.scss:1105-1137`).
- Feuille d’arrivée : la colonne « Index après », et l’évolution titrée « Variation » (E5,
  `_sheet.scss:561-589`).
- Édition d’un championnat : les vainqueurs de chaque épreuve à côté du dossard épinglé
  (`.edition-winners`, `_sheet.scss:1388-1394`) ; le tableau des étapes taillé à son contenu (F6).
- Calendrier : la colonne du nom plafonnée à 32rem pour que le vainqueur reste à côté (F2) ; les
  mois sur une seule rangée de cellules égales (`_calendar.scss:566-600`).
- Jeu : le dossard mystère collant à gauche (400 px), le tableau à droite (560 px) (`_game.scss`).
- Accueil : le bloc du jeu, « Cette semaine » et la méthode dans la colonne de gauche, le top 10 à
  droite (D4, `_home.scss`) ; la recherche de l’accueil n’existe qu’à partir de 1024 px (F4).
- Classement et recherche : deux colonnes, la liste et un rail de 16rem (recherche, « Aller au
  rang », ligne calculée et note), collant si la fenêtre fait au moins 600 px de haut
  (`_search.scss`, « The rail »). Sous 1024 px, la recherche propre du classement s’efface devant
  celle de l’en-tête (F4, `_ranking.scss`).
- Page coureur : le dossard et son aparté côte à côte, le graphique à côté du tableau des saisons,
  les voisins à côté des coéquipiers (`_rider.scss`).

## Navigation

### La barre (`src/components/shell/Header.astro`, `assets/scss/components/_header.scss`)

- À gauche, la marque : le logo en plaque de dossard (`src/components/brand/Logo.astro` : Tyvek,
  bande d’encre en haut, un « U » frappé comme un numéro, en SVG, `aria-hidden`) et le mot UCICLE en
  Archivo 62/900. Un seul lien vers l’accueil, nommé « Ucicle, accueil » (`aria-label`).
- Les sections, dans cet ordre : Courses, Calendrier, Classement, Jeu (`SECTIONS`,
  `src/app/nav.ts` ; Équipes est déclarée et cachée). La section courante porte `aria-current`
  (`"page"` sur la page de la section, `"true"` dans une de ses sous-pages : un coureur et la
  méthode relèvent du Classement ; une course, une édition, une étape relèvent de Courses).
- Puis Aide et Stats sur `/jeu/` seulement (ils ouvrent les panneaux du jeu par le fragment
  `#help`, `#stats`), la recherche, la langue (« EN » / « FR », plus discrète).
- À partir de 1024 px : tout sur une rangée de 64 px, collante ; la recherche est un champ en ligne
  (formulaire GET vers `/recherche/`).
- Sous 1024 px : la marque, (Aide, Stats), un lien de recherche (icône) et le bouton « Menu »
  (mot et icône, 44 px). Le menu est un `<dialog>` modal qui descend du haut : la marque et
  « Fermer », le champ de recherche, les quatre sections en grandes lignes réglées (la courante sur
  le jaune), puis Aide et Stats sur le jeu, À propos et l’autre langue. Piège du focus et Échap
  natifs ; l’ouverture pousse une entrée d’historique, si bien que le bouton retour du téléphone
  ferme la feuille au lieu de quitter la page ; un clic sur le fond la ferme ; Aide et Stats
  attendent que l’entrée soit retirée pour poser leur fragment (`Header.astro:122-164`). Le bouton
  est rendu `hidden` et le script le montre : sans JavaScript, aucun contrôle mort, et le pied de
  page liste les sections.

### Le pied de page (`src/components/shell/Footer.astro`, `_footer.scss`)

Les quatre sections en type de bande (la seule navigation sans JavaScript sous 1024 px), puis le
crédit des données, À propos et l’autre langue.

### Le fil d’Ariane (`.breadcrumb`, `_page.scss:42-69`)

Courses / Course / Année / Étape n sur les pages de course ; Accueil / Courses sur la liste des
courses. Chaque élément porte sa barre oblique devant lui, dans l’élément (un retour à la ligne
emporte « / Étape 10 » d’un bloc) ; l’élément qui ouvre une ligne a sa barre hors du bord gauche de
la liste, que le `clip-path` cache : une barre ne commence jamais une ligne. Le dernier élément est
un `<span aria-current="page">`. Le calendrier n’a pas de fil visible (il est dans son JSON-LD).

### La barre d’étapes (`src/components/race/StageBar.astro`, `_sheet.scss:938-1149`)

- « ‹ Étape 9 | 10 | Étape 11 › », 52 px, des mots et pas seulement des chevrons ; fixée en bas
  sur un téléphone (à portée du pouce), collante sous l’en-tête à partir de 1024 px. Un nom trop
  long finit en points de suspension dans sa colonne ; sous 480 px un événement de championnat
  s’écrit par sa plaque (« CLM »), son nom entier restant dans le texte lu.
- Au centre, sur une étape, la plaque courante (jaune) et l’icône de grille ; sur l’édition, l’icône
  et le mot « Étapes » / « Épreuves » (E3). Il ouvre la grille d’étapes, un `popover` natif : chaque
  étape en plaque md (la courante en jaune, une étape en communiqué au bord pointillé), puis les
  liens vers l’édition et le classement général. Échap la ferme.
- Après la dernière étape, « Suivant » mène au classement général de l’édition
  (`#classement-general`).
- Les flèches ← → du clavier parcourent les étapes, sauf dans un champ ou une feuille ouverte, ou
  avec une touche de modification (`StageBar.astro:103-115`) ; un rappel l’écrit au pied de la
  feuille pour un pointeur fin seulement (`.sheet-keys`).

### Les liens entre feuilles

- Un nom de vainqueur imprimé comme résultat d’une course ou d’une étape ouvre la feuille de ce
  résultat à sa ligne (E1) : tableau des étapes d’une édition, podiums d’un championnat, liste des
  courses, page d’une course, calendrier, accueil. Le chemin est `stagePath(...)` ou
  `editionPath(...)` plus `sheetRowAnchor(slug)` (`src/app/nav.ts`), calculé par `resultPath`
  (`src/views/races/sheet.ts`). Sur la feuille, le nom mène à la page du coureur. Les noms des
  classements et des voisins mènent à la page du coureur.
- Sur la page d’un coureur, chaque ligne de résultat mène à sa feuille, sa ligne marquée : le nom
  de la course, ou dans une course par étapes la plaque de l’étape (`ResultItem.astro`). Le titre
  d’une course par étapes mène à l’édition (`ResultRace.astro`).
- Une année mène à son édition, une étape à sa feuille. Une classe ne mène nulle part (pas de page
  de classe).

### Transitions entre pages (`assets/scss/components/_transitions.scss`, `src/layouts/Base.astro:88-104`)

View Transitions entre documents (`@view-transition { navigation: auto }`), sans routeur client.
L’en-tête (`site-header`) et la barre d’étapes (`stage-bar`) ne bougent pas ; la feuille (`sheet`)
glisse de 24 px dans le sens du déplacement et apparaît en fondu, 240 ms en entrée
(`--dur-sheet`, `--ease-out`), 180 ms en sortie (`--dur-exit`, `--ease-in`) ; le reste se fond. Le
sens vient du lien : un lien `data-vt-dir="prev|next"` (barre d’étapes, flèches du clavier, une
plaque d’étape, d’année ou de saison, l’année de la liste des courses) le confie à
`sessionStorage` au clic, et la page suivante l’ajoute comme type de transition dans `pagereveal`.
La boîte de la feuille ne se déforme jamais d’une page à l’autre (`::view-transition-group(sheet)`
sans animation). Mouvement réduit : aucun groupe ne bouge, seul un fondu de 120 ms reste.

## Plaques (`src/components/race/Plate.astro`, `assets/scss/components/_plate.scss`)

- Une plaque : Tyvek, chiffre à l’encre en Archivo 62/900, rayon `--r-cell` (2 px), bord
  `--object-edge`, ombre dure, chiffres tabulaires ; un mot en type de bande peut la surmonter
  (`band`, par exemple « CLM » ou « LIGNE » au-dessus d’une année de titre de championnat).
- Tailles : `sm` (22 px : classe, dossard, année d’une liste, « 10 / 21 », type d’étape) et `md`
  (32 px : étape de la grille et du tableau des étapes, année de la page d’une course, plaque de la
  barre d’étapes, dates de « Cette semaine »). `plate-lg` est défini dans la feuille de style et
  n’est utilisé nulle part : le numéro d’une tête de feuille est la colonne d’encre
  `.sheet-numeral`.
- Posée sur une feuille, une plaque prend `--tyvek-shade` et perd son ombre (`.sheet-plates`,
  `.cal-class`, les classes de l’accueil et des résultats).
- Courante : sur le jaune avec son bord et `aria-current="page"` ; c’est alors un `<span>`, pas un
  lien.
- Lien : vers la page de son chiffre (année vers l’édition, étape vers sa feuille, saison vers le
  calendrier). Au survol, la plaque s’imprime en négatif (encre, texte Tyvek), monte de 1 px avec
  l’ombre levée (`_plate.scss:107-130`). Une plaque md qui est un lien atteint 44 px de cible par
  un `::after` de 6 px au-dessus et au-dessous, sans changer d’allure (`_plate.scss:86-96`).
- Communiqué (`plate-communique`) : bord pointillé `--tarmac-line`, sans fond ni ombre : une étape
  annulée ou par équipes dans la grille, une année sans édition sur la page d’une course, le
  dossard d’un coureur qui a abandonné.
- `label` donne le nom lu (« Étape 10 ») en texte caché quand le chiffre seul dit trop peu.

Chiffres d’une plaque (`plateFigure`, `src/content/races-common.ts`) : le numéro d’étape (« 10 »,
« 1a »), « P » pour un prologue, « CLM » / « LIGNE » (« ITT » / « ROAD ») pour les deux épreuves
d’un championnat, toujours en capitales (F7) ; les années, les saisons, les classes (« 2.UWT »),
les dossards, « 10 / 21 » ; dans le tableau des étapes, « CLM » ou « CLM éq. » (« ITT », « TTT »)
à côté du numéro d’une étape qui n’est pas en ligne (F6).

Une plaque ne s’imprime que si elle dit quelque chose (D3, E6) ; sinon, du texte :
- Page d’une course : la classe sous une année seulement quand elle diffère de la classe actuelle
  de la course, déjà dans la tête ; le nombre d’étapes en chiffres simples (`SeriesView.astro`).
- Liste des courses : pas de plaque de classe dans un groupe défini par sa classe
  (`g.classPlates`) ; l’année du dernier vainqueur est une plaque seulement quand elle est plus
  ancienne que la dernière année de la page (« 2019 » dit que la course s’est arrêtée) ; sinon
  l’année est du texte dans la police de texte, soulignée normalement (E6, `RacesView.astro`).
- Accueil, derniers résultats : la plaque de classe suit le nom de la course sur sa ligne (D3).
- Un code de nation n’est jamais une plaque (texte en type de bande : `.strip-nation`,
  `.fs-nation`, `.cal-nation` ; « plates are for race figures », `RiderStrip.astro`).

## Composants

### Pages de course (`src/components/race/`, styles dans `assets/scss/components/_sheet.scss`)

| Composant | Ce qu’il est | Règles |
|---|---|---|
| `FinishSheet.astro` | la feuille d’arrivée : une ligne par coureur classé | voir ci-dessous |
| `WinnerBib.astro` | le dossard du vainqueur | le seul objet épinglé de la page (`<Pins set="mystery" />`) ; bande (« Vainqueur », « Classement général final », « Champion, course en ligne », F7) ; son vrai numéro de course comme numéro ; son nom en Archivo bande 800 capitales, lien vers sa page ; son temps (« Temps 4h12′08″ ») ; son équipe dans le pied d’encre. Posé une fois au chargement |
| `IndexMoves.astro` | ce que la course a fait à l’index | « Plus forte hausse », « Plus forte baisse » : le nom (lien vers sa ligne), l’évolution, sa place ; sous 720 px deux lignes réglées de 44 px (« Hausse », « Baisse »), le titre lu seulement ; le nom passe à la ligne plutôt que d’être coupé (E2) |
| `Abandons.astro` | qui n’a pas fini | groupés par statut de l’UCI en mots (« Abandon (3) », « Non partant »…), chaque nom lien vers sa page, son dossard en plaque de communiqué, l’élément ancré comme une ligne de feuille |
| `Communique.astro` | une étape sans classement individuel | `ttt`, `cancelled`, `missing` : une phrase, aucune cause inventée ; la page est `noindex,follow` |
| `Provenance.astro` | le tampon au pied de chaque feuille | « Données UCI DataRide, collecte du … » et « Index Ucicle v1 au … », parties séparées par des filets à partir de 720 px (le calendrier ajoute le relevé uci.org) |
| `StageBar.astro` | la barre d’étapes | voir « Navigation » |
| `Plate.astro` | la plaque | voir « Plaques » |

**La feuille d’arrivée** (`FinishSheet.astro`, `_sheet.scss:506-805`) :
- Colonnes : Pl. | Dos. | Coureur | Écart | Index, avec leurs abréviations dans `<abbr>` (« Place »,
  « Dossard »). La colonne « Dos. » n’existe que si un dossard est publié et disparaît sous 360 px ;
  la colonne de l’index n’existe que si une évolution existe (`deltas`).
- Pl. : la colonne d’encre (`.fs-numeral`) pour les places 1 à 3 ; le vainqueur sur le jaune ; à
  partir de la 4e, le même chiffre à l’encre sur le Tyvek, sans bloc (D2).
- Dos. : une plaque sm.
- Coureur : « NOM Prénom » (le lien), le code de nation, et l’équipe dessous en type de bande
  (`--ink-2`). Le lien du nom couvre toute la ligne (`::after`). Sous 480 px, le nom s’imprime
  « NOM P. » (« J.-W. » pour Jan-Willem, `FinishSheet.astro:43-46`), jamais coupé, et le nom
  entier reste le nom accessible du lien (E2) ; l’équipe passe en 600, `--fs-2xs`, sur deux lignes
  au plus (F3). Chaque ligne tient sur deux lignes.
- Écart : la cellule du vainqueur reste vide, avec « vainqueur » caché pour les lecteurs d’écran
  (son temps est sur le dossard épinglé, D1), sauf un résultat publié sans temps (des points, une
  marque brute), imprimé tel quel. Ensuite « +32″ », « +1′31″ » ; « m.t. » (`<abbr title="même
  temps">`) pour le même temps que le coureur précédent ou que le vainqueur ; « temps non publié »
  quand la donnée manque.
- Le même temps dépend de `timeTrial` (`FinishSheet.astro:28-33`, `48-61`) : sur une course en
  ligne, un écart est compté à la seconde (arrondi : un écart sous la seconde, ou dans la même
  seconde que le coureur devant, est « m.t. ») ; dans un contre-la-montre (`timeTrial`, passé par la
  feuille d’une étape ou d’une course d’un jour de type ITT), seule une égalité exacte est « m.t. », et un
  écart sous la seconde s’imprime au dixième (« +0,4″ », `formatTrialGap`, `src/i18n/format.ts`). Le
  podium d’une épreuve de championnat suit la même règle (`gapText`, `EditionView.astro`).
- Index : l’évolution (`Delta`, une décimale). À partir de 1024 px, la colonne est titrée
  « Variation » et une colonne « Index après » la suit (l’index du coureur après ce résultat,
  `formatIndex`, `--ink-2`) ; en dessous, la colonne garde le titre « Index » (E5).
- Chaque ligne a pour `id` le slug du coureur (`#tadej-pogacar`) ; la ligne atteinte par son ancre
  prend le fond `--tyvek-shade` et un filet d’encre de 4 px à gauche (`_sheet.scss:677-683`), et
  s’arrête sous l’en-tête collant (`scroll-margin-top`).
- Survol (pointeur fin) : la ligne prend `--tyvek-shade`, le nom se souligne.
- Légende cachée (`caption`, « Ordre d’arrivée, Tour de France 2026, Étape 10 ») ; le titre de section visible est
  « Ordre d’arrivée » (F1) ; une note dit ce que mesure la colonne de l’index.

### Coquille

| Composant | Règles |
|---|---|
| `Header.astro`, `Footer.astro` | voir « Navigation » |
| `src/layouts/Base.astro` | les balises de tête (titre, description, canonique, hreflang, Open Graph, JSON-LD) rendues dans le HTML ; un 404 et un 500 n’ont pas de canonique ; le lien d’évitement ; l’en-tête et le pied ; le script du sens des transitions ; l’image d’aperçu du jeu pour le jeu, l’accueil et À propos, celle de l’index partout ailleurs (`GAME_PAGES`, `Base.astro:40-42`, index D4) |

### Index

| Composant | Fichier | Règles |
|---|---|---|
| Liste des engagés | `src/components/index/StartList.astro`, `_strip.scss` | une bande par coureur : colonne d’encre du rang (Archivo 62/900), nom (lien, toute la bande est la cible), équipe dessous en type de bande (sous 480 px plus légère et sur deux lignes au plus, jamais coupée par des points de suspension), code de nation en texte, index ; colonne d’évolution du rang en option (`moves`) ; le coureur de la page est marqué et n’est pas un lien (`highlight`) ; ancre `rang-<n>` / `rank-<n>` sur les pages du classement. Top 10 de l’accueil, classement, voisins |
| Évolution | `src/components/index/Delta.astro`, `.delta` dans `_strip.scss` | flèche (▲ ▼, = si rien n’a bougé), chiffre signé, phrase pour les lecteurs d’écran ; `kind="rank"` en places, `kind="index"` à une décimale ; jamais rouge ni vert |
| Recherche de coureur | `src/components/search/RiderSearch.astro`, `rider-search.ts`, `_search.scss` | formulaire GET vers la page de recherche, qui marche sans JavaScript ; avec le script, combobox WAI-ARIA dès 2 lettres (`/api/recherche`) ; aucun résultat : une phrase sous le champ, jamais dans la liste |
| Aller au rang | `src/components/search/RankJump.astro`, `_search.scss` | un numéro dans un formulaire GET (302 vers la bande) ; avec le script, saut direct et focus sur le lien ; le champ affiche sa plage (« 1 à 4 020 », index E6) ; la bande atteinte est marquée (`.strip:target`, `_ranking.scss`) |
| Pagination | `src/views/ranking/Pagination.astro`, `_ranking.scss` | liens simples ; la page courante sur le jaune ; deux séquences imprimées, une seule visible selon la largeur |
| Dossard coureur | `src/views/rider/RiderView.astro`, `_rider.scss` (« The bib ») | quatre épingles ; bande « Index Ucicle, date » (la date de sa dernière course s’il est absent depuis plus de `active_days`, index E3) ; le rang comme numéro, ou le mot de statut (« Provisoire », « Inactif ») dans la colonne du numéro, jamais un faux rang ; le nom en Archivo bande 800 capitales (F8), la ligne factuelle en Atkinson ; ligne imprimée Index, Dernière course, Meilleur index, Nation, filets entre les valeurs (`subgrid`) ; pied d’encre avec l’équipe |
| Historique | `src/views/rider/HistoryChart.astro`, `_rider.scss` (« History ») | un trait d’encre sur une feuille ; ligne en escalier (index D2) ; règles pointillées sur des valeurs rondes ; le rodage 2019 en trait plus fin `--ink-2` ; le meilleur index marqué ; le tableau des saisons (`.season-table`) en alternative accessible |
| Résultats | `src/views/rider/ResultRace.astro`, `ResultItem.astro`, `rows.ts`, `_rider.scss` (« Results ») | par saison (`<details>`, la plus récente ouverte, les fermées en lignes réglées, index D8) ; une course par étapes forme un groupe (index E1) : son titre (lien vers l’édition), sa classe en plaque, ses dates, puis ses lignes nommées par la plaque de l’étape (lien vers la feuille) ; une ligne comptée est un `<details>` (date, course et classe, place, évolution) qui ouvre la ligne de calcul ; la place s’imprime comme sur la feuille, un numéro dans la colonne d’encre, une victoire sur le jaune, puis le nombre de classés en mots ; une ligne non comptée dit son statut |
| Feuille de méthode | `src/views/method/MethodView.astro`, `_method.scss` | une vraie course sur Tyvek, sa bande d’encre, ses trois premiers et le calcul refait ; la formule composée en texte ; les courses comptées saison par saison en `<details>` ; une classe UCI en plaque |
| Titres | `_page.scss` | `.page-title` et `.section-title` en Archivo 75/800 capitales ; `.index-lede` dans la police de texte |

### Jeu (`src/components/`, styles dans `assets/scss/components/`)

Le jeu suit les tokens clairs : le sol est la route claire, les dossards sont en Tyvek, les cases
à venir sont des contours pointillés `--tarmac-line`.

| Composant | Ce qu’il est | Règles |
|---|---|---|
| `GuessBib` (`_bib.scss`) | un dossard d’essai | numéro 1 à 5 en colonne à gauche ; nom ; ligne imprimée de 4 valeurs ; pied d’encre avec l’équipe, précédé d’une tuile bleue cochée si même équipe ; dossard 5 : colonne rouge, « 5 » en Tyvek |
| `Cell` (`_cells.scss`) | une valeur imprimée | filets fins entre les valeurs, sans boîte ; flèche vers la valeur du mystère ; une correspondance est un bloc bleu de 2 px de rayon, coche, texte blanc |
| `Pin` (`Pin.tsx`, export `Pins`) | les épingles de sûreté | angles et décalages fixes propres à chaque dossard (`SETS`, variables CSS) ; claires sur une colonne rouge ou une bande bleue |
| `MysteryBib` (`_mystery.scss`) | le dossard mystère | bande « Étape N, date » ; « ? » ; indice ; faits prouvés (`KnownStrip`) ; bande d’équipe bleue une fois l’équipe prouvée ; au retournement, colonne de score (bleue « 3/5 », rouge « X/5 ») |
| `FactsBand` (`_facts-band.scss`) | bandeau des faits sous l’en-tête (sous 1024 px) | visible seulement quand les faits du dossard mystère sont hors de vue ; opacité seule ; jamais bleu |
| `RiderCombobox` (`_combobox.scss`) | la saisie du coureur | combobox WAI-ARIA ; champ en Tyvek |
| `ShareButton`, `Countdown` | la fin d’étape | Partager sur toute la largeur du dossard ; compte à rebours en chiffres Archivo |
| `Panel` (`_panel.scss`) | Aide et Stats | feuille du bas sur téléphone, panneau à droite dès 768 px ; focus piégé, Échap, retour arrière |

Le jeu est une île React rendue côté client (`src/app/GameIsland.tsx`, `GamePage.tsx`, montée par
`src/views/game/GameView.astro`).

## Pages

- **Feuille d’étape** (`src/views/stage/StageView.astro`) : fil d’Ariane ; la feuille : tête
  (colonne d’encre « Étape » et le numéro, ou « Prologue » et « P » ; bande « Feuille d’arrivée |
  14/07/2026 » ; H1 dont la première ligne est la course et son année à la taille d’affichage
  « TOUR DE FRANCE 2026 » et la seconde l’étape en petite bande, F1, `_sheet.scss:122-135` ; ligne
  imprimée : type, partants, classés ; plaques : classe, « 10 / 21 ») ; le dossard du vainqueur
  épinglé et le résumé « Plus forte hausse / Plus forte baisse » ; un communiqué le cas échéant ;
  « Ordre d’arrivée » et la feuille ; les abandons ; le tampon de provenance. Puis la barre
  d’étapes. Une étape sans feuille individuelle est `noindex`. La seule course d’une édition d’un
  jour n’a pas de page d’étape : son URL répond 301 vers l’édition.
- **Édition** (`src/views/edition/EditionView.astro`) : tête avec « Édition » et l’année dans la
  colonne d’encre ; le H1 visible est le nom de la course, l’année y est cachée pour les lecteurs
  d’écran (E3) ; dates, pays, nombre d’étapes ; plaque de classe ; les années voisines en plaques
  (l’année courante sur le jaune). Les honneurs : le dossard du vainqueur du classement général
  épinglé et le podium 1 à 3 (le premier sur le jaune, chaque nom vers sa ligne du classement
  général). Le tableau des étapes : plaque md de l’étape (lien), plaque de type si l’étape n’est
  pas en ligne (F6), date, vainqueur (vers sa ligne, E1), plus forte hausse de l’index ; colonnes
  taillées à leur contenu à partir de 1024 px. Le classement général final en feuille d’arrivée
  (`#classement-general`), ou une phrase quand l’UCI ne le publie pas. Une course d’un jour est la
  feuille elle-même, avec la bande « Feuille d’arrivée ». Un championnat à plusieurs épreuves
  épingle le vainqueur de la course en ligne (« Champion, course en ligne », ou du
  contre-la-montre s’il est seul publié, F7) et imprime sous chaque épreuve son podium avec ses
  écarts et un lien vers la feuille complète (D7).
- **Page d’une course** (`src/views/series/SeriesView.astro`, `_series.scss`) : une feuille. La
  tête est la carte d’identité (genre, nom en H1, pays, classe actuelle en plaque, éditions depuis
  2019, autres noms UCI). Puis, sous des bandes d’encre, le tenant du titre et le plus titré depuis
  2019 (une seule bande et le nom une fois quand c’est le même coureur, F5). Puis « Vainqueurs
  depuis 2019 » : une ligne par année, la plus récente en haut, l’année en plaque md vers
  l’édition, le nom officiel de l’édition dessous, vainqueur, 2e, 3e (sous le vainqueur sous
  720 px), nombre d’étapes ; un championnat : En ligne | Contre-la-montre. Une année absente reste
  une ligne (plaque de communiqué). Pas d’épingle sur cette page.
- **Liste des courses** (`src/views/races/RacesView.astro`, `_races.scss`) : H1 et une ligne
  calculée, le lien vers le calendrier ; l’index des groupes (une bande qui défile de côté sur un
  téléphone, D4, une grille réglée à partir de 720 px) ; un tableau par groupe, dans l’ordre où un
  amateur cherche (Grands Tours, courses par étapes WorldTour, classiques WorldTour, autres classes,
  championnats) : la course, l’année de son dernier vainqueur, ce vainqueur. Le titre de chaque
  groupe est une bande d’encre collante ; les longs groupes sont fermés dans un `<details>` et une
  ancre les ouvre.
- **Calendrier** (`src/views/calendar/CalendarView.astro`, `RaceStrip.astro`, `_calendar.scss`) :
  `/calendrier/` répond 302 vers la saison UCI en cours. Une feuille qui n’est que sa tête :
  « Saison » et l’année dans la colonne d’encre, H1 « Calendrier » (la saison cachée dedans, E3),
  dates réelles et comptes (« N courues », « N en course », « N à venir », annulées), le sélecteur de
  saison (`SeasonPicker.astro`, `_season-picker.scss`) : un select, en plus joli. Un champ
  « SAISON 2026 ⌄ » ; un clic ouvre sous lui la liste des saisons, de la plus récente à la plus
  ancienne, la courante en jaune ; chaque saison est un lien (sans script, la page marche). Pendant la saison, « En course » (ou « Dernière course ») et « Prochaine
  course ». Le filtre de classe (formulaire GET, ses pages sont `noindex`) et l’index des mois. Puis
  chaque mois : sa bande d’encre collante avec le compte, et une feuille de Tyvek de lignes réglées
  (une ombre pour le mois, un filet entre les lignes, E4) : la plaque de dates (`--tyvek-shade`, le
  jour de fin dessous, « au 25 » ; sur le jaune pendant la course), le nom (lien vers l’édition dès
  qu’elle a commencé), la classe en plaque et le pays, puis le vainqueur (lien vers sa ligne, E1),
  « En course » ou « Annulée ». Une course WorldTour ou ProSeries s’imprime en type de bande à
  `--fs-md` (F2). La colonne « Vainqueur » est titrée une fois sous la bande à partir de 768 px ;
  un mois sans résultat ni course en cours perd ce titre et la colonne (r4-1) ; une course à venir
  laisse sa cellule vide. Le filet « Aujourd’hui, 2 décembre » coupe le mois en cours ; un lien
  « Aujourd’hui » de l’index des mois y mène (la page ne s’y place pas d’elle-même). Au pied, la
  provenance des deux sources.
- **Accueil** (`src/views/home/HomeView.astro`, `WeekRace.astro`, `_home.scss`) : le H1 et sa ligne
  calculée ; l’étape du jour en petit dossard mystère avec « Jouer » (sur le jaune) ; « Cette
  semaine » : les courses de la semaine en bandes de Tyvek (plaque de dates, nom, statut et pays,
  plaque de classe, vainqueur vers sa ligne de feuille), puis la prochaine course, ou hors saison
  les dernières courses ; le top 10 en liste des engagés ; la méthode en une phrase, et la
  recherche à partir de 1024 px ; les derniers résultats comptés, chaque nom de course vers sa
  feuille, la classe en plaque sur la ligne du nom (D3). Rien du coureur mystère du jour.
- **Classement** (`src/views/ranking/RankingView.astro`) : H1, son propre chapeau (D4), une ligne
  calculée ; sous 1024 px une seule ligne de tête et « Aller au rang » compact (F4) ; 50 bandes par
  page entre deux rangées de liens de pages ; à partir de 1024 px, le rail.
- **Page coureur** (`src/views/rider/RiderView.astro`) : son dossard, en grand, sur la route ;
  l’aparté (statut, saison en cours, rang UCI) ; l’historique ; les résultats ; les voisins et les
  coéquipiers ; le profil.
- **Recherche** (`src/views/search/SearchView.astro`) : hors index ; les coureurs en bandes
  (`RiderStrip.astro`) et les courses en bandes (`SeriesStrip.astro`, leur dernière classe en
  plaque), les coureurs d’abord quand le meilleur est dans le top 200 de l’index (E6) ; quand les
  deux listes répondent, la première imprime 5 bandes et replie le reste.
- **Méthode** (`src/views/method/MethodView.astro`) : le texte et les tableaux sur la route, la
  feuille de la formule et une vraie course sur Tyvek, les courses comptées par saison.
- **À propos** (`src/views/about/AboutView.astro`, `_about.scss`) : le H1 sur la route, puis une
  feuille ; chaque section s’ouvre sur une bande d’encre (les données, les pages de course et le
  calendrier, les règles du jeu, signaler une erreur, ce qui reste dans le navigateur) ; table des
  matières en rail à partir de 1024 px.
- **404 et 500** (`src/views/notFound/NotFoundView.astro`, `src/pages/404.astro`,
  `src/pages/500.astro`) : un communiqué (bande « Communiqué », H1, une phrase), puis les issues
  en une ligne réglée. La phrase du 404 suit le chemin : sous `/courses/` elle dit que la course,
  l’édition ou l’étape n’est pas dans les données ; sous `/calendrier/` la saison ; sous
  `/coureurs/` le coureur. Le 404 ajoute la recherche de coureur et les quatre sections ; le 500
  (`kind="serverError"`) ne lit rien en base et propose le jeu et l’accueil.

## Mouvement (`src/motion/tokens.ts`, `--dur-*`, `--ease-*` de `_tokens.scss:89-98`)

- Durées : rapide 140 ms, base 200 ms, panneau 240 ms (sortie 180 ms), retournement et pose 420 ms,
  mouvement réduit 120 ms ; la CSS ajoute `--dur-sheet` 240 ms (la feuille entre deux pages) et
  `--dur-pose` 420 ms. Courbes : sortie `cubic-bezier(0.2, 0.7, 0.2, 1)`, entrée
  `cubic-bezier(0.4, 0, 1, 1)`. Ressort du jeu : 420 / 28 (`SPRING`).
- Toute transition CSS est dans `@media (prefers-reduced-motion: no-preference)` ; tout survol
  dans `@media (hover: hover) and (pointer: fine)`. Rien n’est déclenché par le défilement.

### Site

| Ce qui bouge | Durée | Fichier | Mouvement réduit |
|---|---|---|---|
| La feuille entre deux pages de course : 24 px dans le sens du déplacement et un fondu ; en-tête et barre d’étapes immobiles | 240 ms (sortie 180 ms) | `_transitions.scss`, `Base.astro:88-104` | fondu de 120 ms |
| Le dossard du vainqueur se pose une fois : chute de 12 px, un dépassement | 420 ms, `cubic-bezier(0.34, 1.4, 0.64, 1)` | `_sheet.scss:912-936` | fondu de 120 ms linéaire |
| Le dossard coureur se pose une fois : chute de 12 px, un dépassement de 2 px à 62 % | 420 ms, `--ease-out` | `_rider.scss:165-203` | fondu de 120 ms linéaire |
| Le trait de l’historique se dessine une fois, puis ses points apparaissent | 420 ms après 180 ms ; 140 ms après 560 ms | `_rider.scss:165-203` | aucune animation |
| La feuille du menu descend de 8 px en fondu, son fond s’assombrit | 200 ms | `_header.scss:401-421` | fondu de 120 ms |
| La grille d’étapes monte de 8 px en fondu (descend à partir de 1024 px) | 200 ms | `_sheet.scss:1092-1103`, `1129-1136` | apparition immédiate |
| Une plaque lien s’imprime en négatif et monte de 1 px au survol | 140 ms | `_plate.scss:107-130` | négatif seul |
| Une bande du classement monte de 1 px au survol (ombre levée et nom souligné, même sans mouvement) | 140 ms | `_strip.scss:178-197` | ombre et soulignement seuls |
| Une ligne de feuille, de tableau ou du calendrier prend le fond `--tyvek-shade` au survol (elle ne monte pas) | 140 ms dans le calendrier | `_sheet.scss`, `_calendar.scss` | changement immédiat |
| Fond des liens de navigation, de pagination, des boutons | 140 ms | `_header.scss:401-405`, `_ranking.scss`, `_buttons.scss` | changement immédiat |
| Le libellé de « Jouer » sur l’accueil, remplacé une fois l’étape finie sur cet appareil | 200 ms | `_home.scss:100-111` | fondu de 120 ms |
| Sur un écran tactile, le champ de recherche remonte sous l’en-tête au focus | défilement `smooth` | `rider-search.ts:315` | défilement `auto` |

### Jeu

- Un dossard posé tombe de 12 px avec un seul dépassement (`SPRING`), ses cases se tamponnent à
  80 ms d’écart, ses épingles à 40 ms (`STAGGER`), puis la case suivante s’ouvre en fondu.
- Fin d’étape : le dernier dossard se pose, la page remonte au dossard mystère sur téléphone, il se
  retourne une fois, puis Partager et le compte à rebours apparaissent.
- Survol : un dossard d’essai s’incline de 0,6 degré (`_bib.scss:235-246`) ; le bouton principal
  monte de 1 px sur une arête dure (`_buttons.scss:69-79`).
- Mouvement réduit : `<MotionConfig reducedMotion="user">` (`src/app/GameIsland.tsx:32`) et
  `useReducedMotion()` dans `GamePage.tsx`, `GuessBib.tsx`, `MysteryBib.tsx`, `KnownStrip.tsx`,
  `Panel.tsx` : des fondus, sans déplacement ; le retournement devient un fondu enchaîné.

Interdits : confettis, lueur, parallaxe, boucle, plus d’un dépassement par objet, un retournement
hors du jeu, toute animation de largeur, hauteur, top, left, marge ou padding.

## Motifs permis (contrat « La feuille et les plaques »)

- Un seul jaune, pour ce qui est en cours.
- De grands chiffres d’affichage : le rang, le numéro d’étape, l’année et la saison imprimés comme
  un numéro de dossard, dans la colonne d’encre.
- De petites plaques de Tyvek pour chaque chiffre de course (étape, année, classe, dossard, compte).
- Une bande d’encre en capitales espacées.
- Des filets entre les valeurs d’une ligne imprimée et entre les lignes d’une feuille.
- Des épingles sur un seul objet par page : le dossard du vainqueur sur une étape et une édition
  (`WinnerBib.astro`), le dossard de la page coureur (`RiderView.astro`), et les dossards du jeu
  (`GuessBib.tsx`, `MysteryBib.tsx`). `Pins` n’est importé nulle part ailleurs ; le petit dossard
  de l’accueil n’en porte pas (`.home-game-bib`).
- Une barre d’étapes collante en bas sur un téléphone.

## Cases vides et dossard rouge (jeu)

Les cases à venir sont des contours en pointillé `--tarmac-line` numérotés (`_game.scss`) ; la case
active a un contour plein à l’encre. La cinquième, vide ou active, montre déjà sa colonne rouge et
son « 5 » en Tyvek (`.bib-slot` et `.bib-red`, `_game.scss`).

## Partage (jeu)

`src/game/share.ts` : une ligne en clair (« Ucicle #N, trouvé en 3/5 🚴 », `src/content/common.ts`),
une ligne par essai (âge, taille, poids, pays, équipe) en 🔺 (valeur du mystère plus haute), 🔻
(plus basse), 🟦 (même), ⬛ (différent), puis le lien. 🟦 est la seule tuile bleue : une ligne
gagnante est la seule ligne toute bleue. Jamais le nom du coureur.

## À faire

- Tirer chaque valeur des tokens ; ajouter un nouveau token dans `_tokens.scss` (et dans
  `src/motion/tokens.ts` pour une durée utilisée en JS).
- Garder les styles dans `assets/scss/` : une seule feuille de style pour le site (`app.scss`, liée
  par `Base.astro`), aucun bloc `<style>` dans une vue ou un composant.
- Garder le jaune pour ce qui est en cours, toujours avec son bord ou un texte à l’encre.
- Garder le bleu pour « même » et le rouge pour le 5 et la défaite, dans le jeu.
- Imprimer chaque chiffre de course sur une plaque quand il dit quelque chose, en texte sinon.
- Faire mener chaque nom de vainqueur à sa ligne de feuille (`resultPath`, `sheetRowAnchor`).
- Écrire chaque texte dans `src/content/` en FR et EN.
- Garder les balises de tête dans le HTML rendu (`Base.astro`).
- Imprimer chaque chiffre de l’index en Archivo bande 800, chiffres tabulaires.

## Ne pas faire

- Du jaune pour une évolution, une classe, un écart, un texte ou un grand aplat ; du jaune sans son
  bord sur le sol ou le Tyvek.
- Du bleu, du rouge ou du vert hors du jeu.
- Des épingles sur une bande, une plaque, une ligne, un tableau, un graphique ou une image
  d’aperçu ; plus d’un objet épinglé par page.
- Une information répétée dans la même vue : quand un bloc doit changer de place selon la largeur,
  il est imprimé deux fois et la CSS n’en montre qu’un en `display: none` (ligne calculée et note du
  classement, `.ranking-about`, `_ranking.scss` ; pagination). Un nom une fois : le tenant du titre
  qui est aussi le plus titré n’a qu’une bande (F5). Le temps du vainqueur est sur son dossard, pas
  dans la colonne des écarts (D1).
- Des boîtes autour des valeurs sur Tyvek ; une légende évidente ; un chiffre de joueurs ou un
  pourcentage global.
- Un « · » entre deux valeurs : des filets, ou des mots.
- Un nom coupé par des points de suspension sur une feuille d’arrivée : on abrège le prénom (E2).
- Un filet ou une barre oblique en début de ligne.
- U+202F (espace fine insécable) entre une valeur et son unité dans un texte en Archivo : Archivo
  la dessine avec une largeur nulle. Utiliser U+00A0.
- U+2014 (tiret cadratin), nulle part : ni dans le texte, ni dans le code, ni dans les documents.
- Le nom du coureur du jour dans une URL, un partage, une image d’aperçu, ou sur l’accueil (indexé :
  `HomeView.astro` ne lit que la date de l’étape).
- Une ombre au-delà de l’ombre dure de 1 px (2 px au survol), un dégradé, du verre, une lueur, un
  flou.
- Un bloc `<style>` dans un fichier `.astro` ou un style en ligne par page.

## Images (`public/`)

- `favicon.svg` : la marque de l’en-tête (le dessin de `Logo.astro`, Tyvek, bande d’encre, « U »),
  sur fond transparent. `favicon-32.png` et `favicon-48.png` : la même marque, fond transparent.
  `apple-touch-icon.png` (180 × 180) : la marque sur un fond plein jaune `--accent`. Déclarés dans
  `Base.astro`.
- Les images d’aperçu ont été gardées telles quelles lors du passage au clair : elles sont encore
  sur le bitume sombre de l’ancien site (#2b2e33), sans le logo en plaque. C’est voulu : ne pas les
  « corriger » vers le clair sans décision.
  - `og/ucicle.png` (FR) et `og/ucicle-en.png` (EN), 1200 × 630 : la marque, la promesse, un
    dossard mystère et un tableau en cours. Utilisées par le jeu, l’accueil et À propos.
  - `og/index.png` et `og/index-en.png`, 1200 × 630 (index D4) : la marque, « L’index des coureurs
    cyclistes », le périmètre (« Hommes élite, courses UCI sur route. Recalculé chaque nuit. ») et
    une liste des engagés vierge sur Tyvek, sans épingles. Aucun nom de coureur, aucun chiffre qui
    date. Utilisées par toutes les autres pages : classement, coureurs, méthode, recherche, pages
    de course, calendrier, pages d’erreur (`Base.astro`, `GAME_PAGES`).
- Aucune image tierce, aucune photo de coureur, aucun logo d’équipe ou de course.
