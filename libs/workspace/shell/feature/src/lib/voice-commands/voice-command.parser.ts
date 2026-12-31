/**
 * Pure parser for spoken commands (English + Arabic). It knows nothing
 * about routes or search backends: it turns a transcript into an intent
 * and `voice-command-target.ts` turns the intent into an action.
 *
 * Recognised shapes:
 * - "open / go to / show <destination>" and the bare destination
 *   ("favorites", "المفضلة")
 * - "search for / find <title>" ("ابحث عن …")
 * - "play / watch <name>" ("شغّل …") — resolved as a search for the name,
 *   because there is no safe direct-play API for an arbitrary spoken
 *   title across providers; the matching result is one tap away.
 * Anything else is `unknown`; the shell treats it as a dictated search.
 */

export type VoiceDestination =
    'home' | 'favorites' | 'live' | 'movies' | 'series' | 'settings';

export type VoiceCommand =
    | {
          readonly kind: 'navigate';
          readonly destination: VoiceDestination;
          readonly transcript: string;
      }
    | {
          readonly kind: 'search' | 'play';
          readonly query: string;
          readonly transcript: string;
      }
    | { readonly kind: 'unknown'; readonly transcript: string };

const DESTINATIONS: ReadonlyArray<readonly [VoiceDestination, string[]]> = [
    [
        'home',
        [
            'home',
            'dashboard',
            'main screen',
            'الرئيسية',
            'الصفحة الرئيسية',
            'لوحة التحكم',
        ],
    ],
    [
        'favorites',
        [
            'favorites',
            'favourites',
            'my favorites',
            'my favourites',
            'المفضلة',
            'المفضله',
            'مفضلتي',
        ],
    ],
    [
        'live',
        [
            'live tv',
            'live television',
            'tv channels',
            'channels',
            'live',
            'البث المباشر',
            'القنوات المباشرة',
            'القنوات',
            'قنوات',
            'مباشر',
        ],
    ],
    [
        'movies',
        [
            'movies',
            'movie',
            'films',
            'film',
            'vod',
            'الأفلام',
            'الافلام',
            'أفلام',
            'افلام',
        ],
    ],
    ['series', ['series', 'tv shows', 'shows', 'المسلسلات', 'مسلسلات']],
    [
        'settings',
        [
            'settings',
            'preferences',
            'الإعدادات',
            'الاعدادات',
            'إعدادات',
            'اعدادات',
        ],
    ],
];

const NAVIGATE_VERBS = [
    'open',
    'go to',
    'goto',
    'show',
    'show me',
    'take me to',
    'افتح',
    'اذهب إلى',
    'اذهب الى',
    'انتقل إلى',
    'انتقل الى',
    'اعرض',
    'أرني',
    'ارني',
];

const SEARCH_VERBS = [
    'search for',
    'search',
    'find',
    'look for',
    'ابحث عن',
    'ابحث',
    'بحث عن',
    'اعثر على',
    'دور على',
];

const PLAY_VERBS = [
    'play',
    'watch',
    'شغّل',
    'شغل',
    'تشغيل',
    'قم بتشغيل',
    'شاهد',
];

const POLITE_PREFIXES = ['please', 'من فضلك', 'لو سمحت'];

function normalize(transcript: string): string {
    return transcript
        .trim()
        .toLowerCase()
        .replace(/[.!?؟،,]+$/u, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function stripPrefix(text: string, prefixes: readonly string[]): string | null {
    // Longest first so "search for" wins over "search".
    for (const prefix of [...prefixes].sort((a, b) => b.length - a.length)) {
        if (text === prefix) {
            return '';
        }
        if (text.startsWith(`${prefix} `)) {
            return text.slice(prefix.length + 1).trim();
        }
    }
    return null;
}

function matchDestination(text: string): VoiceDestination | null {
    const withoutArticle = text.replace(/^(the|my)\s+/, '');
    for (const [destination, phrases] of DESTINATIONS) {
        if (phrases.includes(text) || phrases.includes(withoutArticle)) {
            return destination;
        }
    }
    return null;
}

export function parseVoiceCommand(transcript: string): VoiceCommand {
    const original = transcript.trim();
    let text = normalize(transcript);
    const polite = stripPrefix(text, POLITE_PREFIXES);
    if (polite !== null && polite !== '') {
        text = polite;
    }
    if (!text) {
        return { kind: 'unknown', transcript: original };
    }

    const playQuery = stripPrefix(text, PLAY_VERBS);
    if (playQuery) {
        return { kind: 'play', query: playQuery, transcript: original };
    }

    const searchQuery = stripPrefix(text, SEARCH_VERBS);
    if (searchQuery) {
        // "search favorites" still means the destination, not a title.
        const destination = matchDestination(searchQuery);
        return destination
            ? { kind: 'navigate', destination, transcript: original }
            : { kind: 'search', query: searchQuery, transcript: original };
    }

    const navigateTarget = stripPrefix(text, NAVIGATE_VERBS);
    if (navigateTarget !== null) {
        const destination = matchDestination(navigateTarget);
        if (destination) {
            return { kind: 'navigate', destination, transcript: original };
        }
        // "open <title>" reads as looking for that title.
        return navigateTarget
            ? { kind: 'search', query: navigateTarget, transcript: original }
            : { kind: 'unknown', transcript: original };
    }

    const destination = matchDestination(text);
    if (destination) {
        return { kind: 'navigate', destination, transcript: original };
    }

    return { kind: 'unknown', transcript: original };
}
