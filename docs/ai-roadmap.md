# AI roadmap: on-device first, cloud only by opt-in

Vivantia Nova is a player for sources the viewer brings. That makes the
privacy bar higher than a normal streaming app: playlist URLs and portal
credentials are effectively passwords, and viewing history reveals a lot
about a person. Every AI feature therefore starts on-device, and anything
cloud is **opt-in, off by default, and never receives source credentials
or stream URLs**.

## Shipped (on-device, no keys, no network from our code)

### Voice commands (web/PWA/Electron renderer)

- Mic button in the shell search field
  (`libs/workspace/shell/feature/src/lib/voice-commands/`).
- Uses the Web Speech API (`SpeechRecognition` /
  `webkitSpeechRecognition`) with feature detection: unsupported runtimes
  (Firefox, insecure origins, some Electron builds) show a disabled
  button with an explanatory label instead of failing silently.
- Recognition language follows the app language (Arabic → `ar-SA`,
  Moroccan Arabic → `ar-MA`, plus the other shipped languages; unknown →
  `en-US`).
- Pure parser (`voice-command.parser.ts`), English + Arabic:
  - `open / go to / show favorites | live tv | movies | series | settings | home`
    and Arabic equivalents (`افتح المفضلة`, `اذهب إلى القنوات`, …), plus the
    bare destination.
  - `search for / find <title>` (`ابحث عن …`).
  - `play / watch <name>` (`شغّل …`) — resolved as a **search** for the
    name. There is no provider-agnostic direct-play API for an arbitrary
    spoken title, and guessing a stream to autoplay is worse than
    showing the matches one tap away. Revisit if a safe
    "best match → open detail" path exists per provider.
  - Anything else is treated as dictated search text.
- Search/play reuse the header search exactly as if typed; where that
  field means something else (settings) or cannot run, the source's
  advanced search, then global search (Electron), then Sources.
- **Honesty note:** "on-device" describes our code. The recognition
  itself is performed by the browser engine, and on some platforms
  (Chrome) the engine sends audio to the vendor's speech service. The
  mic only starts on an explicit tap and listens for one utterance.
  Fully local recognition is the Whisper path below.

### "For You" recommendations (on-device)

- `libs/workspace/dashboard/data-access/src/lib/on-device-recommendations.ts`
- Ranks catalog titles the dashboard already loaded (currently the
  Xtream recently-added pool) by affinity with favorites (weight 3) and
  watch history (recency-decayed): same provider category within the
  same source/type (the on-device stand-in for genre), shared
  significant title words, and content-type affinity. A group or
  title-word signal is required; favorited/watched titles are excluded
  and cross-source duplicates collapse.
- Shown on the dashboard as **"For You (on-device)"** only when the
  TMDB "Because you watched" rail has nothing (no TMDB opt-in, PWA,
  offline), under the same dashboard-rail toggle. No fetch, no key,
  nothing leaves the device.
- Limits today: the candidate pool is recently-added Xtream titles, so
  M3U/Stalker-only libraries and older catalog titles are not covered;
  category affinity is only as good as provider categories. Widening
  the pool (local catalog index where available) is v2 work below.

## Cloud AI (future, opt-in)

All of these need a backend proxy (below) and a Settings toggle that is
**off by default**, per feature, with a plain-language explanation of
exactly what is sent.

| Feature | What would be sent | Never sent |
| --- | --- | --- |
| Live subtitles + translation | Audio segments of the playing stream (or subtitle track text) | Source URL, credentials, playlist |
| Natural-language search ("90s action movies with …") | The query text; optionally titles/genres of local catalog entries to rank | Credentials, stream URLs, full playlist |
| Title/episode summaries | Title, year, type (and TMDB id when known) | Viewing history unless the user enables personalization |
| Recommendations v2 | Only with separate consent: favorited/watched titles + genres | Source names/URLs, credentials, timestamps by default |

### Architecture

- **Backend proxy, never direct-from-client keys.** The app calls our
  proxy; the proxy holds provider keys, enforces per-user rate limits
  and spend caps, strips identifiers, and logs nothing but aggregate
  usage. No API key ships in the client, and a user's own key (the TMDB
  model) remains an alternative for self-hosters.
- **Data minimization at the boundary:** requests are built from an
  allow-list of fields (title/year/type/query/audio segment). Playlist
  objects are never serialized into an AI request; add a test that
  fails if a request payload contains a URL or credential-shaped field.
- **Opt-in UX:** Settings → AI, one toggle per feature, default off,
  each stating what leaves the device and to whom. Turning a toggle off
  deletes any locally cached AI results for that feature.
- **Privacy policy:** publish before the first cloud feature ships:
  processors used, retention (zero-retention endpoints where offered),
  no training on user data, how to revoke consent, and the on-device
  default. App-store privacy labels (Apple/Google) updated in the same
  release.
- **Graceful degradation:** offline, quota exhausted, or proxy down →
  the on-device features keep working and cloud UI hides or explains,
  never blocks playback.

### Keys / accounts needed from the maintainer

Nothing is needed for the shipped on-device features. For cloud phases,
in likely order:

1. **TMDB API key** (already supported as the viewer's own key) — richer
   metadata for recommendations v2/summaries. Free developer account.
2. **Speech-to-text + translation:** an OpenAI account (Whisper /
   `gpt-4o-transcribe` + translation models) **or** alternatives to
   evaluate: Deepgram, AssemblyAI, Google Cloud Speech/Translation,
   Azure AI Speech. Needed for live subtitles where on-device Whisper
   is too slow (TVs, low-end phones).
3. **LLM for natural-language search + summaries:** OpenAI or Anthropic
   (or a hosted open model) account, with a hard monthly spend cap set
   in the provider dashboard before launch.
4. **Proxy hosting:** a small always-on service (the existing PWA
   backend host is a candidate) with secret storage and rate limiting.
5. Legal: privacy-policy page + processor DPAs where applicable.

Costs must be estimated per active user before enabling any default-on
experiment; the default stays off regardless.

## On-device options to evaluate

- **Whisper.cpp / whisper.cpp WASM + WebGPU** (e.g. via Transformers.js
  or a WASM build): fully local transcription for voice commands and
  subtitles. Trade-offs: model download size (tens to hundreds of MB),
  battery/thermals on TV boxes, Arabic dialect quality vs cloud.
  Start with voice commands (short utterances, small model) behind a
  Labs flag; subtitles need streaming partial results.
- **WebGPU small LLMs** for natural-language search parsing locally
  (query → structured filters), keeping the catalog on-device.
- **Embeddings on-device** (small sentence model) for recommendations
  v2: title/genre vectors computed locally, cosine similarity against
  favorites/history — no history leaves the device. This is the
  preferred v2 before any cloud personalization.

## TV voice plan

The web app's Web Speech API does not cover TV shells; each platform
has native speech:

- **Android TV / Google TV:** `SpeechRecognizer` /
  `RecognizerIntent` in the TV shell, plus Assistant/App Actions for
  "play …" deep links into search. The parser and target resolution
  are platform-agnostic TypeScript — reuse the intent shapes
  (`navigate` / `search` / `play`) and port the phrase tables.
- **Samsung Tizen:** voice via the TV's Bixby / `webapis` speech APIs
  where available; remote mic key events otherwise fall back to the
  on-screen keyboard. Capability-detect; never assume.
- **LG webOS:** Luna service speech recognition / AI voice intents
  where the model supports it, same capability detection.
- Common: D-pad-first confirmation for ambiguous "play" matches
  (show top matches, focus the first), Arabic + English phrase tables
  shared with web, and the same honesty rule — if the platform sends
  audio to a vendor cloud, say so in Settings.

## Order of work

1. ✅ Voice commands + on-device For You (this change).
2. Widen the on-device candidate pool (local catalog where available)
   and add genre labels when metadata exists locally.
3. Labs: Whisper.cpp voice commands (fully local) + embeddings-based
   recommendations v2.
4. Backend proxy + privacy policy, then one cloud feature behind an
   off-by-default toggle (natural-language search is the smallest
   surface), measure cost/quality, then subtitles/translation.
5. TV native voice per platform, reusing the intent model.
