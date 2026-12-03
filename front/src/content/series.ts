import type { Lang } from '../i18n/language';

/**
 * A series page (/courses/<course>/, /en/races/<race>/): the race across the years. Its identity
 * card, the title holder, the most titled rider and the winners since 2019 (since the first year
 * of the data when an edition of the 2019 season started in 2018). "Palmarès" is never printed
 * without its "depuis" (PRODUCT.md, "Never invented (races)").
 */

export type SeriesKindWord = 'stageRace' | 'oneDay' | 'national' | 'continental' | 'world' | 'olympic';

export type SeriesContent = {
  /** Head title (synthesis section 6). */
  title: (name: string, since: number) => string,
  description: (p: {
    name: string, since: number, championship: boolean, editions: number,
    holder: string | null, holderYear: number | null, most: string | null, mostWins: number | null,
  }) => string,
  kind: Record<SeriesKindWord, string>,
  /** "8 éditions depuis 2019". */
  editionsCount: (n: number, since: number) => string,
  otherNames: string,
  holder: string,
  mostTitled: (since: number) => string,
  /** One band when the title holder is also the most titled (decisions-4, F5): the name once. */
  holderAndMost: (since: number) => string,
  /** "3 victoires" for a race, "3 titres" for a championship. */
  wins: (n: number, championship: boolean) => string,
  winnersTitle: (since: number) => string,
  winnersCaption: (name: string, since: number) => string,
  /** `second` and `third` head the podium columns and the podium line under a winner on a phone;
   * their titles spell them out (abbr). */
  table: {
    year: string, winner: string, stages: string, road: string, itt: string,
    second: string, secondTitle: string, third: string, thirdTitle: string,
  },
  /** The year plate's spoken name. */
  editionLabel: (year: number) => string,
  /** A year between two editions with no competition in the data. */
  noEdition: string,
  noResult: string,
  cancelled: string,
  noGc: string,
  breadcrumb: string,
};

const fr: SeriesContent = {
  title: (name, since) => `Palmarès ${name} : vainqueurs depuis ${since}`,
  description: ({
    name, since, championship, editions, holder, holderYear, most, mostWins,
  }) => `${[
    `${name} : les vainqueurs depuis ${since}`,
    holder && holderYear ? `${championship ? 'champion en titre' : 'tenant du titre'} ${holder} (${holderYear})` : null,
    most && mostWins ? `plus titré ${most} (${mostWins} ${championship ? 'titres' : 'victoires'})` : null,
  ].filter(Boolean).join(', ')}. ${editions} édition${editions > 1 ? 's' : ''} dans les données UCI DataRide, chacune liée à son classement.`,
  kind: {
    stageRace: 'Course par étapes',
    oneDay: 'Course d’un jour',
    national: 'Championnat national',
    continental: 'Championnat continental',
    world: 'Championnat du monde',
    olympic: 'Jeux olympiques',
  },
  editionsCount: (n, since) => `${n} édition${n > 1 ? 's' : ''} depuis ${since}`,
  otherNames: 'Autres noms',
  holder: 'Tenant du titre',
  mostTitled: (since) => `Plus titré depuis\u00a0${since}`,
  holderAndMost: (since) => `Tenant du titre, le plus titré depuis\u00a0${since}`,
  wins: (n, championship) => `${n} ${championship ? 'titre' : 'victoire'}${n > 1 ? 's' : ''}`,
  winnersTitle: (since) => `Vainqueurs depuis ${since}`,
  winnersCaption: (name, since) => `${name}, vainqueurs depuis ${since}, de la plus récente édition à la plus ancienne`,
  table: {
    year: 'Année',
    winner: 'Vainqueur',
    stages: 'Étapes',
    road: 'En ligne',
    itt: 'Contre-la-montre',
    second: '2e',
    secondTitle: 'Deuxième',
    third: '3e',
    thirdTitle: 'Troisième',
  },
  editionLabel: (year) => `Édition ${year}`,
  noEdition: 'Aucune édition dans les données UCI',
  noResult: 'Résultat non publié',
  cancelled: 'Annulée',
  noGc: 'Pas de classement général final',
  breadcrumb: 'Fil d’Ariane',
};

const en: SeriesContent = {
  title: (name, since) => `${name} winners since ${since}`,
  description: ({
    name, since, championship, editions, holder, holderYear, most, mostWins,
  }) => `${[
    `${name}: the winners since ${since}`,
    holder && holderYear ? `${championship ? 'reigning champion' : 'title holder'} ${holder} (${holderYear})` : null,
    most && mostWins ? `most titled ${most} (${mostWins} ${championship ? 'titles' : 'wins'})` : null,
  ].filter(Boolean).join(', ')}. ${editions} edition${editions > 1 ? 's' : ''} in the UCI DataRide data, each linked to its classification.`,
  kind: {
    stageRace: 'Stage race',
    oneDay: 'One-day race',
    national: 'National championship',
    continental: 'Continental championship',
    world: 'World championship',
    olympic: 'Olympic Games',
  },
  editionsCount: (n, since) => `${n} edition${n > 1 ? 's' : ''} since ${since}`,
  otherNames: 'Other names',
  holder: 'Title holder',
  mostTitled: (since) => `Most titled since\u00a0${since}`,
  holderAndMost: (since) => `Title holder, most titled since\u00a0${since}`,
  wins: (n, championship) => `${n} ${championship ? 'title' : 'win'}${n > 1 ? 's' : ''}`,
  winnersTitle: (since) => `Winners since ${since}`,
  winnersCaption: (name, since) => `${name}, winners since ${since}, from the latest edition to the oldest`,
  table: {
    year: 'Year',
    winner: 'Winner',
    stages: 'Stages',
    road: 'Road race',
    itt: 'Time trial',
    second: '2nd',
    secondTitle: 'Second',
    third: '3rd',
    thirdTitle: 'Third',
  },
  editionLabel: (year) => `${year} edition`,
  noEdition: 'No edition in the UCI data',
  noResult: 'Result not published',
  cancelled: 'Cancelled',
  noGc: 'No final general classification',
  breadcrumb: 'Breadcrumb',
};

export const series: Record<Lang, SeriesContent> = { fr, en };
