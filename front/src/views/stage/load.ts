import { indexVersion, type IndexVersion } from '../../server/index-data';
import {
  findSeries, loadEdition, loadSheet, locateStage, type Edition, type Sheet, type StageRef,
} from '../../server/races';
import { stageSlugFromUrl } from '../../app/nav';
import { editionFetched } from '../edition/load';
import type { Lang } from '../../i18n/language';

export type StageData = {
  edition: Edition,
  stage: StageRef,
  index: number,
  prev: StageRef | null,
  next: StageRef | null,
  /** Null for a communiqué (team time trial, cancelled, not published). */
  sheet: Sheet | null,
  version: IndexVersion | null,
  /** The edition's latest DataRide collection (ISO day): dates the stamp of a communiqué. */
  editionFetched: string | null,
};

export type StageResult =
  | { kind: 'found', data: StageData }
  | { kind: 'moved', series: string }
  | null;

/**
 * A stage page from its URL: /courses/<series>/<year>/<stage>/ (or /en/races/.../stage-10/). An old
 * series slug answers `moved` (301 to the current one); anything else unknown is null (404).
 */
export async function loadStage(
  lang: Lang, seriesSlug: string, yearText: string, stageSegment: string,
): Promise<StageResult> {
  if (!/^\d{4}$/.test(yearText)) return null;
  const frSlug = stageSlugFromUrl(lang, stageSegment);
  if (!frSlug) return null;
  const found = await findSeries(seriesSlug);
  if (!found) return null;
  if (found.kind === 'moved') return { kind: 'moved', series: found.slug };
  const edition = await loadEdition(found.series, Number(yearText));
  if (!edition) return null;
  const where = locateStage(edition, frSlug);
  if (!where) return null;
  const version = await indexVersion();
  const sheet = where.stage.classificationId ? await loadSheet(where.stage.classificationId, version) : null;
  const fetched = sheet ? null : await editionFetched(edition);
  return {
    kind: 'found',
    data: {
      edition,
      stage: where.stage,
      index: where.index,
      prev: where.prev,
      next: where.next,
      sheet,
      version,
      editionFetched: fetched,
    },
  };
}
