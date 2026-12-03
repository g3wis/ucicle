import type { Lang } from '../../i18n/language';
import { db } from '../../server/db';
import {
  classifiedCount, indexVersion, type IndexVersion, type RatingStatus,
} from '../../server/index-data';
import { foldSearch } from '../../i18n/format';
import { rankAnchor } from '../../app/nav';
import type { Competition, SeriesRef } from '../../server/races';

/** A rider found by name: what the search page and the field's list print. */
export type RiderMatch = {
  id: number,
  slug: string,
  name: string,
  nationCode: string | null,
  nationIso2: string | null,
  /** The team of his latest result outside championships and the Olympics, in the UCI's capitals. */
  team: string | null,
  /** His current index (frozen while inactive); null when no classification of his is counted. */
  index: number | null,
  /** His rank in the published ranking; null when he is not in it. */
  rank: number | null,
  /** Null when no classification of his is counted. */
  status: RatingStatus | null,
};

/** The shortest folded query that searches (fewer letters list half the peloton). */
export const MIN_QUERY = 2;
/** The longest query read: a name, never a page of text. */
export const MAX_QUERY = 120;

/**
 * Riders whose folded name (`rider.search_name`) holds every word of the query, at most `limit`.
 * Order: the query starting the name or one of its words first, then every word starting a word
 * ("pogacar tadej"), then any match inside the name; within each, ranked riders by rank, then the
 * others by index, riders without any rating last. `total` counts every match.
 */
export async function searchRiders(
  version: IndexVersion | null,
  query: string,
  limit: number,
): Promise<{ riders: RiderMatch[], total: number }> {
  const folded = foldSearch(query.slice(0, MAX_QUERY));
  if (folded.replace(/ /g, '').length < MIN_QUERY) return { riders: [], total: 0 };
  const words = folded.split(' ').filter(Boolean);
  // foldSearch leaves only [a-z0-9 ]: no LIKE wildcard can come from the query.
  const contains = words.map((w) => `%${w}%`);
  const wordStarts = words.map((w) => `% ${w}%`);
  const versionId = version?.id ?? 0;
  const asOf = version?.asOf ?? '1900-01-01';
  const sql = db();
  const rows = await sql<{
    id: number, slug: string, name: string, nation_code: string | null, nation_iso2: string | null,
    index_value: number | null, status: RatingStatus | null, rank: number | null, team: string | null,
    total: number,
  }[]>`
    with m as (
      select ri.id, ri.slug, ri.display_name as name, ri.nation_code, ri.nation_iso2,
             rr.current_index as index_value, rr.status, s.rank,
             case
               when (' ' || ri.search_name) like ${`% ${folded}%`} then 0
               when (' ' || ri.search_name) like all(${wordStarts}::text[]) then 1
               else 2
             end as tier,
             count(*) over ()::int as total
      from rider ri
      left join rider_rating rr on rr.rider_id = ri.id and rr.rating_version_id = ${versionId}
      left join ranking_snapshot s
        on s.rating_version_id = ${versionId} and s.date = ${asOf} and s.rider_id = ri.id
      where ri.search_name like all(${contains}::text[])
      order by tier, s.rank nulls last, rr.current_index desc nulls last, ri.display_name, ri.id
      limit ${limit}
    )
    select m.*, t.team_name as team
    from m
    left join lateral (
      select r.team_name from result r join classification c on c.id = r.classification_id
      where r.rider_id = m.id and r.team_name is not null
        and c.kind not like 'championship%' and c.kind not like 'olympic%'
      order by c.date desc, c.id desc limit 1
    ) t on true
    order by m.tier, m.rank nulls last, m.index_value desc nulls last, m.name, m.id`;
  return {
    total: rows[0]?.total ?? 0,
    riders: rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      nationCode: r.nation_code,
      nationIso2: r.nation_iso2,
      team: r.team,
      index: r.index_value,
      rank: r.rank,
      status: r.status,
    })),
  };
}

/** How many riders the search page lists. */
export const PAGE_RESULTS = 50;
/** How many races the search page lists. */
export const PAGE_SERIES = 20;
/** The riders come before the races when the best rider match ranks this high or higher (E6). */
export const RIDERS_FIRST_RANK = 200;

/** A race found by name: the series, its latest edition (for its name, class and kind) and its span. */
export type SeriesMatch = {
  series: SeriesRef,
  kind: 'race' | 'national_championship' | 'continental_championship' | 'world_championship' | 'olympic',
  countryIso2: string | null,
  /** The latest edition's competition: seriesTitle() names the race from it. Null if none is stored. */
  latest: Competition | null,
  editions: number,
  firstYear: number | null,
  lastYear: number | null,
  /** 0: the query starts the name; 1: it starts a word; 2: every word starts a word; 3: inside. */
  tier: number,
};

/**
 * The folding of foldSearch, written in SQL without the unaccent extension and without relying on
 * the database's collation (lower() only lowers ASCII under the C collation): the accented
 * letters of both cases are translated first, then the ASCII is lowered, apostrophes dropped and
 * any other run of characters turned into one space.
 */
const FOLD_GROUPS: [string, string][] = [
  ['àáâãäåāăąÀÁÂÃÄÅĀĂĄ', 'a'], ['çćĉċčÇĆĈĊČ', 'c'], ['ďđĎĐ', 'd'], ['èéêëēĕėęěÈÉÊËĒĔĖĘĚ', 'e'],
  ['ĝğġģĜĞĠĢ', 'g'], ['ĥħĤĦ', 'h'], ['ìíîïĩīĭįıÌÍÎÏĨĪĬĮİ', 'i'], ['ĵĴ', 'j'], ['ķĶ', 'k'],
  ['ĺļľŀłĹĻĽĿŁ', 'l'], ['ñńņňÑŃŅŇ', 'n'], ['òóôõöøōŏőÒÓÔÕÖØŌŎŐ', 'o'], ['ŕŗřŔŖŘ', 'r'],
  ['śŝşšșŚŜŞŠȘ', 's'], ['ţťŧțŢŤŦȚ', 't'], ['ùúûüũūŭůűųÙÚÛÜŨŪŬŮŰŲ', 'u'], ['ŵŴ', 'w'],
  ['ýÿŷÝŸŶ', 'y'], ['źżžŹŻŽ', 'z'],
];
const FOLD_FROM = FOLD_GROUPS.map(([from]) => from).join('');
const FOLD_TO = FOLD_GROUPS.map(([from, to]) => to.repeat([...from].length)).join('');

type SeriesRow = {
  id: number, slug: string, name: string, kind: SeriesMatch['kind'], country_code: string | null,
  country_iso2: string | null, tier: number, total: number, editions: number,
  first_year: number | null, last_year: number | null,
  c_id: number | null, c_name: string | null, c_class_code: string | null, c_kind: Competition['kind'] | null,
  c_is_grand_tour: boolean | null, c_country_code: string | null, c_country_iso2: string | null,
  c_start_date: string | null, c_end_date: string | null, c_season: number | null,
};

/**
 * Race series whose folded name (`race_series.name`) holds every word of the query, at most
 * `limit`, ranked by match quality, then class weight, then editions (decision E6): the query
 * starting the name first, then starting one of its words, then every word starting a word, then
 * any match inside; within a tier the weight of the latest edition's class, then the series with
 * the most editions, then the name. The class weight: the WorldTour first (with its peers, the
 * world championships and the Olympics), then the ProSeries and the old HC (with the continental
 * championships), then the .1, then the .2, then the national championships, then a series with
 * no edition stored. `total` counts every match. 807 series: the folding runs on the table
 * without an index.
 */
export async function searchSeries(query: string, limit: number): Promise<{ series: SeriesMatch[], total: number }> {
  const folded = foldSearch(query.slice(0, MAX_QUERY));
  if (folded.replace(/ /g, '').length < MIN_QUERY) return { series: [], total: 0 };
  const words = folded.split(' ').filter(Boolean);
  const contains = words.map((w) => `%${w}%`);
  const wordStarts = words.map((w) => `% ${w}%`);
  const sql = db();
  const rows = await sql<SeriesRow[]>`
    with f as (
      select s.id, s.slug, s.name, s.kind, s.country_code, s.country_iso2,
             ' ' || trim(regexp_replace(regexp_replace(lower(translate(
               replace(replace(replace(replace(replace(s.name, 'ß', 'ss'), 'æ', 'ae'), 'Æ', 'ae'), 'œ', 'oe'), 'Œ', 'oe'),
               ${FOLD_FROM}, ${FOLD_TO})), '[''’ʼ\`]', '', 'g'), '[^a-z0-9]+', ' ', 'g')) as folded
      from race_series s
    ),
    m as (
      select f.*,
             case
               when f.folded like ${` ${folded}%`} then 0
               when f.folded like ${`% ${folded}%`} then 1
               when f.folded like all(${wordStarts}::text[]) then 2
               else 3
             end as tier,
             count(*) over ()::int as total
      from f
      where f.folded like all(${contains}::text[])
    )
    select m.id, m.slug, m.name, m.kind, m.country_code, m.country_iso2, m.tier, m.total,
           e.editions, e.first_year, e.last_year,
           c.id as c_id, c.name as c_name, c.class_code as c_class_code, c.kind as c_kind,
           c.is_grand_tour as c_is_grand_tour, c.country_code as c_country_code, c.country_iso2 as c_country_iso2,
           c.start_date::text as c_start_date, c.end_date::text as c_end_date, c.season as c_season
    from m
    left join lateral (
      select count(distinct edition_year)::int as editions, min(edition_year) as first_year, max(edition_year) as last_year
      from competition where series_id = m.id
    ) e on true
    left join lateral (
      select * from competition where series_id = m.id order by start_date desc, id desc limit 1
    ) c on true
    order by m.tier,
             case
               when c.class_code like '%UWT' or c.class_code in ('CM', 'JO') then 0
               when c.class_code like '%Pro' or c.class_code like '%HC' or c.class_code = 'CC' then 1
               when c.class_code like '%.1' then 2
               when c.class_code like '%.2' then 3
               when c.class_code = 'CN' then 4
               else 5
             end,
             e.editions desc nulls last, m.name, m.id
    limit ${limit}`;
  return {
    total: rows[0]?.total ?? 0,
    series: rows.map((r) => ({
      series: {
        id: r.id,
        slug: r.slug,
        name: r.name,
        nameFr: null,
        nameEn: null,
        kind: r.kind,
        countryCode: r.country_code,
        countryIso2: r.country_iso2,
      },
      kind: r.kind,
      countryIso2: r.country_iso2,
      latest: r.c_id === null ? null : {
        id: r.c_id,
        name: r.c_name ?? r.name,
        classCode: r.c_class_code ?? '',
        kind: r.c_kind ?? 'one_day',
        isGrandTour: r.c_is_grand_tour ?? false,
        countryCode: r.c_country_code,
        countryIso2: r.c_country_iso2,
        startDate: r.c_start_date ?? '',
        endDate: r.c_end_date ?? '',
        season: r.c_season ?? 0,
      },
      editions: r.editions ?? 0,
      firstYear: r.first_year,
      lastYear: r.last_year,
      tier: r.tier,
    })),
  };
}

export type SearchData = {
  /** The query as typed (trimmed, at most MAX_QUERY characters), printed back on the page. */
  query: string,
  /** "Aller au rang": a rank of the ranking, answered by a 302 to its strip. */
  redirect?: string,
  /** The query is too short to search. */
  short: boolean,
  riders: RiderMatch[],
  total: number,
  /** The races whose name matches (race_series.name). */
  series: SeriesMatch[],
  seriesTotal: number,
  /**
   * Which list comes first (decision E6): the riders when the best rider match is in the index's
   * top RIDERS_FIRST_RANK and the query starts a word of his name, or when no race matches; else
   * the races.
   */
  first: 'riders' | 'series',
  /** A pure number beyond the ranking: the rank asked and the ranking's size. */
  rankOut: { rank: number, count: number } | null,
};

export async function loadSearch(lang: Lang, query: string): Promise<SearchData> {
  const q = query.trim().replace(/\s+/g, ' ').slice(0, MAX_QUERY);
  const empty: SearchData = {
    query: q, short: true, riders: [], total: 0, series: [], seriesTotal: 0, first: 'riders', rankOut: null,
  };
  const version = await indexVersion();
  // A pure number is a rank ("Aller au rang"): its strip in the ranking, or a sentence if the
  // ranking does not hold it.
  if (/^[0-9]{1,6}$/.test(q)) {
    const rank = Number(q);
    const count = version ? await classifiedCount(version) : 0;
    if (rank >= 1 && rank <= count) return { ...empty, redirect: rankAnchor(lang, rank) };
    return { ...empty, short: false, rankOut: { rank, count } };
  }
  if (foldSearch(q).replace(/ /g, '').length < MIN_QUERY) return empty;
  const [{ riders, total }, { series, total: seriesTotal }] = await Promise.all([
    searchRiders(version, q, PAGE_RESULTS),
    searchSeries(q, PAGE_SERIES),
  ]);
  // The best rider match is the first of the list (searchRiders: word starts first, then by rank).
  // A query found only inside his name ("tour" in Latour) does not read as his name.
  const best = riders[0];
  const ridersFirst = best !== undefined && best.rank !== null && best.rank <= RIDERS_FIRST_RANK
    && tierOf(q, best.name) < 3;
  return {
    query: q,
    short: false,
    riders,
    total,
    series,
    seriesTotal,
    first: ridersFirst || !series.length ? 'riders' : 'series',
    rankOut: null,
  };
}

/**
 * A rider's match in the races' tiers (searchSeries): 0 the query starts the name, 1 it starts a
 * word, 2 every word starts a word, 3 inside.
 */
function tierOf(query: string, name: string): number {
  const folded = foldSearch(query);
  const target = ` ${foldSearch(name)}`;
  if (target.startsWith(` ${folded}`)) return 0;
  if (target.includes(` ${folded}`)) return 1;
  return folded.split(' ').every((w) => target.includes(` ${w}`)) ? 2 : 3;
}
