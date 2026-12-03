import { db } from '../../server/db';
import { indexVersion, type IndexVersion } from '../../server/index-data';
import {
  findSeries, loadEdition, loadSheet, type Edition, type Sheet, type SheetRow,
} from '../../server/races';
import type { Lang } from '../../i18n/language';

/** The biggest index rise of one stage: the rider and his change, in the current version. */
export type StageRise = { slug: string, name: string, delta: number };

/**
 * The podium of one event of a merged championship edition (its time trial, its road race): the
 * first three finishers, and the classification's kind (`championship_road_race`,
 * `championship_itt`, `olympic_road_race`...), which says which event is the road race.
 */
export type EventPodium = { kind: string | null, rows: SheetRow[] };

export type EditionData = {
  edition: Edition,
  /** The final general classification of a stage race. */
  gcSheet: Sheet | null,
  /** A one-day race (one race only): its finish sheet, printed on the edition page itself. */
  raceSheet: Sheet | null,
  version: IndexVersion | null,
  /** The biggest index rise of each stage, keyed by classification id (empty before any version). */
  rises: Record<number, StageRise>,
  /** The latest DataRide collection over the edition's stages (ISO day), for the provenance stamp. */
  fetched: string | null,
  /** A championship edition with several events: each event's podium, keyed by classification id. */
  podiums: Record<number, EventPodium>,
};

export type EditionResult =
  | { kind: 'found', data: EditionData }
  | { kind: 'moved', series: string }
  | null;

/** The classification ids of an edition's published stages (communiqués have none). */
const stageIds = (edition: Edition): number[] => edition.stages
  .map((s) => s.classificationId)
  .filter((id): id is number => id !== null);

/**
 * When the edition's results were last read from DataRide: the latest collection over its
 * stages and its final classification (ISO day, Paris time, as Sheet.fetchedAt). Null when none
 * is published. Used by a merged championship edition and by a communiqué stage, which have no
 * sheet of their own to date the stamp.
 */
export async function editionFetched(edition: Edition): Promise<string | null> {
  const ids = stageIds(edition);
  if (edition.gc) ids.push(edition.gc.classificationId);
  if (ids.length === 0) return null;
  const sql = db();
  const [row] = await sql<{ fetched: string | null }[]>`
    select (max(results_fetched_at) at time zone 'Europe/Paris')::date::text as fetched
    from classification where id = any(${ids}::int[])`;
  return row?.fetched ?? null;
}

/** The biggest index rise of every stage, in one query. */
async function stageRises(edition: Edition, version: IndexVersion | null): Promise<Record<number, StageRise>> {
  const ids = stageIds(edition);
  if (!version || ids.length === 0) return {};
  const sql = db();
  const rows = await sql<{ classification_id: number, delta: number, slug: string, name: string }[]>`
    select distinct on (rc.classification_id) rc.classification_id, rc.delta::float8 as delta,
           ri.slug, ri.display_name as name
    from rating_change rc
    join rider ri on ri.id = rc.rider_id
    where rc.rating_version_id = ${version.id} and rc.classification_id = any(${ids}::int[]) and rc.delta > 0
    order by rc.classification_id, rc.delta desc`;
  const rises: Record<number, StageRise> = {};
  for (const r of rows) rises[r.classification_id] = { slug: r.slug, name: r.name, delta: r.delta };
  return rises;
}

type PodiumRow = {
  classification_id: number, kind: string | null,
  rank: number | null, status: string, bib: string | null, team_name: string | null,
  time_seconds: number | null, gap_seconds: number | null, result_value_raw: string | null,
  rider_id: number, slug: string, name: string, nation_code: string | null, nation_iso2: string | null,
  given_name: string | null, family_name: string | null,
  delta: number | null, index_after: number | null,
};

const podiumRow = (r: PodiumRow): SheetRow => ({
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
});

/**
 * The first three finishers of each event of a merged championship edition, in one query (the
 * edition page prints a podium per event and pins the road race winner, not every full sheet).
 */
async function eventPodiums(edition: Edition, version: IndexVersion | null): Promise<Record<number, EventPodium>> {
  const ids = stageIds(edition);
  if (ids.length === 0) return {};
  const sql = db();
  const rows = await sql<PodiumRow[]>`
    select r.classification_id, c.kind, r.rank, r.status, r.bib, r.team_name, r.time_seconds,
           r.gap_seconds, r.result_value_raw,
           ri.id as rider_id, ri.slug, ri.display_name as name, ri.nation_code, ri.nation_iso2,
           ri.given_name, ri.family_name,
           rc.delta, rc.index_after
    from result r
    join classification c on c.id = r.classification_id
    join rider ri on ri.id = r.rider_id
    left join rating_change rc on rc.classification_id = r.classification_id and rc.rider_id = r.rider_id
     and rc.rating_version_id = ${version?.id ?? -1}
    where r.classification_id = any(${ids}::int[]) and r.status = 'FIN' and r.rank <= 3
    order by r.classification_id, r.rank, r.position nulls last, r.id`;
  const podiums: Record<number, EventPodium> = {};
  for (const r of rows) {
    const podium = podiums[r.classification_id] ?? { kind: r.kind, rows: [] };
    podiums[r.classification_id] = podium;
    // A tie on the line can put a fourth rider at rank 3: the podium keeps three lines.
    if (podium.rows.length < 3) podium.rows.push(podiumRow(r));
  }
  return podiums;
}

/** An edition page from its URL: /courses/<series>/<year>/. */
export async function loadEditionPage(_lang: Lang, seriesSlug: string, yearText: string): Promise<EditionResult> {
  if (!/^\d{4}$/.test(yearText)) return null;
  const found = await findSeries(seriesSlug);
  if (!found) return null;
  if (found.kind === 'moved') return { kind: 'moved', series: found.slug };
  const edition = await loadEdition(found.series, Number(yearText));
  if (!edition) return null;
  const version = await indexVersion();
  const gcSheet = edition.gc ? await loadSheet(edition.gc.classificationId, version) : null;
  const single = edition.competition.kind !== 'stage_race' && edition.stages.length === 1 ? edition.stages[0] : null;
  const raceSheet = single?.classificationId ? await loadSheet(single.classificationId, version) : null;
  const stageRace = edition.competition.kind === 'stage_race';
  const events = !stageRace && edition.stages.length > 1;
  const [rises, fetched, podiums] = await Promise.all([
    stageRace ? stageRises(edition, version) : Promise.resolve({}),
    (gcSheet ?? raceSheet)?.fetchedAt ? Promise.resolve(null) : editionFetched(edition),
    events ? eventPodiums(edition, version) : Promise.resolve({}),
  ]);
  return {
    kind: 'found',
    data: {
      edition, gcSheet, raceSheet, version, rises, fetched, podiums,
    },
  };
}
