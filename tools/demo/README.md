# Vivantia Nova demo fixture (synthetic, screenshots/dev only)

A clearly-labeled synthetic playlist + guide with invented titles and
generated gold-on-ink poster art, so screenshots, onboarding walkthroughs
and store-review demos can show real UI content without any real provider
data.

**Store-policy rule:** Vivantia Nova is a player only. This fixture must
never be bundled into the app as a default/preloaded source, and no build
may point at it automatically. It exists for developers, screenshots and
reviewer instructions only.

## Contents

| File | What |
| --- | --- |
| `vivantia-nova-demo.m3u` | 8 demo live channels, 8 demo movies, 3 demo series (6 episodes each) |
| `vivantia-nova-demo-epg.xml` | XMLTV guide, 3 days from generation date |
| `posters/*.svg` | Generated poster/channel art (gold V on ink, “SYNTHETIC DEMO ARTWORK” plate) |
| `generate-demo-fixture.mjs` | Regenerates all of the above |
| `generate-demo-fixture.test.mjs` | `node --test tools/demo/generate-demo-fixture.test.mjs` |

All committed URLs use the reserved `demo.example.test` domain — they
resolve nowhere and can never reach a real service. Regenerate the EPG
before a screenshot session so “now/next” is current:

```sh
node tools/demo/generate-demo-fixture.mjs
node tools/demo/generate-demo-fixture.mjs --check
```

## Playable local demo (recommended for screenshots)

For content that actually plays, use the local mock servers — rolling
synthetic HLS, 72 channels, 53 movies, 12 series, current EPG:

```sh
pnpm run serve:marketing-demo:web   # xtream mock :3211 + web app
# In the app add Xtream host http://localhost:3211, user/password: marketing
# …or M3U http://localhost:3211/demo/channels.m3u8, guide /demo/guide.xml
```

See `docs/development/cinematic-demo.md` for the full catalog and the
Electron capture preset. To serve this static fixture instead (poster art
and guide only; streams still need a local synthetic source):

```sh
node tools/demo/generate-demo-fixture.mjs --base-url http://localhost:8080/demo
npx serve tools/demo -l 8080   # or any static server; then add the M3U URL in-app
```

## Store review

Play/App Store “app access” instructions may reference a self-hosted copy
of this fixture (or the mock server) so reviewers can see a populated
library. Never give reviewers real provider credentials, and keep the
listing copy player-only (see `docs/store-listings.md`).
