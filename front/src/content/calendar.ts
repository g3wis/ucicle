import type { Lang } from '../i18n/language';

/**
 * The calendar (/calendrier/<saison>/). Facts only: the dates, classes, countries and winners
 * come from the data; an upcoming race has no winner and no figure beyond what uci.org lists
 * (PRODUCT.md, "Never invented (races)").
 */

/** The class filter's groups (a GET parameter; filtered pages are noindex). */
export type ClassGroup = 'uwt' | 'pro' | 'c1' | 'c2' | 'ch';
export const CLASS_GROUPS: ClassGroup[] = ['uwt', 'pro', 'c1', 'c2', 'ch'];

export type CalendarContent = {
  /** Head title (synthesis section 6). */
  title: (season: number) => string,
  description: (p: { season: number, from: string | null, to: string | null, total: number, run: number }) => string,
  /** The word over the season's numeral. */
  numeralBand: string,
  /** The surtitle of the H1: the scope of the calendar. */
  scope: string,
  /** The page's name with its season, for the list's and the breadcrumb's structured data. */
  h1: (season: number) => string,
  /**
   * The H1's visible word (decisions-3, E3): the numeral column prints the season, which the H1
   * carries visually hidden, so it still reads "Calendrier 2026".
   */
  heading: string,
  /** "Du 21 oct. 2026 au 17 oct. 2027". */
  span: (from: string, to: string) => string,
  run: (n: number) => string,
  /** The season's races on the road today. */
  runningCount: (n: number) => string,
  upcoming: (n: number) => string,
  cancelledCount: (n: number) => string,
  noRace: string,
  /** The season picker: its list's title and accessible name. */
  seasons: string,
  seasonLabel: (season: number) => string,
  now: {
    title: string,
    running: string,
    last: string,
    next: string,
    noNext: string,
  },
  /** The months' in-page navigation. */
  months: string,
  monthCount: (n: number) => string,
  /** The "today" rule and its anchor (a fragment, never a URL of its own). */
  today: string,
  todayAnchor: string,
  /** Spoken dates of a strip: "Le 6 janv. 2027", "Du 11 au 20 déc. 2026". */
  dateOne: (day: string) => string,
  dateRange: (from: string, to: string) => string,
  /** The end of a range under the start day: "au 20", "au 8 nov.". */
  dateTo: (to: string) => string,
  country: string,
  classWord: string,
  /**
   * The winner column's head, printed once under each month band from 768 px, and the hidden
   * label of each winner cell (decisions-3, E4). A race to come leaves its cell empty.
   */
  winner: string,
  running: string,
  cancelled: string,
  noResult: string,
  upcomingEmpty: string,
  filter: {
    param: string,
    label: string,
    all: string,
    submit: string,
    groups: Record<ClassGroup, string>,
    empty: string,
  },
  provenance: {
    dataride: (day: string | null) => string,
    uci: (day: string) => string,
    upcomingNote: string,
  },
  breadcrumbHome: string,
};

const fr: CalendarContent = {
  title: (season) => `Calendrier cyclisme ${season}\u00a0: courses UCI, dates et vainqueurs`,
  description: ({
    season, from, to, total, run,
  }) => [
    from && to
      ? `Calendrier de la saison UCI ${season}, du ${from} au ${to}\u00a0: ${total} course${total > 1 ? 's' : ''} sur route hommes élite, avec leurs dates, classes et pays.`
      : `Calendrier de la saison UCI ${season}\u00a0: les courses sur route hommes élite, avec leurs dates, classes et pays.`,
    run > 0 ? `Le vainqueur de chacune des ${run} course${run > 1 ? 's' : ''} déjà courue${run > 1 ? 's' : ''}.` : null,
  ].filter(Boolean).join(' '),
  numeralBand: 'Saison',
  scope: 'Route, hommes élite',
  h1: (season) => `Calendrier ${season}`,
  heading: 'Calendrier',
  span: (from, to) => `Du ${from} au ${to}`,
  run: (n) => `${n} courue${n > 1 ? 's' : ''}`,
  runningCount: (n) => `${n} en course`,
  upcoming: (n) => `${n} à venir`,
  cancelledCount: (n) => `${n} annulée${n > 1 ? 's' : ''}`,
  noRace: 'Aucune course de cette saison n’est enregistrée.',
  seasons: 'Choisir une saison',
  seasonLabel: (season) => `Saison ${season}`,
  now: {
    title: 'Cette semaine',
    running: 'En course',
    last: 'Dernière course',
    next: 'Prochaine course',
    noNext: 'Aucune course à venir n’est publiée.',
  },
  months: 'Mois de la saison',
  monthCount: (n) => (n === 0 ? 'Aucune course' : `${n} course${n > 1 ? 's' : ''}`),
  today: 'Aujourd’hui',
  todayAnchor: 'aujourdhui',
  dateOne: (day) => `Le ${day}`,
  dateRange: (from, to) => `Du ${from} au ${to}`,
  dateTo: (to) => `au ${to}`,
  country: 'Pays',
  classWord: 'Classe',
  winner: 'Vainqueur',
  running: 'En course',
  cancelled: 'Annulée',
  noResult: 'Résultat non publié',
  upcomingEmpty: 'Les courses à venir apparaîtront ici dès que l’UCI les publie.',
  filter: {
    param: 'classe',
    label: 'Classe',
    all: 'Toutes les classes',
    submit: 'Afficher',
    groups: {
      uwt: 'WorldTour (1.UWT, 2.UWT)',
      pro: 'ProSeries (1.Pro, 2.Pro, HC)',
      c1: 'Classe 1 (1.1, 2.1)',
      c2: 'Classe 2 (1.2, 2.2)',
      ch: 'Championnats et Jeux olympiques',
    },
    empty: 'Aucune course de cette classe cette saison.',
  },
  provenance: {
    dataride: (day) => (day ? `Courses et vainqueurs\u00a0: UCI DataRide, collecte du ${day}` : 'Courses et vainqueurs\u00a0: UCI DataRide'),
    uci: (day) => `Calendrier uci.org, relevé du ${day}`,
    upcomingNote: 'Calendrier à venir tel que publié par l’UCI.',
  },
  breadcrumbHome: 'Accueil',
};

const en: CalendarContent = {
  title: (season) => `Cycling calendar ${season}: UCI men’s races, dates and winners`,
  description: ({
    season, from, to, total, run,
  }) => [
    from && to
      ? `Calendar of the ${season} UCI season, from ${from} to ${to}: ${total} men’s elite road race${total > 1 ? 's' : ''}, with their dates, classes and countries.`
      : `Calendar of the ${season} UCI season: the men’s elite road races, with their dates, classes and countries.`,
    run > 0 ? `The winner of each of the ${run} race${run > 1 ? 's' : ''} already run.` : null,
  ].filter(Boolean).join(' '),
  numeralBand: 'Season',
  scope: 'Road, men elite',
  h1: (season) => `Calendar ${season}`,
  heading: 'Calendar',
  span: (from, to) => `From ${from} to ${to}`,
  run: (n) => `${n} race${n > 1 ? 's' : ''} run`,
  runningCount: (n) => `${n} racing`,
  upcoming: (n) => `${n} to come`,
  cancelledCount: (n) => `${n} cancelled`,
  noRace: 'No race of this season is recorded.',
  seasons: 'Choose a season',
  seasonLabel: (season) => `Season ${season}`,
  now: {
    title: 'This week',
    running: 'Racing',
    last: 'Latest race',
    next: 'Next race',
    noNext: 'No upcoming race is published.',
  },
  months: 'Months of the season',
  monthCount: (n) => (n === 0 ? 'No race' : `${n} race${n > 1 ? 's' : ''}`),
  today: 'Today',
  todayAnchor: 'today',
  dateOne: (day) => `On ${day}`,
  dateRange: (from, to) => `From ${from} to ${to}`,
  dateTo: (to) => `to ${to}`,
  country: 'Country',
  classWord: 'Class',
  winner: 'Winner',
  running: 'Racing',
  cancelled: 'Cancelled',
  noResult: 'Result not published',
  upcomingEmpty: 'Upcoming races will appear here as soon as the UCI publishes them.',
  filter: {
    param: 'class',
    label: 'Class',
    all: 'All classes',
    submit: 'Show',
    groups: {
      uwt: 'WorldTour (1.UWT, 2.UWT)',
      pro: 'ProSeries (1.Pro, 2.Pro, HC)',
      c1: 'Class 1 (1.1, 2.1)',
      c2: 'Class 2 (1.2, 2.2)',
      ch: 'Championships and Olympic Games',
    },
    empty: 'No race of this class this season.',
  },
  provenance: {
    dataride: (day) => (day ? `Races and winners: UCI DataRide, collected ${day}` : 'Races and winners: UCI DataRide'),
    uci: (day) => `uci.org calendar, read ${day}`,
    upcomingNote: 'Upcoming calendar as published by the UCI.',
  },
  breadcrumbHome: 'Home',
};

export const calendar: Record<Lang, CalendarContent> = { fr, en };
