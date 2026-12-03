/**
 * Collects the men elite road calendar of uci.org (one request per class of the index, sequential, at most 20 a run)
 * into calendar_entry, then links the entries to their DataRide competition and race series.
 *
 *   yarn collect:calendar               upcoming competitions (today to the end of the next season)
 *   yarn collect:calendar -- --past     competitions of the last twelve months
 *   yarn collect:calendar -- --link     no request: links the stored entries again
 *
 * Recorded in job_run with kind 'collect_calendar'.
 */
import { parseArgs } from 'node:util';

import type { Sql } from 'postgres';

import { recordError, runRecordedJob } from '../collect/jobRun.js';
import { connect } from '../db/connection.js';
import { CALENDAR_CLASSES, type CalendarItem, type CalendarWindow, linkCalendar, parseCalendar, UciOrgClient, upsertCalendar } from '../races/calendar.js';
import { loadOverrides } from '../races/overrides.js';

async function main(): Promise<number> {
    const { values } = parseArgs({
        args: process.argv.slice(2).filter(arg => arg !== '--'),
        options: { past: { type: 'boolean', default: false }, link: { type: 'boolean', default: false } },
        strict: true,
    });
    const window: CalendarWindow = values.past ? 'past' : 'upcoming';
    const { overrides } = loadOverrides();
    const sql: Sql = connect(2);
    const client = new UciOrgClient();
    const started: number = Date.now();
    try {
        const status = await runRecordedJob(sql, 'collect_calendar', { window, linkOnly: values.link, argv: process.argv.slice(2) }, async counters => {
            if (!values.link) {
                const items = new Map<string, CalendarItem>();
                for (const classCode of CALENDAR_CLASSES) {
                    try {
                        const found: CalendarItem[] = parseCalendar(await client.calendar(window, classCode), classCode);
                        let added = 0;
                        for (const item of found) {
                            const known: CalendarItem | undefined = items.get(item.sourceId);
                            if (known) {
                                console.warn(`uci.org ${item.sourceId} '${item.name}' listed under ${known.classCode} and ${classCode}: kept ${known.classCode}`);
                                continue;
                            }
                            items.set(item.sourceId, item);
                            added++;
                        }
                        console.info(`uci.org ${window} ${classCode}: ${found.length} competitions (${added} new)`);
                    } catch (error: unknown) {
                        recordError(counters, (error as Error).message);
                    } finally {
                        counters.requests = client.requests;
                        counters.requestRetries = client.retries;
                    }
                }
                const written = await upsertCalendar(sql, [...items.values()], new Date());
                counters.competitions = items.size;
                counters.rowsInserted = written.inserted;
                counters.rowsUpdated = written.updated;
                const sorted: string[] = [...items.values()].map(item => item.startDate).sort();
                console.info(`Calendar: ${items.size} competitions from ${sorted[0] ?? '-'} to ${sorted[sorted.length - 1] ?? '-'}, `
                    + `${written.inserted} new, ${written.updated} updated, ${client.requests} requests (${client.retries} retried)`);
            }
            const linked = await linkCalendar(sql, overrides);
            console.info(`Links: ${linked.entries} entries, ${linked.linkedCompetition} to a competition, ${linked.linkedSeries} to a series, `
                + `${linked.changed} changed`);
            const durations: number[] = [...client.durations].sort((a, b) => a - b);
            counters.medianRequestMs = durations.length > 0 ? durations[Math.floor(durations.length / 2)] : null;
        });
        console.info(`collect:calendar ${status} in ${((Date.now() - started) / 1000).toFixed(0)} s`);
        return status === 'success' ? 0 : 1;
    } finally {
        await sql.end();
    }
}

main().then(code => process.exit(code), (error: unknown) => {
    console.error(error);
    process.exit(1);
});
