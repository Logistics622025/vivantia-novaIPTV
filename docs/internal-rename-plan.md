# Internal rename plan (Phase 1.5) — assessment only

**Status: assessment. Nothing was renamed in this pass, and nothing in this
document authorises a rename by itself.** Phase 1 rebranded everything
user-visible (name, logo, packaging IDs `com.vivantianova.app` /
`com.vivantianova.tv`, Tizen `VivantiaNV`). The identifiers below are
internal or persisted; several are load-bearing for existing users' data, so
each category needs its own migration design, not a find-and-replace.

**Method / reproducibility:** counts taken on branch `vivantia-nova-next`
with `git grep` over tracked files only (9,308 tracked files; untracked
build output and `node_modules` excluded). Re-run e.g.
`git grep -i -o iptvnator | wc -l` before acting — counts drift as code
changes. Headline: **18,159 occurrences of `iptvnator` (case-insensitive)
in 4,463 files** (`libs/` 2,771 files, `apps/` 1,217, `tools/` 149,
`tv-shell/` 134, `docs/` 95, rest scattered). Of these, ~5,623 occurrences
are in test files (`*.spec.ts`/`*.e2e.ts`) and ~4,527 in Markdown — i.e.
roughly half the raw count is tests/docs/history that follow the code or
should stay as historical record (CHANGELOG, release JSON, upstream
attribution, `TRADEMARK.md`).

**Ground rule for every persisted identifier** (per repo invariants): users
may skip releases, so migrations must apply in dependency order, preserve
data, and be safe on repeated startup. Concretely: **read-old-write-new,
never rename-in-place-and-hope** — a user upgrading from any older build
must land with playlists/favorites/history intact, and downgrading or
re-running startup must not corrupt anything.

## Inventory by category

### 1. Nx path aliases `@iptvnator/*` — 9,242 occurrences, 3,547 files, 213 distinct aliases, 204 `paths` entries in `tsconfig.base.json`

Top-level scopes: `@iptvnator/shared` 4,076, `@iptvnator/services` 1,818,
`@iptvnator/portal` 1,364, `@iptvnator/ui` 612, `@iptvnator/tv` 591,
`@iptvnator/workspace` 229, `@iptvnator/playback` 150,
`@iptvnator/m3u-state` 150, `@iptvnator/playlist` 113, `@iptvnator/epg` 106,
`@iptvnator/pipes` 33. Also 5 library `package.json` names
(`@iptvnator/shared/interfaces`, `.../logging`, `.../m3u-utils`,
`.../host-health`, `.../marketing-fixtures`, `@iptvnator/pipes`) and Nx
project names/tags referencing them.

- **Migration:** purely mechanical codemod. Add `@vivantianova/*` entries to
  `tsconfig.base.json` paths (keep old aliases during transition so open
  branches/PRs still build), codemod imports (`sed`/ts-morph over tracked
  files), update `eslint.config.mjs` boundary rules, `nx.json`, jest module
  name mappers, Vite/Vitest aliases in `apps/tv`, and library package names.
  Remove old aliases in a follow-up once no branch references them.
- **Effort:** M (codemod is S; validating 3.5k files — full build, tests,
  lint, E2E smoke — is the real cost). **Risk:** Low for users (compile-time
  only, nothing persisted), Medium for merge conflicts: it touches almost
  every file, so do it in a quiet window, land fast, and rebase everything
  else onto it. Do **not** combine with any behaviour change.

### 2. Database file / IndexedDB names — persisted, highest care

- SQLite file `databases/iptvnator.db`: 98 occurrences; production
  definitions in `libs/shared/database/src/lib/path-utils.ts`,
  `apps/electron-backend/src/app/services/hosted-server-files.ts`,
  `apps/electron-backend/src/app/database/operations/standalone-*.ts`,
  `drizzle.config.ts` (rest mostly E2E fixtures). **No table is named
  `iptvnator*`** — schema/table names are neutral, so no table rename is
  needed or wanted.
- IndexedDB databases: `iptvnator` (17 `indexedDB.open` sites, incl.
  `legacy-profile-recovery.ts`), `iptvnator-tv-user-data` (34 sites),
  `iptvnator-tv-lists` (6), plus neutral `ngStorage` (8, leave alone).
  TV local-storage/event names `iptvnator-tv-catalogs`, `iptvnator-tv-list-*`
  sit in the same bucket.
- **Migration:** on startup, if new-name DB absent and old-name DB present:
  copy/attach-and-migrate (SQLite: copy file or `ATTACH` + verify row counts
  + integrity check before switching; IndexedDB: open old, copy stores into
  new, verify, then delete old — or simpler and safer: keep opening the old
  name indefinitely behind a constant whose *value* never changes). Keep the
  old-name fallback **forever** (or at least many releases): a user who
  skips the migration release must still be migrated by a later one. Never
  delete the old DB in the same release that first copies it.
- **Effort:** L (incl. historical-schema tests per repo rules).
  **Risk:** High — this is the user's playlists/favorites/history. Honestly:
  the benefit is cosmetic (users never see these names). **Recommendation:
  defer indefinitely, or do only behind the copy-verify-fallback design
  above with dedicated E2E on real historical fixtures.**

### 3. localStorage / sessionStorage keys — 1,656 storage calls total; branded subset small

Branded keys (occurrences): `iptvnator:source-server` 30,
`iptvnator:source-server-disabled` 11, `iptvnator-server:cache-owner` 11,
`iptvnator_episode_view_mode` 10, `iptvnator.xtreamRefreshInPlace` 9,
`iptvnator:preferred-language` 6, `iptvnator-server:access-token` 4,
`iptvnator.xtreamRefreshMerge` 4, `iptvnator:playlist-authority` 11 (string
count), `iptvnator:android-playback-result` 20 / `-availability` 14,
`iptvnator-server:unsent-writes:` 7, `iptvnator.m3uRowSource` 3, plus
feature-flag-style keys. Most storage keys are already neutral (`volume`,
`xtream-favorites`, `sidebar-width`, …) and need no change.

- **Migration:** central key registry + read-old-write-new: read new key,
  fall back to old key, write new key, (optionally) delete old after a
  release or two. Access-token/source-server keys are the sensitive ones —
  losing them unpairs a TV/server, so test pairing upgrade explicitly.
- **Effort:** S–M. **Risk:** Medium (silent settings/pairing loss if a key
  is missed; mitigate with the registry + a grep-based completeness test).

### 4. Environment variables `IPTVNATOR_*` — 1,786 occurrences, 431 files, 143 distinct names

Largest: `IPTVNATOR_ACCESS_TOKEN` 109, `IPTVNATOR_STORAGE` 79,
`IPTVNATOR_EPG` 78, `IPTVNATOR_E2E_DATA_DIR` 76, `IPTVNATOR_PERF_CAPTURE`
66, `IPTVNATOR_DATA_DIR` 58, `IPTVNATOR_SOURCE_PROFILE` 54,
`IPTVNATOR_ENABLE_EMBEDDED_MPV_FRAME_COPY` 54, … long tail of perf/trace/
feature flags. Note some are not env vars but injected globals sharing the
prefix (`__IPTVNATOR_CONFIG__` 54, `__IPTVNATOR_LEGACY_FETCH__` 13,
`__IPTVNATOR_RELEASED_VERSION__` 4) and constants like
`IPTVNATOR_DATA_DIR_ENV`. User-facing ones that matter: `IPTVNATOR_DATA_DIR`,
`IPTVNATOR_ACCESS_TOKEN`, hosted-mode and proxy/allow-private-network flags;
the rest are dev/CI/perf.

- **Migration:** accept both — read `VIVANTIANOVA_*` first, fall back to
  `IPTVNATOR_*`, warn once on legacy use. Update docs, Docker/compose,
  CI (`.github/workflows` — separate approval), and scripts. Keep the
  fallback indefinitely; scripts in the wild will use the old names for
  years.
- **Effort:** M (143 names; a single env-resolution helper makes it S for
  code, docs/CI sweep is the rest). **Risk:** Low–Medium (breaking a
  self-hoster's compose file is the failure mode; dual-accept prevents it).

### 5. Protocol headers `X-IPTVnator-*` — 242 occurrences

`X-IPTVnator-Instance-Id` 74 (+66 lowercase), `X-IPTVnator-Device-Key` 35
(+27), `X-IPTVnator-Device-Status` 6 (+3), `X-IPTVnator-JSON-Heartbeat` 6
(+2), `x-iptvnator-performance-token` 17, `X-Iptvnator-Reply` 5 (+1).
These are the hosted-server / TV-pairing / source-sync wire protocol:
desktop backend, web client, TV app and Android TV shell must interoperate
across versions (a new TV may pair with an older desktop server and vice
versa).

- **Migration:** dual-send transition — send both `X-VivantiaNova-*` and
  `X-IPTVnator-*`, accept either on receipt; drop the old header only after
  a full release cycle where both sides shipped dual support, and keep
  *accepting* old headers indefinitely. Same treatment for the
  `iptvnator://` deep-link scheme (52 occurrences: `iptvnator://oauth/callback`
  41, `iptvnator://approve-tv` 6, `iptvnator://pair` 4) — register
  `vivantianova://` additionally, keep handling the old scheme; OAuth
  redirect URIs registered with providers must be updated in their consoles
  before the old scheme is dropped.
- **Effort:** M. **Risk:** Medium–High if rushed (pairing/sync breakage
  across mixed versions); Low with dual-send/dual-accept.

### 6. File / directory names — 120 tracked paths containing `iptvnator`

Breakdown: `tv-shell/android/.../org/tvshell/iptvnator/**` Java packages
(the bulk — see §7), `.agents/skills/iptvnator-*` (5 skills + `.claude`
symlinks), website blog/compare pages and images
(`iptvnator-vs-kodi.astro`, `beware-unofficial-iptvnator-websites.*`,
mascot PNGs), `docs/architecture/iptvnator-ui-guidelines.md`, a stray
`apps/web/src/assets/images/iptvnator-1-mascot.png`.

- **Migration:** skills/docs/assets: plain `git mv` + reference sweep
  (update `.claude` symlinks, run `skills:validate`). Website compare/blog
  URLs: renaming changes public URLs — add redirects or leave; SEO/history
  value may outweigh brand purity. Mascot images: remove/replace as part of
  website rebrand, not a rename.
- **Effort:** S (excluding Java packages). **Risk:** Low.

### 7. Service / package identity strings

- Java packages `org.tvshell.iptvnator{,.ui,.backend,.server}`: ~260
  occurrences across `tv-shell/` (134 files). **Do not rename casually:**
  Android package identity interacts with the already-chosen applicationId
  (`com.vivantianova.tv`); internal Java package ≠ applicationId, so a
  rename is possible but touches every Java file, manifest class names,
  ProGuard rules and tests for zero user benefit.
- Legacy IDs still present as strings: `com.iptvnator.tv.prototype` 20,
  `com.iptvnator.tv.nightly` 13, `com.iptvnator.tv.synthetic` 4,
  `com.fourgray.iptvnator` 6 — check each: migration/upgrade detection code
  may *need* the old IDs to find old installs' data; test fixtures can go.
- Native helper binary `iptvnator_mpv_helper` (+`.exe`): 110 occurrences,
  40 files — renaming means rebuilding/repackaging the embedded-MPV helper
  on every platform and updating frame-copy protocol code and CI staging.
- User-Agent strings: `iptvnator/0.22.0` (update check, test), 
  `iptvnator-website-build` (website build scripts). Note some Xtream
  panels whitelist specific UAs — check `XTREAM_CLIENT_USER_AGENT` behaviour
  before changing any UA sent to providers.
- DOM/custom events `iptvnator-profile-switched` 139,
  `iptvnator-favorites-changed` 44, `iptvnator-history-changed` 28,
  `iptvnator-activity-changed` 5 (541 `iptvnator-*` string occurrences
  total): internal only, rename with codemod alongside aliases; check for
  stringly-typed listeners in TV shell / remote-control web first.
- Backup file prefix `iptvnator-playlist-backup` (19): user-visible in
  exported filenames. New exports can use `vivantia-nova-playlist-backup`;
  **import must keep accepting the old prefix/format forever.**
- Window globals `window.iptvnatorAndroidPlaybackEnabled` etc. (22):
  JS↔Android-shell bridge contract; rename only in lockstep with tv-shell,
  dual-define during transition.
- Root package is already `vivantia-nova` (v0.26.0); one stray
  `iptvnator-cloudflare-cli` package name remains.

- **Effort:** S–L depending on item (events/backup-prefix S; Java packages
  and mpv helper L). **Risk:** Low for events/UA-build strings; Medium for
  bridge globals and backup import; High churn/low value for Java packages.

## Recommended order

1. **Env vars dual-accept + docs** (user-facing, prevents self-host breakage;
   S–M, low risk). Include `__IPTVNATOR_*` globals dual-define.
2. **Nx aliases codemod** (`@iptvnator/*` → `@vivantianova/*`, old aliases
   kept one cycle) + DOM events + skills/docs file renames, in one quiet
   window. Biggest count reduction, zero user-data risk.
3. **Headers + deep-link scheme dual-send/dual-accept**; ship, wait a full
   release cycle, then stop sending old (keep accepting).
4. **localStorage keys** via registry + read-old-write-new, with pairing
   upgrade tests.
5. **Backup export prefix** (import keeps old), website assets/URLs with
   redirects.
6. **Defer / maybe never:** SQLite filename, IndexedDB names, Java packages,
   `iptvnator_mpv_helper` binary. Invisible to users, highest data-loss or
   churn risk. If ever done, only with copy-verify-fallback migrations and
   historical-fixture E2E, per §2.
7. **Never rename:** CHANGELOG/release history, upstream attribution and
   `TRADEMARK.md`, legacy-ID detection needed to migrate old installs,
   old backup import, old header/scheme acceptance.

Each step is its own PR with its own validation; steps 3–4 additionally
need mixed-version / skipped-release upgrade tests before merge.
