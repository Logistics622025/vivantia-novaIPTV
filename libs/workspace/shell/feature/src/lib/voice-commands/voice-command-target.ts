import type { VoiceCommand, VoiceDestination } from './voice-command.parser';

/** The source the shell is currently scoped to, if any. */
export interface VoicePortalContext {
    readonly provider: 'xtreams' | 'stalker' | 'playlists';
    readonly playlistId: string;
}

export type VoiceCommandAction =
    | { readonly kind: 'navigate'; readonly link: readonly string[] }
    | { readonly kind: 'search'; readonly query: string }
    | { readonly kind: 'none' };

/**
 * Section segment per provider. M3U playlists have no movies/series
 * sections, so those destinations fall back to the sources page, where
 * the viewer picks a source that has them.
 */
const SECTIONS: Record<
    VoicePortalContext['provider'],
    Partial<Record<VoiceDestination, string>>
> = {
    xtreams: { live: 'live', movies: 'vod', series: 'series' },
    stalker: { live: 'itv', movies: 'vod', series: 'series' },
    playlists: { live: 'all' },
};

export function resolveVoiceCommandAction(
    command: VoiceCommand,
    context: VoicePortalContext | null
): VoiceCommandAction {
    switch (command.kind) {
        case 'search':
        case 'play':
            // "play <name>" searches for the name: no provider-agnostic
            // direct-play API exists for a spoken title, and guessing a
            // stream to autoplay would be worse than showing matches.
            return command.query
                ? { kind: 'search', query: command.query }
                : { kind: 'none' };
        case 'unknown':
            // A dictated phrase with no command verb is a search dictation.
            return command.transcript
                ? { kind: 'search', query: command.transcript }
                : { kind: 'none' };
        case 'navigate':
            return {
                kind: 'navigate',
                link: destinationLink(command.destination, context),
            };
    }
}

function destinationLink(
    destination: VoiceDestination,
    context: VoicePortalContext | null
): readonly string[] {
    switch (destination) {
        case 'home':
            return ['/workspace/dashboard'];
        case 'favorites':
            return ['/workspace/global-favorites'];
        case 'settings':
            return ['/workspace/settings'];
        case 'live':
        case 'movies':
        case 'series': {
            const section = context
                ? SECTIONS[context.provider][destination]
                : undefined;
            return context && section
                ? ['/workspace', context.provider, context.playlistId, section]
                : ['/workspace/sources'];
        }
    }
}
