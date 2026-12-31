#!/usr/bin/env node
/**
 * Regenerate every Vivantia Nova binary icon from the vector master.
 *
 * Why this exists: the Phase 1 rebrand was pushed through a text-only
 * channel, so binary icons could not travel with the commit. The vector
 * master (apps/web/src/assets/icons/vivantia-nova-logo.svg) is in the repo;
 * run this script once and commit the generated binaries to replace the
 * legacy icons at every path below.
 *
 * Requirements: repo dependencies installed (`pnpm install`) — uses `sharp`,
 * already present in the workspace. macOS .icns needs `iconutil` (macOS)
 * or `png2icns`; see the note printed at the end.
 *
 * Usage: node tools/brand/generate-vivantia-nova-icons.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const master = join(root, 'apps/web/src/assets/icons/vivantia-nova-logo.svg');
const INK = { r: 5, g: 7, b: 13, alpha: 1 }; // #05070d
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  throw new Error('sharp not found. Run `pnpm install` first, then retry.');
}
if (!existsSync(master)) throw new Error(`Vector master missing: ${master}`);
const svg = readFileSync(master);

// [repo-relative path, width, height, background] — 'ink' or 'clear'.
const pngs = [
  ['apps/tv/public/icon.png', 80, 80, 'ink'],
  ['apps/tv/public/large-icon.png', 130, 130, 'ink'],
  ['apps/web/src/assets/icons/android-chrome-192x192.png', 192, 192, 'ink'],
  ['apps/web/src/assets/icons/android-chrome-512x512.png', 512, 512, 'ink'],
  ['apps/web/src/assets/icons/android-chrome-maskable-192x192.png', 192, 192, 'ink'],
  ['apps/web/src/assets/icons/android-chrome-maskable-512x512.png', 512, 512, 'ink'],
  ['apps/web/src/assets/icons/apple-touch-icon.png', 180, 180, 'ink'],
  ['apps/web/src/assets/icons/favicon.256x256.png', 256, 256, 'clear'],
  ['apps/web/src/assets/icons/favicon.512x512.png', 512, 512, 'clear'],
  ['apps/web/src/assets/icons/favicon.png', 256, 256, 'clear'],
  ['apps/web/src/assets/icons/icon-1024.png', 1024, 1024, 'ink'],
  ['apps/web/src/assets/icons/icon-128.png', 128, 128, 'ink'],
  ['apps/web/src/assets/icons/icon-16.png', 16, 16, 'clear'],
  ['apps/web/src/assets/icons/icon-32.png', 32, 32, 'clear'],
  ['apps/web/src/assets/icons/icon-48.png', 48, 48, 'clear'],
  ['apps/web/src/assets/icons/icon-64.png', 64, 64, 'clear'],
  ['apps/web/src/assets/icons/icon-tv-256.png', 256, 256, 'ink'],
  ['apps/web/src/assets/icons/icon.png', 256, 256, 'ink'],
  ['apps/website/public/android-chrome-192x192.png', 192, 192, 'ink'],
  ['apps/website/public/android-chrome-512x512.png', 512, 512, 'ink'],
  ['apps/website/public/apple-touch-icon.png', 180, 180, 'ink'],
  ['apps/website/public/favicon-16x16.png', 16, 16, 'clear'],
  ['apps/website/public/favicon-256x256.png', 256, 256, 'clear'],
  ['apps/website/public/favicon-32x32.png', 32, 32, 'clear'],
  ['apps/website/public/og-image.png', 1646, 906, 'ink'],
  ['apps/website/src/assets/logo.png', 256, 256, 'clear'],
  ['tv-shell/android/app/src/main/res/drawable-nodpi/iptvnator_launcher_foreground.png', 432, 432, 'clear'],
  ['tv-shell/android/app/src/main/res/drawable-nodpi/iptvnator_mark.png', 164, 140, 'clear'],
  ['tv-shell/android/app/src/main/res/drawable/banner-1280x720.png', 1280, 720, 'ink'],
  ['tv-shell/android/app/src/main/res/drawable/banner.png', 320, 180, 'ink'],
  ['tv-shell/android/app/src/main/res/mipmap-hdpi/ic_launcher.png', 120, 120, 'ink'],
  ['tv-shell/android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png', 120, 120, 'ink'],
  ['tv-shell/android/app/src/main/res/mipmap-mdpi/ic_launcher.png', 80, 80, 'ink'],
  ['tv-shell/android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png', 80, 80, 'ink'],
  ['tv-shell/android/app/src/main/res/mipmap-xhdpi/ic_launcher.png', 160, 160, 'ink'],
  ['tv-shell/android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png', 160, 160, 'ink'],
  ['tv-shell/android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png', 240, 240, 'ink'],
  ['tv-shell/android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png', 240, 240, 'ink'],
  ['tv-shell/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', 320, 320, 'ink'],
  ['tv-shell/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png', 320, 320, 'ink'],
];
const icos = [
  'apps/remote-control-web/public/favicon.ico',
  'apps/web/src/assets/icons/favicon.ico',
  'apps/website/public/favicon.ico',
];

async function renderPngBuffer(w, h, bg) {
  const inner = Math.max(1, Math.round(Math.min(w, h) * 0.82));
  const logo = await sharp(svg, { density: 384 })
    .resize(inner, inner, { fit: 'inside' })
    .png()
    .toBuffer();
  return sharp({
    create: { width: w, height: h, channels: 4, background: bg === 'ink' ? INK : CLEAR },
  })
    .composite([{ input: logo, gravity: 'center' }])
    .png()
    .toBuffer();
}

for (const [rel, w, h, bg] of pngs) {
  const out = join(root, rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, await renderPngBuffer(w, h, bg));
  console.log('png ', rel);
}

// Minimal ICO writer: PNG-compressed entries (supported since Windows Vista).
async function renderIco(sizes = [64, 48, 32, 16]) {
  const images = [];
  for (const size of sizes) {
    images.push({ size, data: await renderPngBuffer(size, size, 'clear') });
  }
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + images.length * 16;
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += data.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

for (const rel of icos) {
  const out = join(root, rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, await renderIco());
  console.log('ico ', rel);
}

console.log(
  '\nDone. Note: apps/web/src/assets/icons/favicon.icns (macOS) is not ' +
    'generated here — create it on macOS with iconutil from icon-1024.png, ' +
    'then commit all generated binaries.'
);
