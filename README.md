# Screen Studio

A browser-based screen recorder in the spirit of Loom. Capture a window or your
whole screen **and** your webcam at the same time, mix in your microphone and
system audio, style the screen/camera layers, and export a single composited
video file — all client-side, no server, no upload.

## Features

- **Screen / window capture** via `getDisplayMedia` — pick a tab, a window, or a
  full screen from the browser's native source picker.
- **Webcam overlay** composited live over the screen (the classic Loom layout).
- **Audio**: select your microphone, capture system/tab audio, toggle either on
  or off. All sources are mixed into one audio track.
- **Input selection & enable/disable**: choose camera and mic devices and turn
  the screen, camera, mic, and system audio on/off independently.
- **Per-layer styling** for both screen and camera:
  - corner radius / rounding
  - padding
  - background color **and** background image (shown in the padding area)
  - drop shadow
  - camera can be rendered as a circle and/or mirrored
- **Layouts**: screen full-frame with camera PiP, camera full-frame with screen
  PiP, screen only, or camera only. PiP size and corner are adjustable.
- **Camera background image** and a global **stage background** (color or image).
- **Single-file output**: the screen, styled camera, and mixed audio are baked
  onto a `<canvas>` and recorded with `MediaRecorder` to a `.webm` you can
  preview and download.

## How it works

A `requestAnimationFrame` loop draws every source onto an offscreen 1920×1080
canvas (`src/compositor.ts`): stage background → main layer → picture-in-picture
overlay, each with its own rounded clip, padding background, and shadow. The
canvas is captured with `canvas.captureStream()`, the mic and system-audio
streams are mixed through a `Web Audio` `MediaStreamAudioDestinationNode`, and
the combined stream is fed to `MediaRecorder` (`src/hooks/useRecorder.ts`).

## Running

```bash
npm install
npm run dev
```

Open the printed `http://localhost:5173`. Screen and camera capture require a
secure context — `localhost` qualifies, so no extra setup is needed for local
development. To deploy, build and serve `dist/` over HTTPS:

```bash
npm run build
npm run preview
```

## Browser support

Best in Chromium-based browsers (Chrome/Edge), which support `getDisplayMedia`
with system/tab audio and VP9 recording. Firefox works but cannot capture system
audio. Safari support for display capture and `MediaRecorder` webm is limited.

## Project structure

```
src/
  compositor.ts          canvas drawing engine (layers, rounding, padding, bg)
  defaults.ts            frame size + default studio settings
  types.ts               shared settings/types
  hooks/
    useMediaDevices.ts   enumerate cameras & microphones
    useStudioMedia.ts    screen/camera/mic stream lifecycle
    useRecorder.ts       canvas + mixed-audio -> MediaRecorder -> webm
  components/
    Stage.tsx            canvas + render loop
    Sidebar.tsx          all controls
    controls.tsx         reusable toggle/slider/color/image/segmented inputs
  App.tsx                wiring + record/download UI
```
