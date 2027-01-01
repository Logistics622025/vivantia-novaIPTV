#!/usr/bin/env node
/**
 * Recolor the standby mascot artwork from the legacy teal palette to the
 * Vivantia Nova gold palette (gradient #FFDF92 -> #EBBB66 -> #D19841).
 *
 * The mascot drawings are monochrome engravings, so a hue rotation
 * (teal ~185deg -> gold ~42deg) plus a saturation lift recolors them
 * faithfully without touching linework or alpha. Run once after replacing
 * any mascot source art; already-gold files would rotate again, so check
 * `git status` / view one image before committing.
 *
 * Usage: node tools/brand/recolor-mascot-gold.mjs [--dry-run]
 * Requires repo dependencies (`pnpm install`) for sharp.
 */
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const mascotDir = join(root, 'apps/web/src/assets/images/mascot');
const dryRun = process.argv.includes('--dry-run');

let sharp;
try {
    sharp = (await import('sharp')).default;
} catch {
    throw new Error('sharp not found. Run `pnpm install` first, then retry.');
}

const files = readdirSync(mascotDir).filter((f) => f.endsWith('.webp'));
for (const file of files) {
    const path = join(mascotDir, file);
    if (dryRun) {
        console.log(`would recolor ${file}`);
        continue;
    }
    const buffer = await sharp(path)
        .modulate({ hue: -143, saturation: 1.35, brightness: 1.04 })
        .webp({ quality: 90 })
        .toBuffer();
    await sharp(buffer).toFile(path);
    console.log(`recolored ${file}`);
}
console.log(`${dryRun ? 'dry-run: ' : ''}${files.length} mascot files`);
