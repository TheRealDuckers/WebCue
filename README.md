# WebCue

<p align="center">
  <img src="icon-192.svg" alt="WebCue music-note logo" width="92">
  <br>
  <strong>Simple, browser-based show control for live events.</strong>
  <br>
  Build a cue list, prepare your media, and run the show from a clear, focused interface.
</p>

<p align="center">
  <a href="https://webcue.duckers.dev/">Open WebCue</a> ·
  <a href="https://webcue.duckers.dev/docs/">Read the user guide</a> ·
  <a href="https://github.com/TheRealDuckers/WebCue">Browse the source</a>
</p>

![Animated capture of the WebCue app as a selected cue starts playing](assets/webcue-tour.gif)

*This animation is captured from WebCue itself: pressing GO changes the header from the selected cue to the playing and next cues.*

<details>
  <summary>View a still screenshot of the app</summary>
  <p align="center">
    <img src="assets/webcue-app-screenshot.png" alt="WebCue showing a running cue, the next cue, the cue list, and cue editor">
  </p>
</details>

## Get started

1. Open [WebCue](https://webcue.duckers.dev/) and choose **New Show**, or open a saved show file.
2. Select **+** to add a cue. Give it a name, choose its type, and fill in the cue details.
3. To add media, choose files for audio or video cues, or drop multiple files into the cue list to create a cue for each one.
4. Before the performance, select **LOAD** and wait for media preparation to finish.
5. Select a cue and press **GO** or **Space** to run it. GO advances the selection to the next cue.

The editor saves cue details in your browser as you work. Use **Save** to download a JSON show file as a portable backup. WebCue also offers a download before you leave the editor with changes that have not been exported.

## What you can do

### Build and edit a show

- Create audio, video, wait, command, QLC+, and group cues.
- Add notes, colors, cue numbers, volume, looping, fade times, and go-to targets.
- Reorder, search, duplicate, and remove cues. Undo and redo edits.
- Import several media files at once and prepare them before playback.

### Run the show

- Use GO, preview, stop, fade, and panic controls.
- See the playing cue highlighted separately from the next or selected cue.
- Choose optional auto-advance, auto-save, themes, and compact layout.
- Install WebCue as a progressive web app and open its cached app files offline.

### Connect show equipment

- **QLC+:** Send lighting values to a QLC+ HTTP server and trigger a blackout with the configured stop shortcut.
- **MIDI:** On browsers with Web MIDI support, map MIDI notes to GO and STOP. The default notes are 36 and 44.
- **WebSocket:** Connect WebCue to a WebSocket server running on the same computer. The server is external to WebCue. Supported actions include `go`, `stop`, `panic`, `fade`, and `fire`; `fire` takes a zero-based cue index.
- **JSON over HTTP:** POST cue number, name, and type to a configured host and port when a cue fires. This is a simple HTTP integration, not OSC.
- **Command cues:** Send an HTTP GET request to the URL set on the cue.

## Desktop and mobile

The desktop editor has the full cue list, show editing, media preparation, video playback, and external integrations.

The [mobile interface](https://webcue.duckers.dev/mobile.html) is designed as a simpler playback surface for phones and tablets. It supports basic audio and wait cues with GO, STOP, and panic controls. Use the desktop editor to build shows and configure advanced cue types.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Space | Fire the selected cue and move selection to the next cue. This can be disabled in Settings. |
| Enter | Fire the selected cue without moving selection. |
| Ctrl+Space | Preview the selected audio or video cue. |
| Esc | Stop playback. |
| Shift+Esc | Stop playback and send a QLC+ blackout when QLC+ is configured. |
| F | Fade out the running audio cue. |
| Up / Down | Select the previous or next cue. |
| Delete | Delete the selected cue after confirmation. |
| Ctrl+Z / Ctrl+Y | Undo / redo. |

## Open a show directly

Add a query to the desktop app URL to start at a common task:

- `?start` opens a new, blank show.
- `?loadshow` opens a prompt with a button to choose a saved JSON show.

For example, open [webcue.duckers.dev/?start](https://webcue.duckers.dev/?start) or [webcue.duckers.dev/?loadshow](https://webcue.duckers.dev/?loadshow). Browsers require a click before opening the file picker, so `?loadshow` displays the prompt first. Starting a blank show replaces the cue list saved in that browser; export a JSON copy first if you need to keep it.

## Saving and media

Exported JSON show files include their media and can become large. Browser auto-save keeps cue details but does not keep media data. If you reopen a show from browser storage, select its media files again before loading it.

## Run locally

WebCue is a static site with no build step. From the project directory, start a local web server:

```text
python -m http.server 8000
```

Then open `http://localhost:8000`. Serving the files from a local web server is recommended for browser features such as service workers and MIDI access.

## License

This repository does not include a license file. Contact the maintainers before reusing or redistributing the project.
