import type { Lang } from '../i18n/language';
import type { NavKey } from '../content/types';

/** The site's origin: canonical URLs, hreflang, Open Graph and sitemaps are absolute. */
export const SITE = 'https://www.ucicle.fr';

/** An absolute URL on the site, from a path that starts with "/". */
export const absolute = (path: string): string => `${SITE}${path}`;

/**
 * The site's sections, in the order of the navigation bar (.bunshin/direction.md, "Navigation and
 * logo"): the races first, then the calendar, the ranking, the game. Teams are declared, hidden.
 */
export type Section = { key: NavKey, visible: boolean, path: Record<Lang, string> };

export const SECTIONS: Section[] = [
  { key: 'races', visible: true, path: { fr: '/courses/', en: '/en/races/' } },
  { key: 'calendar', visible: true, path: { fr: '/calendrier/', en: '/en/calendar/' } },
  { key: 'ranking', visible: true, path: { fr: '/classement/', en: '/en/ranking/' } },
  { key: 'game', visible: true, path: { fr: '/jeu/', en: '/en/play/' } },
  { key: 'teams', visible: false, path: { fr: '/equipes/', en: '/en/teams/' } },
];

/** The pages with one fixed path per language. Paths are explicit: Astro does not translate them. */
export const PAGES = {
  home: { fr: '/', en: '/en/' },
  game: { fr: '/jeu/', en: '/en/play/' },
  about: { fr: '/a-propos/', en: '/en/about/' },
  ranking: { fr: '/classement/', en: '/en/ranking/' },
  method: { fr: '/classement/methode/', en: '/en/ranking/method/' },
  search: { fr: '/recherche/', en: '/en/search/' },
  races: { fr: '/courses/', en: '/en/races/' },
  calendar: { fr: '/calendrier/', en: '/en/calendar/' },
} as const satisfies Record<string, Record<Lang, string>>;

export type StaticPage = keyof typeof PAGES;

/** Page p of the ranking: page 1 is the ranking itself, `/classement/1/` redirects there. */
export const rankingPagePath = (lang: Lang, page: number): string => (
  page <= 1 ? PAGES.ranking[lang] : `${PAGES.ranking[lang]}${page}/`
);

/** A rider page: the same slug in both languages. */
export const riderPath = (lang: Lang, slug: string): string => (
  lang === 'fr' ? `/coureurs/${slug}/` : `/en/riders/${slug}/`
);

/** The anchor of a rank inside its ranking page, e.g. `/classement/3/#rang-104`. */
export const RANKS_PER_PAGE = 50;
export const rankAnchor = (lang: Lang, rank: number): string => {
  const page = Math.ceil(rank / RANKS_PER_PAGE);
  return `${rankingPagePath(lang, page)}#${lang === 'fr' ? 'rang' : 'rank'}-${rank}`;
};

/**
 * Race pages. A series slug is the same in both languages (like a rider slug); an edition is the
 * calendar year of its start; a stage slug is stored in French (`race.stage_slug`: `prologue`,
 * `etape-10`, `etape-1a`; `course` and `contre-la-montre` for the two races of a championship) and
 * translated here for English.
 */
export const seriesPath = (lang: Lang, series: string): string => `${PAGES.races[lang]}${series}/`;

export const editionPath = (lang: Lang, series: string, year: number): string => `${seriesPath(lang, series)}${year}/`;

export function stageSlugFor(lang: Lang, frSlug: string): string {
  if (lang === 'fr') return frSlug;
  if (frSlug === 'contre-la-montre') return 'time-trial';
  if (frSlug === 'course') return 'road-race';
  if (frSlug === 'classement-general') return 'general-classification';
  return frSlug.replace(/^etape-/, 'stage-');
}

/** The French stage slug from a URL segment of either language; null when it is not a stage slug. */
export function stageSlugFromUrl(lang: Lang, segment: string): string | null {
  const s = segment.toLowerCase();
  if (lang === 'fr') {
    return /^(prologue|course|contre-la-montre|etape-\d{1,2}[ab]?)$/.test(s) ? s : null;
  }
  if (s === 'prologue') return s;
  if (s === 'time-trial') return 'contre-la-montre';
  if (s === 'road-race') return 'course';
  const m = /^stage-(\d{1,2}[ab]?)$/.exec(s);
  return m ? `etape-${m[1]}` : null;
}

export const stagePath = (lang: Lang, series: string, year: number, frStageSlug: string): string => (
  `${editionPath(lang, series, year)}${stageSlugFor(lang, frStageSlug)}/`
);

/** The calendar: `/calendrier/` redirects to the current season; one page per UCI season. */
export const calendarPath = (lang: Lang, season?: number): string => (
  season ? `${PAGES.calendar[lang]}${season}/` : PAGES.calendar[lang]
);

/** The fragment that marks a rider's line on a finish sheet: his slug, e.g. `#tadej-pogacar`. */
export const sheetRowAnchor = (riderSlug: string): string => `#${riderSlug}`;

export const visibleSections = (): Section[] => SECTIONS.filter((s) => s.visible);

export const showNavRow = (): boolean => visibleSections().length >= 2;

export const otherLang = (lang: Lang): Lang => (lang === 'fr' ? 'en' : 'fr');

/** The two language versions of one page, as paths. A plain link, never an automatic redirect. */
export type Alternates = Record<Lang, string>;
