import axios, { type AxiosResponse } from 'axios';
import type { Sql } from 'postgres';

import { sleep } from '../utils/httpUtils.js';

import { CONTINENTAL_SERIES, continentOf, isTokenPrefix, isTokenRun, isTokenSuffix, nameKeys, type NameKeys } from './names.js';
import { claims, type Overrides } from './overrides.js';

/**
 * The season calendar of uci.org (https://www.uci.org/calendar/road/...), read through the JSON API its page calls:
 *   GET https://www.uci.org/api/calendar/<upcoming|past>?discipline=ROA&raceCategory=ME&raceClass=<class>
 * Undocumented: found in the page's network requests. The answer is
 *   { filters, items: [ month { month, year, items: [ day { competitionDate, items: [ event ] } ] } ], downloadButtons }
 * where an event is { name, venue, country (UCI 3-letter code), continentCode, dates ("02 Dec - 06 Dec 2026"),
 * detailsLink { url: "/competition-details/<season>/ROA/<id>" }, isUciEvent }, repeated under each of its days.
 * Rows carry no class: one request per class. `upcoming` runs from today to the end of the next season,
 * `past` covers the last twelve months. The ids are uci.org's, not DataRide's CompetitionIds.
 */
const UCI_ORG_CALENDAR = 'https://www.uci.org/api/calendar';
const USER_AGENT = 'ucicle-calendar';
export const CALENDAR_SOURCE = 'uci_org';
/** Classes of the index, one request each */
export const CALENDAR_CLASSES: readonly string[] = ['1.UWT', '2.UWT', '1.Pro', '2.Pro', '1.1', '2.1', '1.2', '2.2', 'CN', 'CC', 'CM', 'JO'];
/** Requests per run at most, retries included */
export const MAX_REQUESTS = 20;
const PAUSE_MS = 2000;
const TIMEOUT_MS = 20_000;

export type CalendarWindow = 'upcoming' | 'past';

type UciEvent = {
    name?: string | null,
    venue?: string | null,
    country?: string | null,
    dates?: string | null,
    detailsLink?: { url?: string | null } | null,
};
type UciCalendar = {
    items?: { items?: { competitionDate?: string | null, items?: UciEvent[] }[] }[],
};

export type CalendarItem = {
    sourceId: string,
    season: number,
    name: string,
    classCode: string,
    country: string | null,
    venue: string | null,
    startDate: string,
    endDate: string,
    cancelled: boolean,
};

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

function iso(year: number, month: number, day: number): string {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * @param text uci.org's "dates": "02 Dec - 06 Dec 2026", "05 Dec 2025", "28 Dec - 02 Jan 2027"
 * @return First and last day, null when not read
 */
export function parseUciDates(text: string): { start: string, end: string } | null {
    const range: RegExpMatchArray | null = text.trim().match(/^(\d{1,2}) ([A-Za-z]{3})(?: (\d{4}))? - (\d{1,2}) ([A-Za-z]{3}) (\d{4})$/);
    if (range) {
        const startMonth: number | undefined = MONTHS[range[2].toLowerCase()];
        const endMonth: number | undefined = MONTHS[range[5].toLowerCase()];
        if (!startMonth || !endMonth) return null;
        const endYear = Number(range[6]);
        const startYear: number = range[3] ? Number(range[3]) : startMonth > endMonth ? endYear - 1 : endYear;
        return { start: iso(startYear, startMonth, Number(range[1])), end: iso(endYear, endMonth, Number(range[4])) };
    }
    const single: RegExpMatchArray | null = text.trim().match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/);
    if (single) {
        const month: number | undefined = MONTHS[single[2].toLowerCase()];
        if (!month) return null;
        const day: string = iso(Number(single[3]), month, Number(single[1]));
        return { start: day, end: day };
    }
    return null;
}

/**
 * @param body The JSON of one request
 * @param classCode The class asked for
 * @return Its competitions, one per uci.org id
 */
export function parseCalendar(body: UciCalendar, classCode: string): CalendarItem[] {
    const found = new Map<string, CalendarItem & { days: string[] }>();
    for (const month of body.items ?? []) {
        for (const day of month.items ?? []) {
            const date: string | undefined = day.competitionDate?.slice(0, 10);
            for (const event of day.items ?? []) {
                const link: RegExpMatchArray | null | undefined = event.detailsLink?.url?.match(/\/competition-details\/(\d{4})\/[A-Z]+\/(\d+)/);
                const name: string = event.name?.trim().replace(/\s+/g, ' ') ?? '';
                if (!link || !name) continue;
                const item = found.get(link[2]) ?? {
                    sourceId: link[2], season: Number(link[1]), name, classCode,
                    country: event.country?.trim().toUpperCase() || null, venue: event.venue?.trim() || null,
                    startDate: '', endDate: '', cancelled: /\b(cancel+ed|annul[ée]e?|cancelad[ao]|annullat[ao])\b/i.test(`${name} ${event.dates ?? ''}`),
                    days: [] as string[],
                };
                const dates = parseUciDates(event.dates ?? '');
                if (dates) {
                    item.startDate = dates.start;
                    item.endDate = dates.end;
                }
                if (date) item.days.push(date);
                found.set(link[2], item);
            }
        }
    }
    const items: CalendarItem[] = [];
    for (const { days, ...item } of found.values()) {
        if (!item.startDate && days.length > 0) {
            const sorted: string[] = [...days].sort();
            item.startDate = sorted[0];
            item.endDate = sorted[sorted.length - 1];
        }
        if (item.startDate) items.push(item);
    }
    return items;
}

/** A polite client: sequential, a pause between requests, a timeout, at most MAX_REQUESTS a run */
export class UciOrgClient {
    requests = 0;
    retries = 0;
    readonly durations: number[] = [];
    private lastEnd = 0;

    async calendar(window: CalendarWindow, classCode: string): Promise<UciCalendar> {
        const url = `${UCI_ORG_CALENDAR}/${window}?${new URLSearchParams({ discipline: 'ROA', raceCategory: 'ME', raceClass: classCode })}`;
        for (let attempt = 1; ; attempt++) {
            if (this.requests >= MAX_REQUESTS) throw new Error(`uci.org: more than ${MAX_REQUESTS} requests in this run, stopped`);
            const wait: number = this.lastEnd + PAUSE_MS - Date.now();
            if (wait > 0) await sleep(wait);
            this.requests++;
            const start: number = Date.now();
            let response: AxiosResponse<string> | null = null;
            let failure: string;
            try {
                response = await axios.get<string>(url, {
                    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
                    timeout: TIMEOUT_MS, responseType: 'text', transformResponse: [(data: string) => data], validateStatus: () => true,
                });
                failure = `HTTP ${response.status}`;
            } catch (error: unknown) {
                failure = axios.isAxiosError(error) ? error.code ?? error.message : (error as Error).message;
            } finally {
                this.durations.push(Date.now() - start);
                this.lastEnd = Date.now();
            }
            if (response?.status === 200) {
                try {
                    const body = JSON.parse(response.data) as UciCalendar;
                    if (Array.isArray(body.items)) return body;
                    failure = 'no items array in the answer (shape changed?)';
                } catch {
                    failure = `not JSON (${response.data.slice(0, 60).replace(/\s+/g, ' ')}...)`;
                }
            }
            const retryable: boolean = response === null || response.status === 429 || response.status >= 500;
            if (!retryable || attempt >= 3) throw new Error(`uci.org ${window} ${classCode}: ${failure}`);
            this.retries++;
            console.warn(`uci.org ${window} ${classCode}: ${failure}, retrying in ${5 * attempt} s`);
            await sleep(5000 * attempt);
        }
    }
}

/**
 * Writes the competitions of the calendar (insert or update by uci.org id). Rows no longer listed are kept.
 * @return The counts of rows inserted and updated
 */
export async function upsertCalendar(sql: Sql, items: CalendarItem[], fetchedAt: Date): Promise<{ inserted: number, updated: number }> {
    const iso2 = new Map<string, string>((await sql<{ code: string, iso2: string }[]>`
        select distinct on (code) code, iso2 from (
            select country_code as code, country_iso2 as iso2, 1 as rank from competition where country_code is not null and country_iso2 is not null
            union all
            select nation_code, nation_iso2, 2 from rider where nation_code is not null and nation_iso2 is not null
        ) codes order by code, rank
    `).map(row => [row.code, row.iso2]));
    let inserted = 0;
    let updated = 0;
    for (const item of items) {
        const [row] = await sql<{ inserted: boolean }[]>`
            insert into calendar_entry (source, source_id, name, class_code, country_code, country_iso2, venue, start_date, end_date,
                                        season, cancelled, fetched_at)
            values (${CALENDAR_SOURCE}, ${item.sourceId}, ${item.name}, ${item.classCode}, ${item.country},
                    ${item.country ? iso2.get(item.country) ?? null : null}, ${item.venue}, ${item.startDate}, ${item.endDate},
                    ${item.season}, ${item.cancelled}, ${fetchedAt})
            on conflict (source, source_id) do update set
                name = excluded.name, class_code = excluded.class_code, country_code = excluded.country_code,
                country_iso2 = excluded.country_iso2, venue = excluded.venue, start_date = excluded.start_date,
                end_date = excluded.end_date, season = excluded.season, cancelled = excluded.cancelled, fetched_at = excluded.fetched_at,
                updated_at = case when (calendar_entry.name, calendar_entry.class_code, calendar_entry.country_code, calendar_entry.venue,
                                        calendar_entry.start_date, calendar_entry.end_date, calendar_entry.season, calendar_entry.cancelled)
                    is distinct from (excluded.name, excluded.class_code, excluded.country_code, excluded.venue, excluded.start_date,
                                      excluded.end_date, excluded.season, excluded.cancelled)
                    then now() else calendar_entry.updated_at end
            returning (xmax = 0) as inserted
        `;
        if (row.inserted) inserted++;
        else updated++;
    }
    return { inserted, updated };
}

// Links to competitions and series --------------------------------------------------------------------------------

type EntryRow = { id: number, name: string, class_code: string | null, country_code: string | null, start_date: string, end_date: string,
    competition_id: number | null, series_id: number | null };
type CompetitionRow = { id: number, name: string, class_code: string, kind: string, country_code: string | null, start_date: string,
    end_date: string, series_id: number | null, edition_year: number };

function similarity(a: NameKeys, b: NameKeys): number {
    const ta = new Set(a.full.split(' '));
    const tb = new Set(b.full.split(' '));
    let common = 0;
    for (const token of ta) if (tb.has(token)) common++;
    return common / (ta.size + tb.size - common || 1);
}

function dayDiff(a: string, b: string): number {
    return Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
}

function classFamily(code: string | null): string {
    if (code === 'CN' || code === 'CC' || code === 'CM' || code === 'JO') return code;
    return code?.charAt(0) ?? '';
}

export type LinkReport = { entries: number, linkedCompetition: number, linkedSeries: number, changed: number };

/**
 * Links every calendar entry to its DataRide competition (same host country and start day, or within three days
 * with a similar name; one entry per competition) and to its series (the competition's, else the overrides',
 * else the championship of its class and country, else a race series of the same country by the grouping rules).
 * @param sql Database client
 * @param overrides The series overrides
 */
export async function linkCalendar(sql: Sql, overrides: Overrides): Promise<LinkReport> {
    const entries: EntryRow[] = await sql<EntryRow[]>`
        select id, name, class_code, country_code, start_date, end_date, competition_id, series_id from calendar_entry`;
    const competitions: CompetitionRow[] = await sql<CompetitionRow[]>`
        select id, name, class_code, kind, country_code, start_date, end_date, series_id, edition_year from competition`;
    const series = new Map<string, number>((await sql<{ slug: string, id: number }[]>`select slug, id from race_series`).map(row => [row.slug, row.id]));
    const nationalSeries = new Map<string, number>((await sql<{ country_code: string, id: number }[]>`
        select country_code, id from race_series where kind = 'national_championship' and country_code is not null`)
        .map(row => [row.country_code, row.id]));
    const keysOf = new Map<number, NameKeys>(competitions.map(c => [c.id, nameKeys(c.name)]));
    const byCountry = new Map<string, CompetitionRow[]>();
    for (const competition of competitions) {
        byCountry.set(competition.country_code ?? '', [...byCountry.get(competition.country_code ?? '') ?? [], competition]);
    }

    // Competitions: best proposals first, one entry per competition
    const proposals: { entry: EntryRow, competition: CompetitionRow, score: number }[] = [];
    for (const entry of entries) {
        const keys: NameKeys = nameKeys(entry.name);
        for (const competition of byCountry.get(entry.country_code ?? '') ?? []) {
            const gap: number = dayDiff(entry.start_date, competition.start_date);
            if (gap > 3) continue;
            const sameClass: boolean = classFamily(entry.class_code) === classFamily(competition.class_code);
            const score: number = similarity(keys, keysOf.get(competition.id)!);
            const accepted: boolean = gap === 0 ? score > 0 || sameClass : score >= 0.5 && sameClass;
            if (accepted) proposals.push({ entry, competition, score: score + (gap === 0 ? 1 : 0) + (sameClass ? 0.5 : 0) - gap * 0.1 });
        }
    }
    proposals.sort((a, b) => b.score - a.score || a.entry.id - b.entry.id);
    const competitionOf = new Map<number, CompetitionRow>();
    const usedCompetitions = new Set<number>();
    for (const { entry, competition } of proposals) {
        if (competitionOf.has(entry.id) || usedCompetitions.has(competition.id)) continue;
        competitionOf.set(entry.id, competition);
        usedCompetitions.add(competition.id);
    }

    let linkedCompetition = 0;
    let linkedSeries = 0;
    let changed = 0;
    const updates: [number, number | null, number | null][] = [];
    const seriesOf = new Map<number, number | null>();
    const byRules = new Map<string, number[]>();
    for (const entry of entries) {
        const competition: CompetitionRow | undefined = competitionOf.get(entry.id);
        const year = Number(entry.start_date.slice(0, 4));
        let seriesId: number | null = competition?.series_id ?? null;
        if (seriesId === null) {
            const target = { name: entry.name, country: entry.country_code, classCode: entry.class_code, year };
            const override = overrides.series.find(candidate => (candidate.match ?? []).length > 0 && claims({ match: candidate.match }, target));
            if (override) seriesId = series.get(override.slug) ?? null;
        }
        if (seriesId === null && entry.class_code === 'CN' && entry.country_code) seriesId = nationalSeries.get(entry.country_code) ?? null;
        if (seriesId === null && entry.class_code === 'CM') seriesId = series.get('championnat-du-monde') ?? null;
        if (seriesId === null && entry.class_code === 'JO') seriesId = series.get('jeux-olympiques') ?? null;
        if (seriesId === null && entry.class_code === 'CC') {
            const continent = continentOf(entry.name);
            seriesId = continent ? series.get(CONTINENTAL_SERIES[continent].slug) ?? null : null;
        }
        if (seriesId === null && entry.class_code !== 'CN' && entry.class_code !== 'CC') {
            seriesId = raceSeriesByRules(nameKeys(entry.name), year, classFamily(entry.class_code), byCountry.get(entry.country_code ?? '') ?? [], keysOf);
            if (seriesId !== null) byRules.set(`${seriesId}:${year}`, [...byRules.get(`${seriesId}:${year}`) ?? [], entry.id]);
        }
        seriesOf.set(entry.id, seriesId);
    }
    // Two entries of the same year found by the rules for one series: neither is trusted
    for (const ids of byRules.values()) if (ids.length > 1) for (const id of ids) seriesOf.set(id, null);
    for (const entry of entries) {
        const competition: CompetitionRow | undefined = competitionOf.get(entry.id);
        const seriesId: number | null = seriesOf.get(entry.id) ?? null;
        if (competition) linkedCompetition++;
        if (seriesId !== null) linkedSeries++;
        if ((competition?.id ?? null) !== entry.competition_id || seriesId !== entry.series_id) {
            updates.push([entry.id, competition?.id ?? null, seriesId]);
        }
    }
    for (const [id, competitionId, seriesId] of updates) {
        await sql`update calendar_entry set competition_id = ${competitionId}, series_id = ${seriesId}, updated_at = now() where id = ${id}`;
        changed++;
    }
    return { entries: entries.length, linkedCompetition, linkedSeries, changed };
}

/**
 * @return The race series of the same country whose editions share the entry's normalised name by the grouping rules
 * (the same name, or a looser match with an edition of the same class family: one-day or stage race), when exactly one
 * does and it has no other edition that calendar year; null otherwise
 */
function raceSeriesByRules(keys: NameKeys, year: number, family: string, candidates: CompetitionRow[], keysOf: Map<number, NameKeys>): number | null {
    const tokens = (key: string): number => key.split(' ').length;
    const exact = new Set<number>();
    const loose = new Set<number>();
    const yearsOf = new Map<number, Set<number>>();
    for (const competition of candidates) {
        if (competition.series_id === null || (competition.kind !== 'one_day' && competition.kind !== 'stage_race')) continue;
        yearsOf.set(competition.series_id, (yearsOf.get(competition.series_id) ?? new Set()).add(competition.edition_year));
        const other: NameKeys = keysOf.get(competition.id)!;
        if (other.full === keys.full) {
            exact.add(competition.series_id);
            continue;
        }
        // A loose match keeps one-day races and stage races apart ("CRO Race Classic" is not the "CRO Race")
        if (classFamily(competition.class_code) !== family) continue;
        const parts = new Set([keys.full, ...keys.parts].filter(key => tokens(key) >= 2));
        const shared: boolean = [other.full, ...other.parts].some(key => tokens(key) >= 2 && parts.has(key));
        const min: number = Math.min(tokens(keys.full), tokens(other.full));
        if (shared || (min >= 2 && (isTokenPrefix(keys.full, other.full) || isTokenSuffix(keys.full, other.full)))
            || (min >= 3 && isTokenRun(keys.full, other.full))) {
            loose.add(competition.series_id);
        }
    }
    const pick = (ids: Set<number>): number | null => {
        const free: number[] = [...ids].filter(id => !yearsOf.get(id)?.has(year));
        return free.length === 1 ? free[0] : null;
    };
    return exact.size > 0 ? pick(exact) : pick(loose);
}
