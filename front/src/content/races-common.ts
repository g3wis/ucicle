import type { Lang } from '../i18n/language';

/**
 * The words every race page shares (the series, edition and stage pages, the calendar): stage
 * names, the finish sheet's column heads, the abandons, the communiqués, the provenance stamp.
 * Facts only: nothing here describes a race beyond what the UCI publishes (PRODUCT.md, "Never
 * invented (races)").
 */
export type RacesCommon = {
  /** A stage by its reference: "Étape 10", "Prologue"; a championship's "Course en ligne", "Contre-la-montre". */
  stageName: (s: { number: number | null, letter: string | null, raceType: string }) => string,
  roadRace: string,
  /** The figure printed on a stage's plate: "10", "1a", "P"; a championship's "CLM" / "LIGNE" (in capitals). */
  plateFigure: (s: { number: number | null, letter: string | null, raceType: string }) => string,
  /** The pinned bib's band on a championship edition, naming the title: "Champion, course en ligne". */
  championBand: (raceType: string) => string,
  /** The stage table's first column head: "Étape", or "Épreuve" for a championship. */
  eventWord: string,
  /** "Étape 10", "Étape 1a", "Prologue"; `n` null for a one-day race ("La course"). */
  stage: (n: number | null, letter: string | null) => string,
  /** The short form in the stage bar and the grid: "Ét. 10" / "St. 10", "Prol.". */
  stageShort: (n: number | null, letter: string | null) => string,
  /** The word printed over a stage number plate. */
  stageBand: string,
  prologueBand: string,
  timeTrial: string,
  teamTimeTrial: string,
  oneDay: string,
  gc: string,
  gcShort: string,
  stages: string,
  /** The stage bar's centre word on a championship's edition: "Épreuves". */
  events: string,
  edition: string,
  /** "Toutes les étapes" (the grid button). */
  allStages: string,
  /** "Toutes les épreuves": the grid of a championship, whose races are events, not stages. */
  allEvents: string,
  previous: string,
  next: string,
  /** The stage bar's spoken prefix: "Précédente : Étape 9". */
  previousTo: (name: string) => string,
  nextTo: (name: string) => string,
  /** A communiqué stage's plate in the grid: "Étape 1, communiqué". */
  communiqueLabel: (name: string) => string,
  sheet: {
    caption: (race: string) => string,
    /** The finish order's heading on a stage and a one-day edition: "Ordre d’arrivée" (the caption keeps the race). */
    orderTitle: string,
    place: string, placeShort: string,
    bib: string, bibShort: string,
    rider: string,
    gap: string,
    time: string,
    delta: string, deltaShort: string,
    /** The change column's head from 1024 px, where the index after the race stands beside it. */
    deltaWide: string,
    /** The index after this result (from 1024 px): its head and its spoken title. */
    indexAfter: string, indexAfterLong: string,
    sameTime: string, sameTimeLong: string,
    noTime: string,
    winnerTime: string,
    /** Spoken in the winner's empty gap cell (his time is on the pinned bib). */
    winnerGap: string,
    starters: (n: number) => string,
    finishers: (n: number) => string,
    biggestRise: string,
    biggestFall: string,
    /** The same, printed on a phone's one-line summary ("Hausse", "Baisse"); the long form stays spoken. */
    biggestRiseShort: string,
    biggestFallShort: string,
    winner: string,
    outTitle: string,
    status: Record<string, string>,
    /** The keyboard hint on a sheet: "← → étape précédente, suivante". */
    keys: string,
  },
  communique: {
    title: string,
    ttt: string,
    cancelled: string,
    missing: string,
  },
  /** The stamp's parts, printed apart (Provenance.astro). */
  provenance: (fetched: string | null, asOf: string | null) => string[],
  indexNote: string,
  breadcrumb: string,
  races: string,
};

/** A plain lookup for the three kinds of reference: a prologue (0), a numbered stage, a race of its own (null). */
function byStage<T>(n: number | null, prologue: T, stage: T, own: T): T {
  if (n === null) return own;
  return n === 0 ? prologue : stage;
}

/** A championship's own race: the time trial or the road race. */
const ownRace = (raceType: string, timeTrial: string, road: string): string => (raceType === 'ITT' ? timeTrial : road);

const fr: RacesCommon = {
  stageName: (s) => (s.number === null
    ? ownRace(s.raceType, 'Contre-la-montre', 'Course en ligne')
    : fr.stage(s.number, s.letter)),
  roadRace: 'Course en ligne',
  plateFigure: (s) => byStage(s.number, 'P', `${s.number}${s.letter ?? ''}`, ownRace(s.raceType, 'CLM', 'LIGNE')),
  championBand: (raceType) => ownRace(raceType, 'Champion, contre-la-montre', 'Champion, course en ligne'),
  eventWord: 'Épreuve',
  stage: (n, letter) => byStage(n, 'Prologue', `Étape ${n}${letter ?? ''}`, 'La course'),
  stageShort: (n, letter) => byStage(n, 'Prol.', `Ét. ${n}${letter ?? ''}`, 'Course'),
  stageBand: 'Étape',
  prologueBand: 'Prologue',
  timeTrial: 'Contre-la-montre',
  teamTimeTrial: 'Contre-la-montre par équipes',
  oneDay: 'Course d’un jour',
  gc: 'Classement général final',
  gcShort: 'Général',
  stages: 'Étapes',
  events: 'Épreuves',
  edition: 'Édition',
  allStages: 'Toutes les étapes',
  allEvents: 'Toutes les épreuves',
  previous: 'Précédente',
  next: 'Suivante',
  previousTo: (name) => `Précédente\u00a0: ${name}`,
  nextTo: (name) => `Suivante\u00a0: ${name}`,
  communiqueLabel: (name) => `${name}, communiqué`,
  sheet: {
    caption: (race) => `Ordre d’arrivée, ${race}`,
    orderTitle: 'Ordre d’arrivée',
    place: 'Place',
    placeShort: 'Pl.',
    bib: 'Dossard',
    bibShort: 'Dos.',
    rider: 'Coureur',
    gap: 'Écart',
    time: 'Temps',
    delta: 'Variation de l’index Ucicle',
    deltaShort: 'Index',
    deltaWide: 'Variation',
    indexAfter: 'Index après',
    indexAfterLong: 'Index Ucicle du coureur après ce résultat',
    sameTime: 'm.t.',
    sameTimeLong: 'même temps',
    noTime: 'temps non publié',
    winnerTime: 'Temps du vainqueur',
    winnerGap: 'vainqueur',
    starters: (n) => `${n} partant${n > 1 ? 's' : ''}`,
    finishers: (n) => `${n} classé${n > 1 ? 's' : ''}`,
    biggestRise: 'Plus forte hausse',
    biggestFall: 'Plus forte baisse',
    biggestRiseShort: 'Hausse',
    biggestFallShort: 'Baisse',
    winner: 'Vainqueur',
    outTitle: 'Abandons et non-classés',
    status: {
      DNF: 'Abandon',
      ABD: 'Abandon',
      DNS: 'Non partant',
      OTL: 'Hors délais',
      DSQ: 'Disqualifié',
      LAP: 'Doublé',
      NR: 'Non classé',
      OVL: 'Hors délais',
      REL: 'Déclassé',
    },
    keys: '← → : étape précédente, suivante',
  },
  communique: {
    title: 'Communiqué',
    ttt: 'Contre-la-montre par équipes : UCI DataRide ne publie pas de classement individuel pour cette étape. Elle ne compte pas dans l’index.',
    cancelled: 'Étape annulée : aucun classement n’a été publié.',
    missing: 'Les résultats de cette étape ne sont pas publiés par l’UCI DataRide.',
  },
  provenance: (fetched, asOf) => [
    fetched ? `Données UCI DataRide, collecte du ${fetched}` : 'Données UCI DataRide',
    asOf ? `Index Ucicle v1 au ${asOf}` : null,
  ].filter(Boolean) as string[],
  indexNote: 'La variation d’index donne ce que ce résultat a fait gagner ou perdre à chaque coureur dans l’index Ucicle.',
  breadcrumb: 'Fil d’Ariane',
  races: 'Courses',
};

const en: RacesCommon = {
  stageName: (s) => (s.number === null
    ? ownRace(s.raceType, 'Time trial', 'Road race')
    : en.stage(s.number, s.letter)),
  roadRace: 'Road race',
  plateFigure: (s) => byStage(s.number, 'P', `${s.number}${s.letter ?? ''}`, ownRace(s.raceType, 'ITT', 'ROAD')),
  championBand: (raceType) => ownRace(raceType, 'Champion, time trial', 'Champion, road race'),
  eventWord: 'Event',
  stage: (n, letter) => byStage(n, 'Prologue', `Stage ${n}${letter ?? ''}`, 'The race'),
  stageShort: (n, letter) => byStage(n, 'Prol.', `St. ${n}${letter ?? ''}`, 'Race'),
  stageBand: 'Stage',
  prologueBand: 'Prologue',
  timeTrial: 'Time trial',
  teamTimeTrial: 'Team time trial',
  oneDay: 'One-day race',
  gc: 'Final general classification',
  gcShort: 'Overall',
  stages: 'Stages',
  events: 'Events',
  edition: 'Edition',
  allStages: 'All stages',
  allEvents: 'All events',
  previous: 'Previous',
  next: 'Next',
  previousTo: (name) => `Previous: ${name}`,
  nextTo: (name) => `Next: ${name}`,
  communiqueLabel: (name) => `${name}, communiqué`,
  sheet: {
    caption: (race) => `Finishing order, ${race}`,
    orderTitle: 'Finishing order',
    place: 'Place',
    placeShort: 'Pos.',
    bib: 'Bib',
    bibShort: 'Bib',
    rider: 'Rider',
    gap: 'Gap',
    time: 'Time',
    delta: 'Change in the Ucicle index',
    deltaShort: 'Index',
    deltaWide: 'Change',
    indexAfter: 'Index after',
    indexAfterLong: 'The rider’s Ucicle index after this result',
    sameTime: 's.t.',
    sameTimeLong: 'same time',
    noTime: 'time not published',
    winnerTime: 'Winner’s time',
    winnerGap: 'winner',
    starters: (n) => `${n} starter${n > 1 ? 's' : ''}`,
    finishers: (n) => `${n} classified`,
    biggestRise: 'Biggest rise',
    biggestFall: 'Biggest fall',
    biggestRiseShort: 'Rise',
    biggestFallShort: 'Fall',
    winner: 'Winner',
    outTitle: 'Abandons and unclassified',
    status: {
      DNF: 'Did not finish',
      ABD: 'Abandoned',
      DNS: 'Did not start',
      OTL: 'Outside time limit',
      DSQ: 'Disqualified',
      LAP: 'Lapped',
      NR: 'Not ranked',
      OVL: 'Outside time limit',
      REL: 'Relegated',
    },
    keys: '← →: previous, next stage',
  },
  communique: {
    title: 'Communiqué',
    ttt: 'Team time trial: UCI DataRide publishes no individual classification for this stage. It does not count in the index.',
    cancelled: 'Stage cancelled: no classification was published.',
    missing: 'The results of this stage are not published by UCI DataRide.',
  },
  provenance: (fetched, asOf) => [
    fetched ? `Data from UCI DataRide, collected ${fetched}` : 'Data from UCI DataRide',
    asOf ? `Ucicle index v1 as of ${asOf}` : null,
  ].filter(Boolean) as string[],
  indexNote: 'The index change shows how much each rider gained or lost in the Ucicle index from this result.',
  breadcrumb: 'Breadcrumb',
  races: 'Races',
};

export const racesCommon: Record<Lang, RacesCommon> = { fr, en };
