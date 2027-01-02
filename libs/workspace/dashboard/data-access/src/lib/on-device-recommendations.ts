import { computed, Injectable, inject } from '@angular/core';
import type {
    PortalAddedItem,
    PortalFavoriteItem,
    PortalRecentItem,
} from '@iptvnator/shared/interfaces';
import { DashboardDataService } from './dashboard-data.service';

/**
 * "For You" without TMDB and without any network call: rank catalog
 * titles the app already knows about (currently the Xtream
 * recently-added pool the dashboard loads) by affinity with the
 * viewer's favorites and watch history.
 *
 * Signals, strongest first:
 * - same group/category within the same source and content type
 *   (provider categories are the on-device stand-in for genre);
 * - shared significant title words with a favorite/watched title;
 * - same content type as the viewer's favorites/history.
 * A candidate needs a group or title-word signal — type alone would
 * recommend everything. Favorited and already-watched titles are
 * excluded, duplicates across sources collapse to the best copy.
 *
 * This complements the TMDB "Because you watched" rail: the dashboard
 * shows this rail only when that one has nothing (no TMDB opt-in, PWA,
 * offline), so there is never a duplicate recommendations rail.
 */

export interface OnDeviceSeed {
    readonly title: string;
    readonly type: string;
    readonly playlistId?: string;
    readonly categoryId?: string | number;
    /** Extra group/genre labels when a caller has them. */
    readonly groups?: readonly string[];
    /** Favorites outweigh a single viewing; recent history decays. */
    readonly weight: number;
}

export interface OnDeviceCandidate {
    readonly id: string | number;
    readonly title: string;
    readonly type: string;
    readonly playlistId?: string;
    readonly categoryId?: string | number;
    readonly groups?: readonly string[];
    readonly addedAt?: string;
}

export interface OnDeviceRecommendation<T extends OnDeviceCandidate> {
    readonly item: T;
    readonly score: number;
    readonly reasons: readonly ('group' | 'title' | 'type')[];
}

const STOP_WORDS = new Set([
    'the',
    'and',
    'for',
    'with',
    'from',
    'part',
    'season',
    'episode',
    'movie',
    'film',
    'series',
    'show',
    'hd',
    'fhd',
    'uhd',
    '4k',
    'في',
    'من',
    'إلى',
    'على',
    'عن',
    'ما',
    'لا',
]);

function normalizeRecommendationTitle(title: string): string {
    return title
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
}

function titleTokens(title: string): string[] {
    return normalizeRecommendationTitle(title)
        .split(' ')
        .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function groupKeys(item: {
    type: string;
    playlistId?: string;
    categoryId?: string | number;
    groups?: readonly string[];
}): string[] {
    const keys = (item.groups ?? []).map(
        (group) => `label:${group.toLowerCase().trim()}`
    );
    if (
        item.categoryId !== undefined &&
        item.categoryId !== null &&
        String(item.categoryId) !== ''
    ) {
        keys.push(
            `category:${item.playlistId ?? ''}:${item.type}:${item.categoryId}`
        );
    }
    return keys;
}

interface SeedAffinity {
    readonly group: ReadonlyMap<string, number>;
    readonly token: ReadonlyMap<string, number>;
    readonly type: ReadonlyMap<string, number>;
    readonly seedTitles: ReadonlySet<string>;
}

function addWeight(map: Map<string, number>, key: string, weight: number): void {
    map.set(key, (map.get(key) ?? 0) + weight);
}

function buildSeedAffinity(seeds: readonly OnDeviceSeed[]): SeedAffinity {
    const group = new Map<string, number>();
    const token = new Map<string, number>();
    const type = new Map<string, number>();
    const seedTitles = new Set<string>();
    for (const seed of seeds) {
        seedTitles.add(
            `${seed.type}:${normalizeRecommendationTitle(seed.title)}`
        );
        addWeight(type, seed.type, seed.weight);
        for (const key of groupKeys(seed)) {
            addWeight(group, key, seed.weight);
        }
        for (const word of new Set(titleTokens(seed.title))) {
            addWeight(token, word, seed.weight);
        }
    }
    return { group, token, type, seedTitles };
}

function affinityScore(
    keys: Iterable<string>,
    affinity: ReadonlyMap<string, number>
): number {
    let score = 0;
    for (const key of keys) {
        score += affinity.get(key) ?? 0;
    }
    return score;
}

function scoreCandidate<T extends OnDeviceCandidate>(
    candidate: T,
    affinity: SeedAffinity
): OnDeviceRecommendation<T> | null {
    const groupScore = affinityScore(groupKeys(candidate), affinity.group);
    const tokenScore = affinityScore(
        new Set(titleTokens(candidate.title)),
        affinity.token
    );
    if (groupScore === 0 && tokenScore === 0) {
        return null;
    }
    const typeScore = Math.min(affinity.type.get(candidate.type) ?? 0, 6);
    const reasons: ('group' | 'title' | 'type')[] = [];
    if (groupScore > 0) reasons.push('group');
    if (tokenScore > 0) reasons.push('title');
    if (typeScore > 0) reasons.push('type');
    return {
        item: candidate,
        score: groupScore * 4 + tokenScore * 2 + typeScore,
        reasons,
    };
}

export function rankOnDeviceRecommendations<T extends OnDeviceCandidate>(
    seeds: readonly OnDeviceSeed[],
    candidates: readonly T[],
    options: {
        readonly limit?: number;
        /** Normalized `type:title` keys to exclude beyond the seeds. */
        readonly excludeTitles?: ReadonlySet<string>;
    } = {}
): OnDeviceRecommendation<T>[] {
    const limit = options.limit ?? 18;
    if (seeds.length === 0 || candidates.length === 0 || limit <= 0) {
        return [];
    }

    const affinity = buildSeedAffinity(seeds);
    const bestByTitle = new Map<string, OnDeviceRecommendation<T>>();
    for (const candidate of candidates) {
        const titleKey = `${candidate.type}:${normalizeRecommendationTitle(candidate.title)}`;
        if (
            affinity.seedTitles.has(titleKey) ||
            options.excludeTitles?.has(titleKey)
        ) {
            continue;
        }
        const scored = scoreCandidate(candidate, affinity);
        if (!scored) {
            continue;
        }
        const existing = bestByTitle.get(titleKey);
        if (!existing || scored.score > existing.score) {
            bestByTitle.set(titleKey, scored);
        }
    }

    return [...bestByTitle.values()]
        .sort(
            (a, b) =>
                b.score - a.score ||
                (b.item.addedAt ?? '').localeCompare(a.item.addedAt ?? '') ||
                a.item.title.localeCompare(b.item.title)
        )
        .slice(0, limit);
}

function toSeed(
    item: PortalFavoriteItem | PortalRecentItem,
    weight: number
): OnDeviceSeed {
    return {
        title: item.title,
        type: item.type,
        playlistId: item.playlist_id,
        categoryId: item.category_id,
        weight,
    };
}

@Injectable({ providedIn: 'root' })
export class OnDeviceRecommendationsService {
    private readonly data = inject(DashboardDataService);

    /**
     * Ranked from data the dashboard already loaded: favorites and
     * history as seeds, recently-added catalog titles as candidates.
     * No fetch, no key, nothing leaves the device.
     */
    readonly items = computed<
        OnDeviceRecommendation<
            OnDeviceCandidate & { readonly source: PortalAddedItem }
        >[]
    >(() => {
        const favorites = this.data.globalFavoriteItems();
        const recent = this.data.globalRecentItems();
        const seeds: OnDeviceSeed[] = [
            ...favorites.map((item) => toSeed(item, 3)),
            // Most recent first; older viewing counts for less.
            ...recent.map((item, index) =>
                toSeed(item, Math.max(0.5, 2 - index * 0.1))
            ),
        ];
        const candidates = this.data
            .xtreamRecentlyAddedItems()
            .filter((item) => item.type === 'movie' || item.type === 'series')
            .map((item) => ({
                id: item.id,
                title: item.title,
                type: item.type,
                playlistId: item.playlist_id,
                categoryId: item.category_id,
                addedAt: item.added_at,
                source: item,
            }));
        return rankOnDeviceRecommendations(seeds, candidates);
    });
}
