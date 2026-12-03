import type { Lang } from '../i18n/language';

/** The stage sheet page (/courses/<course>/<année>/etape-<n>/). */
export type StageContent = {
  /** "Tour de France 2026, étape 10 : ordre d'arrivée et index" */
  title: (edition: string, stage: string) => string,
  description: (p: {
    edition: string, stage: string, date: string, winner: string | null, finishers: number | null,
  }) => string,
  /** The band over the H1: "Tour de France 2026". */
  editionLink: (edition: string) => string,
  winnerTime: string,
  /** What a stage did to the index (a stage of a stage race). */
  summary: string,
  /** The same for a race that is not a stage: a one-day race, a championship's event. */
  summaryRace: string,
  ofStage: (n: number, total: number) => string,
  /** The band over the H1, beside the date: "Feuille d’arrivée". */
  sheetBand: string,
  /** The spoken name of the class plate: "Classe 2.UWT". */
  classLabel: (code: string) => string,
};

const fr: StageContent = {
  title: (edition, stage) => `${edition}, ${stage.toLowerCase()} : ordre d’arrivée et index`,
  description: ({
    edition, stage, date, winner, finishers,
  }) => {
    const head = [`${edition}, ${stage.toLowerCase()} du ${date}`, winner ? `victoire de ${winner}` : null].filter(Boolean).join(', ');
    const text = `${head}. ${finishers ? `${finishers} classés, avec l’écart et la variation de l’index Ucicle de chacun.` : 'Ordre d’arrivée complet.'}`;
    return text.replace(/^(.)/, (m) => m.toUpperCase());
  },
  editionLink: (edition) => edition,
  winnerTime: 'Temps',
  summary: 'Ce que l’étape a fait à l’index',
  summaryRace: 'Ce que la course a fait à l’index',
  ofStage: (n, total) => `${n} sur ${total}`,
  sheetBand: 'Feuille d’arrivée',
  classLabel: (code) => `Classe ${code}`,
};

const en: StageContent = {
  title: (edition, stage) => `${edition}, ${stage.toLowerCase()}: finishing order and index`,
  description: ({
    edition, stage, date, winner, finishers,
  }) => {
    const head = [`${edition}, ${stage.toLowerCase()} on ${date}`, winner ? `won by ${winner}` : null].filter(Boolean).join(', ');
    return `${head}. ${finishers ? `${finishers} classified, each with the gap and the change in the Ucicle index.` : 'Full finishing order.'}`;
  },
  editionLink: (edition) => edition,
  winnerTime: 'Time',
  summary: 'What the stage did to the index',
  summaryRace: 'What the race did to the index',
  ofStage: (n, total) => `${n} of ${total}`,
  sheetBand: 'Finish sheet',
  classLabel: (code) => `Class ${code}`,
};

export const stage: Record<Lang, StageContent> = { fr, en };
