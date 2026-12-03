import { LOCALES, type Lang } from '../../i18n/language';
import { parseDay } from '../../i18n/format';
import type { ClassGroup } from '../../content/calendar';
import type { CalendarRace } from './load';

/**
 * The calendar's layout, computed from the loaded races: the class filter, the months (in-page
 * anchors, never URLs), the race state of each strip relative to today, and where the "today"
 * rule falls.
 */

export type RaceState = 'past' | 'running' | 'upcoming' | 'cancelled';

export const raceState = (r: CalendarRace, today: string): RaceState => {
  if (r.cancelled) return 'cancelled';
  if (r.startDate > today) return 'upcoming';
  if (r.endDate < today) return 'past';
  return 'running';
};

/** A UCI class to its filter group; null for a class outside the groups. */
export function classGroup(code: string | null): ClassGroup | null {
  switch (code) {
    case '1.UWT': case '2.UWT': return 'uwt';
    case '1.Pro': case '2.Pro': case '1.HC': case '2.HC': return 'pro';
    case '1.1': case '2.1': return 'c1';
    case '1.2': case '2.2': return 'c2';
    case 'CN': case 'CC': case 'CM': case 'JO': return 'ch';
    default: return null;
  }
}

export type Month = {
  /** "2026-12". */
  key: string,
  /** In-page anchor: "decembre-2026" / "december-2026". */
  anchor: string,
  /** "décembre 2026": the band (capitals by CSS). */
  title: string,
  /** "déc.": the month's link in the months' navigation. */
  short: string,
  races: CalendarRace[],
  /** Index in `races` before which the "today" rule prints; null when it is not in this month. */
  todayAt: number | null,
};

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

function monthOf(key: string, lang: Lang): Omit<Month, 'races' | 'todayAt'> {
  const date = parseDay(`${key}-01`);
  const title = new Intl.DateTimeFormat(LOCALES[lang], { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(date);
  const short = new Intl.DateTimeFormat(LOCALES[lang], { month: 'short', timeZone: 'UTC' }).format(date);
  return {
    key, anchor: fold(title), title, short,
  };
}

/**
 * The months of the races, by start date. When the season holds today, today's month is always
 * there (empty if no race starts in it), with the "today" rule between the last race started and
 * the next one.
 */
export function groupMonths(races: CalendarRace[], lang: Lang, today: string, current: boolean): Month[] {
  const byKey = new Map<string, CalendarRace[]>();
  for (const r of races) {
    const key = r.startDate.slice(0, 7);
    byKey.set(key, [...(byKey.get(key) ?? []), r]);
  }
  const todayKey = today.slice(0, 7);
  if (current && !byKey.has(todayKey)) byKey.set(todayKey, []);
  return [...byKey.keys()].sort().map((key) => {
    const list = byKey.get(key)!;
    let todayAt: number | null = null;
    if (current && key === todayKey) {
      const next = list.findIndex((r) => r.startDate > today);
      todayAt = next < 0 ? list.length : next;
    }
    return { ...monthOf(key, lang), races: list, todayAt };
  });
}

/** "2 décembre" / "2 December" ("1er décembre" in French). */
export function formatDayMonth(day: string, lang: Lang): string {
  const text = new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(parseDay(day));
  return lang === 'fr' ? text.replace(/^1(?=\s)/, '1er') : text;
}
