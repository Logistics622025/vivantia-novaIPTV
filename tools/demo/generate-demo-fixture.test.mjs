import assert from 'node:assert/strict';
import test from 'node:test';

import {
    buildEpg,
    buildM3u,
    CHANNELS,
    MOVIES,
    posterFiles,
    SERIES,
} from './generate-demo-fixture.mjs';

test('M3U has every channel, movie and episode with reserved URLs only', () => {
    const m3u = buildM3u();
    assert.ok(m3u.startsWith('#EXTM3U'));
    const entries = m3u.match(/^#EXTINF/gm) ?? [];
    const episodes = SERIES.reduce((sum, [, count]) => sum + count, 0);
    assert.equal(entries.length, CHANNELS.length + MOVIES.length + episodes);
    assert.doesNotMatch(m3u, /https?:\/\/(?!demo\.example\.test)/);
    for (const [id] of CHANNELS) assert.match(m3u, new RegExp(`tvg-id="${id}"`));
});

test('EPG covers all channels for three days from the given date', () => {
    const epg = buildEpg(new Date('2027-01-01T12:00:00Z'));
    assert.match(epg, /<programme start="20270101/);
    assert.match(epg, /stop="20270104/);
    for (const [id] of CHANNELS) {
        assert.match(epg, new RegExp(`<channel id="${id}">`));
        assert.match(epg, new RegExp(`channel="${id}"`));
    }
});

test('poster art exists for every referenced title and is branded demo', () => {
    const posters = posterFiles();
    assert.ok(posters.size >= CHANNELS.length + MOVIES.length + SERIES.length);
    for (const svg of posters.values()) {
        assert.match(svg, /VIVANTIA NOVA/);
        assert.match(svg, /SYNTHETIC DEMO ARTWORK/);
        assert.match(svg, /#EBBB66/);
    }
});
