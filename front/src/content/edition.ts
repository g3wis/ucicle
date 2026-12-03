import type { Lang } from '../i18n/language';

/** The edition page (/courses/<course>/<année>/). */
/** A stage race, a one-day race (one finish sheet), or a championship of several events. */
export type EditionShape = 'stageRace' | 'oneDay' | 'events';

/** One event of a championship edition, for its description: its name, its winner when published. */
export type EditionEvent = { name: string, roadRace: boolean, winner: string | null };

export type EditionContent = {
  title: (edition: string, shape: EditionShape) => string,
  description: (p: {
    edition: string, dates: string, winner: string | null, stages: number, shape: EditionShape,
    events: EditionEvent[],
  }) => string,
  /** "du 4 au 26 juil. 2026", "le 12 avr. 2026". */
  dates: (from: string, to: string | null) => string,
  stagesCount: (n: number) => string,
  honours: string,
  gcPodium: string,
  stagesTitle: string,
  stageTable: {
    stage: string, date: string, winner: string, rise: string,
  },
  /** The small plate beside a stage plate when the stage is not a road stage (decisions-4 F6). */
  typePlate: { timeTrial: string, teamTimeTrial: string },
  gcTitle: string,
  noGc: string,
  otherEditions: string,
  racesOfChampionship: string,
  /** The championship's events table: the column that holds each event's podium. */
  podium: string,
  /** The link under an event's podium to its full sheet; the spoken form names the event. */
  fullSheet: string,
  fullSheetLabel: (event: string) => string,
  /** A championship's events beside the pinned bib, from 1024 px: each event's winner (r3-3). */
  eventWinners: string,
  roadStage: string,
  /** The spoken name of the class plate: "Classe 2.UWT". */
  classLabel: (code: string) => string,
};

const fr: EditionContent = {
  title: (edition, shape) => {
    if (shape === 'stageRace') return `${edition} : classement général, étapes et index`;
    if (shape === 'events') return `${edition} : épreuves et vainqueurs`;
    return `${edition} : ordre d’arrivée et index`;
  },
  description: ({
    edition, dates, winner, stages, shape, events,
  }) => {
    if (shape === 'stageRace') {
      return `${edition}, ${dates}, ${stages} étapes${winner ? `, remporté par ${winner}` : ''}. Le classement général final, le vainqueur et l’ordre d’arrivée de chaque étape, avec la variation de l’index Ucicle.`;
    }
    if (shape === 'events') {
      // "contre-la-montre remporté par X, course en ligne remportée par Y"; an event without a
      // published winner is named alone.
      const list = events.map((e) => {
        const name = e.name.toLowerCase();
        if (!e.winner) return name;
        return `${name} ${e.roadRace ? 'remportée' : 'remporté'} par ${e.winner}`;
      }).join(', ');
      return `${edition}, ${dates}${list ? ` : ${list}` : ''}. Chaque épreuve a son ordre d’arrivée et la variation de l’index Ucicle.`;
    }
    return `${edition}, ${dates}${winner ? `, remporté par ${winner}` : ''}. L’ordre d’arrivée complet, avec l’écart et la variation de l’index Ucicle de chaque coureur.`;
  },
  dates: (from, to) => (to ? `du ${from} au ${to}` : `le ${from}`),
  stagesCount: (n) => `${n} étape${n > 1 ? 's' : ''}`,
  honours: 'Le palmarès de l’édition',
  gcPodium: 'Podium du classement général',
  stagesTitle: 'Les étapes',
  stageTable: {
    stage: 'Étape', date: 'Date', winner: 'Vainqueur', rise: 'Plus forte hausse',
  },
  typePlate: { timeTrial: 'CLM', teamTimeTrial: 'CLM éq.' },
  gcTitle: 'Classement général final',
  noGc: 'Le classement général final n’est pas publié par l’UCI DataRide.',
  otherEditions: 'Autres éditions',
  racesOfChampionship: 'Les épreuves',
  podium: 'Podium',
  fullSheet: 'Ordre d’arrivée complet',
  fullSheetLabel: (event) => `Ordre d’arrivée complet, ${event.toLowerCase()}`,
  eventWinners: 'Vainqueurs des épreuves',
  roadStage: 'En ligne',
  classLabel: (code) => `Classe ${code}`,
};

const en: EditionContent = {
  title: (edition, shape) => {
    if (shape === 'stageRace') return `${edition}: general classification, stages and index`;
    if (shape === 'events') return `${edition}: events and winners`;
    return `${edition}: finishing order and index`;
  },
  description: ({
    edition, dates, winner, stages, shape, events,
  }) => {
    if (shape === 'stageRace') {
      return `${edition}, ${dates}, ${stages} stages${winner ? `, won by ${winner}` : ''}. The final general classification, the winner and finishing order of every stage, with the change in the Ucicle index.`;
    }
    if (shape === 'events') {
      const list = events.map((e) => {
        const name = e.name.toLowerCase();
        return e.winner ? `${name} won by ${e.winner}` : name;
      }).join(', ');
      return `${edition}, ${dates}${list ? `: ${list}` : ''}. Each event has its finishing order and the change in the Ucicle index.`;
    }
    return `${edition}, ${dates}${winner ? `, won by ${winner}` : ''}. The full finishing order, with each rider’s gap and change in the Ucicle index.`;
  },
  dates: (from, to) => (to ? `from ${from} to ${to}` : `on ${from}`),
  stagesCount: (n) => `${n} stage${n > 1 ? 's' : ''}`,
  honours: 'The edition’s honours',
  gcPodium: 'General classification podium',
  stagesTitle: 'The stages',
  stageTable: {
    stage: 'Stage', date: 'Date', winner: 'Winner', rise: 'Biggest rise',
  },
  typePlate: { timeTrial: 'ITT', teamTimeTrial: 'TTT' },
  gcTitle: 'Final general classification',
  noGc: 'The final general classification is not published by UCI DataRide.',
  otherEditions: 'Other editions',
  racesOfChampionship: 'The events',
  podium: 'Podium',
  fullSheet: 'Full finishing order',
  fullSheetLabel: (event) => `Full finishing order, ${event.toLowerCase()}`,
  eventWinners: 'Event winners',
  roadStage: 'Road',
  classLabel: (code) => `Class ${code}`,
};

export const edition: Record<Lang, EditionContent> = { fr, en };
