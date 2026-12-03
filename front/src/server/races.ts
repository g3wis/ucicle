import { db } from './db';
import { competitionName } from '../i18n/races';
import type { Lang } from '../i18n/language';
import type { IndexVersion } from './index-data';

/**
 * Shared reads of the race pages (.bunshin/direction.md, "Data contract"): a series
 * (`race_series`, one per race across the seasons), its editions (a `competition` keyed by the
 * calendar year of its start), the stages of an edition (the `race` rows, ordered by date, number,
 * letter, never by `race.sequence`, which the UCI numbers backwards) and a finish sheet (the
 * `result` rows of one classification, with the index change of the current version).
 * Every day is ISO text ("2026-07-14"). Page-specific queries live in src/views/<page>/load.ts.
 */

export type SeriesRef = {
  id: number,
  slug: string,
  /** The UCI name of the latest edition ("Tour de France"). */
  name: string,
  /** Names in the reader's language when the overrides give one, else null (the UCI name stands). */
  nameFr: string | null,
  nameEn: string | null,
  /** race, national_championship, continental_championship, world_championship or olympic. */
  kind: string,
  countryCode: string | null,
  countryIso2: string | null,
};

export type Competition = {
  id: number,
  name: string,
  classCode: string,
  kind: 'one_day' | 'stage_race' | 'championship' | 'olympic',
  isGrandTour: boolean,
  countryCode: string | null,
  countryIso2: string | null,
  startDate: string,
  endDate: string,
  season: number,
};

export type RiderLink = {
  id: number,
  slug: string,
  name: string,
  nationCode: string | null,
  nationIso2: string | null,
};

/**
 * One stage of an edition, or the single race of a one-day edition. `slug` is French
 * (`prologue`, `etape-10`, `etape-1a`; `course` for a one-day race, `contre-la-montre` for a
 * championship's time trial). A stage without an individual classification stays in the
 * navigation as a communiqué: a team time trial (`ttt`) or a cancelled stage (`cancelled`), or a
 * stage whose results DataRide has not published (`missing`).
 */
export type StageRef = {
  slug: string,
  /** 10 for "Étape 10", 0 for the prologue, null for a one-day race. */
  number: number | null,
  letter: string | null,
  date: string,
  raceType: 'IRR' | 'ITT' | 'TTT' | string,
  classificationId: number | null,
  communique: null | 'ttt' | 'cancelled' | 'missing',
  winner: RiderLink | null,
  starters: number | null,
  finishers: number | null,
};

export type Edition = {
  series: SeriesRef,
  year: number,
  competition: Competition,
  /** In race order. One entry for a one-day race. */
  stages: StageRef[],
  /** The final general classification of a stage race, when published. */
  gc: { classificationId: number, winner: RiderLink | null, finishers: number | null } | null,
  /** Every year of the series that has an edition, oldest first: the edition switcher. */
  years: number[],
};

/** A rider on a finish sheet: his name's parts too, printed "SURNAME Given" there only. */
export type SheetRider = RiderLink & {
  givenName?: string | null,
  familyName?: string | null,
};

export type SheetRow = {
  /** Place on the line; null for a rider who did not finish. */
  rank: number | null,
  status: string,
  bib: string | null,
  rider: SheetRider,
  team: string | null,
  timeSeconds: number | null,
  gapSeconds: number | null,
  /** The UCI's own text when the time is not published as seconds. */
  resultRaw: string | null,
  /** The index change this result gave him in the current version; null when out of scope. */
  delta: number | null,
  indexAfter: number | null,
};

export type Sheet = {
  rows: SheetRow[],
  /** DNF, DNS, OTL, DSQ...: the abandons block, in the UCI's order. */
  out: SheetRow[],
  starters: number | null,
  finishers: number | null,
  biggestRise: SheetRow | null,
  biggestFall: SheetRow | null,
  /** When the results were last read from DataRide (ISO day). */
  fetchedAt: string | null,
};

const FINISHED = new Set(['FIN']);

/** The French slug of a race row, from its UCI name ("Stage 10", "Stage 1a", "Prologue"). */
export function stageSlugOf(raceName: string, kind: Competition['kind'], raceType: string | null): string | null {
  const name = raceName.trim();
  if (/^prologue/i.test(name)) return 'prologue';
  const m = /stage\s*(\d{1,2})\s*([ab])?/i.exec(name);
  if (m) return `etape-${Number(m[1])}${(m[2] ?? '').toLowerCase()}`;
  // In a stage race the remaining row is the final classification ("F"); a one-day race, a
  // championship or the Olympics have one or two races, all coded "F" by the UCI.
  if (kind === 'stage_race') return null;
  return /time trial|\bitt\b/i.test(name) || raceType === 'ITT' ? 'contre-la-montre' : 'course';
}

function parseStageSlug(slug: string): { number: number | null, letter: string | null } {
  if (slug === 'prologue') return { number: 0, letter: null };
  const m = /^etape-(\d{1,2})([ab])?$/.exec(slug);
  return m ? { number: Number(m[1]), letter: m[2] ?? null } : { number: null, letter: null };
}

type SeriesRow = {
  id: number, slug: string, name: string, name_fr: string | null, name_en: string | null,
  kind: string, country_code: string | null, country_iso2: string | null,
};

const seriesRef = (r: SeriesRow): SeriesRef => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  nameFr: r.name_fr,
  nameEn: r.name_en,
  kind: r.kind,
  countryCode: r.country_code,
  countryIso2: r.country_iso2,
});

/**
 * A series by its slug. An old slug (race_series_slug_history) answers `moved` with the current
 * one, for a 301.
 */
export async function findSeries(slug: string): Promise<
{ kind: 'found', series: SeriesRef } | { kind: 'moved', slug: string } | null
> {
  const sql = db();
  const clean = slug.toLowerCase().slice(0, 120);
  const [row] = await sql<SeriesRow[]>`
    select id, slug, name, null::text as name_fr, null::text as name_en,
           kind, country_code, country_iso2 from race_series where slug = ${clean}`;
  if (row) return { kind: 'found', series: seriesRef(row) };
  const [old] = await sql<{ slug: string }[]>`
    select s.slug from race_series_slug_history h join race_series s on s.id = h.series_id
    where h.slug = ${clean} limit 1`;
  return old ? { kind: 'moved', slug: old.slug } : null;
}

type CompetitionRow = {
  id: number, name: string, class_code: string, kind: Competition['kind'], is_grand_tour: boolean,
  country_code: string | null, country_iso2: string | null, start_date: string, end_date: string, season: number,
};

const competitionOf = (r: CompetitionRow): Competition => ({
  id: r.id,
  name: r.name,
  classCode: r.class_code,
  kind: r.kind,
  isGrandTour: r.is_grand_tour,
  countryCode: r.country_code,
  countryIso2: r.country_iso2,
  startDate: r.start_date,
  endDate: r.end_date,
  season: r.season,
});

/** The edition of `series` that started in `year`, with its stages in race order; null if none. */
export async function loadEdition(series: SeriesRef, year: number): Promise<Edition | null> {
  const sql = db();
  const comps = await sql<(CompetitionRow & { year: number })[]>`
    select id, name, class_code, kind, is_grand_tour, country_code, country_iso2,
           start_date::text, end_date::text, season, extract(year from start_date)::int as year
    from competition where series_id = ${series.id}
    order by start_date`;
  const years = [...new Set(comps.map((c) => c.year))];
  // One edition per calendar year. A championship may be split by the UCI into two competitions
  // the same year (the time trial and the road race): they are one edition here.
  const ofYear = comps.filter((c) => c.year === year);
  if (!ofYear.length) return null;
  const main = ofYear.find((c) => c.kind === 'stage_race') ?? ofYear[0];
  const competition: Competition = {
    ...competitionOf(main),
    startDate: ofYear.map((c) => c.start_date).sort()[0],
    endDate: ofYear.map((c) => c.end_date).sort().at(-1)!,
  };
  const ids = ofYear.map((c) => c.id);

  const races = await sql<{
    race_id: number, name: string, race_code: string | null, race_type_code: string | null, date: string,
    stage_slug: string | null, stage_order: number | null,
    in_scope: boolean, classification_id: number | null, cancelled: boolean | null, kind: string | null,
    starters: number | null, finishers: number | null, row_count: number | null,
    w_id: number | null, w_slug: string | null, w_name: string | null,
    w_nation_code: string | null, w_nation_iso2: string | null,
  }[]>`
    select ra.id as race_id, ra.name, ra.race_code, ra.race_type_code, ra.date::text, ra.in_scope,
           ra.stage_slug, ra.stage_order,
           c.id as classification_id, c.cancelled, c.kind, c.starters_count as starters,
           c.finishers_count as finishers, c.row_count,
           w.id as w_id, w.slug as w_slug, w.display_name as w_name,
           w.nation_code as w_nation_code, w.nation_iso2 as w_nation_iso2
    from race ra
    left join classification c on c.race_id = ra.id
    left join rider w on w.id = c.winner_rider_id
    where ra.competition_id = any(${ids})
    order by ra.date, ra.stage_order nulls last, ra.id`;

  // Outside a stage race, a team time trial or a mixed relay has no individual result and no
  // slug of its own: it would take the slug of the real time trial or road race. It is left out
  // when the edition has another race; alone, it stands as the edition's one race (a communiqué).
  const teamRace = (r: { race_type_code: string | null, name: string }) => r.race_type_code === 'TTT'
    || r.race_type_code === 'TTM' || /team time trial|mixed relay/i.test(r.name);
  const kept = competition.kind === 'stage_race' || races.every(teamRace)
    ? races
    : races.filter((r) => !teamRace(r) || (r.stage_slug && r.stage_slug !== 'classement-general'));

  const stages: StageRef[] = [];
  let gc: Edition['gc'] = null;
  const isGc = (r: typeof races[number]) => r.kind === 'gc_final' || r.stage_slug === 'classement-general'
    || (competition.kind === 'stage_race' && r.race_code === 'F');
  kept.forEach((r) => {
    const winner: RiderLink | null = r.w_id && r.w_slug && r.w_name
      ? {
        id: r.w_id, slug: r.w_slug, name: r.w_name, nationCode: r.w_nation_code, nationIso2: r.w_nation_iso2,
      }
      : null;
    if (isGc(r)) {
      if (r.classification_id) gc = { classificationId: r.classification_id, winner, finishers: r.finishers };
      return;
    }
    const slug = (r.stage_slug && r.stage_slug !== 'classement-general' ? r.stage_slug : null)
      ?? stageSlugOf(r.name, competition.kind, r.race_type_code);
    if (!slug || stages.some((s) => s.slug === slug)) return;
    const { number, letter } = parseStageSlug(slug);
    let communique: StageRef['communique'] = null;
    if (teamRace(r)) communique = 'ttt';
    else if (r.cancelled) communique = 'cancelled';
    else if (!r.classification_id || !r.row_count) communique = 'missing';
    stages.push({
      slug,
      number,
      letter,
      date: r.date,
      raceType: r.race_type_code ?? 'IRR',
      classificationId: communique ? null : r.classification_id,
      communique,
      winner: communique ? null : winner,
      starters: r.starters,
      finishers: r.finishers,
    });
  });
  stages.sort((a, b) => a.date.localeCompare(b.date)
    || (a.number ?? 0) - (b.number ?? 0) || (a.letter ?? '').localeCompare(b.letter ?? ''));

  return {
    series, year, competition, stages, gc, years,
  };
}

/** The finish sheet of one classification, with each rider's index change in `version`. */
export async function loadSheet(classificationId: number, version: IndexVersion | null): Promise<Sheet> {
  const sql = db();
  const rows = await sql<{
    rank: number | null, status: string, bib: string | null, team_name: string | null,
    time_seconds: number | null, gap_seconds: number | null, result_value_raw: string | null,
    rider_id: number, slug: string, name: string, nation_code: string | null, nation_iso2: string | null,
    given_name: string | null, family_name: string | null,
    delta: number | null, index_after: number | null,
  }[]>`
    select r.rank, r.status, r.bib, r.team_name, r.time_seconds, r.gap_seconds, r.result_value_raw,
           ri.id as rider_id, ri.slug, ri.display_name as name, ri.nation_code, ri.nation_iso2,
           ri.given_name, ri.family_name,
           rc.delta, rc.index_after
    from result r
    join rider ri on ri.id = r.rider_id
    left join rating_change rc on rc.classification_id = r.classification_id and rc.rider_id = r.rider_id
     and rc.rating_version_id = ${version?.id ?? -1}
    where r.classification_id = ${classificationId}
    order by r.rank nulls last, r.position nulls last, r.id`;
  const [meta] = await sql<{ starters: number | null, finishers: number | null, fetched: string | null }[]>`
    select starters_count as starters, finishers_count as finishers,
           (results_fetched_at at time zone 'Europe/Paris')::date::text as fetched
    from classification where id = ${classificationId}`;

  const all: SheetRow[] = rows.map((r) => ({
    rank: r.rank,
    status: r.status,
    bib: r.bib,
    rider: {
      id: r.rider_id,
      slug: r.slug,
      name: r.name,
      nationCode: r.nation_code,
      nationIso2: r.nation_iso2,
      givenName: r.given_name,
      familyName: r.family_name,
    },
    team: r.team_name,
    timeSeconds: r.time_seconds,
    gapSeconds: r.gap_seconds,
    resultRaw: r.result_value_raw,
    delta: r.delta,
    indexAfter: r.index_after,
  }));
  const finished = all.filter((r) => FINISHED.has(r.status) && r.rank !== null);
  const out = all.filter((r) => !finished.includes(r));
  const withDelta = finished.filter((r) => r.delta !== null);
  const biggestRise = withDelta.reduce<SheetRow | null>(
    (best, r) => (r.delta! > 0 && (!best || r.delta! > best.delta!) ? r : best),
    null,
  );
  const biggestFall = withDelta.reduce<SheetRow | null>(
    (best, r) => (r.delta! < 0 && (!best || r.delta! < best.delta!) ? r : best),
    null,
  );
  return {
    rows: finished,
    out,
    starters: meta?.starters ?? null,
    finishers: meta?.finishers ?? finished.length,
    biggestRise,
    biggestFall,
    fetchedAt: meta?.fetched ?? null,
  };
}

/** The stage a URL names, with its neighbours for the stage bar. */
export function locateStage(edition: Edition, frSlug: string): {
  stage: StageRef, index: number, prev: StageRef | null, next: StageRef | null,
} | null {
  const index = edition.stages.findIndex((s) => s.slug === frSlug);
  if (index < 0) return null;
  return {
    stage: edition.stages[index],
    index,
    prev: edition.stages[index - 1] ?? null,
    next: edition.stages[index + 1] ?? null,
  };
}

/** The series' name in the reader's language: the override, else the UCI name told by competitionName. */
export function seriesTitle(lang: Lang, series: SeriesRef, competition: Competition | null): string {
  const own = lang === 'fr' ? series.nameFr : series.nameEn;
  if (own) return own;
  // A race's series name carries no sponsor and no year: it is the name readers know.
  if (series.kind === 'race') return series.name;
  if (!competition) return series.name;
  return competitionName(lang, competition.classCode, competition.name, competition.countryIso2);
}
