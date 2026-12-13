# WebCue Project Overview

WebCue is a static, browser-based show-control application for theatre, live events, and presentations. The desktop app is built with HTML, CSS, and JavaScript; it does not require a build step or a backend for local cue playback.

## Application areas

- `index.html`, `css/webcue.css`, and `js/webcue.js` provide the desktop app.
- `mobile.html`, `css/mobile.css`, and `js/mobile.js` provide a pared-down phone and tablet interface.
- `docs/index.html` contains the user guide.
- `service-worker.js` caches app assets for the installable PWA.

## Desktop interface

The header displays large elapsed and remaining clocks alongside the GO and transport controls.

The desktop header contains the show name and file tools, a large GO control, the selected cue name and notes, and a grid of preview and transport controls. Below it, the cue list and editor sit side by side. The divider between them can be dragged to change the editor width. A status bar shows playback and loading state.

The interface supports dark green, blue, amber, and purple accent themes, plus a compact layout. At narrow widths, the cue list and editor stack vertically.

## Cue types

- **Audio:** Plays a selected audio file.
- **Video:** Plays a selected video file across the browser window.
- **Wait:** Holds playback for its configured duration.
- **Command:** Sends an HTTP GET request to a configured URL.
- **QLC+:** Sends DMX data to a configured QLC+ HTTP server.
- **Group:** Fires supported child media and output cues together.

Cues also support names, notes, colors, volume, loop settings, cue numbering, and a go-to cue number. The editor includes a fade-in field, but fade-in is not currently applied during playback. Fade-out is used by the FADE and crossfade controls.

Audio and video cues can contain timed text markers. A separate output window can show video with marker text overlaid or switch to a text-only prompter. Show mode disables show editing and cue reordering while leaving cue selection and playback controls available.

## Playback and cue management

- GO fires the selected cue and advances the selection. Space does the same when its shortcut is enabled in Settings.
- Enter fires the selected cue without advancing the selection.
- Preview plays a selected audio or video cue without advancing the show.
- STOP stops media playback. FADE fades the running audio cue. PANIC stops playback and sends a QLC+ blackout when configured.
- Auto-advance can continue after supported media, wait, QLC+, or group cues complete.
- Previous audio continues under later cues unless the new cue has crossfade enabled.
- Cues can be added, duplicated, deleted, reordered, filtered, imported from media files, and moved by cue number. Undo and redo are available.
- The desktop app can save a show to a JSON file and reopen it. Browser auto-save stores cue details but leaves out media data; exported show files include their media.
- LOAD prepares available audio and video cues for playback and displays progress while it works.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space | Fire the selected cue and advance the selection, when enabled in Settings |
| Enter | Fire the selected cue |
| Ctrl+Space | Preview the selected media cue |
| Esc | Stop playback |
| Shift+Esc | Panic |
| F | Fade out the running audio cue |
| Up / Down | Select a cue |
| Delete | Delete the selected cue after confirmation |
| Ctrl+Z / Ctrl+Y | Undo / redo |

## Integrations

- **QLC+:** Sends a 513-byte DMX payload to the configured QLC+ `/dmx` endpoint. Settings also provide a connection test and blackout action.
- **MIDI input:** Uses Web MIDI note-on messages for GO and STOP (default notes 36 and 44), plus learnable mappings for previous/next cue selection, fade, and panic.
- **WebSocket control:** Connects to a WebSocket server at `ws://localhost:<port>`. The server is external to this app. Supported actions are `go`, `stop`, `panic`, `fade`, and `fire` with a zero-based cue index.
- **JSON over HTTP:** Posts the cue number, name, and type to the configured host and port when an ordinary cue is fired. This is not OSC protocol output.

## Mobile interface

The mobile app provides a cue list, a simple editor, audio and wait cue playback, file selection, volume control, and GO, STOP, and panic buttons. It does not include the desktop app's video playback, media preloading, group and command cues, lighting or remote integrations, or full cue-management tools.

## Browser storage and offline use

The desktop app stores show details and preferences in browser storage. Its auto-save omits media payloads, so users need to select those files again after reopening a locally saved show. An exported JSON show includes media and may be large.

When a show has not been downloaded, leaving the editor through its navigation controls prompts the user to download a JSON copy, continue without downloading, or stay. Browsers may also show their standard leave-page confirmation when the user closes or reloads the tab.

The service worker caches the app files for offline access after the app has been visited. External services such as QLC+, MIDI hardware, command URLs, and configured HTTP or WebSocket endpoints still need to be reachable.
