import { db } from '../../server/db';
import { indexVersion, type IndexVersion } from '../../server/index-data';
import { findSeries, type Competition, type SeriesRef } from '../../server/races';
import { competitionName } from '../../i18n/races';
import type { Lang } from '../../i18n/language';
import type { SeriesKindWord } from '../../content/series';
import { eventSlug, type EditionRace } from '../races/sheet';

/**
 * A series page (/courses/<course>/): its editions, newest first, each with its winner (the final
 * GC of a stage race, the single race of a one-day race; the road race and the time trial of a
 * championship) and its 2nd and 3rd, the title holder and the most titled rider, all computed
 * here from three queries (the competitions with their stage counts, the deciding classifications
 * with their winners, the 2nd and 3rd of those classifications). A year with no competition
 * between the first and the latest edition stays a line. A fourth query reads the races of the
 * editions that are not stage races, so a result's names open their lines on the right sheet
 * (decisions-3, E1: the edition page, or an event's own sheet when the edition is split).
 */

export type Winner = { slug: string, name: string, team: string | null };

/** A rider placed 2nd or 3rd of a deciding classification. */
export type Placed = { slug: string, name: string };

/** What an edition's deciding classification says. `stage` is the stage slug of the sheet that
 * prints it (an event of a split championship), null when the edition page is that sheet. */
export type Outcome =
  | { kind: 'winner', winner: Winner, second: Placed | null, third: Placed | null, stage: string | null }
  | { kind: 'cancelled' }
  | { kind: 'noGc' }
  | { kind: 'none' };

export type EditionLine = {
  year: number,
  /** False for a year with no competition in the data between two editions. */
  present: boolean,
  /** The class of the edition (of its main competition). */
  classCode: string | null,
  /** The UCI names of the edition that differ from the series' name (none for a championship). */
  officialNames: string[],
  startDate: string | null,
  endDate: string | null,
  /** Stages of a stage race (prologue and team time trials included); null otherwise. */
  stages: number | null,
  /** The race's winner, or a championship's road race. */
  main: Outcome,
  /** A championship's time trial; null for a race. */
  itt: Outcome | null,
};

/** `stage`: the sheet that prints the win, as in Outcome. */
export type Holder = { year: number, winner: Winner, stage: string | null };

/** A championship's titles say which event they were won in. */
export type Title = { year: number, itt: boolean };

export type MostTitled = { wins: number, riders: { slug: string, name: string, titles: Title[] }[] };

export type SeriesData = {
  series: SeriesRef,
  version: IndexVersion | null,
  /** The series' name in the reader's language. */
  name: string,
  kindWord: SeriesKindWord,
  championship: boolean,
  /** True when an edition is a stage race: the table prints the stage counts. */
  hasStages: boolean,
  countryIso2: string | null,
  /** The class of the latest edition. */
  classCode: string | null,
  /** UCI names of the editions other than the series' name, newest first. */
  otherNames: string[],
  /** The first year the winners list covers: 2019, or 2018 for an edition of the 2019 season. */
  since: number,
  /** Editions in the data (years with a competition). */
  editionsCount: number,
  /** Newest first, missing years included. */
  editions: EditionLine[],
  /** The latest winner (a championship: of the road race), and of the time trial. */
  holder: Holder | null,
  holderItt: Holder | null,
  /** Hidden (null) when no rider won twice. */
  mostTitled: MostTitled | null,
  /** When the results were last read from DataRide (ISO day). */
  fetchedAt: string | null,
};

export type SeriesResult = { kind: 'found', data: SeriesData } | { kind: 'moved', series: string } | null;

type CompetitionRow = {
  id: number, name: string, class_code: string, kind: Competition['kind'], year: number,
  start_date: string, end_date: string, country_iso2: string | null,
  series_kind: string, series_iso2: string | null, stages: number,
};

type ClassificationRow = {
  id: number, competition_id: number, race_id: number, kind: string, cancelled: boolean,
  w_slug: string | null, w_name: string | null, team: string | null, fetched: string | null,
};

type PlacedRow = { classification_id: number, rank: number, slug: string, name: string };

type RaceRow = EditionRace & { competition_id: number };

const MAIN_ONE_DAY = new Set(['one_day', 'one_day_itt', 'championship_road_race', 'olympic_road_race']);
const ITT = new Set(['championship_itt', 'olympic_itt']);

function outcomeOf(
  c: ClassificationRow | undefined,
  stageRace: boolean,
  stages: number,
  placed: Map<number, PlacedRow[]>,
  stageOf: (raceId: number) => string | null,
): Outcome {
  if (!c) return stageRace && stages > 0 ? { kind: 'noGc' } : { kind: 'none' };
  if (c.w_slug && c.w_name) {
    const of = placed.get(c.id) ?? [];
    const at = (rank: number): Placed | null => {
      const p = of.find((r) => r.rank === rank);
      return p ? { slug: p.slug, name: p.name } : null;
    };
    return {
      kind: 'winner',
      winner: { slug: c.w_slug, name: c.w_name, team: c.team },
      second: at(2),
      third: at(3),
      stage: stageOf(c.race_id),
    };
  }
  return c.cancelled ? { kind: 'cancelled' } : { kind: 'none' };
}

const KIND_WORD: Record<string, SeriesKindWord> = {
  national_championship: 'national',
  continental_championship: 'continental',
  world_championship: 'world',
  olympic: 'olympic',
};

export async function loadSeries(lang: Lang, slug: string): Promise<SeriesResult> {
  const found = await findSeries(slug);
  if (!found) return null;
  if (found.kind === 'moved') return { kind: 'moved', series: found.slug };
  const { series } = found;
  const sql = db();

  const [comps, classifications, placedRows, raceRows, version] = await Promise.all([
    sql<CompetitionRow[]>`
      select co.id, co.name, co.class_code, co.kind, extract(year from co.start_date)::int as year,
             co.start_date::text, co.end_date::text, co.country_iso2,
             s.kind as series_kind, s.country_iso2 as series_iso2,
             (select count(*) from race ra where ra.competition_id = co.id and ra.race_code = 'S')::int as stages
      from competition co
      join race_series s on s.id = co.series_id
      where co.series_id = ${series.id}
      order by co.start_date, co.id`,
    sql<ClassificationRow[]>`
      select c.id, c.competition_id, c.race_id, c.kind, c.cancelled,
             w.slug as w_slug, w.display_name as w_name, t.team_name as team,
             (c.results_fetched_at at time zone 'Europe/Paris')::date::text as fetched
      from classification c
      join competition co on co.id = c.competition_id
      left join rider w on w.id = c.winner_rider_id
      left join lateral (
        select r.team_name from result r
        where r.classification_id = c.id and r.rider_id = c.winner_rider_id
        limit 1
      ) t on true
      where co.series_id = ${series.id}
        and c.kind in ('gc_final', 'one_day', 'one_day_itt', 'championship_road_race', 'championship_itt',
                       'olympic_road_race', 'olympic_itt')
      order by c.date, c.id`,
    // The 2nd and 3rd of every deciding classification of the series, all years at once.
    sql<PlacedRow[]>`
      select c.id as classification_id, r.rank, ri.slug, ri.display_name as name
      from classification c
      join competition co on co.id = c.competition_id
      join result r on r.classification_id = c.id
      join rider ri on ri.id = r.rider_id
      where co.series_id = ${series.id}
        and c.kind in ('gc_final', 'one_day', 'one_day_itt', 'championship_road_race', 'championship_itt',
                       'olympic_road_race', 'olympic_itt')
        and not c.cancelled
        and r.status = 'FIN'
        and r.rank in (2, 3)
      order by c.id, r.rank, r.position`,
    // The races of the editions that are not stage races, in the order loadEdition reads them.
    sql<RaceRow[]>`
      select ra.id, ra.competition_id, ra.name, ra.race_type_code as type, ra.stage_slug as slug
      from race ra
      join competition co on co.id = ra.competition_id
      where co.series_id = ${series.id} and co.kind <> 'stage_race'
      order by ra.date, ra.stage_order nulls last, ra.id`,
    indexVersion(),
  ]);

  const seriesKind = comps[0]?.series_kind ?? 'race';
  const championship = seriesKind !== 'race';
  const latest = comps.at(-1) ?? null;
  // A world or continental championship moves from host to host: no country of its own.
  const countryIso2 = comps[0]?.series_iso2 ?? (championship ? null : latest?.country_iso2 ?? null);
  const name = championship && latest
    ? competitionName(lang, latest.class_code, latest.name, comps[0]?.series_iso2 ?? latest.country_iso2)
    : series.name;

  // One edition per calendar year: a championship may hold its time trial and its road race as
  // two competitions the same year.
  const placed = new Map<number, PlacedRow[]>();
  for (const r of placedRows) placed.set(r.classification_id, [...(placed.get(r.classification_id) ?? []), r]);
  const byComp = new Map<number, ClassificationRow[]>();
  for (const c of classifications) byComp.set(c.competition_id, [...(byComp.get(c.competition_id) ?? []), c]);
  const years = [...new Set(comps.map((c) => c.year))];
  const present: EditionLine[] = years.map((year) => {
    const ofYear = comps.filter((c) => c.year === year);
    const main = ofYear.find((c) => c.kind === 'stage_race') ?? ofYear.at(-1)!;
    const stageRace = main.kind === 'stage_race';
    const rows = ofYear.flatMap((c) => byComp.get(c.id) ?? []);
    const stages = stageRace ? main.stages : 0;
    const mainRow = stageRace
      ? rows.find((r) => r.kind === 'gc_final')
      : rows.find((r) => MAIN_ONE_DAY.has(r.kind));
    const yearRaces = stageRace ? [] : raceRows.filter((r) => ofYear.some((c) => c.id === r.competition_id));
    const stageOf = (raceId: number): string | null => (stageRace ? null : eventSlug(yearRaces, raceId, main.kind));
    return {
      year,
      present: true,
      classCode: main.class_code,
      officialNames: championship ? [] : [...new Set(ofYear.map((c) => c.name))].filter((n) => n !== series.name),
      startDate: ofYear.map((c) => c.start_date).sort()[0],
      endDate: ofYear.map((c) => c.end_date).sort().at(-1)!,
      stages: stageRace ? stages : null,
      main: outcomeOf(mainRow, stageRace, stages, placed, stageOf),
      itt: championship ? outcomeOf(rows.find((r) => ITT.has(r.kind)), false, 0, placed, stageOf) : null,
    };
  });

  // Missing years between the first and the latest edition stay lines, newest first.
  const editions: EditionLine[] = [];
  if (years.length) {
    for (let y = years.at(-1)!; y >= years[0]; y -= 1) {
      editions.push(present.find((e) => e.year === y) ?? {
        year: y,
        present: false,
        classCode: null,
        officialNames: [],
        startDate: null,
        endDate: null,
        stages: null,
        main: { kind: 'none' },
        itt: championship ? { kind: 'none' } : null,
      });
    }
  }

  const holderOf = (pick: (e: EditionLine) => Outcome | null): Holder | null => {
    for (const e of editions) {
      const o = pick(e);
      if (o?.kind === 'winner') return { year: e.year, winner: o.winner, stage: o.stage };
    }
    return null;
  };

  // The most titled: every win of the series (a championship: road race and time trial).
  const tally = new Map<string, { slug: string, name: string, titles: Title[] }>();
  for (const e of editions) {
    for (const [o, itt] of [[e.main, false], [e.itt, true]] as const) {
      if (o?.kind === 'winner') {
        const t = tally.get(o.winner.slug) ?? { slug: o.winner.slug, name: o.winner.name, titles: [] };
        t.titles.push({ year: e.year, itt });
        tally.set(o.winner.slug, t);
      }
    }
  }
  const best = Math.max(0, ...[...tally.values()].map((t) => t.titles.length));
  const mostTitled: MostTitled | null = best > 1
    ? { wins: best, riders: [...tally.values()].filter((t) => t.titles.length === best) }
    : null;

  const otherNames = championship
    ? []
    : [...new Set([...comps].reverse().map((c) => c.name))].filter((n) => n !== series.name);
  const fetchedAt = classifications.map((c) => c.fetched).filter((d): d is string => !!d).sort().at(-1) ?? null;

  return {
    kind: 'found',
    data: {
      series,
      version,
      name,
      kindWord: KIND_WORD[seriesKind] ?? (latest?.kind === 'stage_race' ? 'stageRace' : 'oneDay'),
      championship,
      hasStages: present.some((e) => e.stages !== null),
      countryIso2,
      classCode: latest?.class_code ?? null,
      otherNames,
      since: Math.min(2019, years[0] ?? 2019),
      editionsCount: years.length,
      editions,
      holder: holderOf((e) => e.main),
      holderItt: championship ? holderOf((e) => e.itt) : null,
      mostTitled,
      fetchedAt,
    },
  };
}
