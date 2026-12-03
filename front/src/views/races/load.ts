import { db } from '../../server/db';
import { indexVersion, type IndexVersion } from '../../server/index-data';
import { competitionName } from '../../i18n/races';
import { nationName } from '../../i18n/format';
import type { Lang } from '../../i18n/language';
import type { RaceCountWord, RaceGroupKey } from '../../content/races';
import type { Competition } from '../../server/races';
import { eventSlug, type EditionRace } from './sheet';

/**
 * The races index (/courses/): every series with its latest class, the year of its latest win
 * and that winner, grouped the way a fan looks for a race. One query for the lines, one for the
 * totals. A series' class and group come from its latest edition that has started; its winner
 * from its latest classification that names one (the final GC of a stage race, the single race
 * of a one-day race, the road race of a championship), with the races of that edition when it is
 * not a stage race, so the winner's name opens his line on the right sheet (decisions-3, E1).
 */

export type RaceLine = {
  slug: string,
  /** The series' name in the reader's language (a championship by its country or continent). */
  name: string,
  classCode: string,
  /** The latest edition that has a winner, else the latest edition. */
  year: number,
  /** The winner, and the stage slug of the sheet that prints his win (null: the edition page). */
  winner: { slug: string, name: string, stage: string | null } | null,
};

export type RaceGroup = {
  key: RaceGroupKey,
  championships: boolean,
  /** The word that counts the group's lines: the world group holds the Olympic Games too. */
  countWord: RaceCountWord,
  /** The long groups (class 1, class 2, continental and national championships) print closed. */
  folded: boolean,
  /** A class plate prints after a race's name only when it tells something (decisions-2, D3):
   * never in a group defined by its class (WorldTour, ProSeries, class 1, class 2), and in the
   * other groups only when their races do not all share one class. */
  classPlates: boolean,
  lines: RaceLine[],
};

export type RacesData = {
  version: IndexVersion | null,
  groups: RaceGroup[],
  seriesCount: number,
  editionsCount: number,
  /** The latest year a line prints: that year is plain text, an older one a plate (D3). */
  latestYear: number | null,
};

const ORDER: RaceGroupKey[] = [
  'grandTours', 'wtStage', 'wtOneDay', 'proSeries', 'class1', 'class2', 'world', 'continental', 'national',
];
const CHAMPIONSHIPS = new Set<RaceGroupKey>(['world', 'continental', 'national']);
/** Groups printed in calendar order; the others alphabetically (national championships by country). */
const BY_CALENDAR = new Set<RaceGroupKey>(['grandTours', 'wtStage', 'wtOneDay']);
/** Groups printed closed (a <details>): the phone page is the WorldTour and ProSeries tables first. */
const FOLDED = new Set<RaceGroupKey>(['class1', 'class2', 'continental', 'national']);
/** Groups defined by their class: a class plate after the name would repeat the group's band. */
const BY_CLASS = new Set<RaceGroupKey>(['wtStage', 'wtOneDay', 'proSeries', 'class1', 'class2']);

type Row = {
  slug: string, series_name: string, series_kind: string, series_iso2: string | null,
  latest_name: string, class_code: string, is_grand_tour: boolean, latest_iso2: string | null,
  latest_year: number, month_day: string,
  win_year: number | null, win_slug: string | null, win_name: string | null,
  win_kind: Competition['kind'] | null, win_race: number | null, win_races: EditionRace[] | null,
};

function groupOf(r: Row): RaceGroupKey {
  if (r.series_kind === 'world_championship' || r.series_kind === 'olympic') return 'world';
  if (r.series_kind === 'continental_championship') return 'continental';
  if (r.series_kind === 'national_championship') return 'national';
  // competition.is_grand_tour misses the Giro in the collected data ("Giro d'Italia" is false
  // on every edition, 2026-12-02): its name stands in until the collector flags it.
  if (r.is_grand_tour || /^giro d.italia$/i.test(r.latest_name.trim())) return 'grandTours';
  const c = r.class_code;
  if (c === '2.UWT') return 'wtStage';
  if (c === '1.UWT') return 'wtOneDay';
  if (c === 'CM' || c === 'JO') return 'world';
  if (c === 'CC') return 'continental';
  if (c === 'CN') return 'national';
  if (/Pro|HC/.test(c)) return 'proSeries';
  if (c.endsWith('.1')) return 'class1';
  return 'class2';
}

export async function loadRaces(lang: Lang): Promise<RacesData | null> {
  const sql = db();
  const [rows, totals, version] = await Promise.all([
    sql<Row[]>`
      with latest as (
        select distinct on (series_id) series_id, name, class_code, is_grand_tour, country_iso2,
               edition_year, to_char(start_date, 'MM-DD') as month_day
        from competition
        where series_id is not null
        order by series_id, (start_date <= current_date) desc, start_date desc
      ),
      win as (
        select distinct on (co.series_id) co.series_id, co.edition_year, co.kind, c.race_id, w.slug, w.display_name
        from classification c
        join competition co on co.id = c.competition_id
        join rider w on w.id = c.winner_rider_id
        where not c.cancelled
          and co.series_id is not null
          and (case when co.kind = 'stage_race' then c.kind = 'gc_final'
                    else c.kind in ('one_day', 'one_day_itt', 'championship_road_race', 'olympic_road_race') end)
        order by co.series_id, c.date desc, c.id desc
      )
      select s.slug, s.name as series_name, s.kind as series_kind, s.country_iso2 as series_iso2,
             l.name as latest_name, l.class_code, l.is_grand_tour, l.country_iso2 as latest_iso2,
             l.edition_year as latest_year, l.month_day,
             win.edition_year as win_year, win.slug as win_slug, win.display_name as win_name,
             win.kind as win_kind, win.race_id as win_race, yr.races as win_races
      from race_series s
      join latest l on l.series_id = s.id
      left join win on win.series_id = s.id
      -- The races of the winning edition outside a stage race: an edition split into events (a
      -- championship's time trial and road race) prints one sheet per event.
      left join lateral (
        select json_agg(json_build_object('id', ra.id, 'name', ra.name, 'type', ra.race_type_code, 'slug', ra.stage_slug)
                        order by ra.date, ra.stage_order nulls last, ra.id) as races
        from competition c2
        join race ra on ra.competition_id = c2.id
        where win.kind <> 'stage_race' and c2.series_id = s.id and c2.edition_year = win.edition_year
      ) yr on true`,
    sql<{ series: number, editions: number }[]>`
      select count(distinct series_id)::int as series,
             count(distinct (series_id, edition_year))::int as editions
      from competition
      where series_id is not null and start_date <= current_date`,
    indexVersion(),
  ]);

  const collator = new Intl.Collator(lang === 'fr' ? 'fr' : 'en', { sensitivity: 'base' });
  const buckets = new Map<RaceGroupKey, { line: RaceLine, sortKey: string }[]>();
  for (const r of rows) {
    const key = groupOf(r);
    const championship = CHAMPIONSHIPS.has(key);
    const iso2 = r.series_iso2 ?? r.latest_iso2;
    const name = championship ? competitionName(lang, r.class_code, r.latest_name, iso2) : r.series_name;
    const line: RaceLine = {
      slug: r.slug,
      name,
      classCode: r.class_code,
      year: r.win_year ?? r.latest_year,
      winner: r.win_slug && r.win_name
        ? {
          slug: r.win_slug,
          name: r.win_name,
          stage: r.win_kind && r.win_kind !== 'stage_race'
            ? eventSlug(r.win_races ?? [], r.win_race, r.win_kind)
            : null,
        }
        : null,
    };
    let sortKey = name;
    if (BY_CALENDAR.has(key)) sortKey = r.month_day;
    else if (key === 'national') sortKey = nationName(iso2, lang) ?? name;
    buckets.set(key, [...(buckets.get(key) ?? []), { line, sortKey }]);
  }

  const groups: RaceGroup[] = ORDER.filter((k) => buckets.has(k)).map((key): RaceGroup => {
    const list = buckets.get(key)!;
    const byKey = BY_CALENDAR.has(key)
      ? (a: string, b: string) => a.localeCompare(b)
      : (a: string, b: string) => collator.compare(a, b);
    list.sort((a, b) => byKey(a.sortKey, b.sortKey) || collator.compare(a.line.name, b.line.name));
    const championships = CHAMPIONSHIPS.has(key);
    let countWord: RaceCountWord = championships ? 'championships' : 'races';
    if (key === 'world') countWord = 'events';
    return {
      key,
      championships,
      countWord,
      folded: FOLDED.has(key),
      classPlates: !BY_CLASS.has(key) && new Set(list.map((x) => x.line.classCode)).size > 1,
      lines: list.map((x) => x.line),
    };
  });
  const years = groups.flatMap((g) => g.lines.map((l) => l.year));

  return {
    version,
    groups,
    seriesCount: totals[0]?.series ?? 0,
    editionsCount: totals[0]?.editions ?? 0,
    latestYear: years.length > 0 ? Math.max(...years) : null,
  };
}
