import { editionPath, sheetRowAnchor, stagePath } from '../../app/nav';
import { stageSlugOf, type Competition } from '../../server/races';
import type { Lang } from '../../i18n/language';

/**
 * Where a winner's line is printed (decisions-3, E1): a result's name opens that result's sheet
 * at his row. The final GC of a stage race and the single race of a one-day race are printed on
 * the edition page; an edition split into events (a championship's time trial and road race) has
 * one sheet per event, at the event's stage path. The rules mirror loadEdition
 * (src/server/races.ts), which decides which races an edition lists.
 */

/** A race of an edition that is not a stage race, as the loaders read it. */
export type EditionRace = {
  id: number,
  name: string,
  /** race.race_type_code: IRR, ITT, TTT, TTM. */
  type: string | null,
  /** race.stage_slug (null for most one-day races and championship road races). */
  slug: string | null,
};

const teamRace = (r: EditionRace): boolean => r.type === 'TTT' || r.type === 'TTM'
  || /team time trial|mixed relay/i.test(r.name);

/**
 * The stage slug of the sheet that prints race `raceId`, or null when the edition page is that
 * sheet (one race in the edition). `races` are every race of the edition's competitions, in date
 * order; `kind` the edition's main competition kind (never a stage race here).
 */
export function eventSlug(races: EditionRace[], raceId: number | null, kind: Competition['kind']): string | null {
  const kept = races.every(teamRace)
    ? races
    : races.filter((r) => !teamRace(r) || (r.slug && r.slug !== 'classement-general'));
  const slugOf = new Map<number, string>();
  const slugs = new Set<string>();
  for (const r of kept.filter((x) => x.slug !== 'classement-general')) {
    const slug = r.slug ?? stageSlugOf(r.name, kind, r.type);
    if (slug && !slugs.has(slug)) {
      slugs.add(slug);
      slugOf.set(r.id, slug);
    }
  }
  if (slugs.size < 2 || raceId === null) return null;
  return slugOf.get(raceId) ?? null;
}

/** The path of a result's sheet with the rider's line marked. */
export const resultPath = (
  lang: Lang,
  series: string,
  year: number,
  stage: string | null,
  riderSlug: string,
): string => (
  (stage ? stagePath(lang, series, year, stage) : editionPath(lang, series, year)) + sheetRowAnchor(riderSlug)
);
