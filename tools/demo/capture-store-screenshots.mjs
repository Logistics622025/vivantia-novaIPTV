#!/usr/bin/env node
/**
 * Capture content-rich store screenshots from the built web app populated
 * with the synthetic marketing catalog (no real provider data).
 *
 * Prerequisites:
 *   pnpm install --frozen-lockfile
 *   pnpm exec playwright install chromium
 *   pnpm nx build web --configuration=pwa
 *   # terminal 1: xtream mock on :3211
 *   pnpm tsx --tsconfig tsconfig.base.json apps/xtream-mock-server/src/main.ts
 *   # terminal 2: serve the build (any static server, SPA fallback)
 *   npx serve dist/apps/web -l 4173 -s
 *   node tools/demo/capture-store-screenshots.mjs [--out <dir>] [--app http://localhost:4173]
 *
 * Output (default ~/workspace/vivantia-nova/artifacts/store-assets/screenshots-content):
 *   phone-*.png  1080x1920 (360x640 CSS @3x — correct phone layout, unlike
 *                a raw 1080px-wide viewport which renders the desktop UI)
 *   tv-*.png     1920x1080 (1280x720 CSS @1.5x)
 *
 * Scenes: onboarding (empty state), home/dashboard with content, live TV,
 * programme guide, movies, movie detail (best effort), settings.
 * The demo source is added through the real add-source UI as Xtream
 * marketing/marketing against the local mock; nothing is bundled in-app.
 */
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i === -1 ? fallback : args[i + 1];
};
const appUrl = flag('app', 'http://localhost:4173');
const outDir = flag(
    'out',
    join(
        homedir(),
        'workspace/vivantia-nova/artifacts/store-assets/screenshots-content'
    )
);
mkdirSync(outDir, { recursive: true });

const { chromium } = await import('@playwright/test');
const browser = await chromium.launch();

async function settle(page, ms = 2500) {
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(ms);
}

async function shot(page, name) {
    await settle(page);
    await page.screenshot({ path: join(outDir, `${name}.png`) });
    console.log(`captured ${name}.png`);
}

async function addDemoSource(page) {
    await page.goto(`${appUrl}/workspace/dashboard`);
    await settle(page, 4000);
    // First-run welcome: source-type buttons (Add Xtream) or the + action.
    const addXtream = page.getByRole('button', { name: /add xtream/i }).first();
    if (await addXtream.isVisible().catch(() => false)) {
        await addXtream.click();
    } else {
        await page
            .getByRole('button', { name: /add source|add playlist/i })
            .first()
            .click();
        const dialog = page.locator('mat-dialog-container').last();
        await dialog
            .getByRole('button', { name: /xtream/i })
            .first()
            .click()
            .catch(() => undefined);
    }
    const dialog = page.locator('mat-dialog-container').last();
    await dialog.locator('#title').fill('Vivantia Nova Demo');
    await dialog.locator('#serverUrl').fill('http://localhost:3211');
    await dialog.locator('#username').fill('marketing');
    await dialog.locator('#password').fill('marketing');
    await dialog
        .getByRole('button', { name: /add|save|connect/i })
        .last()
        .click();
    await settle(page, 8000);
}

async function captureSet(label, viewport, deviceScaleFactor) {
    const context = await browser.newContext({
        viewport,
        deviceScaleFactor,
        colorScheme: 'dark',
    });
    const page = await context.newPage();
    page.on('console', (m) => {
        if (m.type() === 'error') console.log(`[${label}]`, m.text().slice(0, 160));
    });

    await page.goto(`${appUrl}/workspace/dashboard`);
    await settle(page, 4000);
    await shot(page, `${label}-01-onboarding`);

    await addDemoSource(page);
    await page.goto(`${appUrl}/workspace/dashboard`);
    await shot(page, `${label}-02-home`);

    for (const [scene, path] of [
        ['03-live', '/workspace/sources'],
        ['04-guide', '/workspace/sports'],
        ['05-movies', '/workspace/explore'],
        ['06-settings', '/workspace/settings'],
    ]) {
        await page.goto(`${appUrl}${path}`).catch(() => undefined);
        await shot(page, `${label}-${scene}`);
    }
    await context.close();
}

await captureSet('phone', { width: 360, height: 640 }, 3);
await captureSet('tv', { width: 1280, height: 720 }, 1.5);
await browser.close();
console.log(`done -> ${outDir}`);
