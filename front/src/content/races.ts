import type { Lang } from '../i18n/language';

/**
 * The races index (/courses/, /en/races/): every series of the data, grouped the way a fan looks
 * for a race (Grand Tours, WorldTour stage races, WorldTour one-day races, the other UCI classes,
 * then the championships). Every number is computed by the loader; the words only frame them.
 */

export type RaceGroupKey =
  | 'grandTours' | 'wtStage' | 'wtOneDay' | 'proSeries' | 'class1' | 'class2'
  | 'world' | 'continental' | 'national';

export type RaceCountWord = 'races' | 'championships' | 'events';

export type RacesContent = {
  /** Head title (synthesis section 6). */
  title: string,
  description: (p: { series: string, editions: string }) => string,
  h1: string,
  /** The computed line under the H1. */
  computed: (p: { series: string, editions: string }) => string,
  calendarLink: string,
  home: string,
  breadcrumb: string,
  /** The in-page list of the groups. */
  groupsNav: string,
  groups: Record<RaceGroupKey, { title: string, anchor: string, caption: string }>,
  /** "12 courses", "138 championnats", or "2 épreuves" for the world championships and the
   * Olympic Games (the Games are not a championship), next to a group's name. */
  count: (n: number, word: RaceCountWord) => string,
  table: { race: string, latest: string },
  /** The year plate's spoken name: "Édition 2026". */
  editionLabel: (year: number) => string,
  noWinner: string,
};

const fr: RacesContent = {
  title: 'Courses cyclistes UCI : vainqueurs depuis 2019',
  description: ({ series, editions }) => `Les ${series} courses et championnats hommes élite sur route suivis par Ucicle, des Grands Tours aux championnats nationaux : ${editions} éditions depuis la saison 2019, le dernier vainqueur de chaque course et son palmarès.`,
  h1: 'Les courses',
  computed: ({ series, editions }) => `${series} courses et championnats, ${editions} éditions depuis la saison 2019 dans les données UCI DataRide.`,
  calendarLink: 'Le calendrier de la saison',
  home: 'Accueil',
  breadcrumb: 'Fil d’Ariane',
  groupsNav: 'Les groupes de courses',
  groups: {
    grandTours: { title: 'Grands Tours', anchor: 'grands-tours', caption: 'Grands Tours, dans l’ordre du calendrier' },
    wtStage: { title: 'WorldTour, courses par étapes', anchor: 'worldtour-courses-par-etapes', caption: 'Courses par étapes du WorldTour, dans l’ordre du calendrier' },
    wtOneDay: { title: 'WorldTour, courses d’un jour', anchor: 'worldtour-courses-d-un-jour', caption: 'Courses d’un jour du WorldTour, dans l’ordre du calendrier' },
    proSeries: { title: 'ProSeries et HC', anchor: 'proseries', caption: 'Courses ProSeries et HC, par ordre alphabétique' },
    class1: { title: 'Classe 1', anchor: 'classe-1', caption: 'Courses de classe 1, par ordre alphabétique' },
    class2: { title: 'Classe 2', anchor: 'classe-2', caption: 'Courses de classe 2, par ordre alphabétique' },
    world: { title: 'Championnats du monde et Jeux olympiques', anchor: 'championnats-du-monde', caption: 'Championnats du monde et Jeux olympiques, course en ligne' },
    continental: { title: 'Championnats continentaux', anchor: 'championnats-continentaux', caption: 'Championnats continentaux, course en ligne' },
    national: { title: 'Championnats nationaux', anchor: 'championnats-nationaux', caption: 'Championnats nationaux, course en ligne, par pays' },
  },
  count: (n, word) => `${n} ${{ races: 'course', championships: 'championnat', events: 'épreuve' }[word]}${n > 1 ? 's' : ''}`,
  table: { race: 'Course', latest: 'Dernier vainqueur' },
  editionLabel: (year) => `Édition ${year}`,
  noWinner: 'Pas de résultat publié',
};

const en: RacesContent = {
  title: 'UCI road races: winners since 2019',
  description: ({ series, editions }) => `The ${series} men’s elite road races and championships Ucicle follows, from the Grand Tours to the national championships: ${editions} editions since the 2019 season, the latest winner of every race and its winners list.`,
  h1: 'Races',
  computed: ({ series, editions }) => `${series} races and championships, ${editions} editions since the 2019 season in the UCI DataRide data.`,
  calendarLink: 'The season’s calendar',
  home: 'Home',
  breadcrumb: 'Breadcrumb',
  groupsNav: 'Race groups',
  groups: {
    grandTours: { title: 'Grand Tours', anchor: 'grand-tours', caption: 'Grand Tours, in calendar order' },
    wtStage: { title: 'WorldTour stage races', anchor: 'worldtour-stage-races', caption: 'WorldTour stage races, in calendar order' },
    wtOneDay: { title: 'WorldTour one-day races', anchor: 'worldtour-one-day-races', caption: 'WorldTour one-day races, in calendar order' },
    proSeries: { title: 'ProSeries and HC', anchor: 'proseries', caption: 'ProSeries and HC races, in alphabetical order' },
    class1: { title: 'Class 1', anchor: 'class-1', caption: 'Class 1 races, in alphabetical order' },
    class2: { title: 'Class 2', anchor: 'class-2', caption: 'Class 2 races, in alphabetical order' },
    world: { title: 'World Championships and Olympic Games', anchor: 'world-championships', caption: 'World Championships and Olympic Games, road race' },
    continental: { title: 'Continental championships', anchor: 'continental-championships', caption: 'Continental championships, road race' },
    national: { title: 'National championships', anchor: 'national-championships', caption: 'National championships, road race, by country' },
  },
  count: (n, word) => `${n} ${{ races: 'race', championships: 'championship', events: 'event' }[word]}${n > 1 ? 's' : ''}`,
  table: { race: 'Race', latest: 'Latest winner' },
  editionLabel: (year) => `${year} edition`,
  noWinner: 'No result published',
};

export const races: Record<Lang, RacesContent> = { fr, en };
