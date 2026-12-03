import type { Lang } from '../i18n/language';
import type { StaticPage } from '../app/nav';

// Every visible string of the About page and of the 404 and 500 pages, in both languages.
// Voice: tutoiement where the page speaks to the player (the game, the rules, the privacy), plain
// facts elsewhere; short sentences, peloton vocabulary. No emoji, no U+2014.
// French punctuation (: ? ; « ») carries a no-break space, so it never starts a line.
// The page leads with what the Help panel does not say (decisions/round-3.md, D18): the data and
// the rule of the starting hint first, then the race pages and the calendar (2026-12-02: where
// their figures come from, what they never show and why), then the rules in short, with a link to
// the game's Help panel, which keeps the example bib.

export type AboutSection = {
  /** Anchor of the section (/a-propos/#donnees). Stable: links may point to it. */
  id: string,
  title: string,
};

/** One line of a data sheet: a label, what it says, and the page that shows it, if any. */
export type AboutFact = {
  term: string,
  text: string,
  link?: { label: string, page: StaticPage },
};

export type AboutContent = {
  /** The head tags of the page. */
  head: { title: string, description: string },
  title: string,
  /** The page index: its landmark name. Its links reuse the section titles. */
  toc: string,
  data: AboutSection & {
    /** The data sheet: what comes from where, who can be guessed, when it changes. */
    facts: AboutFact[],
    hintTitle: string,
    hintText: string[],
  },
  races: AboutSection & {
    /** Where the race pages and the calendar take their figures from. */
    facts: AboutFact[],
    absentTitle: string,
    /** What a race page never prints, and why. */
    absentText: string[],
  },
  rules: AboutSection & {
    /** The rules in three sentences. The Help panel tells the rest, on its example bib. */
    summary: string,
    /** The link to the game's Help panel (/jeu/#help). */
    readHelp: string,
    /** The page's way back to the board, under the rules. */
    play: string,
  },
  report: AboutSection & {
    text: string,
    link: string,
    href: string,
  },
  privacy: AboutSection & {
    text: string[],
  },
};

// Sources of the Data section: functions/README.md and functions/src (riderLoader.ts,
// bestResult.ts, GenerateSecretRider.ts, riderUtils.ts). The top 1,000 is riderLoader.ts
// RANKING_SIZE, the former riders FORMER_RIDERS_TOP (100) and FORMER_RIDERS_SINCE (2016): change the
// 'Coureurs du jeu' / 'Game riders' fact if those constants move (it describes the game's list
// only, not the index, which rates every rider of the UCI results).
// Round numbers in running prose are spelled out (decisions/round-4.md, D25): "les mille
// premiers", "les cent premiers"; "the top thousand", "the top hundred". Clock times (5 h UTC,
// 05:00 UTC), the 52 weeks of the ranking and the scores the board prints (3/5, X/5, 2×) stay
// in figures.
// OWNER: the live riders.json (harvested 2026-11-16) still holds the former procyclingstats list,
// whose hints are career results (years 2006 to 2023). The hint rule below is the DataRide
// loader's (last 52 weeks, most UCI points). Confirm that loader has run in production before
// this page ships, or the page describes a rule the live hints do not follow yet.
// OWNER: confirm the monthly refresh of the list (functions/README.md, cron `0 0 1 * *`); until
// then the page says 'régulièrement' / 'regularly' and states no frequency.

// Sources of the Races section: PRODUCT.md "Races and calendar (facts, 2026-12-02)",
// functions/migrations/0003_races.sql (race_series, calendar_entry), functions/src/cli/calendar.ts
// (uci.org calendar, linked to the DataRide competition once its results arrive),
// .bunshin/research/synthesis.md sections 5 and 8 (what is never shown). The section says where
// the stamps are printed (the foot of every sheet, the calendar's "relevé du"), never a frequency.
// OWNER: the calendar collector's schedule (yarn collect:calendar) is not stated in the
// repository: confirm it before the page says how often uci.org is read. Confirm too that uci.org's
// terms allow the reuse of its calendar (synthesis section 2, option A).

// OWNER: confirm https://github.com/g3wis/ucicle/issues may be shown as the place to report a data
// error (public repository, issues open to players).

// OWNER: legal mentions (publisher, host, contact) to supply; the site runs on the owner's IONOS
// VPS (g3wis/infra, stack ucicle): the host to name is IONOS. When they exist, they go in
// the privacy section (its title can become "Vie privée et mentions légales" /
// "Privacy and legal notice"). Until then the page states only what is known.
// OWNER: no audience measurement is known in the repository. Confirm there is none before adding
// "Aucune mesure d’audience." / "No audience measurement." to the privacy section.

const fr: AboutContent = {
  head: {
    title: 'À propos d’Ucicle : données, courses et règles',
    description: 'D’où viennent les résultats, le calendrier et les données des coureurs, ce que les pages '
      + 'de course n’affichent pas, comment est choisi l’indice de départ, et les règles du jeu.',
  },
  title: 'À propos d’Ucicle',
  toc: 'Sur cette page',
  data: {
    id: 'donnees',
    title: 'Données',
    facts: [
      {
        term: 'Classement et résultats',
        text: 'UCI DataRide, le service de données de l’Union cycliste internationale.',
      },
      {
        term: 'Taille et poids',
        text: 'Wikidata, à défaut Wikipédia en anglais. Si ni l’un ni l’autre ne les donne, le dossard affiche '
          + '« ? » et ne compare pas.',
      },
      {
        term: 'Index Ucicle',
        text: 'Les résultats UCI des hommes élite sur route depuis 2019, recalculés chaque nuit.',
        link: { label: 'Comment l’index est calculé', page: 'method' },
      },
      {
        term: 'Coureurs du jeu',
        text: 'Les mille premiers du classement mondial UCI sur route, hommes élite, et les cent premiers '
          + 'de chaque classement depuis 2016, retraités compris. Un coureur sorti du classement garde sa '
          + 'dernière équipe UCI ; un coureur de club ou d’équipe nationale est « sans équipe UCI ». '
          + 'Tu peux proposer n’importe lequel.',
      },
      {
        term: 'Coureur mystère',
        text: 'Tiré au sort chaque jour à 5 h UTC parmi les cent premiers du classement actuel '
          + 'dont on connaît l’équipe, la taille, le poids et au moins un résultat. '
          + 'À Paris, c’est 6 h en hiver et 7 h en été.',
      },
      { term: 'Coureurs du jeu, mise à jour', text: 'La liste des coureurs du jeu est refaite régulièrement.' },
    ],
    hintTitle: 'L’indice de départ',
    hintText: [
      'L’indice est le meilleur résultat du coureur sur les 52 dernières semaines, la période que couvre '
        + 'le classement UCI : celui qui lui a rapporté le plus de points UCI. À points égaux, la meilleure '
        + 'place passe devant, puis la plus récente.',
      'Comptent les classements généraux, les étapes, les classements par points et de la montagne, '
        + 'et les courses d’un jour, championnats compris. Si le coureur a obtenu ce résultat plusieurs '
        + 'fois, l’indice le dit (2×) et donne les années.',
    ],
  },
  races: {
    id: 'courses',
    title: 'Courses et calendrier',
    facts: [
      {
        term: 'Résultats des courses',
        text: 'UCI DataRide, pour les courses que couvre l’index : hommes élite sur route, depuis la saison 2019. '
          + 'Chaque feuille d’arrivée donne l’ordre complet, les abandons et ce que le résultat a fait à l’index '
          + 'de chaque coureur. La date de la collecte est imprimée au pied de chaque feuille.',
        link: { label: 'Toutes les courses', page: 'races' },
      },
      {
        term: 'Une course, plusieurs éditions',
        text: 'DataRide donne un identifiant par saison, pas par course. Ucicle regroupe lui-même les éditions '
          + 'd’une même course, y compris quand elle change de nom.',
      },
      {
        term: 'Courses à venir',
        text: 'Le calendrier de uci.org, tel que l’UCI le publie : DataRide ne liste pas les courses à venir. '
          + 'La date du relevé est imprimée sur le calendrier. Une course à venir garde sa case vainqueur vide '
          + 'jusqu’à ses résultats.',
        link: { label: 'Le calendrier', page: 'calendar' },
      },
      {
        term: 'Saison',
        text: 'Le calendrier suit la saison UCI, de la mi-octobre à la mi-octobre, nommée par l’année où elle '
          + 'se termine : la saison 2027 commence en octobre 2026. Une édition porte l’année de son départ.',
      },
    ],
    absentTitle: 'Ce que les pages de course n’affichent pas',
    absentText: [
      'Ni villes, ni distances, ni profils, ni côtes : les données de l’UCI que lit Ucicle ne les contiennent '
        + 'pas, et le site n’invente rien.',
      'Ni classement général après chaque étape : Ucicle n’a que le général final, et ne le recalcule pas en '
        + 'additionnant les temps d’étape, où manquent les bonifications et les pénalités.',
      'Un contre-la-montre par équipes ou une étape annulée garde sa place dans la liste des étapes, sous forme '
        + 'de communiqué : aucun classement individuel n’y est publié.',
    ],
  },
  rules: {
    id: 'regles',
    title: 'Règles',
    summary: 'Tu as cinq essais pour trouver le coureur mystère du jour. Chaque essai épingle un dossard '
      + 'qui compare ton coureur au mystère : âge, taille, poids, pays et équipe. Trouvé ou pas, '
      + 'le dossard mystère se retourne et son numéro devient ton score : 3/5 si tu l’as trouvé '
      + 'au troisième essai, X/5 en rouge si tu l’as raté.',
    readHelp: 'Lire l’aide du jeu',
    play: 'Jouer l’étape du jour',
  },
  report: {
    id: 'signaler',
    title: 'Signaler une erreur',
    text: 'Une taille, une équipe ou un résultat te semble faux ? Signale-le avec le nom du coureur '
      + 'et la donnée en cause.',
    link: 'Ouvrir un ticket sur GitHub',
    href: 'https://github.com/g3wis/ucicle/issues',
  },
  privacy: {
    id: 'vie-privee',
    title: 'Vie privée',
    text: [
      // OWNER: add 'sans publicité' only if you commit to it publicly ('gratuit, sans compte et sans
      // publicité'). Nothing in the repository makes that promise today.
      'Ucicle est gratuit et sans compte.',
      'Ta partie en cours, ton historique et tes stats restent dans ton navigateur, sur www.ucicle.fr. '
        + 'Tes essais ne quittent pas ton appareil : c’est ton navigateur qui fait la comparaison.',
      'Sur un autre appareil ou un autre navigateur, tu repars de zéro. Effacer les données du site '
        + 'efface aussi ton historique.',
      'Le site tourne sur un serveur avec une base de données, que la recherche de coureur interroge.',
    ],
  },
};

const en: AboutContent = {
  head: {
    title: 'About Ucicle: data, races and rules',
    description: 'Where the results, the calendar and the rider data come from, what race pages do not show, '
      + 'how the starting hint is chosen, and the rules of the game.',
  },
  title: 'About Ucicle',
  toc: 'On this page',
  data: {
    id: 'data',
    title: 'Data',
    facts: [
      {
        term: 'Ranking and results',
        text: 'UCI DataRide, the data service of the Union Cycliste Internationale.',
      },
      {
        term: 'Height and weight',
        text: 'Wikidata, or failing that English Wikipedia. When neither has them, the bib shows “?” and '
          + 'does not compare.',
      },
      {
        term: 'Ucicle index',
        text: 'The UCI results of elite men on the road since 2019, recomputed every night.',
        link: { label: 'How the index is calculated', page: 'method' },
      },
      {
        term: 'Game riders',
        text: 'The top thousand of the UCI men’s elite road world ranking, and the top hundred of every ranking '
          + 'since 2016, retired riders included. A rider who left the ranking keeps their last UCI team; '
          + 'a rider of a club or a national team has “no UCI team”. You can guess any of them.',
      },
      {
        term: 'Mystery rider',
        text: 'Drawn at random every day at 05:00 UTC from the top hundred of the current ranking '
          + 'whose team, height, weight and at least one result are known.',
      },
      { term: 'Game riders, updates', text: 'The game’s list of riders is rebuilt regularly.' },
    ],
    hintTitle: 'The starting hint',
    hintText: [
      'The hint is the rider’s best result over the last 52 weeks, the period the UCI ranking covers: '
        + 'the one that earned them the most UCI points. On equal points, the better place comes first, '
        + 'then the more recent.',
      'General classifications, stages, points and mountains classifications and one-day races count, '
        + 'championships included. If the rider got that result more than once, the hint says so (2×) '
        + 'and gives the years.',
    ],
  },
  races: {
    id: 'races',
    title: 'Races and calendar',
    facts: [
      {
        term: 'Race results',
        text: 'UCI DataRide, for the races the index covers: elite men on the road, since the 2019 season. '
          + 'Each finish sheet gives the full order, the abandons and what the result did to each rider’s '
          + 'index. The collection date is printed at the foot of every sheet.',
        link: { label: 'All races', page: 'races' },
      },
      {
        term: 'One race, many editions',
        text: 'DataRide gives one identifier per season, not per race. Ucicle groups the editions of a race '
          + 'itself, including when the race changes its name.',
      },
      {
        term: 'Upcoming races',
        text: 'The uci.org calendar, as the UCI publishes it: DataRide does not list upcoming races. '
          + 'The date it was read is printed on the calendar. An upcoming race keeps its winner cell empty '
          + 'until its results arrive.',
        link: { label: 'The calendar', page: 'calendar' },
      },
      {
        term: 'Season',
        text: 'The calendar follows the UCI season, mid-October to mid-October, named after the year it ends '
          + 'in: the 2027 season starts in October 2026. An edition carries the year it starts in.',
      },
    ],
    absentTitle: 'What race pages do not show',
    absentText: [
      'No towns, distances, profiles or climbs: the UCI data Ucicle reads does not hold them, and the site '
        + 'invents nothing.',
      'No general classification after each stage: Ucicle holds only the final one, and does not rebuild it '
        + 'by adding up stage times, which leave out time bonuses and penalties.',
      'A team time trial or a cancelled stage keeps its place in the list of stages, as a communiqué: no '
        + 'individual classification is published for it.',
    ],
  },
  rules: {
    id: 'rules',
    title: 'Rules',
    summary: 'You have five tries to find today’s mystery rider. Each try pins a bib that compares your rider '
      + 'with the mystery rider: age, height, weight, country and team. Found or not, the mystery bib turns '
      + 'over and its number becomes your score: 3/5 if you found them on the third try, a red X/5 if you '
      + 'missed.',
    readHelp: 'Read the game’s help',
    play: 'Play today’s stage',
  },
  report: {
    id: 'report',
    title: 'Report a data error',
    text: 'A height, a team or a result looks wrong? Report it with the rider’s name and the value in question.',
    link: 'Open an issue on GitHub',
    href: 'https://github.com/g3wis/ucicle/issues',
  },
  privacy: {
    id: 'privacy',
    title: 'Privacy',
    text: [
      // OWNER: add 'no advertising' only if you commit to it publicly ('free, with no account and no
      // advertising'). Nothing in the repository makes that promise today.
      'Ucicle is free, with no account.',
      'Your game in progress, your history and your stats stay in your browser, on www.ucicle.fr. '
        + 'Your tries never leave your device: your browser does the comparison.',
      'On another device or another browser, you start from zero. Clearing the site’s data also '
        + 'clears your history.',
      'The site runs on a server with a database, which the rider search queries.',
    ],
  },
};

export const about: Record<Lang, AboutContent> = { fr, en };

// ---- The 404 and the 500 (src/views/notFound) ---------------------------------------------------
// One sentence, the rider search (404 only), and the ways out to the site's sections. The sentence
// follows the path: a race, an edition or a stage that the data does not hold says so. The 500
// keeps its title and sentence in index-common.ts (serverError).

/** What the missing path was meant to be, read from its shape. */
export type NotFoundKind = 'page' | 'race' | 'edition' | 'stage' | 'season' | 'rider';

/** The ways out: the four sections of the navigation, and the home for the 500. */
export type WayOut = 'races' | 'calendar' | 'ranking' | 'game' | 'home';

export type NotFoundContent = {
  /** The ink band of the communiqué. */
  band: string,
  title: string,
  text: Record<NotFoundKind, string>,
  /** The heading of the ways out. */
  waysTitle: string,
  /** Each way out: its name (the navigation's word) and what is found there. */
  ways: Record<WayOut, { label: string, note: string }>,
};

const notFoundFr: NotFoundContent = {
  band: 'Communiqué',
  title: 'Cette page n’existe pas',
  text: {
    page: 'Le lien est peut-être ancien. Cherche un coureur par son nom, ou repars d’une section du site.',
    race: 'Aucune course à cette adresse dans les données d’Ucicle : hommes élite sur route, courses UCI depuis 2019.',
    edition: 'Cette édition n’est pas dans les données d’Ucicle : hommes élite sur route, courses UCI depuis 2019.',
    stage: 'Cette étape n’est pas dans les données de l’édition.',
    season: 'Cette saison n’est pas dans le calendrier d’Ucicle.',
    rider: 'Aucun coureur à cette adresse dans les données d’Ucicle.',
  },
  waysTitle: 'Repartir',
  ways: {
    races: { label: 'Courses', note: 'Les résultats depuis 2019' },
    calendar: { label: 'Calendrier', note: 'La saison en cours' },
    ranking: { label: 'Classement', note: 'L’index Ucicle' },
    game: { label: 'Jeu', note: 'Le coureur mystère du jour' },
    home: { label: 'Accueil', note: 'Le top 10 et les derniers résultats' },
  },
};

const notFoundEn: NotFoundContent = {
  band: 'Communiqué',
  title: 'This page does not exist',
  text: {
    page: 'The link may be old. Look a rider up by name, or start again from a section of the site.',
    race: 'No race at this address in Ucicle’s data: elite men on the road, UCI races since 2019.',
    edition: 'This edition is not in Ucicle’s data: elite men on the road, UCI races since 2019.',
    stage: 'This stage is not in the edition’s data.',
    season: 'This season is not in Ucicle’s calendar.',
    rider: 'No rider at this address in Ucicle’s data.',
  },
  waysTitle: 'Start again from',
  ways: {
    races: { label: 'Races', note: 'Results since 2019' },
    calendar: { label: 'Calendar', note: 'The current season' },
    ranking: { label: 'Ranking', note: 'The Ucicle index' },
    game: { label: 'Game', note: 'Today’s mystery rider' },
    home: { label: 'Home', note: 'The top 10 and the latest results' },
  },
};

export const notFound: Record<Lang, NotFoundContent> = { fr: notFoundFr, en: notFoundEn };
