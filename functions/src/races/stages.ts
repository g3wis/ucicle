import type { CompetitionKind } from '../db/rows.js';

/**
 * Stage slugs and order of the races of a competition (race.stage_slug, race.stage_order).
 * Read from the race name, never from race.sequence (DataRide's display order, newest first, 1B before 1A)
 * nor from classification.stage_number alone (0 for prologues, 1 for both halves of stage 1).
 */

export const GENERAL_CLASSIFICATION_SLUG = 'classement-general';
export const TIME_TRIAL_SLUG = 'contre-la-montre';
export const PROLOGUE_SLUG = 'prologue';

export type RaceForSlug = {
    id: number,
    name: string,
    raceCode: string | null,
    raceType: string | null,
    date: string,
};

export type StageInfo = {
    slug: string | null,
    /** Number read from the name (0 for a prologue), null when not a stage */
    number: number | null,
    /** Half-stage letter, 'a' or 'b' */
    letter: string | null,
};

/**
 * @param kind Kind of the competition
 * @param race The race
 * @return Its slug: 'prologue', 'etape-<n>', 'etape-<n>a' (team time trials included) and 'classement-general' in a stage
 * race; 'contre-la-montre' for the time trial of a championship or the Olympic Games; null otherwise
 */
export function stageInfo(kind: CompetitionKind, race: RaceForSlug): StageInfo {
    const none: StageInfo = { slug: null, number: null, letter: null };
    if (kind === 'championship' || kind === 'olympic') {
        return race.raceType?.toUpperCase() === 'ITT' ? { ...none, slug: TIME_TRIAL_SLUG } : none;
    }
    if (kind !== 'stage_race') return none;
    if (/prolog/i.test(race.name)) return { slug: PROLOGUE_SLUG, number: 0, letter: null };
    const stage: RegExpMatchArray | null = race.name.match(/\bstage\s*(\d+)\s*([ab])?(?![a-z])/i);
    if (stage) {
        const number = Number(stage[1]);
        const letter: string | null = stage[2]?.toLowerCase() ?? null;
        return { slug: `etape-${number}${letter ?? ''}`, number, letter };
    }
    if (race.raceCode?.trim().toUpperCase() === 'F') return { ...none, slug: GENERAL_CLASSIFICATION_SLUG };
    return none;
}

export type StageAssignment = { id: number, slug: string | null, order: number | null };

/**
 * @param kind Kind of the competition
 * @param races Every race of the competition
 * @return For each race, its slug and its order among the stages (by date, number, letter; prologue first),
 * and the races whose slug repeats another one of the competition (left without slug)
 */
export function assignStages(kind: CompetitionKind, races: RaceForSlug[]): { assignments: StageAssignment[], duplicates: RaceForSlug[] } {
    const infos = races.map(race => ({ race, info: stageInfo(kind, race) }))
        .sort((a, b) => a.race.date.localeCompare(b.race.date) || (a.info.number ?? 999) - (b.info.number ?? 999)
            || (a.info.letter ?? '').localeCompare(b.info.letter ?? '') || a.race.id - b.race.id);
    const seen = new Set<string>();
    const duplicates: RaceForSlug[] = [];
    const assignments: StageAssignment[] = [];
    let order = 0;
    for (const { race, info } of infos) {
        let slug: string | null = info.slug;
        if (slug !== null && seen.has(slug)) {
            duplicates.push(race);
            slug = null;
        }
        if (slug !== null) seen.add(slug);
        const isStage: boolean = slug !== null && (slug === PROLOGUE_SLUG || slug.startsWith('etape-'));
        assignments.push({ id: race.id, slug, order: isStage ? ++order : null });
    }
    return { assignments, duplicates };
}
