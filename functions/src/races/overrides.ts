import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { foldToAscii } from '../collect/names.js';

/**
 * The hand-written exceptions of the race series grouping: functions/data/race-series-overrides.json.
 * The build copies it to build/data/ (the jobs image ships build/ only).
 */

export type Matcher = {
    /** Case-insensitive regular expression tested on the folded name (foldToAscii) */
    name?: string,
    /** Host country, UCI 3-letter code */
    country?: string,
    /** UCI classes */
    classes?: string[],
    /** First and last edition years */
    years?: [number, number],
};

export type SeriesOverride = {
    slug: string,
    name?: string,
    country?: string,
    note?: string,
    match?: Matcher[],
    sourceIds?: string[],
};

export type RotatingOverride = {
    slug: string,
    note?: string,
    match: Matcher[],
};

export type CountryOverride = {
    sourceIds: string[],
    country: string,
    note?: string,
};

export type Overrides = {
    series: SeriesOverride[],
    rotating: RotatingOverride[],
    countries: CountryOverride[],
};

/** What a matcher is tested on */
export type MatchTarget = { name: string, country: string | null, classCode: string | null, year: number, sourceId?: string };

const CANDIDATES: URL[] = [
    new URL('../../data/race-series-overrides.json', import.meta.url),
    new URL('../data/race-series-overrides.json', import.meta.url),
];

/**
 * @param path File to read, else functions/data/ (from src/ or build/), else build/data/
 * @return The overrides, checked
 */
export function loadOverrides(path: string | undefined = process.env.RACE_SERIES_OVERRIDES || undefined): { overrides: Overrides, file: string } {
    const file: string | undefined = path ?? CANDIDATES.map(url => fileURLToPath(url)).find(candidate => existsSync(candidate));
    if (!file) throw new Error('race-series-overrides.json not found (functions/data/ or build/data/; set RACE_SERIES_OVERRIDES)');
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<Overrides>;
    const overrides: Overrides = { series: raw.series ?? [], rotating: raw.rotating ?? [], countries: raw.countries ?? [] };
    const slugs = new Set<string>();
    for (const entry of [...overrides.series, ...overrides.rotating]) {
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug)) throw new Error(`Overrides: invalid slug '${entry.slug}'`);
        if (slugs.has(entry.slug)) throw new Error(`Overrides: slug '${entry.slug}' given twice`);
        slugs.add(entry.slug);
        for (const matcher of entry.match ?? []) {
            if (matcher.name !== undefined) new RegExp(matcher.name, 'i');
        }
    }
    return { overrides, file };
}

/**
 * @param matcher A matcher
 * @param target A competition or a calendar entry
 * @return Whether the matcher fits it
 */
export function matches(matcher: Matcher, target: MatchTarget): boolean {
    if (matcher.name !== undefined && !new RegExp(matcher.name, 'i').test(foldToAscii(target.name))) return false;
    if (matcher.country !== undefined && matcher.country !== target.country) return false;
    if (matcher.classes !== undefined && (target.classCode === null || !matcher.classes.includes(target.classCode))) return false;
    if (matcher.years !== undefined && (target.year < matcher.years[0] || target.year > matcher.years[1])) return false;
    return matcher.name !== undefined || matcher.country !== undefined || matcher.classes !== undefined || matcher.years !== undefined;
}

/**
 * @param entry A series or rotating entry
 * @param target A competition or a calendar entry
 * @return Whether the entry claims it
 */
export function claims(entry: { match?: Matcher[], sourceIds?: string[] }, target: MatchTarget): boolean {
    if (target.sourceId !== undefined && entry.sourceIds?.includes(target.sourceId)) return true;
    return (entry.match ?? []).some(matcher => matches(matcher, target));
}
