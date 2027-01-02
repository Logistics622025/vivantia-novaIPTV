#!/usr/bin/env node
/**
 * Generate the Vivantia Nova synthetic demo fixture: an M3U playlist, an
 * XMLTV guide and gold-on-ink SVG poster art, all with invented titles.
 *
 * Purpose: screenshots, onboarding walkthroughs and store-review demos
 * without any real provider data. This fixture is NEVER bundled into the
 * app as a default source (player-only store policy) — see README.md.
 *
 * Usage:
 *   node tools/demo/generate-demo-fixture.mjs
 *   node tools/demo/generate-demo-fixture.mjs --base-url http://localhost:8080/demo
 *   node tools/demo/generate-demo-fixture.mjs --check
 *
 * Default stream/logo URLs use the reserved example.test domain, so the
 * committed fixture can never reach a real service. For a playable local
 * demo, either run the Xtream mock server (docs/development/cinematic-demo.md,
 * rolling local HLS) or pass --base-url pointing at a local static server
 * that serves this directory plus your own synthetic streams.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => {
    const i = args.indexOf(`--${name}`);
    return i === -1 ? null : (args[i + 1] ?? null);
};
const baseUrl = (flag('base-url') ?? 'https://demo.example.test/vivantia-nova')
    .replace(/\/$/, '');

/** Invented channels. Every name is fictional and prefixed for clarity. */
export const CHANNELS = [
    ['demo-cinema', 'Demo Cinema', 'Demo Live'],
    ['demo-drama', 'Demo Drama', 'Demo Live'],
    ['demo-documentary', 'Demo Documentary', 'Demo Live'],
    ['demo-music', 'Demo Music', 'Demo Live'],
    ['demo-sport', 'Demo Sport', 'Demo Live'],
    ['demo-news', 'Demo Newsroom', 'Demo Live'],
    ['demo-family', 'Demo Family', 'Demo Live'],
    ['demo-classics', 'Demo Classics', 'Demo Live'],
];

/** Invented VOD titles (poster art generated below). */
export const MOVIES = [
    'The Gilded Hour',
    'Midnight Meridian',
    'A City of Lanterns',
    'The Last Cartographer',
    'Velvet Static',
    'Harbour Lights',
    'The Ninth Reel',
    'Paper Moons',
];

export const SERIES = [
    ['The Observatory', 6],
    ['Cedar & Smoke', 6],
    ['Night Train North', 6],
];

const PROGRAMMES = [
    ['Morning Reel', 'A gentle start: invented headlines and weather.'],
    ['The Gilded Hour', 'A fictional drama about a clockmaker and a promise.'],
    ['Harbour Lights', 'An invented coastal mystery in three acts.'],
    ['Studio Session', 'Synthetic live music from the demo studio.'],
    ['The Observatory', 'Episode of the invented astronomy serial.'],
    ['Night Train North', 'A fictional journey through snow and signal lights.'],
    ['Paper Moons', 'An invented romance under festival lights.'],
    ['Late Reel', 'Closing titles and tomorrow’s demo schedule.'],
];

const slug = (title) =>
    title
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

const xmlEscape = (s) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Gold-V poster art: gradient V, title, DEMO plate. 600x900 SVG. */
export function posterSvg(title, kind) {
    const words = title.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
        if ((line + ' ' + word).trim().length > 16 && line) {
            lines.push(line);
            line = word;
        } else {
            line = (line + ' ' + word).trim();
        }
    }
    if (line) lines.push(line);
    const tspans = lines
        .map(
            (l, i) =>
                `<tspan x="300" dy="${i === 0 ? 0 : 58}">${xmlEscape(l)}</tspan>`
        )
        .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFDF92"/>
      <stop offset="0.55" stop-color="#EBBB66"/>
      <stop offset="1" stop-color="#D19841"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.32" r="0.75">
      <stop offset="0" stop-color="#1a2138"/>
      <stop offset="1" stop-color="#05070D"/>
    </radialGradient>
  </defs>
  <rect width="600" height="900" fill="url(#glow)"/>
  <path d="M170 150 L300 430 L430 150 L375 150 L300 320 L225 150 Z" fill="url(#gold)"/>
  <text x="300" y="560" text-anchor="middle" font-family="Georgia, serif" font-size="52" fill="#F5EFE2">${tspans}</text>
  <text x="300" y="800" text-anchor="middle" font-family="monospace" font-size="26" letter-spacing="8" fill="#EBBB66">VIVANTIA NOVA · ${kind}</text>
  <text x="300" y="845" text-anchor="middle" font-family="monospace" font-size="20" letter-spacing="4" fill="#8a93a8">SYNTHETIC DEMO ARTWORK</text>
</svg>
`;
}

export function buildM3u(base = baseUrl) {
    const lines = [
        '#EXTM3U x-tvg-url="vivantia-nova-demo-epg.xml"',
        '# Vivantia Nova synthetic demo playlist — invented titles only.',
        '# For screenshots/dev/store review. Never bundle as a default source.',
    ];
    for (const [id, name, group] of CHANNELS) {
        lines.push(
            `#EXTINF:-1 tvg-id="${id}" tvg-name="${name}" tvg-logo="${base}/posters/${id}.svg" group-title="${group}",${name}`,
            `${base}/streams/${id}.m3u8`
        );
    }
    for (const title of MOVIES) {
        const id = slug(title);
        lines.push(
            `#EXTINF:-1 tvg-id="movie-${id}" tvg-name="${title}" tvg-logo="${base}/posters/${id}.svg" group-title="Demo Movies",${title}`,
            `${base}/streams/movie-${id}.mp4`
        );
    }
    for (const [title, episodes] of SERIES) {
        for (let ep = 1; ep <= episodes; ep++) {
            const label = `${title} S01E${String(ep).padStart(2, '0')}`;
            lines.push(
                `#EXTINF:-1 tvg-id="series-${slug(title)}" tvg-name="${label}" tvg-logo="${base}/posters/${slug(title)}.svg" group-title="Demo Series",${label}`,
                `${base}/streams/series-${slug(title)}-s01e${String(ep).padStart(2, '0')}.mp4`
            );
        }
    }
    return lines.join('\n') + '\n';
}

const xmltvTime = (date) => {
    const p = (n) => String(n).padStart(2, '0');
    return (
        `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}` +
        `${p(date.getUTCHours())}${p(date.getUTCMinutes())}00 +0000`
    );
};

/** Three days of guide data starting at UTC midnight of `from`. */
export function buildEpg(from = new Date(), base = baseUrl) {
    const start = new Date(
        Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())
    );
    const out = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<!-- Vivantia Nova synthetic demo guide. Invented programmes only. -->',
        '<tv generator-info-name="vivantia-nova-demo">',
    ];
    for (const [id, name] of CHANNELS) {
        out.push(
            `  <channel id="${id}">`,
            `    <display-name>${xmlEscape(name)}</display-name>`,
            `    <icon src="${base}/posters/${id}.svg"/>`,
            '  </channel>'
        );
    }
    CHANNELS.forEach(([id], channelIndex) => {
        for (let day = 0; day < 3; day++) {
            PROGRAMMES.forEach(([title, desc], slot) => {
                const begin = new Date(
                    start.getTime() +
                        day * 86400e3 +
                        slot * 3 * 3600e3 +
                        channelIndex * 1800e3
                );
                const end = new Date(begin.getTime() + 3 * 3600e3);
                out.push(
                    `  <programme start="${xmltvTime(begin)}" stop="${xmltvTime(end)}" channel="${id}">`,
                    `    <title>${xmlEscape(title)}</title>`,
                    `    <desc>${xmlEscape(desc)}</desc>`,
                    `    <icon src="${base}/posters/${slug(title)}.svg"/>`,
                    '  </programme>'
                );
            });
        }
    });
    out.push('</tv>', '');
    return out.join('\n');
}

export function posterFiles() {
    const files = new Map();
    for (const [id, name] of CHANNELS) files.set(`${id}.svg`, posterSvg(name, 'DEMO LIVE'));
    for (const title of MOVIES) files.set(`${slug(title)}.svg`, posterSvg(title, 'DEMO MOVIE'));
    for (const [title] of SERIES) files.set(`${slug(title)}.svg`, posterSvg(title, 'DEMO SERIES'));
    for (const [title] of PROGRAMMES) {
        if (!files.has(`${slug(title)}.svg`)) {
            files.set(`${slug(title)}.svg`, posterSvg(title, 'DEMO GUIDE'));
        }
    }
    return files;
}

function main() {
    if (args.includes('--check')) {
        const m3u = readFileSync(join(here, 'vivantia-nova-demo.m3u'), 'utf8');
        const epg = readFileSync(join(here, 'vivantia-nova-demo-epg.xml'), 'utf8');
        const entries = (m3u.match(/^#EXTINF/gm) ?? []).length;
        const programmes = (epg.match(/<programme /g) ?? []).length;
        if (!m3u.startsWith('#EXTM3U') || entries === 0) {
            throw new Error('demo M3U looks invalid');
        }
        if (programmes === 0) throw new Error('demo EPG has no programmes');
        if (/https?:\/\/(?!demo\.example\.test|localhost)/.test(m3u + epg)) {
            throw new Error('demo fixture references a non-reserved host');
        }
        console.log(`demo fixture ok: ${entries} entries, ${programmes} programmes`);
        return;
    }
    mkdirSync(join(here, 'posters'), { recursive: true });
    writeFileSync(join(here, 'vivantia-nova-demo.m3u'), buildM3u());
    writeFileSync(join(here, 'vivantia-nova-demo-epg.xml'), buildEpg());
    for (const [name, svg] of posterFiles()) {
        writeFileSync(join(here, 'posters', name), svg);
    }
    console.log(
        `wrote demo M3U (${CHANNELS.length} channels, ${MOVIES.length} movies, ` +
            `${SERIES.length} series), EPG (3 days) and ${posterFiles().size} posters; base ${baseUrl}`
    );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
