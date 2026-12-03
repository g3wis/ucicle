import { db } from './db';
import { indexVersion } from './index-data';
import { loadEdition } from './races';
import {
  absolute, calendarPath, editionPath, PAGES, riderPath, seriesPath, stagePath, stageSlugFor, stageSlugFromUrl,
} from '../app/nav';
import type { Lang } from '../i18n/language';

/**
 * Sitemaps written by hand (@astrojs/sitemap skips server-rendered routes), one family per page
 * type so that Search Console reports indexing per type (.bunshin/research/synthesis.md, section 6,
 * "Plan de sitemaps et hreflang"):
 *
 * - `pages`: the fixed pages.
 * - `races`: the races index and every series with at least one published result.
 * - `editions`: every edition (a series and the calendar year of its start, as loadEdition keys
 *   it) with at least one published result.
 * - `stages-<year>`: the stage pages of the editions of that year that carry an individual finish
 *   sheet. Communiqués (team time trial, cancelled, not published) are noindex and stay out; so
 *   does the single race of a one-day edition, whose sheet is printed on the edition page.
 * - `calendar`: one URL per UCI season that has competitions or calendar entries.
 * - `riders-<lang>-<n>`: rider pages, only when indexable (classified or inactive, never
 *   provisional).
 *
 * Every URL is listed in both languages with its hreflang pairs (fr, en, x-default = fr), and
 * <lastmod> is read from the data (the day results last changed, `classification.
 * results_changed_at` or `results_fetched_at`, or the day the competition last changed,
 * `competition.updated_at`; for riders the day of the latest index change), never the build date.
 * A family longer than PER_FILE entries is split into `<name>-2`, `<name>-3`... (the limit is
 * 50 000 URLs and 50 MB; an entry weighs about 450 bytes).
 */
const PER_FILE = 45_000;
const FIXED: (keyof typeof PAGES)[] = ['home', 'game', 'ranking', 'method', 'about'];
const LANGS: Lang[] = ['fr', 'en'];

export function xmlResponse(body: string): Response {
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function urlEntry(loc: string, alternates: Record<Lang, string>, lastmod?: string | null): string {
  return `  <url>
    <loc>${esc(absolute(loc))}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}
    <xhtml:link rel="alternate" hreflang="fr" href="${esc(absolute(alternates.fr))}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${esc(absolute(alternates.en))}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(absolute(alternates.fr))}"/>
  </url>`;
}

/** Both language versions of one page, each with the pair of alternates. */
function pairEntries(path: (lang: Lang) => string, lastmod: string | null): string[] {
  const alternates = { fr: path('fr'), en: path('en') };
  return LANGS.map((lang) => urlEntry(alternates[lang], alternates, lastmod));
}

const wrap = (entries: string[]) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`;

const partName = (base: string, part: number) => (part === 1 ? base : `${base}-${part}`);
const partsFor = (entries: number) => Math.max(1, Math.ceil(entries / PER_FILE));

/** Part `part` of a family of entries; null (404) for a part past the end, except an empty first part. */
function partBody(entries: string[], part: number): string | null {
  const slice = entries.slice((part - 1) * PER_FILE, part * PER_FILE);
  if (!slice.length && part > 1) return null;
  return wrap(slice);
}

/** The later of two ISO days (lastmod values are Paris days, ISO text). */
const later = (a: string | null, b: string | null): string | null => {
  if (!a) return b;
  if (!b) return a;
  return a > b ? a : b;
};

// ---------------------------------------------------------------------------------------------
// Riders (unchanged rules)

async function indexableCount(): Promise<number> {
  const v = await indexVersion();
  if (!v) return 0;
  const [row] = await db()<{ n: number }[]>`
    select count(*)::int as n from rider_rating where rating_version_id = ${v.id} and status in ('classified', 'inactive')`;
  return row?.n ?? 0;
}

async function ridersBody(lang: Lang, part: number): Promise<string | null> {
  const v = await indexVersion();
  if (!v) return null;
  const rows = await db()<{ slug: string, lastmod: string | null }[]>`
    select ri.slug, (select max(date)::text from rating_change rc where rc.rating_version_id = ${v.id} and rc.rider_id = ri.id) as lastmod
    from rider_rating rr join rider ri on ri.id = rr.rider_id
    where rr.rating_version_id = ${v.id} and rr.status in ('classified', 'inactive')
    order by ri.id offset ${(part - 1) * PER_FILE} limit ${PER_FILE}`;
  if (!rows.length && part > 1) return null;
  return wrap(rows.map((r) => urlEntry(
    riderPath(lang, r.slug),
    { fr: riderPath('fr', r.slug), en: riderPath('en', r.slug) },
    r.lastmod,
  )));
}

// ---------------------------------------------------------------------------------------------
// Races: the index and the series

async function seriesRows(): Promise<{ slug: string, lastmod: string | null }[]> {
  // A series is listed when one of its classifications has a finisher with a rank: the sheet's
  // own rule for a published result (loadSheet keeps FIN rows with a rank).
  return db()<{ slug: string, lastmod: string | null }[]>`
    select s.slug,
           (greatest(max(co.updated_at), max(coalesce(c.results_changed_at, c.results_fetched_at)))
             at time zone 'Europe/Paris')::date::text as lastmod
    from race_series s
    join competition co on co.series_id = s.id
    left join race ra on ra.competition_id = co.id
    left join classification c on c.race_id = ra.id
    group by s.id, s.slug
    having bool_or(c.cancelled is not true and exists (
      select 1 from result r where r.classification_id = c.id and r.status = 'FIN' and r.rank is not null))
    order by s.slug`;
}

async function racesEntries(): Promise<string[]> {
  const rows = await seriesRows();
  const newest = rows.reduce<string | null>((max, r) => later(max, r.lastmod), null);
  return [
    ...pairEntries((lang) => PAGES.races[lang], newest),
    ...rows.flatMap((r) => pairEntries((lang) => seriesPath(lang, r.slug), r.lastmod)),
  ];
}

// ---------------------------------------------------------------------------------------------
// Editions

async function editionsEntries(): Promise<string[]> {
  // One edition per series and calendar year of its start (competition.edition_year), the
  // competitions of that year merged, as loadEdition does.
  const rows = await db()<{ slug: string, year: number, lastmod: string | null }[]>`
    select s.slug, co.edition_year as year,
           (greatest(max(co.updated_at), max(coalesce(c.results_changed_at, c.results_fetched_at)))
             at time zone 'Europe/Paris')::date::text as lastmod
    from competition co
    join race_series s on s.id = co.series_id
    left join race ra on ra.competition_id = co.id
    left join classification c on c.race_id = ra.id
    group by s.id, s.slug, co.edition_year
    having bool_or(c.cancelled is not true and exists (
      select 1 from result r where r.classification_id = c.id and r.status = 'FIN' and r.rank is not null))
    order by s.slug, co.edition_year`;
  return rows.flatMap((r) => pairEntries((lang) => editionPath(lang, r.slug, r.year), r.lastmod));
}

async function editionsCount(): Promise<number> {
  const [row] = await db()<{ n: number }[]>`
    select count(*)::int as n from (select distinct series_id, edition_year from competition where series_id is not null) e`;
  return (row?.n ?? 0) * LANGS.length;
}

// ---------------------------------------------------------------------------------------------
// Stages

type StagePage = { series: string, year: number, slug: string, lastmod: string | null };

/**
 * The indexable stage pages of the editions that started in `year`. Each edition is read through
 * loadEdition itself (src/server/races.ts), so the sitemap lists exactly the slugs the stage route
 * answers: `race.stage_slug`, else stageSlugOf, the first race of a slug winning, the general
 * classification set apart, communiqués without a classification. A stage is listed when its
 * sheet has rows (a ranked finisher, loadSheet's rule); the single race of a one-day edition is
 * left out, its sheet being the edition page's (loadEditionPage's rule).
 */
async function stagePages(year: number): Promise<StagePage[]> {
  const sql = db();
  const [editions, sheets] = await Promise.all([
    sql<{ id: number, slug: string, name: string, kind: string, country_code: string | null, country_iso2: string | null }[]>`
      select distinct s.id, s.slug, s.name, s.kind, s.country_code, s.country_iso2
      from race_series s join competition co on co.series_id = s.id
      where co.edition_year = ${year}
      order by s.slug`,
    sql<{ id: number, lastmod: string | null }[]>`
      select c.id,
             (greatest(co.updated_at, coalesce(c.results_changed_at, c.results_fetched_at))
               at time zone 'Europe/Paris')::date::text as lastmod
      from competition co
      join race ra on ra.competition_id = co.id
      join classification c on c.race_id = ra.id
      where co.edition_year = ${year} and co.series_id is not null and c.row_count > 0
        and exists (select 1 from result r where r.classification_id = c.id and r.status = 'FIN' and r.rank is not null)`,
  ]);
  const published = new Map(sheets.map((s) => [s.id, s.lastmod]));
  const loaded = await Promise.all(editions.map((s) => loadEdition({
    id: s.id,
    slug: s.slug,
    name: s.name,
    nameFr: null,
    nameEn: null,
    kind: s.kind,
    countryCode: s.country_code,
    countryIso2: s.country_iso2,
  }, year)));

  const pages: StagePage[] = [];
  // Only slugs that the stage routes answer in both languages.
  const routed = (slug: string) => stageSlugFromUrl('fr', slug) === slug
    && stageSlugFromUrl('en', stageSlugFor('en', slug)) === slug;
  loaded.forEach((edition) => {
    if (!edition || (edition.competition.kind !== 'stage_race' && edition.stages.length === 1)) return;
    edition.stages.forEach((stage) => {
      const id = stage.classificationId;
      if (id === null || !published.has(id) || !routed(stage.slug)) return;
      pages.push({
        series: edition.series.slug, year, slug: stage.slug, lastmod: published.get(id) ?? null,
      });
    });
  });
  return pages;
}

async function stagesEntries(year: number): Promise<string[]> {
  const pages = await stagePages(year);
  return pages.flatMap((p) => pairEntries((lang) => stagePath(lang, p.series, p.year, p.slug), p.lastmod));
}

/** The edition years that have published classifications, with an upper bound of their entries. */
async function stageYears(): Promise<{ year: number, bound: number }[]> {
  const rows = await db()<{ year: number, n: number }[]>`
    select co.edition_year as year, count(*)::int as n
    from competition co
    join race ra on ra.competition_id = co.id
    join classification c on c.race_id = ra.id
    where co.series_id is not null and c.row_count > 0 and c.cancelled is not true
    group by co.edition_year
    order by co.edition_year`;
  return rows.map((r) => ({ year: r.year, bound: r.n * LANGS.length }));
}

// ---------------------------------------------------------------------------------------------
// Calendar

async function calendarEntries(): Promise<string[]> {
  // A season has content when it holds competitions (past races and their winners) or entries of
  // the uci.org calendar (upcoming races). Its lastmod: the latest change of either.
  const rows = await db()<{ season: number, lastmod: string | null }[]>`
    select season, (max(t) at time zone 'Europe/Paris')::date::text as lastmod
    from (
      select co.season, greatest(max(co.updated_at), max(coalesce(c.results_changed_at, c.results_fetched_at))) as t
      from competition co
      left join race ra on ra.competition_id = co.id
      left join classification c on c.race_id = ra.id
      group by co.season
      union all
      select season, max(updated_at) as t from calendar_entry group by season
    ) s
    group by season
    order by season`;
  return rows.flatMap((r) => pairEntries((lang) => calendarPath(lang, r.season), r.lastmod));
}

// ---------------------------------------------------------------------------------------------
// The index and the files

/**
 * The names of the sitemap files: pages, races, editions, stages-<year>, calendar, then
 * riders-fr-1..n and riders-en-1..n. A family past PER_FILE entries adds `-2`, `-3`...
 */
export async function SITEMAPS(): Promise<string[]> {
  const [riders, series, editions, years] = await Promise.all([
    indexableCount(),
    db()<{ n: number }[]>`select count(*)::int as n from race_series`,
    editionsCount(),
    stageYears(),
  ]);
  const names = ['pages'];
  const family = (base: string, entries: number) => {
    for (let i = 1; i <= partsFor(entries); i += 1) names.push(partName(base, i));
  };
  family('races', ((series[0]?.n ?? 0) + 1) * LANGS.length);
  family('editions', editions);
  for (const y of years) family(`stages-${y.year}`, y.bound);
  names.push('calendar');
  const riderParts = partsFor(riders);
  for (const lang of LANGS) for (let i = 1; i <= riderParts; i += 1) names.push(`riders-${lang}-${i}`);
  return names;
}

// ---------------------------------------------------------------------------------------------
// Memo

/**
 * Sitemap bodies kept in process memory until the index version changes (indexVersion's etag,
 * computed nightly). Without it, one GET of a stage sitemap runs loadEdition for every edition
 * of the year (close to a thousand queries on a pool shared with every page render). The map
 * stays bounded: a null result (a 404) or a rejected promise is dropped, and a new etag empties it.
 */
const memoCache = new Map<string, { etag: string, body: Promise<unknown> }>();

async function memo<T>(key: string, compute: () => Promise<T>): Promise<T> {
  const etag = (await indexVersion())?.etag ?? 'none';
  const hit = memoCache.get(key);
  if (hit?.etag === etag) return hit.body as Promise<T>;
  for (const [k, entry] of memoCache) if (entry.etag !== etag) memoCache.delete(k);
  const body = compute();
  memoCache.set(key, { etag, body });
  const drop = () => {
    if (memoCache.get(key)?.body === body) memoCache.delete(key);
  };
  body.then((value) => { if (value === null) drop(); }, drop);
  return body;
}

export function sitemapBody(name: string): Promise<string | null> {
  return memo(`body:${name}`, () => computeSitemapBody(name));
}

async function computeSitemapBody(name: string): Promise<string | null> {
  if (name === 'pages') {
    return wrap(FIXED.flatMap((key) => LANGS.map((lang) => urlEntry(PAGES[key][lang], PAGES[key]))));
  }
  if (name === 'calendar') return wrap(await calendarEntries());

  const family = /^(races|editions)(?:-([2-9]|[1-9][0-9]+))?$/.exec(name);
  if (family) {
    const part = Number(family[2] ?? 1);
    return partBody(family[1] === 'races' ? await racesEntries() : await editionsEntries(), part);
  }

  const stages = /^stages-(\d{4})(?:-([2-9]|[1-9][0-9]+))?$/.exec(name);
  if (stages) {
    const year = Number(stages[1]);
    const part = Number(stages[2] ?? 1);
    const years = await stageYears();
    if (!years.some((y) => y.year === year)) return null;
    // Cached per year too, so that a part past the end (a 404) does not reload every edition.
    return partBody(await memo(`stages:${year}`, () => stagesEntries(year)), part);
  }

  const riders = /^riders-(fr|en)-([1-9][0-9]*)$/.exec(name);
  if (riders) return ridersBody(riders[1] as Lang, Number(riders[2]));
  return null;
}
