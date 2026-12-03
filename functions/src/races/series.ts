import type { Sql } from 'postgres';

import type { CompetitionKind, RaceSeriesKind } from '../db/rows.js';

import {
    cleanDisplayName, commonRun, CONTINENTAL_SERIES, continentOf, frenchCountryName, isTokenPrefix, isTokenRun, isTokenSuffix,
    nameKeys, type NameKeys, nationalChampionshipName, slugify, spanOfRun,
} from './names.js';
import { claims, type Overrides, type RotatingOverride, type SeriesOverride } from './overrides.js';
import { assignStages, type RaceForSlug } from './stages.js';

/**
 * Groups every competition into a race series (a race across the years) and sets the stage slugs.
 * See functions/SCHEMA.md, sections "Race series" and "Stages".
 */

export type SeriesCompetition = {
    id: number,
    sourceId: string,
    name: string,
    classCode: string,
    kind: CompetitionKind,
    /** Host country: DataRide's, else the overrides' */
    country: string | null,
    iso2: string | null,
    countryName: string | null,
    startDate: string,
    year: number,
    seriesId: number | null,
    /** Race types of its races (IRR, ITT, TTT, TTM) */
    raceTypes: string[],
    keys: NameKeys,
};

/** A series as the rules and the overrides build it, before it is written */
export type SeriesGroup = {
    key: string,
    slug: string | null,
    /** Whether the slug comes from the overrides (applied even to an existing series) */
    slugForced: boolean,
    name: string,
    nameForced: boolean,
    kind: RaceSeriesKind,
    country: string | null,
    iso2: string | null,
    members: SeriesCompetition[],
    origin: 'override' | 'rotating' | 'championship' | 'rules',
};

export type RuleMerge = { step: 'part' | 'prefix' | 'contains' | 'suffix', a: SeriesCompetition, b: SeriesCompetition };

export type GroupingReport = {
    groups: SeriesGroup[],
    merges: RuleMerge[],
    blocked: RuleMerge[],
    unusedOverrides: string[],
};

const DISCIPLINE_SLUG: Record<string, string> = { IRR: 'course-en-ligne', ITT: 'contre-la-montre', TTT: 'clm-par-equipes', TTM: 'relais-mixte' };

function seriesKind(classCode: string): RaceSeriesKind {
    switch (classCode) {
        case 'CN': return 'national_championship';
        case 'CC': return 'continental_championship';
        case 'CM': return 'world_championship';
        case 'JO': return 'olympic';
        default: return 'race';
    }
}

function latest(members: SeriesCompetition[]): SeriesCompetition {
    return members.reduce((a, b) => (b.startDate > a.startDate || (b.startDate === a.startDate && b.id > a.id) ? b : a));
}

/** Most frequent value, ties to the latest edition's */
function mostCommon(values: (string | null)[], fallback: string | null): string | null {
    const counts = new Map<string, number>();
    for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    let best: string | null = fallback;
    let bestCount = fallback ? counts.get(fallback) ?? 0 : 0;
    for (const [value, count] of counts) {
        if (count > bestCount) {
            best = value;
            bestCount = count;
        }
    }
    return best;
}

/**
 * @param members Editions of a race series
 * @return Its display name: the words common to every edition, taken from the latest edition's cleaned name
 * when they form a whole edition name or a whole " - " part of one ("Paris-Roubaix Hauts-de-France" and "Paris-Roubaix"
 * give "Paris-Roubaix"), else the latest cleaned name
 */
export function raceDisplayName(members: SeriesCompetition[]): string {
    const last: string = cleanDisplayName(latest(members).name);
    const run: string | null = commonRun(members.map(member => member.keys.full));
    if (!run || run === nameKeys(last).full) return last;
    // Only a run that is a whole edition name, or a whole " - " part of one, makes a name ("Tour of" or "Grand Prix" does not)
    if (!members.some(member => member.keys.full === run || member.keys.parts.includes(run))) return last;
    return spanOfRun(last, run) ?? last;
}

/**
 * Builds the series of every competition.
 * @param competitions Every competition, with its keys
 * @param overrides The overrides file
 */
export function groupCompetitions(competitions: SeriesCompetition[], overrides: Overrides): GroupingReport {
    const groups: SeriesGroup[] = [];
    const used = new Set<string>();
    const claimedBy = new Map<number, string>();

    // 1. Forced series
    const forced = new Map<string, SeriesCompetition[]>();
    for (const competition of competitions) {
        const target = { name: competition.name, country: competition.country, classCode: competition.classCode, year: competition.year, sourceId: competition.sourceId };
        const owners: SeriesOverride[] = overrides.series.filter(entry => claims(entry, target));
        const rotating: RotatingOverride[] = overrides.rotating.filter(entry => claims(entry, target));
        if (owners.length + rotating.length > 1) {
            throw new Error(`Overrides: competition ${competition.sourceId} '${competition.name}' is claimed by ${[...owners, ...rotating].map(e => e.slug).join(', ')}`);
        }
        if (owners.length === 1) {
            const entry: SeriesOverride = owners[0];
            used.add(entry.slug);
            claimedBy.set(competition.id, entry.slug);
            forced.set(`override:${entry.slug}`, [...forced.get(`override:${entry.slug}`) ?? [], competition]);
        } else if (rotating.length === 1) {
            const entry: RotatingOverride = rotating[0];
            used.add(entry.slug);
            const discipline: string = competition.raceTypes.includes('IRR') ? 'IRR' : competition.raceTypes[0] ?? 'IRR';
            const key = `rotating:${entry.slug}:${competition.country ?? '-'}:${discipline}`;
            claimedBy.set(competition.id, key);
            forced.set(key, [...forced.get(key) ?? [], competition]);
        }
    }
    for (const [key, members] of forced) {
        const last: SeriesCompetition = latest(members);
        if (key.startsWith('override:')) {
            const entry = overrides.series.find(candidate => `override:${candidate.slug}` === key)!;
            const country: string | null = entry.country ?? (new Set(members.map(m => m.country)).size === 1 ? last.country : null);
            groups.push({
                key, slug: entry.slug, slugForced: true, name: entry.name ?? cleanDisplayName(last.name), nameForced: entry.name !== undefined,
                kind: seriesKind(last.classCode), country, iso2: isoOf(country, competitions), members, origin: 'override',
            });
        } else {
            const [, slug, country, discipline] = key.split(':');
            const countryName: string | null = last.iso2 ? frenchCountryName(last.iso2) : null;
            const countrySlug: string = countryName ? slugify(countryName) : (country === '-' ? 'sans-pays' : country.toLowerCase());
            groups.push({
                key, slug: `${slug}-${countrySlug}-${DISCIPLINE_SLUG[discipline] ?? discipline.toLowerCase()}`, slugForced: true,
                name: cleanDisplayName(last.name), nameForced: false, kind: 'race', country: last.country, iso2: last.iso2, members, origin: 'rotating',
            });
        }
    }
    const unusedOverrides: string[] = [...overrides.series, ...overrides.rotating].map(entry => entry.slug).filter(slug => !used.has(slug));
    const free: SeriesCompetition[] = competitions.filter(competition => !claimedBy.has(competition.id));

    // 2. Championships: one series per country (CN), per continent (CC), the world championships, the Olympic Games
    const championships = new Map<string, SeriesCompetition[]>();
    for (const competition of free.filter(c => c.kind === 'championship' || c.kind === 'olympic')) {
        let key: string;
        if (competition.classCode === 'CN') key = `cn:${competition.country ?? competition.name}`;
        else if (competition.classCode === 'CM') key = 'cm';
        else if (competition.classCode === 'JO') key = 'jo';
        else key = `cc:${continentOf(competition.name) ?? competition.keys.full}`;
        championships.set(key, [...championships.get(key) ?? [], competition]);
    }
    for (const [key, members] of championships) {
        const last: SeriesCompetition = latest(members);
        const kind: RaceSeriesKind = seriesKind(last.classCode);
        let slug: string;
        let name: string;
        let country: string | null = null;
        let iso2: string | null = null;
        if (kind === 'national_championship') {
            country = mostCommon(members.map(m => m.country), last.country);
            iso2 = members.find(m => m.country === country && m.iso2)?.iso2 ?? null;
            const french: string | null = iso2 ? frenchCountryName(iso2) : null;
            slug = `championnat-${slugify(french ?? last.countryName ?? country ?? last.name)}`;
            name = iso2 && french ? nationalChampionshipName(iso2, french) : cleanDisplayName(last.name);
        } else if (kind === 'world_championship') {
            slug = 'championnat-du-monde';
            name = 'Championnats du monde';
        } else if (kind === 'olympic') {
            slug = 'jeux-olympiques';
            name = 'Jeux olympiques';
        } else {
            const continent = continentOf(last.name);
            slug = continent ? CONTINENTAL_SERIES[continent].slug : `championnat-${slugify(cleanDisplayName(last.name))}`;
            name = continent ? CONTINENTAL_SERIES[continent].name : cleanDisplayName(last.name);
        }
        groups.push({ key, slug, slugForced: false, name, nameForced: false, kind, country, iso2, members, origin: 'championship' });
    }

    // 3. Races: same host country, normalised names, never two editions of the same calendar year
    const races: SeriesCompetition[] = free.filter(c => c.kind === 'one_day' || c.kind === 'stage_race').sort((a, b) => a.id - b.id);
    const parent = new Map<number, number>(races.map(race => [race.id, race.id]));
    const years = new Map<number, Set<number>>(races.map(race => [race.id, new Set([race.year])]));
    const find = (id: number): number => {
        let root: number = id;
        while (parent.get(root) !== root) root = parent.get(root)!;
        let node: number = id;
        while (parent.get(node) !== root) {
            const next: number = parent.get(node)!;
            parent.set(node, root);
            node = next;
        }
        return root;
    };
    const union = (a: number, b: number): void => {
        const ra: number = find(a);
        const rb: number = find(b);
        if (ra === rb) return;
        const [low, high] = ra < rb ? [ra, rb] : [rb, ra];
        parent.set(high, low);
        for (const year of years.get(high) ?? []) years.get(low)!.add(year);
        years.delete(high);
    };
    const shareYear = (a: number, b: number): boolean => {
        const ya: Set<number> = years.get(find(a))!;
        for (const year of years.get(find(b))!) if (ya.has(year)) return true;
        return false;
    };

    // Exact normalised name. Same-year editions under one exact name are kept apart (same-week races of one name)
    const byKey = new Map<string, SeriesCompetition[]>();
    for (const race of races) {
        const key = `${race.country ?? ''}|${race.keys.full}`;
        byKey.set(key, [...byKey.get(key) ?? [], race]);
    }
    for (const sameName of byKey.values()) {
        for (const race of sameName.slice(1)) {
            if (!shareYear(sameName[0].id, race.id)) union(sameName[0].id, race.id);
        }
    }

    const byCountry = new Map<string, SeriesCompetition[]>();
    for (const race of races) byCountry.set(race.country ?? '', [...byCountry.get(race.country ?? '') ?? [], race]);
    const merges: RuleMerge[] = [];
    const blocked: RuleMerge[] = [];
    const tokens = (key: string): number => key.split(' ').length;
    const steps: { step: RuleMerge['step'], test: (a: SeriesCompetition, b: SeriesCompetition) => boolean }[] = [
        {
            // A shared part of at least two words ("Ronde van Vlaanderen - Tour des Flandres")
            step: 'part',
            test: (a, b) => {
                const pa = new Set([a.keys.full, ...a.keys.parts].filter(key => tokens(key) >= 2));
                return [b.keys.full, ...b.keys.parts].some(key => tokens(key) >= 2 && pa.has(key));
            },
        },
        // A sponsor or region suffix ("Boucles de la Mayenne - Crédit Mutuel")
        { step: 'prefix', test: (a, b) => Math.min(tokens(a.keys.full), tokens(b.keys.full)) >= 2 && isTokenPrefix(a.keys.full, b.keys.full) },
        // A sponsor around the name ("Lotto Omloop van het Houtland")
        { step: 'contains', test: (a, b) => Math.min(tokens(a.keys.full), tokens(b.keys.full)) >= 3 && isTokenRun(a.keys.full, b.keys.full) },
        // A sponsor prefix ("Lidl Deutschland Tour", "Salverda Bouw Ster van Zwolle")
        { step: 'suffix', test: (a, b) => Math.min(tokens(a.keys.full), tokens(b.keys.full)) >= 2 && isTokenSuffix(a.keys.full, b.keys.full) },
    ];
    for (const { step, test } of steps) {
        for (const list of byCountry.values()) {
            for (let i = 0; i < list.length; i++) {
                for (let j = i + 1; j < list.length; j++) {
                    const a: SeriesCompetition = list[i];
                    const b: SeriesCompetition = list[j];
                    if (find(a.id) === find(b.id) || !test(a, b)) continue;
                    if (shareYear(a.id, b.id)) {
                        blocked.push({ step, a, b });
                        continue;
                    }
                    merges.push({ step, a, b });
                    union(a.id, b.id);
                }
            }
        }
    }
    const ruleGroups = new Map<number, SeriesCompetition[]>();
    for (const race of races) ruleGroups.set(find(race.id), [...ruleGroups.get(find(race.id)) ?? [], race]);
    for (const [root, members] of ruleGroups) {
        const last: SeriesCompetition = latest(members);
        const country: string | null = new Set(members.map(m => m.country)).size === 1 ? last.country : mostCommon(members.map(m => m.country), last.country);
        groups.push({
            key: `rules:${root}`, slug: null, slugForced: false, name: raceDisplayName(members), nameForced: false, kind: 'race',
            country, iso2: members.find(m => m.country === country && m.iso2)?.iso2 ?? null, members, origin: 'rules',
        });
    }
    return { groups, merges, blocked, unusedOverrides };
}

function isoOf(country: string | null, competitions: SeriesCompetition[]): string | null {
    if (!country) return null;
    return competitions.find(competition => competition.country === country && competition.iso2)?.iso2 ?? null;
}

// Persistence ----------------------------------------------------------------------------------------------------

export type SeriesRunReport = {
    series: number,
    created: number,
    updated: number,
    deleted: number,
    slugsMoved: { from: string, to: string }[],
    competitionsMoved: number,
    racesUpdated: number,
    duplicateStageSlugs: { competition: string, race: string }[],
    racesWithoutSlug: { competition: string, race: string }[],
};

type StoredSeries = { id: number, slug: string, name: string, kind: string, country_code: string | null, country_iso2: string | null };

/**
 * Writes the series, the competitions' series_id, the slug history, and the stage slugs, in one transaction.
 * An existing series keeps its id and its slug (unless the overrides set another one); a series whose editions all
 * moved to another one is deleted and its slug redirected.
 * @param sql Database client
 * @param groups Series to write
 */
export async function writeSeries(sql: Sql, groups: SeriesGroup[]): Promise<SeriesRunReport> {
    const report: SeriesRunReport = {
        series: groups.length, created: 0, updated: 0, deleted: 0, slugsMoved: [], competitionsMoved: 0, racesUpdated: 0,
        duplicateStageSlugs: [], racesWithoutSlug: [],
    };
    await sql.begin(async tx => {
        await tx`lock table race_series in exclusive mode`;
        const stored: StoredSeries[] = await tx<StoredSeries[]>`select id, slug, name, kind, country_code, country_iso2 from race_series`;
        const byId = new Map<number, StoredSeries>(stored.map(series => [series.id, series]));
        const history = new Map<string, number>((await tx<{ slug: string, series_id: number }[]>`select slug, series_id from race_series_slug_history`)
            .map(row => [row.slug, row.series_id]));
        const liveSlugs = new Map<string, number>(stored.map(series => [series.slug, series.id]));

        // Which stored series each group continues: the one most of its editions belong to, not already taken
        const ordered: SeriesGroup[] = [...groups].sort((a, b) => b.members.length - a.members.length
            || Math.min(...a.members.map(m => m.id)) - Math.min(...b.members.map(m => m.id)));
        const taken = new Set<number>();
        const assigned = new Map<SeriesGroup, number | null>();
        for (const group of ordered) {
            const counts = new Map<number, number>();
            for (const member of group.members) if (member.seriesId !== null) counts.set(member.seriesId, (counts.get(member.seriesId) ?? 0) + 1);
            const candidates: number[] = [...counts.entries()].filter(([id]) => !taken.has(id) && byId.has(id))
                .sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([id]) => id);
            // A forced slug already live on another stored series designates that series
            const bySlug: number | undefined = group.slugForced && group.slug ? liveSlugs.get(group.slug) : undefined;
            const id: number | null = bySlug !== undefined && !taken.has(bySlug) && counts.has(bySlug) ? bySlug : candidates[0] ?? null;
            if (id !== null) taken.add(id);
            assigned.set(group, id);
        }
        // Stored series no group continues: their slugs go to the group that took most of their editions
        const orphans: StoredSeries[] = stored.filter(series => !taken.has(series.id));
        const redirectTo = new Map<number, SeriesGroup>();
        for (const orphan of orphans) {
            let best: SeriesGroup | null = null;
            let bestCount = 0;
            for (const group of groups) {
                const count: number = group.members.filter(member => member.seriesId === orphan.id).length;
                if (count > bestCount) {
                    best = group;
                    bestCount = count;
                }
            }
            if (best) redirectTo.set(orphan.id, best);
        }
        // Orphans are deleted now (their editions are reassigned below); their slugs stay reserved for the redirects
        const orphanSlugs = new Map<number, string[]>();
        for (const orphan of orphans) {
            liveSlugs.delete(orphan.slug);
            const slugs: string[] = [orphan.slug, ...[...history.entries()].filter(([, id]) => id === orphan.id).map(([slug]) => slug)];
            orphanSlugs.set(orphan.id, slugs);
            for (const slug of slugs) history.set(slug, -orphan.id);
        }
        if (orphans.length > 0) {
            const ids: number[] = orphans.map(orphan => orphan.id);
            await tx`update competition set series_id = null where series_id = any(${ids}::int[])`;
            await tx`update calendar_entry set series_id = null where series_id = any(${ids}::int[])`;
            await tx`delete from race_series where id = any(${ids}::int[])`;
            report.deleted = orphans.length;
        }

        const isTaken = (slug: string, owner: number | null): boolean => {
            const live: number | undefined = liveSlugs.get(slug);
            if (live !== undefined && live !== owner) return true;
            const old: number | undefined = history.get(slug);
            return old !== undefined && old !== owner;
        };
        const freeSlug = (base: string, country: string | null, owner: number | null): string => {
            const root: string = base || 'course';
            if (!isTaken(root, owner)) return root;
            const withCountry: string = country ? `${root}-${country.toLowerCase()}` : root;
            if (!isTaken(withCountry, owner)) return withCountry;
            for (let suffix = 2; ; suffix++) if (!isTaken(`${withCountry}-${suffix}`, owner)) return `${withCountry}-${suffix}`;
        };
        const moveSlug = async (from: string, seriesId: number, to: string): Promise<void> => {
            await tx`
                insert into race_series_slug_history (slug, series_id) values (${from}, ${seriesId})
                on conflict (slug) do update set series_id = excluded.series_id, replaced_at = now()
            `;
            history.set(from, seriesId);
            report.slugsMoved.push({ from, to });
        };

        const finalIds = new Map<SeriesGroup, number>();
        for (const group of ordered) {
            const id: number | null = assigned.get(group) ?? null;
            if (id !== null) {
                const current: StoredSeries = byId.get(id)!;
                if (group.slugForced && group.slug && group.slug !== current.slug) {
                    if (liveSlugs.has(group.slug) && liveSlugs.get(group.slug) !== id) {
                        throw new Error(`Slug '${group.slug}' of the overrides belongs to another series (id ${liveSlugs.get(group.slug)})`);
                    }
                    const slug: string = group.slug;
                    liveSlugs.delete(current.slug);
                    liveSlugs.set(slug, id);
                    await tx`delete from race_series_slug_history where slug = ${slug}`;
                    history.delete(slug);
                    await tx`update race_series set slug = ${slug}, updated_at = now() where id = ${id}`;
                    await moveSlug(current.slug, id, slug);
                }
                const changed: boolean = current.name !== group.name || current.kind !== group.kind
                    || current.country_code !== group.country || current.country_iso2 !== group.iso2;
                if (changed) {
                    await tx`
                        update race_series set name = ${group.name}, kind = ${group.kind}, country_code = ${group.country},
                            country_iso2 = ${group.iso2}, updated_at = now()
                        where id = ${id}
                    `;
                    report.updated++;
                }
                finalIds.set(group, id);
            } else {
                const base: string = group.slug ?? slugify(group.name);
                if (group.slugForced && group.slug && liveSlugs.has(group.slug)) {
                    throw new Error(`Slug '${group.slug}' of the overrides belongs to another series (id ${liveSlugs.get(group.slug)})`);
                }
                const slug: string = group.slugForced && group.slug ? group.slug : freeSlug(base, group.country, null);
                if (history.has(slug)) {
                    await tx`delete from race_series_slug_history where slug = ${slug}`;
                    history.delete(slug);
                }
                const [row] = await tx<{ id: number }[]>`
                    insert into race_series (slug, name, kind, country_code, country_iso2)
                    values (${slug}, ${group.name}, ${group.kind}, ${group.country}, ${group.iso2})
                    returning id
                `;
                liveSlugs.set(slug, row.id);
                finalIds.set(group, row.id);
                report.created++;
            }
        }

        // Competitions
        const rows: [number, number][] = [];
        for (const group of groups) {
            const id: number = finalIds.get(group)!;
            for (const member of group.members) if (member.seriesId !== id) rows.push([member.id, id]);
        }
        for (let start = 0; start < rows.length; start += 1000) {
            const chunk = rows.slice(start, start + 1000);
            await tx`
                update competition c set series_id = v.series_id::int
                from (values ${tx(chunk)}) as v(id, series_id)
                where c.id = v.id::int
            `;
        }
        report.competitionsMoved = rows.length;

        // Slugs of the deleted series: redirected to the series that took most of their editions
        for (const orphan of orphans) {
            const target: SeriesGroup | undefined = redirectTo.get(orphan.id);
            const targetId: number | undefined = target ? finalIds.get(target) : undefined;
            const targetSlug: string = [...liveSlugs.entries()].find(([, id]) => id === targetId)?.[0] ?? '';
            for (const slug of orphanSlugs.get(orphan.id) ?? []) {
                if (history.get(slug) !== -orphan.id) continue;
                history.delete(slug);
                if (targetId !== undefined && !liveSlugs.has(slug)) await moveSlug(slug, targetId, targetSlug);
            }
        }

        // Stage slugs and order
        type StoredRace = RaceForSlug & { competitionId: number, kind: CompetitionKind, competition: string, stageSlug: string | null, stageOrder: number | null };
        const races: StoredRace[] = await tx<StoredRace[]>`
            select r.id, r.name, r.race_code as "raceCode", r.race_type_code as "raceType", r.date, r.competition_id as "competitionId",
                   c.kind, c.name || ' ' || extract(year from c.start_date) as competition, r.stage_slug as "stageSlug", r.stage_order as "stageOrder"
            from race r join competition c on c.id = r.competition_id
            order by r.competition_id, r.id
        `;
        const byCompetition = new Map<number, StoredRace[]>();
        for (const race of races) byCompetition.set(race.competitionId, [...byCompetition.get(race.competitionId) ?? [], race]);
        const changes: [number, string | null, number | null][] = [];
        for (const list of byCompetition.values()) {
            const { assignments, duplicates } = assignStages(list[0].kind, list);
            for (const duplicate of duplicates) {
                report.duplicateStageSlugs.push({ competition: (duplicate as StoredRace).competition, race: duplicate.name });
            }
            for (const assignment of assignments) {
                const race = list.find(candidate => candidate.id === assignment.id)!;
                if (list[0].kind === 'stage_race' && assignment.slug === null) report.racesWithoutSlug.push({ competition: race.competition, race: race.name });
                if (race.stageSlug !== assignment.slug || race.stageOrder !== assignment.order) changes.push([assignment.id, assignment.slug, assignment.order]);
            }
        }
        if (changes.length > 0) {
            const ids: number[] = changes.map(([id]) => id);
            // Two steps: a slug moving from one race to another must not meet the unique index halfway
            await tx`update race set stage_slug = null, stage_order = null where id = any(${ids}::int[])`;
            for (let start = 0; start < changes.length; start += 1000) {
                const chunk = changes.slice(start, start + 1000).filter(([, slug]) => slug !== null)
                    .map(([id, slug, order]) => [id, slug, order === null ? null : String(order)]);
                if (chunk.length === 0) continue;
                await tx`
                    update race r set stage_slug = v.slug, stage_order = v.stage_order::int
                    from (values ${tx(chunk as never)}) as v(id, slug, stage_order)
                    where r.id = v.id::int
                `;
            }
        }
        report.racesUpdated = changes.length;
    });
    return report;
}
