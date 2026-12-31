# Apple TV (tvOS) plan — assessment

**Status: assessment only. No tvOS target exists today, and none was created
in this pass.** Current state (v0.26.0): working Web/PWA and LG webOS builds;
Samsung Tizen, Android TV, Android phone and iOS (Capacitor, bundle
`com.vivantianova.app`) code-ready pending certs/toolchains/accounts. Apple
TV is the one TV platform with no route started, because the two existing
routes don't reach it:

- **Capacitor has no tvOS target.** Capacitor supports iOS (iPhone/iPad),
  Android, and web/PWA. There is no `@capacitor/tvos`, and the iOS project in
  `apps/mobile/` cannot be retargeted to Apple TV — tvOS is a separate SDK,
  device family, and App Store listing.
- The TV web client (`apps/tv`, Vite-based, packaged for LG webOS
  `com.vivantianova.tv` and Samsung Tizen `VivantiaNV`) runs in TV browsers/
  web runtimes that tvOS does not provide to third-party apps as a
  first-class runtime (see option A for the WKWebView caveat).

## Options compared

### A. tvOS WKWebView shell reusing the `apps/tv` web client

A minimal Swift tvOS app whose main screen is a `WKWebView` loading the
bundled `apps/tv` build (local files, not a remote URL — remote-code shells
risk App Store Guideline 4.2/2.5.2 rejection), plus native bridges.

- **Reuse:** highest — same TV UI, catalog, EPG, favorites, profiles logic
  as LG/Samsung. Focus handling in `apps/tv` is already remote/D-pad
  oriented, but tvOS focus is **not** D-pad key events: the Siri Remote
  sends focus-engine movements (swipes/clicks on the touch surface), and
  WKWebView's focus behaviour for web content on tvOS is limited/quirky —
  expect a translation layer (native focusable chrome around the web view,
  or JS focus management driven by `UIPress`/gesture recognisers) and
  real-device iteration. This is the option's biggest unknown.
- **Playback:** web `<video>`/HLS.js inside WKWebView inherits WebKit codec
  limits (no MPEG-TS, HEVC/AC-3 gaps, HTTP-source ATS problems). The
  credible version of A bridges playback to **AVPlayer** natively: JS sends
  stream URL/headers to Swift, AVPlayer (HLS-native, hardware decode,
  proper tvOS transport UI via `AVPlayerViewController`) plays it. That
  bridge is also what iOS eventually wants, so work is shared.
- **App Store:** player-only positioning applies as on iOS (no bundled
  sources, reviewer test source, privacy labels). A pure web wrapper risks
  Guideline 4.2 (minimum functionality); native AVPlayer, native settings/
  pairing screens, Top Shelf extension, and Siri Remote handling are the
  mitigations. WKWebView on tvOS is allowed but historically second-class;
  validate early with a spike before committing.
- **Effort:** M (shell S, focus + AVPlayer bridge + pairing/storage bridges
  the rest). Storage: `apps/tv` uses IndexedDB/localStorage — WKWebView
  website-data persistence on tvOS must be verified (tvOS has no persistent
  local storage guarantee comparable to iOS; apps get limited, purgeable
  storage — design for re-pairing/re-import, or bridge persistence to
  native `UserDefaults`/files via JS bridge).

### B. Native SwiftUI tvOS app

Full native app: SwiftUI + tvOS focus engine (`.focusable`, focus sections),
AVPlayer/`AVPlayerViewController`, native networking for M3U/Xtream/Stalker
parsers, EPG, favorites/history in SwiftData/Core Data or files.

- **Reuse:** lowest — design language and product logic port, code does
  not. M3U/Xtream/Stalker parsing, EPG handling, catch-up, profiles,
  voice (Siri/`SFSpeechRecognizer`), For You ranking all reimplemented in
  Swift, then maintained in parallel with the web codebase forever.
- **Quality:** best possible — native focus, Top Shelf, Siri/HomeKit
  integration, picture-in-picture, proper HDR/frame-rate matching via
  AVPlayer, smallest review risk.
- **Effort:** L–XL (a second full client; realistically months, plus
  permanent double maintenance). Justifiable only if Apple TV becomes a
  primary platform with sustained demand.

### C. React Native tvOS (react-native-tvos fork)

Community fork of React Native targeting tvOS/Android TV, sharing a JS/TS
codebase across both.

- **Reuse:** low–medium in practice. The existing clients are Angular
  (`apps/web`) and Vite/vanilla (`apps/tv`) — **no React code exists to
  reuse**, so this means writing a new React client *and* adopting a
  community fork whose tvOS support lags upstream React Native. It would
  only pay off if Android TV also moved to it, replacing the working
  tv-shell — churn with no user benefit today.
- **Playback/focus:** native focus engine via RN TV focus APIs, AVPlayer
  via community video libraries (another dependency to vet).
- **Effort:** L. **Not recommended** for this codebase.

## Recommendation

**Option A, staged, with a kill-switch spike first** — it is the only route
that reuses the shipped TV client, and its native pieces (AVPlayer bridge,
pairing, storage bridge) also de-risk the iOS app. Sequence it **after**
iOS ships (same Apple Developer account, same review learnings, shared
AVPlayer work), not in parallel.

1. **Spike (time-boxed, throwaway):** bare tvOS app + WKWebView loading the
   `apps/tv` build on a real Apple TV. Answer three questions: (1) Is
   Siri Remote focus usable end-to-end (browse → detail → play → back)?
   (2) Does website data (IndexedDB/localStorage) survive relaunch and
   OS storage pressure? (3) Does HLS playback in-web-view work at all, and
   how bad are codec gaps vs the AVPlayer bridge? If (1) is a hard no,
   stop and re-evaluate B with eyes open.
2. **Shell + bridges:** AVPlayer playback bridge, native pairing/settings
   entry, storage bridge if spike says web storage is unreliable, Top
   Shelf extension, app icon/layered image assets.
3. **Store readiness:** TestFlight (tvOS), reviewer synthetic source,
   privacy labels (no data collected by default — same answers as iOS, see
   `docs/store-listings.md`), age rating, screenshots.

## Skeleton project structure (illustrative — not compilable code)

Proposed location `apps/tvos/` (sibling of `apps/mobile/`, standalone Xcode
project, web assets copied in by a sync script like Capacitor's — never
hand-edited):

```
apps/tvos/
  README.md                  # build/sign/runbook, spike findings
  sync-web.sh                # copies apps/tv dist -> VivantiaNovaTV/WebAssets (gitignored)
  VivantiaNovaTV.xcodeproj/
  VivantiaNovaTV/
    VivantiaNovaTVApp.swift  # @main App, scene setup
    ContentView.swift        # hosts WebView + native chrome
    WebView/
      TVWebView.swift        # WKWebView wrapper (UIViewRepresentable)
      FocusBridge.swift      # Siri Remote / UIPress -> JS focus events
      JSBridge.swift         # WKScriptMessageHandler routing
    Playback/
      PlayerBridge.swift     # JS play request -> AVPlayerViewController
      StreamRequest.swift    # URL + headers model from JS payload
    Storage/
      StorageBridge.swift    # persistence bridge if web storage unreliable
    Pairing/
      PairingView.swift      # native source-pairing entry (QR/code)
    Assets.xcassets/         # layered tvOS icon (400x240 layers), Top Shelf image
    Info.plist               # bundle id, ATS, background modes (audio)
    WebAssets/               # generated, gitignored (apps/tv build output)
  TopShelf/
    ContentProvider.swift    # Top Shelf extension (favorites/continue)
  VivantiaNovaTVTests/
    BridgeMessageTests.swift # JS<->Swift message contract tests
```

Bundle ID: propose `com.vivantianova.tv` for parity with LG/Android TV —
**confirm before first submission** (it cannot change afterwards; note it
is a separate App Store record from the iOS `com.vivantianova.app`).

## Milestones

| # | Milestone | Exit criteria |
|---|---|---|
| 0 | iOS app shipped (prerequisite) | App Store approval; AVPlayer-bridge design validated on iPhone/iPad |
| 1 | Spike on real Apple TV hardware | Focus/storage/playback questions answered in writing; go/no-go |
| 2 | Shell + AVPlayer bridge | Browse own source, play HLS via AVPlayer, remote transport controls |
| 3 | Pairing + persistence | Add M3U/Xtream/Stalker source on TV; data survives relaunch/update |
| 4 | Polish | Top Shelf, layered icon, voice search decision (Siri dictation vs in-app), EN/AR UI check, focus polish |
| 5 | TestFlight → App Store | Reviewer synthetic source, privacy labels, screenshots, submission |

## What needs a Mac / Apple account / hardware

- **Mac with current Xcode** — mandatory; tvOS builds, signing, and
  Simulator all require macOS. (Same Mac as iOS work.)
- **Apple Developer Program ($99/year)** — same membership as iOS; needed
  for TestFlight/App Store and signing. Free personal team only allows
  short-lived on-device installs.
- **Real Apple TV (4K) + Siri Remote** — Simulator cannot validate focus
  feel, playback codecs/HDR, or storage-purge behaviour. Budget for one
  current-generation unit; older HD model optional for compat testing.
- App Store Connect tvOS app record, layered icon/Top Shelf artwork,
  screenshots (1920×1080), privacy-policy + support URLs (shared with iOS —
  see `docs/legal/`).

Nothing here blocks the other platforms; Apple TV should not gate the
LG/Samsung/Android/iOS launches.
