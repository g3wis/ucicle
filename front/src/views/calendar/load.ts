import { db } from '../../server/db';
import { indexVersion, type IndexVersion } from '../../server/index-data';
import { competitionName } from '../../i18n/races';
import {
  editionPath, seriesPath, sheetRowAnchor, stagePath,
} from '../../app/nav';
import { stageSlugOf, type Competition, type RiderLink } from '../../server/races';
import type { Lang } from '../../i18n/language';

/**
 * The calendar, /calendrier/<saison>/ (.bunshin/direction.md, "First viewport", calendar). A UCI
 * season runs from mid-October to mid-October and is named by the year it ends in
 * (functions/SCHEMA.md, `competition.season`). Past races come from `competition` (UCI DataRide)
 * with their winner; upcoming ones from `calendar_entry` (uci.org), minus those DataRide already
 * lists (through `calendar_entry.competition_id`, then by series and start date). Every day is ISO
 * text ("2026-12-02"); "today" is the day in Paris.
 */

/** The first season of the data (the index's warm-up season). */
const FIRST_SEASON = 2019;

export type CalendarRace = {
  key: string,
  /** The competition's name: the UCI's, a championship's in the reader's language. */
  name: string,
  classCode: string | null,
  /** The UCI's three-letter code ("FRA", "GER") and the ISO alpha-2 for the spoken name. */
  countryCode: string | null,
  countryIso2: string | null,
  startDate: string,
  endDate: string,
  /** Calendar year of the start: the edition's key. */
  year: number,
  cancelled: boolean,
  /**
   * The edition page once the edition has started; before, the race page (its winners since 2019)
   * when the series has one; null for a cancelled race or a race without a page.
   */
  href: string | null,
  /** The GC winner of a stage race, else the race's winner (a championship: its road race). */
  winner: RiderLink | null,
  /**
   * The winner's line on the sheet of that result (decisions-3, E1): the edition page for a GC, a
   * one-day race or an edition of one race, else the event's own sheet; null without a race page.
   */
  winnerSheet: string | null,
  /** Where the row comes from: UCI DataRide (`competition`) or uci.org (`calendar_entry`). */
  source: 'dataride' | 'uci',
};

export type CalendarData = {
  season: number,
  /**
   * The index version, its ETag extended with today's date and the calendar's fetch time: the
   * page changes at midnight (the "today" rule) and with each nightly uci.org read.
   */
  version: IndexVersion | null,
  today: string,
  firstSeason: number,
  lastSeason: number,
  /** First and last day of the season's races; null for a season without any. */
  span: { start: string, end: string } | null,
  /** The season holds today. */
  current: boolean,
  /** In date order (start, then end, then name). */
  races: CalendarRace[],
  /** End of the latest successful DataRide collection (Paris day). */
  dataRideCollected: string | null,
  /** Latest uci.org read of this season's calendar (Paris day); null when none is stored. */
  uciFetched: string | null,
};

/** Today in Paris, "YYYY-MM-DD". */
function parisToday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** The season of the mid-October rule, when the data says nothing. */
function seasonByRule(today: string): number {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const d = Number(today.slice(8, 10));
  return m > 10 || (m === 10 && d >= 15) ? y + 1 : y;
}

/**
 * The season of today, for the 302 of /calendrier/: the season whose races span today, else the
 * mid-October rule.
 */
export async function currentSeason(): Promise<number> {
  const today = parisToday();
  try {
    const [row] = await db()<{ season: number }[]>`
      select season from (
        select season, start_date, end_date from competition
        union all
        select season, start_date, end_date from calendar_entry
      ) x
      group by season
      having min(start_date) <= ${today}::date and max(end_date) >= ${today}::date
      order by season desc limit 1`;
    if (row) return row.season;
  } catch {
    // The database does not answer: the rule still gives a page.
  }
  return seasonByRule(today);
}

type CompetitionRow = {
  id: number, name: string, class_code: string, kind: string,
  country_code: string | null, country_iso2: string | null,
  start_date: string, end_date: string, year: number,
  series_id: number | null, series_slug: string | null,
  cancelled: boolean,
  w_kind: string | null, w_id: number | null, w_slug: string | null, w_name: string | null,
  w_nation_code: string | null, w_nation_iso2: string | null,
  w_stage_slug: string | null, w_race_name: string | null, w_race_type: string | null,
  /** The competition's races with an individual result (team time trials and relays left out). */
  solo_races: number,
};

type EntryRow = {
  id: number, name: string, class_code: string | null,
  country_code: string | null, country_iso2: string | null,
  start_date: string, end_date: string, year: number,
  series_id: number | null, cancelled: boolean,
  /** The series' slug, only when its race page exists (a competition of the series is stored). */
  series_slug: string | null,
};

/** Which result names a race's winner: the final GC first, then a road race, then a time trial. */
const WINNER_RANK: Record<string, number> = {
  gc_final: 0,
  one_day: 1,
  championship_road_race: 1,
  olympic_road_race: 1,
  one_day_itt: 2,
  championship_itt: 2,
  olympic_itt: 2,
};

const byDate = (a: CalendarRace, b: CalendarRace) => (
  a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate) || a.name.localeCompare(b.name)
);

export async function loadCalendar(lang: Lang, seasonText: string): Promise<CalendarData | null> {
  if (!/^\d{4}$/.test(seasonText)) return null;
  const season = Number(seasonText);
  const sql = db();
  const today = parisToday();

  const [bounds] = await sql<{ last: number | null }[]>`
    select max(season)::int as last from (
      select season from competition union all select season from calendar_entry
    ) x`;
  const lastSeason = Math.max(bounds?.last ?? FIRST_SEASON, FIRST_SEASON);
  if (season < FIRST_SEASON || season > lastSeason) return null;

  const comps = await sql<CompetitionRow[]>`
    select c.id, c.name, c.class_code, c.kind, c.country_code, c.country_iso2,
           c.start_date::text, c.end_date::text, extract(year from c.start_date)::int as year,
           c.series_id, s.slug as series_slug,
           (coalesce(k.n > 0 and k.n = k.cancelled, false)
             or exists (select 1 from calendar_entry e where e.competition_id = c.id and e.cancelled)) as cancelled,
           w.kind as w_kind, w.id as w_id, w.slug as w_slug, w.name as w_name,
           w.nation_code as w_nation_code, w.nation_iso2 as w_nation_iso2,
           w.stage_slug as w_stage_slug, w.race_name as w_race_name, w.race_type as w_race_type,
           (select count(*)::int from race r2
            where r2.competition_id = c.id and coalesce(r2.race_type_code, '') not in ('TTT', 'TTM')
              and r2.name !~* 'team time trial|mixed relay') as solo_races
    from competition c
    left join race_series s on s.id = c.series_id
    left join lateral (
      select count(*)::int as n, count(*) filter (where cl.cancelled)::int as cancelled
      from classification cl where cl.competition_id = c.id
    ) k on true
    left join lateral (
      select cl.kind, ri.id, ri.slug, ri.display_name as name, ri.nation_code, ri.nation_iso2,
             ra.stage_slug, ra.name as race_name, ra.race_type_code as race_type
      from classification cl join rider ri on ri.id = cl.winner_rider_id
      left join race ra on ra.id = cl.race_id
      where cl.competition_id = c.id and not cl.cancelled
        and cl.kind in ('gc_final', 'one_day', 'one_day_itt', 'championship_road_race', 'championship_itt',
                        'olympic_road_race', 'olympic_itt')
      order by case cl.kind when 'gc_final' then 0
                            when 'one_day' then 1 when 'championship_road_race' then 1 when 'olympic_road_race' then 1
                            else 2 end,
               cl.date desc
      limit 1
    ) w on true
    where c.season = ${season}
    order by c.start_date, c.id`;

  const entries = await sql<EntryRow[]>`
    select e.id, e.name, e.class_code, e.country_code, e.country_iso2,
           e.start_date::text, e.end_date::text, extract(year from e.start_date)::int as year,
           e.series_id, e.cancelled,
           case when exists (select 1 from competition c where c.series_id = e.series_id)
                then s.slug end as series_slug
    from calendar_entry e
    left join race_series s on s.id = e.series_id
    where e.season = ${season}
      and not exists (select 1 from competition c where c.id = e.competition_id)
      and not exists (
        select 1 from competition c where c.series_id = e.series_id and c.start_date = e.start_date
      )
    order by e.start_date, e.id`;

  const [stamps] = await sql<{ collected: string | null, fetched: string | null }[]>`
    select
      (select (max(finished_at) at time zone 'Europe/Paris')::date::text
       from job_run where status in ('success', 'partial') and kind in ('collect_full', 'collect_recent')) as collected,
      (select (max(fetched_at) at time zone 'Europe/Paris')::date::text
       from calendar_entry where season = ${season}) as fetched`;

  // One row per edition: a championship's time trial and road race (two competitions of one
  // series the same calendar year) are one race of the calendar, as on the edition page.
  const groups = new Map<string, CompetitionRow[]>();
  for (const c of comps) {
    const key = c.series_id ? `s${c.series_id}-${c.year}` : `c${c.id}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }

  // A race to come links to its race page (its winners since 2019), a race started to its edition.
  const raceHref = (slug: string | null, startDate: string, year: number, cancelled: boolean): string | null => {
    if (!slug || cancelled) return null;
    return startDate > today ? seriesPath(lang, slug) : editionPath(lang, slug, year);
  };

  // The winner's line, by the edition page's own rules (src/server/races.ts, loadEdition, and the
  // rider page's sheetHrefOf): a final GC sits on the edition page; an edition of one race is its
  // own sheet; an edition of several races (a championship's time trial and road race) gives each
  // its sheet ("course", "contre-la-montre").
  const winnerSheet = (won: CompetitionRow, editionRaces: number): string | null => {
    if (!won.series_slug || !won.w_slug) return null;
    const edition = editionPath(lang, won.series_slug, won.year);
    const anchor = sheetRowAnchor(won.w_slug);
    if (won.w_kind === 'gc_final' || editionRaces <= 1) return `${edition}${anchor}`;
    const slug = (won.w_stage_slug && won.w_stage_slug !== 'classement-general' ? won.w_stage_slug : null)
      ?? stageSlugOf(won.w_race_name ?? '', won.kind as Competition['kind'], won.w_race_type);
    return slug ? `${stagePath(lang, won.series_slug, won.year, slug)}${anchor}` : `${edition}${anchor}`;
  };

  const races: CalendarRace[] = [];
  for (const [key, rows] of groups) {
    const main = rows.find((r) => r.kind === 'stage_race') ?? rows[0];
    const startDate = rows.map((r) => r.start_date).sort()[0];
    const endDate = rows.map((r) => r.end_date).sort().at(-1)!;
    const won = rows
      .filter((r) => r.w_id && r.w_slug && r.w_name && r.w_kind)
      .sort((a, b) => (WINNER_RANK[a.w_kind!] ?? 3) - (WINNER_RANK[b.w_kind!] ?? 3))[0];
    const cancelled = rows.every((r) => r.cancelled);
    races.push({
      key,
      name: competitionName(lang, main.class_code, main.name, main.country_iso2),
      classCode: main.class_code,
      countryCode: main.country_code,
      countryIso2: main.country_iso2,
      startDate,
      endDate,
      year: main.year,
      cancelled,
      href: raceHref(main.series_slug, startDate, main.year, cancelled),
      winner: won && !cancelled
        ? {
          id: won.w_id!,
          slug: won.w_slug!,
          name: won.w_name!,
          nationCode: won.w_nation_code,
          nationIso2: won.w_nation_iso2,
        }
        : null,
      winnerSheet: won && !cancelled ? winnerSheet(won, rows.reduce((n, r) => n + r.solo_races, 0)) : null,
      source: 'dataride',
    });
  }

  // An edition DataRide already lists under another start date (a championship's two days).
  const listed = (e: EntryRow) => e.series_id !== null && !!groups.get(`s${e.series_id}-${e.year}`)?.some(
    (c) => c.start_date <= e.end_date && c.end_date >= e.start_date,
  );
  for (const e of entries.filter((x) => !listed(x))) {
    races.push({
      key: `e${e.id}`,
      name: competitionName(lang, e.class_code ?? '', e.name, e.country_iso2),
      classCode: e.class_code,
      countryCode: e.country_code,
      countryIso2: e.country_iso2,
      startDate: e.start_date,
      endDate: e.end_date,
      year: e.year,
      cancelled: e.cancelled,
      // DataRide has not published this edition: its page does not exist yet, the race page does.
      href: e.series_slug && !e.cancelled ? seriesPath(lang, e.series_slug) : null,
      winner: null,
      winnerSheet: null,
      source: 'uci',
    });
  }
  races.sort(byDate);

  const span = races.length
    ? { start: races[0].startDate, end: races.map((r) => r.endDate).sort().at(-1)! }
    : null;
  const current = !!span && span.start <= today && span.end >= today;

  const version = await indexVersion();
  return {
    season,
    version: version ? { ...version, etag: `${version.etag}-${today}-${stamps?.fetched ?? 'none'}` } : null,
    today,
    firstSeason: FIRST_SEASON,
    lastSeason,
    span,
    current,
    races,
    dataRideCollected: stamps?.collected ?? null,
    uciFetched: stamps?.fetched ?? null,
  };
}
