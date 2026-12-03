import { foldToAscii } from '../collect/names.js';

/**
 * Names of races: normalised keys used to group competitions into series, display names and slugs.
 */

/** Words that carry no identity in a race name (category, "edition", "international"...) */
const DROP_WORDS: ReadonlySet<string> = new Set([
    'edition', 'edizione', 'edicion', 'edicao', 'the', 'uci', 'me', 'we', 'elite', 'men', 'man', 'hommes', 'uomini',
    'ciclista', 'ciclistica', 'cycling', 'cycliste', 'cyclist', 'bicicleta', 'em', 'en', 'international',
    'internacional', 'internazionale', 'internationale', 'int',
]);

/** Leading roman numerals ("XX Juegos Bolivarianos", "II Tour"), two letters or more */
const ROMAN = /^(?=[xvilc]{2,}$)(c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/;

/** Apostrophes and quotes written in many ways (U+2019, U+2018, U+00B4, U+02BC, backtick) */
const APOSTROPHES = /[’‘`´ʼ]/g;

/** Ordinals: "56°", "82ª", "28°", "1st", "51ème", "44ste", "56.", "113th" */
const ORDINALS: RegExp[] = [
    /(^|\s)\d+\s*(?:st|nd|rd|th|eme|ème|e|er|ere|ère|a|o|ma|mo|ste|de|°|º|ª|\.)(?=\s|$)/giu,
    /\d+\s*[°ºª]/gu,
];

/** Years and UCI class codes written in names ("2022", "Tour Colombia 2.1") */
const YEARS = /\b(?:19|20)\d\d\b/g;
const CLASS_CODES = /\b[12]\.(?:UWT|Pro|HC|1|2)\b/gi;

/** Spellings of the same words, folded: "gp", "g p", "grote prijs" are "grand prix" */
const SYNONYMS: [RegExp, string][] = [
    [/\b(?:gp|g p|grote prijs)\b/g, 'grand prix'],
];

/**
 * @param part A part of a name (between " - ")
 * @return Its normalised tokens: ASCII, lower case, without years, ordinals, parentheses and filler words
 */
function partTokens(part: string): string[] {
    let text: string = part.replace(YEARS, ' ').replace(CLASS_CODES, ' ');
    for (const ordinal of ORDINALS) text = text.replace(ordinal, ' ');
    text = text.replace(/\([^)]*\)/g, ' ');
    let folded: string = foldToAscii(text);
    for (const [pattern, replacement] of SYNONYMS) folded = folded.replace(pattern, replacement);
    const tokens: string[] = folded.split(' ').filter(token => token.length > 0 && !DROP_WORDS.has(token));
    while (tokens.length > 0 && (ROMAN.test(tokens[0]) || /^\d+$/.test(tokens[0]))) tokens.shift();
    return tokens;
}

export type NameKeys = {
    /** Every part, normalised, joined: the primary key ("paris roubaix hauts de france") */
    full: string,
    /** The parts of at least two words when the name has several ("ronde van vlaanderen", "tour des flandres") */
    parts: string[],
};

/**
 * @param name A competition name as DataRide writes it
 * @return Its normalised keys
 */
export function nameKeys(name: string): NameKeys {
    const text: string = name.normalize('NFC').replace(APOSTROPHES, '\'');
    const rawParts: string[] = text.split(/\s+[-–/]\s+|\s*\|\s*/);
    const parts: string[] = rawParts.map(part => partTokens(part).join(' ')).filter(part => part.length > 0);
    const full: string = parts.join(' ') || foldToAscii(name);
    return { full, parts: parts.length > 1 ? parts.filter(part => part.split(' ').length >= 2 && part !== full) : [] };
}

/**
 * @param a Tokens
 * @param b Tokens
 * @return Whether the shorter is a prefix of the longer
 */
export function isTokenPrefix(a: string, b: string): boolean {
    const [short, long] = a.split(' ').length <= b.split(' ').length ? [a.split(' '), b.split(' ')] : [b.split(' '), a.split(' ')];
    return short.every((token, index) => long[index] === token);
}

/**
 * @param a Tokens
 * @param b Tokens
 * @return Whether the shorter is a suffix of the longer
 */
export function isTokenSuffix(a: string, b: string): boolean {
    const [short, long] = a.split(' ').length <= b.split(' ').length ? [a.split(' '), b.split(' ')] : [b.split(' '), a.split(' ')];
    const offset: number = long.length - short.length;
    return short.every((token, index) => long[offset + index] === token);
}

/**
 * @param a Tokens
 * @param b Tokens
 * @return Whether the shorter appears, contiguous, inside the longer
 */
export function isTokenRun(a: string, b: string): boolean {
    const [short, long] = a.split(' ').length <= b.split(' ').length ? [a.split(' '), b.split(' ')] : [b.split(' '), a.split(' ')];
    for (let start = 0; start + short.length <= long.length; start++) {
        if (short.every((token, index) => long[start + index] === token)) return true;
    }
    return false;
}

/**
 * @param keys Normalised full keys of the editions of a series
 * @return The longest run of tokens common to all of them, null when shorter than two tokens
 */
export function commonRun(keys: string[]): string | null {
    const distinct: string[] = [...new Set(keys)];
    if (distinct.length === 0) return null;
    const shortest: string[] = distinct.reduce((a, b) => (a.split(' ').length <= b.split(' ').length ? a : b)).split(' ');
    for (let length = shortest.length; length >= 2; length--) {
        for (let start = 0; start + length <= shortest.length; start++) {
            const run: string = shortest.slice(start, start + length).join(' ');
            if (distinct.every(key => isTokenRun(run, key))) return run;
        }
    }
    return null;
}

/**
 * Cleans a DataRide name for display: years, ordinals, class codes and category marks ("- ME", "- Men") removed.
 * @param name A competition name
 * @return The cleaned name ("82ª Volta a Portugal em Bicicleta Santander" gives "Volta a Portugal em Bicicleta Santander")
 */
export function cleanDisplayName(name: string): string {
    let text: string = name.normalize('NFC').replace(/\s+/g, ' ').trim();
    text = text.replace(/\(\s*(?:19|20)\d\d\s*\)/g, ' ').replace(YEARS, ' ').replace(CLASS_CODES, ' ');
    text = text.replace(/^\s*\d+\s*(?:st|nd|rd|th|eme|ème|e|er|ere|ère|a|o|ma|mo|ste|de|°|º|ª|\.)\s+/iu, '');
    text = text.replace(/\d+\s*[°ºª]\s*/gu, '');
    text = text.replace(/(?:\s*[-–,]\s*|\s+)(?:ME|Men|Men Elite|Elite Men|ME\/MU)\s*$/i, '');
    text = text.replace(/\s+[-–]\s*$/, '').replace(/\s+/g, ' ').trim();
    return text || name.trim();
}

/**
 * Finds, in a display name, the words that make a normalised run ("Paris-Roubaix Hauts-de-France", "paris roubaix"
 * gives "Paris-Roubaix"), skipping the filler words the normalisation drops.
 * @param name A display name
 * @param run Normalised tokens
 * @return The substring of `name`, null when not found
 */
export function spanOfRun(name: string, run: string): string | null {
    const wanted: string[] = run.split(' ');
    const words: { token: string, start: number, end: number }[] = [];
    for (const match of name.matchAll(/[\p{L}\p{N}'’]+/gu)) {
        for (const token of foldToAscii(match[0]).split(' ').filter(Boolean)) {
            if (!DROP_WORDS.has(token)) words.push({ token, start: match.index ?? 0, end: (match.index ?? 0) + match[0].length });
        }
    }
    for (let start = 0; start + wanted.length <= words.length; start++) {
        if (wanted.every((token, index) => words[start + index].token === token)) {
            return name.slice(words[start].start, words[start + wanted.length - 1].end).trim();
        }
    }
    return null;
}

/**
 * @param text Any text
 * @return Its slug: ASCII, lower case, words joined by hyphens ("Tour de l'Ain" gives "tour-de-l-ain")
 */
export function slugify(text: string): string {
    return text.normalize('NFC').replace(APOSTROPHES, ' ').replace(/'/g, ' ')
        .split(' ').map(word => foldToAscii(word)).join(' ').trim().replace(/\s+/g, '-');
}

// Championship names, as front/src/i18n/races.ts prints them in French (kept in step with it) ----------------

/** Country names where Intl's are not the cycling ones */
const FRENCH_COUNTRY: Record<string, string> = {
    GB: 'Grande-Bretagne', HK: 'Hong Kong', MO: 'Macao', SX: 'Saint-Martin', VC: 'Saint-Vincent-et-les-Grenadines',
};
const MASCULINE: ReadonlySet<string> = new Set([
    'BF', 'BJ', 'BR', 'BZ', 'CA', 'CL', 'CM', 'CR', 'CV', 'DK', 'GT', 'HN', 'JP', 'KE', 'KG', 'KZ', 'LA',
    'LB', 'LS', 'LU', 'MA', 'ME', 'MX', 'NG', 'NI', 'PA', 'PE', 'PK', 'PT', 'PY', 'QA', 'RW', 'SN', 'SR', 'SV',
    'VE', 'VN', 'XK', 'ZW',
]);
const PLURAL: ReadonlySet<string> = new Set(['AE', 'BM', 'BS', 'KY', 'NL', 'PH', 'US', 'VG']);
const WITH_ARTICLE: ReadonlySet<string> = new Set(['BB', 'DM', 'DO', 'GD', 'JM']);
const BARE: ReadonlySet<string> = new Set([
    'BH', 'CU', 'CW', 'CY', 'GU', 'HK', 'LC', 'MC', 'MO', 'MT', 'MU', 'PR', 'SG', 'SX', 'TT', 'TW', 'VC',
]);

/**
 * @param iso2 ISO 3166 alpha-2 code
 * @return The French name of the country ("France", "États-Unis"), null when unknown
 */
export function frenchCountryName(iso2: string): string | null {
    const code: string = iso2.toUpperCase();
    if (FRENCH_COUNTRY[code]) return FRENCH_COUNTRY[code];
    try {
        const name: string | undefined = new Intl.DisplayNames(['fr-FR'], { type: 'region' }).of(code);
        return name && name !== code ? name : null;
    } catch {
        return null;
    }
}

/**
 * @param iso2 ISO alpha-2 code
 * @param name French name of the country
 * @return "Championnat de France", "Championnat d’Italie", "Championnat du Danemark", "Championnat des Pays-Bas"
 */
export function nationalChampionshipName(iso2: string, name: string): string {
    const code: string = iso2.toUpperCase();
    const vowel: boolean = 'aeiouy'.includes(name.normalize('NFD').charAt(0).toLowerCase());
    if (PLURAL.has(code)) return `Championnat des ${name}`;
    if (WITH_ARTICLE.has(code)) return `Championnat de la ${name}`;
    if (vowel) return `Championnat d’${name}`;
    if (MASCULINE.has(code) && !BARE.has(code)) return `Championnat du ${name}`;
    return `Championnat de ${name}`;
}

export type Continent = 'europe' | 'africa' | 'asia' | 'americas' | 'oceania';

/**
 * @param name Name of a continental championship
 * @return Its continent, null when not recognised (same words as front/src/i18n/races.ts)
 */
export function continentOf(name: string): Continent | null {
    const n: string = name.toLowerCase();
    if (/\buec\b|europe/.test(n)) return 'europe';
    if (/\bcac\b|afric|afrique/.test(n)) return 'africa';
    if (/asia/.test(n)) return 'asia';
    if (/pan-?am|panameri/.test(n)) return 'americas';
    if (/oceania/.test(n)) return 'oceania';
    return null;
}

/** Series of each continental championship: slug and French name (as front/src/i18n/races.ts names them) */
export const CONTINENTAL_SERIES: Record<Continent, { slug: string, name: string }> = {
    europe: { slug: 'championnat-d-europe', name: 'Championnats d’Europe' },
    africa: { slug: 'championnat-d-afrique', name: 'Championnats d’Afrique' },
    asia: { slug: 'championnat-d-asie', name: 'Championnats d’Asie' },
    americas: { slug: 'championnat-panamericain', name: 'Championnats panaméricains' },
    oceania: { slug: 'championnat-d-oceanie', name: 'Championnats d’Océanie' },
};
