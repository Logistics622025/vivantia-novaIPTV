# Vivantia Nova

<p align="center">
  <img src="./apps/web/src/assets/icons/favicon.256x256.png" width="96" height="96" alt="Vivantia Nova icon" />
</p>

**Cinema-grade live TV, everywhere.**

Vivantia Nova is a free, open-source IPTV player. Bring your own M3U/M3U8
playlists, Xtream Codes account or Stalker / Ministra portal to watch live TV,
browse movies and series, and pick up where you left off — in a deep-ink and
gold interface designed for the big screen and the small one.

> [!IMPORTANT]
> Vivantia Nova is a **player only**: it does not provide or sell
> subscriptions, channels, playlists or other media. You supply your own
> sources and are responsible for the rights to use them.

## Platforms

| Platform | Status |
| --- | --- |
| Web / self-hosted PWA | ✅ |
| Desktop — macOS, Windows, Linux (Electron) | ✅ |
| LG webOS TV (`Vivantia Nova TV`, `com.vivantianova.tv`) | ⚠️ Experimental client |
| Samsung Tizen TV (`Vivantia Nova TV`, package `VivantiaNV`) | ⚠️ Experimental, self-signed |
| Android TV / Fire TV shell (`com.vivantianova.tv`) | ⚠️ Experimental |
| Android & iOS phone apps | 🚧 Planned (Phase 3) |
| Apple TV | 🚧 Planned |

Desktop app ID: `com.vivantianova.app`.

## Features

- **Your sources together:** local or remote M3U/M3U8 playlists, Xtream Codes,
  and Stalker / Ministra portals.
- **Live TV:** channel groups, search and favorites, multi-channel programme
  guide (EPG/XMLTV), catch-up/archive where the source supports it.
- **Movies and series:** posters, seasons, watch history and resume positions;
  optional TMDB metadata with your own API key.
- **Playback:** built-in web players, external MPV/VLC/IINA, experimental
  Embedded MPV on desktop.
- **Household-ready:** profiles including a kids profile with parental lock,
  favorites, continue watching, downloads on desktop.
- **Make it yours:** Vivantia Nova gold-on-ink dark theme plus light theme,
  21 language options including RTL, keyboard shortcuts, command palette
  (`Ctrl/Cmd+K`), and a phone remote for the desktop player.

AI voice control, AI discovery and AI subtitles are on the roadmap; see the
project plan. They will ship behind explicit settings toggles — playlist
credentials are never sent to AI services.

## Getting started

- **Releases:** https://github.com/Logistics622025/vivantia-novaIPTV/releases
- **Self-hosted PWA:** `docker compose -f docker/docker-compose.yml up --build -d`,
  then open <http://localhost:4333>.
- **LG webOS:** see [apps/tv/README.md](apps/tv/README.md).
- **Samsung Tizen:** see [apps/tv/tizen/README.md](apps/tv/tizen/README.md)
  (you sign the package with your own Samsung certificate).
- **Android TV shell:** see [tv-shell/README.md](tv-shell/README.md).
- **Development:** Node from `.nvmrc`, pnpm from `package.json`
  (`pnpm install --frozen-lockfile`, then `pnpm run serve:frontend`).
  See [AGENTS.md](AGENTS.md) and `docs/`.

## Brand

The Vivantia Nova name, gold "V" logo and gold gradient
(`#FFDF92 → #EBBB66 → #D19841` on deep ink `#05070D`) are the identity of this
project. Design tokens live in
`apps/web/src/styles/_vivantia-nova-tokens.scss` (web/desktop) and
`apps/tv/src/tokens.css` (TV).

## License and attribution

Vivantia Nova is based on [IPTVnator](https://github.com/4gray/iptvnator), an
open-source IPTV player. The source code is [MIT licensed](LICENSE.md) and the
original copyright notice is retained as the license requires. The IPTVnator
name and logo are trademarks of their owner and are **not** used by this
project; Vivantia Nova is not affiliated with or endorsed by IPTVnator.
