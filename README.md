# WebCue

WebCue is a browser-based show-control app for theatre, live events, and presentations. It runs as a static web app, with a desktop cue editor and a simpler mobile interface.

## Open WebCue

- **Desktop app:** [webcue.duckers.dev](https://webcue.duckers.dev/)
- **Mobile app:** [webcue.duckers.dev/mobile.html](https://webcue.duckers.dev/mobile.html)
- **User guide:** [webcue.duckers.dev/docs](https://webcue.duckers.dev/docs/)
- **Source code:** [TheRealDuckers/WebCue](https://github.com/TheRealDuckers/WebCue)

## Quick start

1. Open the desktop app and choose **New Show**, or open an existing show file.
2. Select **+** to add a cue, then give it a name and choose its type.
3. For an audio or video cue, select a media file. You can also import or drop several media files into the cue list to make one cue per file.
4. Select **LOAD** before the show. A progress window appears while the app prepares its media.
5. Select a cue and press **GO** or **Space** to fire it. GO advances the selection so the next press fires the next cue.

Use **Save** to download a show file. The desktop app also saves cue details in the browser as you work.
If you leave the editor before downloading the current show, WebCue asks whether to download a JSON copy first. Browsers also show their own confirmation when you close or reload with a show that has not been downloaded.

## Quick links

Add a query to the desktop URL to open directly into a task:

- `?start` opens a fresh, blank show.
- `?loadshow` opens a prompt with a button to choose a saved JSON show.

For example: `https://webcue.duckers.dev/?start` or `https://webcue.duckers.dev/?loadshow`.
The browser requires a click before it can show a file picker, so `?loadshow` displays the prompt first. `?start` replaces the current browser-saved cue list with a blank show; export a JSON copy first if you need to keep it.

## Desktop features

- Audio, video, wait, command, QLC+, and group cues
- Cue notes, colors, volume, looping, cue numbering, and go-to targets
- Drag-and-drop cue reordering, media import, search, duplication, undo, and redo
- Preview, stop, fade, and panic controls
- Optional auto-advance, auto-save, themes, and compact layout
- QLC+ lighting output, MIDI input, WebSocket control, and JSON-over-HTTP output
- Installable PWA with cached app files for offline use

Media files are included in exported show files, which can become large. The desktop browser's automatic save keeps cue details but omits media data. After reopening a show from browser storage, select its media files again before loading them.

## Mobile interface

The mobile app is a pared-down cue list for a phone or tablet. It supports basic audio and wait cues, with GO, STOP, and panic controls. Use the desktop app for video playback, media preloading, group and command cues, lighting and remote integrations, and the full cue editor.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space | Fire the selected cue and move the selection to the next cue. This shortcut can be turned off in Settings. |
| Enter | Fire the selected cue without moving the selection. |
| Ctrl+Space | Preview the selected audio or video cue. |
| Esc | Stop playback. |
| Shift+Esc | Stop playback and send a QLC+ blackout when QLC+ is configured. |
| F | Fade out the running audio cue. |
| Up / Down | Select the previous or next cue. |
| Delete | Delete the selected cue after confirmation. |
| Ctrl+Z / Ctrl+Y | Undo / redo. |

## Connections

- **QLC+:** Enable its HTTP server, enter its URL in Settings, and create QLC+ cues with a universe, channel, and comma-separated DMX values.
- **MIDI:** On a browser that supports Web MIDI, configure note numbers for GO and STOP in Settings. The defaults are 36 and 44.
- **WebSocket:** Enable the option in Settings and run a WebSocket server on the same computer. WebCue connects to `ws://localhost:<port>`; it does not provide the server. Messages can use `go`, `stop`, `panic`, `fade`, or `fire` actions. The `fire` action takes a zero-based cue index.
- **JSON over HTTP:** Configure a host and port in Settings to POST the cue number, name, and type when a cue is fired. This is an HTTP integration, not the OSC protocol.
- **Command cue:** Sends an HTTP GET request to the URL entered for that cue.

## Run locally

The project has no build step. From the repository directory, run:

```text
python -m http.server 8000
```

Then open `http://localhost:8000`. A local web server is recommended for browser features such as service workers and MIDI access.

## License

There is no license file in this repository. Contact the maintainers before reusing or redistributing the project.
