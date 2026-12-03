import type { Lang } from '../../i18n/language';
import { db } from '../../server/db';
import { readGameFile } from '../../server/gameData';
import {
  classifiedCount, indexVersion, rankingRows, type IndexVersion, type RankedRider,
} from '../../server/index-data';
import { stageSlugOf, type Competition } from '../../server/races';
import { currentSeason } from '../calendar/load';
import type { HomeRaceKind } from '../../content/home';

/**
 * Everything the home prints, read in one go: the published ranking's size and top 10, this
 * week's races (the current calendar week in Paris, Monday to Sunday, from DataRide's competitions
 * and uci.org's calendar, then the next race when it starts after Sunday), the latest counted
 * classifications with their winner and biggest index change, and the day of today's game stage
 * (only its date: the home is indexed, nothing about the mystery rider is read). Days from the
 * database are ISO text; the game's day is "YYYYMMDD", as in secret_rider.json. Paths are built by
 * the view (they depend on the language): the loader gives the parts of a sheet's address
 * (`SheetRef`).
 */
export type HomeRider = { id: number, slug: string, name: string };

/**
 * Where a classification's finish sheet is printed: the edition page (`stage` null: a one-day
 * race, a championship with a single race, the final GC of a stage race) or a stage page
 * (`stage`: the French stage slug, `etape-10`, `prologue`, `course`, `contre-la-montre`).
 */
export type SheetRef = { series: string, year: number, stage: string | null };

export type HomeResult = {
  classificationId: number,
  competitionId: number,
  date: string,
  /** The UCI's competition name; print it through competitionName() (championships are renamed, D1). */
  competition: string,
  /** Host country of the competition (ISO alpha-2): names a national championship. */
  country: string | null,
  classCode: string,
  kind: HomeRaceKind,
  stageNumber: number | null,
  stageLabel: string | null,
  winner: HomeRider | null,
  /** The finisher whose index moved the most (largest absolute change) in this classification. */
  mover: HomeRider & { delta: number },
  /** The sheet this classification is printed on; null when its competition has no series yet. */
  sheet: SheetRef | null,
};

export type WeekStatus = 'finished' | 'running' | 'upcoming' | 'cancelled';

/** A stage as racesCommon.stageName() names it ("Étape 3", "Prologue", "Contre-la-montre"). */
export type WeekStage = { number: number | null, letter: string | null, raceType: string };

/**
 * One race of the week (or one of the latest finished races off-season): a DataRide competition
 * (both competitions of a championship's edition merged), or a uci.org calendar entry that
 * DataRide has not published yet.
 */
export type WeekRace = {
  key: string,
  /** The UCI's name; print it through competitionName(). */
  name: string,
  classCode: string | null,
  countryCode: string | null,
  countryIso2: string | null,
  startDate: string,
  endDate: string,
  status: WeekStatus,
  /** The series slug, when the race is known as a series (its page lists its winners). */
  series: string | null,
  /** The edition's year when its edition page exists (a DataRide competition of the series). */
  edition: number | null,
  /**
   * The winner to print: of the race once finished (its final GC, its one race, or the road race
   * of a championship), of the latest stage while it runs. Null before any result.
   */
  result: {
    /** Null: the race itself ("Vainqueur"); else the stage or the championship's event he won. */
    stage: WeekStage | null,
    rider: HomeRider,
    sheet: SheetRef | null,
  } | null,
  competitionIds: number[],
};

export type HomeWeek = {
  today: string,
  /** The window: the Monday and the Sunday of today's calendar week in Paris, both included. */
  from: string,
  to: string,
  /** The UCI season of today: the calendar page the section links to. */
  season: number,
  /**
   * `week`: a race ran or runs in the window, `races` are the window's races. `quiet` (the
   * off-season, or a Monday before the week's first race): none did; `races` are the window's
   * upcoming races, and `latest` the latest finished races.
   */
  mode: 'week' | 'quiet',
  races: WeekRace[],
  /**
   * "Prochaine course": the first race starting after today, when it starts after the window's
   * Sunday (inside the window it is one of `races`). Null when the data knows none.
   */
  next: WeekRace | null,
  /** Window races left out of a busy week (WEEK_MAX); the calendar lists them. */
  hidden: number,
  latest: WeekRace[],
};

export type HomeData = {
  version: IndexVersion | null,
  /** The database could not be read: the home still serves the game block. */
  unavailable: boolean,
  /** Riders in the published ranking (version.asOf). */
  classified: number,
  top: RankedRider[],
  /** This week's races; null when they could not be read. */
  week: HomeWeek | null,
  /** The latest major races (decision E5): WorldTour, ProSeries, world, Olympic, continental. */
  results: HomeResult[],
  /** Then the latest other races (.1, .2, national championships), printed as plain lines. */
  others: HomeResult[],
  /** The day the top 10's rank moves are measured from (version.asOf minus 7 days). */
  movesSince: string | null,
  /** The first computed season, warm-up included, for "since 2019". */
  since: number | null,
  /** Every rider's starting index (parameters.initial_index). */
  initialIndex: number | null,
  /** The starting index of a rider whose first counted race is CN or .2 (parameters.lower_levels), null without it. */
  lowerEntryIndex: number | null,
  game: {
    /** Today's game day ("20261117") from secret_rider.json, or null when it could not be read. */
    date: string | null,
  },
};

const TOP = 10;
const LATEST = 4;
const OTHERS = 6;
/** The classes a fan knows (decision E5); every other class goes to "Autres courses". */
const MAJOR = ['1.UWT', '2.UWT', '1.Pro', '2.Pro', '1.HC', '2.HC', 'CM', 'JO', 'CC'];
/** The rank moves of rankingRows() compare with the snapshot 7 days before version.asOf. */
const MOVE_WINDOW_DAYS = 7;
/** At most this many races of a busy week on the home; the calendar holds every one. */
const WEEK_MAX = 8;
/** Off-season: the latest finished races shown instead. */
const QUIET_LATEST = 5;

const GAME_TIMEOUT_MS = 1200;

let gameCache: { at: number, ttl: number, date: string | null } | null = null;

/**
 * Today's game day, read from the game's secret_rider.json with a short timeout. Only `date` is
 * kept; the rest of the file (the mystery rider) is dropped at once. Kept one minute (ten seconds
 * after a failure): the day changes at 05:00 UTC.
 */
async function todayGameDate(): Promise<string | null> {
  if (gameCache && Date.now() - gameCache.at < gameCache.ttl) return gameCache.date;
  let date: string | null = null;
  try {
    const text = await readGameFile('secret_rider.json', GAME_TIMEOUT_MS);
    const body = text ? JSON.parse(text) as { date?: unknown } : null;
    if (body && typeof body.date === 'string' && /^\d{8}$/.test(body.date)) date = body.date;
  } catch {
    date = null;
  }
  gameCache = { at: Date.now(), ttl: date ? 60_000 : 10_000, date };
  return date;
}

const shiftDay = (day: string, days: number): string => {
  const d = new Date(`${day.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const daysBefore = (day: string, days: number): string => shiftDay(day, -days);

const daysBetween = (a: string, b: string): number => Math.round(
  (Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000,
);

/** The Monday of a day's calendar week (ISO weeks: Monday to Sunday). */
const mondayOf = (day: string): string => {
  const weekday = new Date(`${day.slice(0, 10)}T12:00:00Z`).getUTCDay();
  return shiftDay(day, -((weekday + 6) % 7));
};

/** Today in France, where the races' days are read (a race day is the local calendar day). */
const todayInParis = (): string => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

/** The stage a French stage slug names, for its spoken name. */
function stageOf(slug: string, raceType: string | null): WeekStage {
  if (slug === 'prologue') return { number: 0, letter: null, raceType: raceType ?? 'ITT' };
  const m = /^etape-(\d{1,2})([ab])?$/.exec(slug);
  if (m) return { number: Number(m[1]), letter: m[2] ?? null, raceType: raceType ?? 'IRR' };
  return { number: null, letter: null, raceType: slug === 'contre-la-montre' ? 'ITT' : (raceType ?? 'IRR') };
}

/**
 * Where a classification's sheet is, the way loadEdition() lays an edition out (server/races.ts):
 * the final GC and the single race of a one-day edition are on the edition page; a stage, and each
 * race of a championship that ran two, has its own page.
 */
function sheetOf(p: {
  series: string | null, year: number, compKind: Competition['kind'], kind: string,
  stageSlug: string | null, raceName: string, raceType: string | null, editionRaces: number,
}): { sheet: SheetRef | null, stage: string | null } {
  const slug = p.stageSlug && p.stageSlug !== 'classement-general'
    ? p.stageSlug
    : stageSlugOf(p.raceName, p.compKind, p.raceType);
  const onEdition = p.kind === 'gc_final' || (p.compKind !== 'stage_race' && p.editionRaces <= 1) || !slug;
  const stage = onEdition ? null : slug;
  return { sheet: p.series ? { series: p.series, year: p.year, stage } : null, stage };
}

async function latestResults(v: IndexVersion, major: boolean, limit: number, exclude: number[]): Promise<HomeResult[]> {
  // One line per competition: its latest counted classification, a finished stage race showing its
  // final GC (dated its last day, like its last stage, and put first). Classifications by date,
  // latest first (classification_date_idx, read backwards); the lateral join keeps the counted
  // ones only and picks the biggest change of each. Ten rows per line are read, then each
  // competition's first row is kept. The competitions already printed in "Cette semaine" are left
  // out (each result once per view). The competition's host country names a national
  // championship in the reader's language (competitionName, i18n/races.ts).
  const sql = db();
  const rows = await sql<{
    id: number, competition_id: number, date: string, competition_name: string, country_iso2: string | null,
    class_code: string, kind: HomeRaceKind,
    stage_number: number | null, stage_label: string | null,
    winner_id: number | null, winner_slug: string | null, winner_name: string | null,
    mover_id: number, mover_slug: string, mover_name: string, mover_delta: number,
    series: string | null, edition_year: number | null, comp_kind: Competition['kind'] | null,
    stage_slug: string | null, race_name: string | null, race_type_code: string | null, edition_races: number | null,
  }[]>`
    select c.id, c.competition_id, c.date::text as date, c.competition_name, comp.country_iso2,
           c.class_code, c.kind, c.stage_number, c.stage_label,
           w.id as winner_id, w.slug as winner_slug, w.display_name as winner_name,
           mr.id as mover_id, mr.slug as mover_slug, mr.display_name as mover_name, m.delta as mover_delta,
           s.slug as series, comp.edition_year, comp.kind as comp_kind,
           ra.stage_slug, ra.name as race_name, ra.race_type_code,
           case when comp.kind = 'stage_race' then null else (
             select count(*)::int from race r2 join competition c2 on c2.id = r2.competition_id
             where c2.series_id = comp.series_id and c2.edition_year = comp.edition_year
           ) end as edition_races
    from classification c
    left join competition comp on comp.id = c.competition_id
    left join race_series s on s.id = comp.series_id
    left join race ra on ra.id = c.race_id
    cross join lateral (
      select rc.rider_id, rc.delta from rating_change rc
      where rc.rating_version_id = ${v.id} and rc.classification_id = c.id
      order by abs(rc.delta) desc, rc.delta desc, rc.rider_id
      limit 1
    ) m
    join rider mr on mr.id = m.rider_id
    left join lateral (
      select ri.id, ri.slug, ri.display_name from rider ri
      where ri.id = coalesce(c.winner_rider_id, (
        select rc1.rider_id from rating_change rc1
        where rc1.rating_version_id = ${v.id} and rc1.classification_id = c.id and rc1.rank = 1
        order by rc1.rider_id limit 1))
    ) w on true
    where not c.cancelled and c.date <= ${v.asOf}
      and ${major ? sql`c.class_code in ${sql(MAJOR)}` : sql`c.class_code not in ${sql(MAJOR)}`}
      and not (c.competition_id = any(${exclude}::int[]))
    order by c.date desc, (c.kind = 'gc_final') desc, c.id desc
    limit ${limit * 10}`;
  const seen = new Set<number>();
  const latest = rows.filter((r) => {
    const competition = Number(r.competition_id);
    if (seen.has(competition)) return false;
    seen.add(competition);
    return true;
  }).slice(0, limit);
  return latest.map((r) => ({
    classificationId: Number(r.id),
    competitionId: Number(r.competition_id),
    date: r.date,
    competition: r.competition_name,
    country: r.country_iso2 ?? null,
    classCode: r.class_code,
    kind: r.kind,
    stageNumber: num(r.stage_number),
    stageLabel: r.stage_label,
    winner: r.winner_id !== null && r.winner_slug && r.winner_name
      ? { id: Number(r.winner_id), slug: r.winner_slug, name: r.winner_name }
      : null,
    mover: {
      id: Number(r.mover_id), slug: r.mover_slug, name: r.mover_name, delta: Number(r.mover_delta),
    },
    sheet: r.comp_kind && r.edition_year !== null
      ? sheetOf({
        series: r.series,
        year: Number(r.edition_year),
        compKind: r.comp_kind,
        kind: r.kind,
        stageSlug: r.stage_slug,
        raceName: r.race_name ?? '',
        raceType: r.race_type_code,
        editionRaces: Number(r.edition_races ?? 1),
      }).sheet
      : null,
  }));
}

// ---- This week ---------------------------------------------------------------------------------

type CompRow = {
  id: number, name: string, class_code: string, kind: Competition['kind'],
  country_code: string | null, country_iso2: string | null,
  start_date: string, end_date: string, edition_year: number, series: string | null,
};

type EntryRow = {
  name: string, class_code: string | null, country_code: string | null, country_iso2: string | null,
  start_date: string, end_date: string, cancelled: boolean, competition_id: number | null,
  series: string | null, edition_year: number | null,
};

type Group = WeekRace & { compKind: Competition['kind'] | null, cancelled: boolean };

const statusOf = (g: { startDate: string, endDate: string, cancelled: boolean }, today: string): WeekStatus => {
  if (g.cancelled) return 'cancelled';
  if (g.endDate < today) return 'finished';
  if (g.startDate > today) return 'upcoming';
  return 'running';
};

/**
 * The DataRide competitions as races: the two competitions a championship may have the same year
 * (time trial and road race) are one edition, as on its page (loadEdition).
 */
function groupCompetitions(rows: CompRow[]): Map<string, Group> {
  const groups = new Map<string, Group>();
  for (const r of rows) {
    const year = Number(r.edition_year);
    const key = r.series ? `${r.series}/${year}` : `c${r.id}`;
    const known = groups.get(key);
    if (known) {
      known.competitionIds.push(Number(r.id));
      if (r.start_date < known.startDate) known.startDate = r.start_date;
      if (r.end_date > known.endDate) known.endDate = r.end_date;
      if (r.kind === 'stage_race') known.compKind = 'stage_race';
    } else {
      groups.set(key, {
        key,
        name: r.name,
        classCode: r.class_code,
        countryCode: r.country_code,
        countryIso2: r.country_iso2,
        startDate: r.start_date,
        endDate: r.end_date,
        status: 'upcoming',
        series: r.series,
        edition: r.series ? year : null,
        result: null,
        competitionIds: [Number(r.id)],
        compKind: r.kind,
        cancelled: false,
      });
    }
  }
  return groups;
}

/** A uci.org calendar entry joins its competition when DataRide has it; otherwise it is a race of its own. */
function addEntries(groups: Map<string, Group>, entries: EntryRow[]): void {
  const byCompetition = new Map<number, Group>();
  for (const g of groups.values()) g.competitionIds.forEach((id) => byCompetition.set(id, g));
  for (const e of entries) {
    const year = Number(e.start_date.slice(0, 4));
    const linked = (e.competition_id !== null ? byCompetition.get(Number(e.competition_id)) : undefined)
      ?? (e.series ? groups.get(`${e.series}/${year}`) : undefined);
    const key = `e${e.series ?? e.name}/${e.start_date}`;
    if (linked) {
      if (e.cancelled) linked.cancelled = true;
    } else if (!groups.has(key)) {
      groups.set(key, {
        key,
        name: e.name,
        classCode: e.class_code,
        countryCode: e.country_code,
        countryIso2: e.country_iso2,
        startDate: e.start_date,
        endDate: e.end_date,
        status: 'upcoming',
        series: e.series,
        edition: e.series && e.edition_year !== null ? Number(e.edition_year) : null,
        result: null,
        competitionIds: [],
        compKind: null,
        cancelled: e.cancelled,
      });
    }
  }
}

/**
 * The winner each finished or running race shows: a finished stage race its final GC, a one-day
 * race its race, a championship its road race (else its time trial); a running race its latest
 * classification. One query for every race of the list.
 */
type WinnerRow = {
  competition_id: number, kind: string, date: string, stage_slug: string | null, race_name: string,
  race_type_code: string | null, w_id: number, w_slug: string, w_name: string, edition_races: number,
};

const MAIN_KINDS = ['gc_final', 'one_day', 'one_day_itt', 'championship_road_race', 'olympic_road_race'];

/** The result a race prints, from the winners of its classifications (latest first). */
function resultOf(g: Group, rows: WinnerRow[], today: string): WeekRace['result'] {
  if (!g.compKind) return null;
  // While a race is on, only what has been raced by today counts (never a later day's result).
  const own = rows.filter((r) => g.competitionIds.includes(Number(r.competition_id))
    && (g.status === 'finished' || r.date <= today));
  let row: WinnerRow | undefined = own[0];
  if (g.status === 'finished') {
    row = g.compKind === 'stage_race'
      ? own.find((r) => r.kind === 'gc_final')
      : own.find((r) => MAIN_KINDS.includes(r.kind)) ?? own[0];
  }
  if (!row) return null;
  const { sheet, stage } = sheetOf({
    series: g.series,
    year: g.edition ?? Number(g.startDate.slice(0, 4)),
    compKind: g.compKind,
    kind: row.kind,
    stageSlug: row.stage_slug,
    raceName: row.race_name,
    raceType: row.race_type_code,
    editionRaces: Number(row.edition_races),
  });
  // The race's own winner is "Vainqueur"; a stage, or one race of a championship that ran two, is named.
  return {
    stage: stage ? stageOf(stage, row.race_type_code) : null,
    rider: { id: Number(row.w_id), slug: row.w_slug, name: row.w_name },
    sheet,
  };
}

async function withResults(races: Group[], today: string): Promise<Group[]> {
  const ids = races
    .filter((g) => g.status === 'finished' || g.status === 'running')
    .flatMap((g) => g.competitionIds);
  if (!ids.length) return races;
  const rows = await db()<WinnerRow[]>`
    select c.competition_id, c.kind, c.date::text as date, ra.stage_slug, ra.name as race_name, ra.race_type_code,
           w.id as w_id, w.slug as w_slug, w.display_name as w_name,
           (select count(*)::int from race r2 join competition c2 on c2.id = r2.competition_id
            where c2.series_id = comp.series_id and c2.edition_year = comp.edition_year) as edition_races
    from classification c
    join competition comp on comp.id = c.competition_id
    join race ra on ra.id = c.race_id
    join rider w on w.id = c.winner_rider_id
    where c.competition_id = any(${ids}::int[]) and not c.cancelled
    order by c.date desc, (c.kind = 'gc_final') desc, ra.stage_order desc nulls last, c.id desc`;
  return races.map((g) => ({ ...g, result: resultOf(g, rows, today) }));
}

const finish = (groups: Group[]): WeekRace[] => groups.map(({ compKind: _k, cancelled: _c, ...race }) => race);

/** Two ISO days (or any two strings) in order. */
const cmp = (a: string, b: string): number => Number(a > b) - Number(a < b);

const byDate = (a: WeekRace, b: WeekRace): number => cmp(a.startDate, b.startDate)
  || cmp(a.endDate, b.endDate)
  || a.name.localeCompare(b.name);

const COMP_COLUMNS = (sql: ReturnType<typeof db>) => sql`
  comp.id, comp.name, comp.class_code, comp.kind, comp.country_code, comp.country_iso2,
  comp.start_date::text as start_date, comp.end_date::text as end_date, comp.edition_year, s.slug as series`;

const ENTRY_COLUMNS = (sql: ReturnType<typeof db>) => sql`
  ce.name, ce.class_code, ce.country_code, ce.country_iso2, ce.start_date::text as start_date,
  ce.end_date::text as end_date, ce.cancelled, ce.competition_id, s.slug as series,
  (select c2.edition_year from competition c2
   where c2.series_id = ce.series_id and c2.edition_year = extract(year from ce.start_date)::int
   limit 1) as edition_year`;

/**
 * The UCI season of a day: the season of the next race the data knows from that day (the
 * competitions and uci.org's calendar carry their season), else the calendar's own rule.
 */
async function seasonOf(today: string): Promise<number> {
  const [row] = await db()<{ season: number }[]>`
    select season from (
      select season, start_date from competition where start_date >= ${today}
      union all
      select season, start_date from calendar_entry where start_date >= ${today}
    ) next
    order by start_date limit 1`;
  return row ? Number(row.season) : currentSeason();
}

/**
 * "Cette semaine": every race whose days touch today's calendar week (Monday to Sunday), from
 * DataRide's competitions and uci.org's calendar (calendar_entry, possibly empty), then the next
 * race when it starts after Sunday. When no race ran or runs in the week (the off-season, or a
 * Monday before the week's first race), the latest finished races are printed too.
 */
async function weekRaces(today: string): Promise<HomeWeek> {
  const sql = db();
  const from = mondayOf(today);
  const to = shiftDay(from, 6);
  const [comps, entries, season, nextComps, nextEntries] = await Promise.all([
    sql<CompRow[]>`
      select ${COMP_COLUMNS(sql)}
      from competition comp left join race_series s on s.id = comp.series_id
      where comp.end_date >= ${from} and comp.start_date <= ${to}`,
    sql<EntryRow[]>`
      select ${ENTRY_COLUMNS(sql)}
      from calendar_entry ce left join race_series s on s.id = ce.series_id
      where ce.end_date >= ${from} and ce.start_date <= ${to}`,
    seasonOf(today),
    // The first races after the window, for "Prochaine course" (kept only when no race of the
    // window is still to start).
    sql<CompRow[]>`
      select ${COMP_COLUMNS(sql)}
      from competition comp left join race_series s on s.id = comp.series_id
      where comp.start_date > ${to}
      order by comp.start_date, comp.id limit 2`,
    sql<EntryRow[]>`
      select ${ENTRY_COLUMNS(sql)}
      from calendar_entry ce left join race_series s on s.id = ce.series_id
      where ce.start_date > ${to} and not ce.cancelled
      order by ce.start_date, ce.id limit 2`,
  ]);
  const groups = groupCompetitions(comps);
  addEntries(groups, entries);
  const all = [...groups.values()].map((g) => ({ ...g, status: statusOf(g, today) }));

  // The first race starting after today: one of the window's when one is still to start (it is
  // printed there), else the first after Sunday, printed as "Prochaine course".
  let next: WeekRace | null = null;
  if (!all.some((g) => g.status === 'upcoming')) {
    const after = groupCompetitions(nextComps);
    addEntries(after, nextEntries);
    const first = [...after.values()].filter((g) => !g.cancelled).sort(byDate)[0];
    if (first) [next] = finish([{ ...first, status: statusOf(first, today) }]);
  }

  const raced = all.filter((g) => g.status === 'finished' || g.status === 'running');
  if (raced.length) {
    // A busy week keeps the races a fan knows first, then the nearest to today; printed by date.
    const distance = (g: Group): number => {
      if (g.status === 'running') return 0;
      return g.status === 'finished' ? daysBetween(g.endDate, today) : daysBetween(today, g.startDate);
    };
    const minor = (g: Group): number => Number(!MAJOR.includes(g.classCode ?? ''));
    const shown = await withResults(
      [...all].sort((a, b) => minor(a) - minor(b) || distance(a) - distance(b) || byDate(a, b)).slice(0, WEEK_MAX),
      today,
    );
    return {
      today,
      from,
      to,
      season,
      mode: 'week',
      races: finish(shown).sort(byDate),
      next,
      hidden: all.length - shown.length,
      latest: [],
    };
  }

  // No race ran or runs in the week: its races still to come (or cancelled), and the latest finished.
  const upcoming = all.filter((g) => g.status === 'upcoming' || g.status === 'cancelled');
  const lastComps = await sql<CompRow[]>`
    select ${COMP_COLUMNS(sql)}
    from competition comp left join race_series s on s.id = comp.series_id
    where comp.end_date < ${today}
      and exists (select 1 from classification c
                  where c.competition_id = comp.id and not c.cancelled and c.winner_rider_id is not null)
    order by comp.end_date desc, comp.id desc
    limit ${QUIET_LATEST * 3}`;
  const latest = await withResults(
    [...groupCompetitions(lastComps).values()]
      .sort((a, b) => cmp(b.endDate, a.endDate) || byDate(b, a))
      .slice(0, QUIET_LATEST)
      .map((g) => ({ ...g, status: statusOf(g, today) })),
    today,
  );
  return {
    today,
    from,
    to,
    season,
    mode: 'quiet',
    races: finish(upcoming).sort(byDate),
    next,
    hidden: 0,
    latest: finish(latest),
  };
}

/**
 * The first season the version computes, warm-up included (the scope of "since 2019"): the season
 * of its earliest counted classification (classification_date_idx forwards, probed on
 * rating_change_pkey).
 */
async function firstSeason(v: IndexVersion): Promise<number | null> {
  const [row] = await db()<{ season: number | null }[]>`
    select c.season from classification c
    where exists (
      select 1 from rating_change rc where rc.rating_version_id = ${v.id} and rc.classification_id = c.id
    )
    order by c.date, c.id
    limit 1`;
  const season = num(row?.season);
  return season !== null && Number.isInteger(season) ? season : null;
}

/** The entry index of the lower levels when it differs from the initial index (parameters.lower_levels.entry_index). */
function lowerEntry(params: Record<string, unknown>, initial: number | null): number | null {
  const lower = params.lower_levels;
  const entry = lower && typeof lower === 'object' ? (lower as Record<string, unknown>).entry_index : null;
  return typeof entry === 'number' && entry !== initial ? entry : null;
}

/** The index part of the home when there is none: no version yet, or the database unreachable. */
const noIndex = (game: HomeData['game'], unavailable: boolean, week: HomeWeek | null): HomeData => ({
  version: null,
  unavailable,
  classified: 0,
  top: [],
  week,
  results: [],
  others: [],
  movesSince: null,
  since: null,
  initialIndex: null,
  lowerEntryIndex: null,
  game,
});

/** This week's races, or null when they cannot be read (the rest of the home still stands). */
const readWeek = (): Promise<HomeWeek | null> => weekRaces(todayInParis()).catch(() => null);

// The home reads the same data in both languages; `lang` stays in the route's fixed signature.
// The home is the root's only way into the daily game: a database outage leaves the index part
// empty (and says so) instead of turning the whole page into a 500.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function loadHome(_lang: Lang): Promise<HomeData> {
  const [read, gameDate] = await Promise.all([
    indexVersion().then(
      (version) => ({ version, failed: false }),
      () => ({ version: null, failed: true }),
    ),
    todayGameDate(),
  ]);
  const game = { date: gameDate };
  const { version } = read;
  if (!version) return noIndex(game, read.failed, read.failed ? null : await readWeek());
  try {
    const [classified, top, since, week] = await Promise.all([
      classifiedCount(version),
      rankingRows(version, 1, TOP),
      firstSeason(version),
      readWeek(),
    ]);
    // Each race once per view: what "Cette semaine" prints leaves "Derniers résultats".
    const shown = week
      ? [...week.races, ...(week.next ? [week.next] : []), ...week.latest].flatMap((r) => r.competitionIds)
      : [];
    const [results, others] = await Promise.all([
      latestResults(version, true, LATEST, shown),
      latestResults(version, false, OTHERS, shown),
    ]);
    const params = version.parameters;
    return {
      version,
      unavailable: false,
      classified,
      top,
      week,
      results,
      others,
      movesSince: daysBefore(version.asOf, MOVE_WINDOW_DAYS),
      since,
      initialIndex: typeof params.initial_index === 'number' ? params.initial_index : null,
      lowerEntryIndex: lowerEntry(params, typeof params.initial_index === 'number' ? params.initial_index : null),
      game,
    };
  } catch {
    return noIndex(game, true, null);
  }
}
