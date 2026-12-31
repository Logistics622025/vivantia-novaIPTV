import { parseVoiceCommand } from './voice-command.parser';
import { resolveVoiceCommandAction } from './voice-command-target';
import { speechLanguageFor } from './voice-command.service';

describe('parseVoiceCommand', () => {
    it.each([
        ['open favorites', 'favorites'],
        ['go to live tv', 'live'],
        ['show movies', 'movies'],
        ['open series', 'series'],
        ['go to settings', 'settings'],
        ['open home', 'home'],
        ['favorites', 'favorites'],
        ['please open the favorites', 'favorites'],
        ['افتح المفضلة', 'favorites'],
        ['اذهب إلى القنوات', 'live'],
        ['افتح الأفلام', 'movies'],
        ['افتح المسلسلات', 'series'],
        ['افتح الإعدادات', 'settings'],
        ['الصفحة الرئيسية', 'home'],
    ] as const)('navigates on %j', (transcript, destination) => {
        expect(parseVoiceCommand(transcript)).toMatchObject({
            kind: 'navigate',
            destination,
        });
    });

    it.each([
        ['search for Synthetic Harbor', 'synthetic harbor'],
        ['find synthetic harbor', 'synthetic harbor'],
        ['ابحث عن ميناء تجريبي', 'ميناء تجريبي'],
    ] as const)('searches on %j', (transcript, query) => {
        expect(parseVoiceCommand(transcript)).toMatchObject({
            kind: 'search',
            query,
        });
    });

    it.each([
        ['play Synthetic News', 'synthetic news'],
        ['شغّل قناة تجريبية', 'قناة تجريبية'],
    ] as const)('plays (via search) on %j', (transcript, query) => {
        expect(parseVoiceCommand(transcript)).toMatchObject({
            kind: 'play',
            query,
        });
    });

    it('leaves a bare phrase unknown for dictation search', () => {
        expect(parseVoiceCommand('Synthetic Harbor')).toEqual({
            kind: 'unknown',
            transcript: 'Synthetic Harbor',
        });
        expect(parseVoiceCommand('  ')).toMatchObject({ kind: 'unknown' });
    });
});

describe('resolveVoiceCommandAction', () => {
    const xtream = { provider: 'xtreams', playlistId: 'source-1' } as const;
    const stalker = { provider: 'stalker', playlistId: 'source-2' } as const;
    const m3u = { provider: 'playlists', playlistId: 'source-3' } as const;

    it('maps sections per provider', () => {
        expect(
            resolveVoiceCommandAction(parseVoiceCommand('open live tv'), xtream)
        ).toEqual({
            kind: 'navigate',
            link: ['/workspace', 'xtreams', 'source-1', 'live'],
        });
        expect(
            resolveVoiceCommandAction(
                parseVoiceCommand('open live tv'),
                stalker
            )
        ).toEqual({
            kind: 'navigate',
            link: ['/workspace', 'stalker', 'source-2', 'itv'],
        });
        expect(
            resolveVoiceCommandAction(parseVoiceCommand('open movies'), m3u)
        ).toEqual({ kind: 'navigate', link: ['/workspace/sources'] });
        expect(
            resolveVoiceCommandAction(parseVoiceCommand('open movies'), null)
        ).toEqual({ kind: 'navigate', link: ['/workspace/sources'] });
    });

    it('maps global destinations without a source', () => {
        expect(
            resolveVoiceCommandAction(parseVoiceCommand('open favorites'), null)
        ).toEqual({
            kind: 'navigate',
            link: ['/workspace/global-favorites'],
        });
        expect(
            resolveVoiceCommandAction(parseVoiceCommand('open settings'), null)
        ).toEqual({ kind: 'navigate', link: ['/workspace/settings'] });
    });

    it('resolves play and dictation to search', () => {
        expect(
            resolveVoiceCommandAction(
                parseVoiceCommand('play Synthetic News'),
                xtream
            )
        ).toEqual({ kind: 'search', query: 'synthetic news' });
        expect(
            resolveVoiceCommandAction(
                parseVoiceCommand('Synthetic Harbor'),
                null
            )
        ).toEqual({ kind: 'search', query: 'Synthetic Harbor' });
    });
});

describe('speechLanguageFor', () => {
    it('maps app languages, Arabic first-class', () => {
        expect(speechLanguageFor('ar')).toBe('ar-SA');
        expect(speechLanguageFor('en')).toBe('en-US');
        expect(speechLanguageFor('pt-BR')).toBe('pt-BR');
        expect(speechLanguageFor(undefined)).toBe('en-US');
        expect(speechLanguageFor('xx')).toBe('en-US');
    });
});
