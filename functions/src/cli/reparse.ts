/**
 * Recomputes result.time_seconds and result.gap_seconds from the stored result_value_raw with the current parser
 * (src/collect/parse.ts), without fetching anything. Only these two columns change; rows without value stay null.
 *
 *   yarn reparse:times [-- --dry-run]
 *
 * Recorded in job_run with kind 'reparse_times'.
 */
import { parseArgs } from 'node:util';

import type { Sql } from 'postgres';

import { runRecordedJob } from '../collect/jobRun.js';
import { parseResultValues } from '../collect/parse.js';
import { connect } from '../db/connection.js';

const BATCH = 300;

type Row = { id: number, classification_id: number, result_value_raw: string | null, time_seconds: number | null, gap_seconds: number | null };

async function main(): Promise<number> {
    const { values } = parseArgs({
        args: process.argv.slice(2).filter(arg => arg !== '--'),
        options: { 'dry-run': { type: 'boolean', default: false } },
        strict: true,
    });
    const dryRun: boolean = values['dry-run'] ?? false;
    const sql: Sql = connect(2);
    try {
        const status = await runRecordedJob(sql, 'reparse_times', { dryRun }, async counters => {
            const [before] = await sql<{ classifications: number, rows: number }[]>`
                select count(distinct classification_id)::int as classifications, count(*)::int as rows
                from result where status = 'FIN' and gap_seconds is null`;
            const ids: number[] = (await sql<{ id: number }[]>`
                select id from classification where finishers_count > 0 order by id`).map(row => row.id);
            let changed = 0;
            let filled = 0;
            let cleared = 0;
            let touched = 0;
            for (let start = 0; start < ids.length; start += BATCH) {
                const batch: number[] = ids.slice(start, start + BATCH);
                // Finish order of the collector: DataRide SortOrder (stored as position), then rank
                const rows: Row[] = await sql<Row[]>`
                    select id, classification_id, result_value_raw, time_seconds, gap_seconds
                    from result
                    where classification_id = any(${batch}::int[]) and status = 'FIN'
                    order by classification_id, position nulls last, rank nulls last, id
                `;
                const byClassification = new Map<number, Row[]>();
                for (const row of rows) byClassification.set(row.classification_id, [...byClassification.get(row.classification_id) ?? [], row]);
                const updates: [number, number | null, number | null][] = [];
                for (const [, list] of byClassification) {
                    const parsed = parseResultValues(list.map(row => row.result_value_raw));
                    let classificationChanged = false;
                    list.forEach((row, index) => {
                        const { time, gap } = parsed[index];
                        if (row.time_seconds === time && row.gap_seconds === gap) return;
                        updates.push([row.id, time, gap]);
                        classificationChanged = true;
                        if (row.gap_seconds === null && gap !== null) filled++;
                        if (row.gap_seconds !== null && gap === null) cleared++;
                    });
                    if (classificationChanged) touched++;
                }
                changed += updates.length;
                if (!dryRun && updates.length > 0) {
                    for (let offset = 0; offset < updates.length; offset += 1000) {
                        const chunk = updates.slice(offset, offset + 1000)
                            .map(([id, time, gap]) => [id, time === null ? null : String(time), gap === null ? null : String(gap)]);
                        await sql`
                            update result r set time_seconds = v.time_seconds::double precision,
                                gap_seconds = v.gap_seconds::double precision, updated_at = now()
                            from (values ${sql(chunk as never)}) as v(id, time_seconds, gap_seconds)
                            where r.id = v.id::int
                        `;
                    }
                }
                counters.classifications = touched;
                counters.rowsUpdated = changed;
            }
            const [after] = await sql<{ classifications: number, rows: number }[]>`
                select count(distinct classification_id)::int as classifications, count(*)::int as rows
                from result where status = 'FIN' and gap_seconds is null`;
            console.info(`Reparse${dryRun ? ' (dry run, nothing written)' : ''}: ${ids.length} classifications read, ${touched} changed, `
                + `${changed} rows changed (${filled} gaps filled, ${cleared} gaps emptied)`);
            console.info(`Classified rows without gap: before ${before.rows} rows in ${before.classifications} classifications, `
                + `after ${after.rows} rows in ${after.classifications} classifications`);
        });
        return status === 'success' ? 0 : 1;
    } finally {
        await sql.end();
    }
}

main().then(code => process.exit(code), (error: unknown) => {
    console.error(error);
    process.exit(1);
});
