import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DashboardDataService } from './dashboard-data.service';
import {
    OnDeviceCandidate,
    OnDeviceRecommendationsService,
    OnDeviceSeed,
    rankOnDeviceRecommendations,
} from './on-device-recommendations';

const seed = (partial: Partial<OnDeviceSeed>): OnDeviceSeed => ({
    title: 'Synthetic Harbor',
    type: 'movie',
    playlistId: 'source-1',
    categoryId: 'drama',
    weight: 3,
    ...partial,
});

const candidate = (partial: Partial<OnDeviceCandidate>): OnDeviceCandidate => ({
    id: partial.title ?? 'id',
    title: 'Untitled Synthetic',
    type: 'movie',
    playlistId: 'source-1',
    categoryId: 'other',
    ...partial,
});

describe('rankOnDeviceRecommendations', () => {
    it('ranks same-group titles above title-word matches', () => {
        const ranked = rankOnDeviceRecommendations(
            [seed({})],
            [
                candidate({ title: 'Harbor Lights', categoryId: 'comedy' }),
                candidate({ title: 'Quiet Valley', categoryId: 'drama' }),
                candidate({ title: 'Unrelated', categoryId: 'news' }),
            ]
        );
        expect(ranked.map((entry) => entry.item.title)).toEqual([
            'Quiet Valley',
            'Harbor Lights',
        ]);
        expect(ranked[0].reasons).toContain('group');
        expect(ranked[1].reasons).toContain('title');
    });

    it('excludes favorited/watched seeds and dedupes across sources', () => {
        const ranked = rankOnDeviceRecommendations(
            [seed({})],
            [
                candidate({ title: 'Synthetic Harbor', categoryId: 'drama' }),
                candidate({
                    title: 'Quiet Valley',
                    categoryId: 'drama',
                    playlistId: 'source-1',
                }),
                candidate({
                    title: 'quiet valley!',
                    categoryId: 'drama',
                    playlistId: 'source-2',
                }),
            ]
        );
        expect(ranked).toHaveLength(1);
        expect(ranked[0].item.title).toBe('Quiet Valley');
    });

    it('does not match a category id from another source or type', () => {
        const ranked = rankOnDeviceRecommendations(
            [seed({})],
            [
                candidate({
                    title: 'Other Source Film',
                    categoryId: 'drama',
                    playlistId: 'source-2',
                }),
                candidate({
                    title: 'Same Category Series',
                    categoryId: 'drama',
                    type: 'series',
                }),
            ]
        );
        expect(ranked).toEqual([]);
    });

    it('returns nothing without seeds and respects the limit', () => {
        expect(rankOnDeviceRecommendations([], [candidate({})])).toEqual([]);
        const many = Array.from({ length: 5 }, (_, index) =>
            candidate({
                title: `Valley ${index}`,
                categoryId: 'drama',
                addedAt: `2026-01-0${index + 1}`,
            })
        );
        expect(
            rankOnDeviceRecommendations([seed({})], many, { limit: 2 })
        ).toHaveLength(2);
    });
});

describe('OnDeviceRecommendationsService', () => {
    it('builds seeds from favorites/history and candidates from recently added', () => {
        const favorite = {
            id: 1,
            title: 'Synthetic Harbor',
            type: 'movie',
            playlist_id: 'source-1',
            category_id: 'drama',
            xtream_id: 1,
            added_at: '2026-01-01',
        };
        const added = {
            id: 2,
            title: 'Quiet Valley',
            type: 'movie',
            playlist_id: 'source-1',
            category_id: 'drama',
            xtream_id: 2,
            added_at: '2026-01-02',
        };
        TestBed.configureTestingModule({
            providers: [
                {
                    provide: DashboardDataService,
                    useValue: {
                        globalFavoriteItems: signal([favorite]),
                        globalRecentItems: signal([]),
                        xtreamRecentlyAddedItems: signal([added]),
                    },
                },
            ],
        });
        const service = TestBed.inject(OnDeviceRecommendationsService);
        expect(service.items().map((entry) => entry.item.source.title)).toEqual(
            ['Quiet Valley']
        );
    });
});
