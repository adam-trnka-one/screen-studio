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
- **Virtual camera background**: real-time person segmentation (MediaPipe Selfie
  Segmenter) removes your real background and replaces it with an image, a solid
  color, or a blur of the real scene — like Zoom/Loom backgrounds.
- **Layouts**: screen full-frame with camera PiP, camera full-frame with screen
  PiP, screen only, or camera only. PiP size and corner are adjustable, the
  camera bubble can be **dragged anywhere** in the preview (or snapped to a
  corner), and **resized** via its slider or by scrolling over it.
- **Screen display mode**: "Fit (show all)" letterboxes the shared screen so
  nothing is cropped (default — fixes top/bottom cut-off on non-16:9 screens),
  or "Fill (crop)" zooms it to fill the frame.
- **Click highlights**: optionally draw a ripple at each mouse click on the
  recording, with adjustable color and size. (Browser limitation: clicks are
  only observable while the cursor is over this app, and positions align best
  with a whole-screen capture — see Browser support.)
- **Stage background** (color or image) behind everything.
- **Single-file output**: the screen, styled camera, and mixed audio are baked
  onto a `<canvas>` and recorded with `MediaRecorder` to a `.webm` you can
  preview and download.
- **MP4 export**: convert the recording to H.264/AAC `.mp4` in the browser via
  ffmpeg.wasm (no upload), in addition to the native WebM download.
- **Dashboard & session library**: a landing dashboard to start a new session and
  browse past recordings. Finished recordings are saved to **IndexedDB** (blobs
  stay on-device) with a thumbnail, date, duration, and size — play, rename,
  download, or delete them. Survives page reloads.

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

The virtual background model (MediaPipe WASM + `.tflite`) and the MP4 transcoder
(ffmpeg.wasm core) are fetched from public CDNs at runtime the first time you use
each feature, so those two need network access. If the segmentation model can't
load, the app falls back to showing the raw camera. The single-threaded ffmpeg
core is used so MP4 export works without special COOP/COEP headers.

## Project structure

```
src/
  compositor.ts          canvas drawing engine (layers, rounding, padding, bg)
  segmentation.ts        MediaPipe selfie segmenter -> virtual background canvas
  mp4.ts                 ffmpeg.wasm webm -> mp4 transcode (lazy loaded)
  db.ts                  IndexedDB store for saved sessions (meta + blobs)
  format.ts              duration / size / date formatting helpers
  defaults.ts            frame size + default studio settings
  types.ts               shared settings/types
  hooks/
    useMediaDevices.ts   enumerate cameras & microphones
    useStudioMedia.ts    screen/camera/mic stream lifecycle
    useCameraProcessor.ts runs segmentation -> processed camera frame
    useRecorder.ts       canvas + mixed-audio -> MediaRecorder -> webm
    useSessions.ts       load/save/rename/delete persisted sessions
    useClickTracker.ts   records clicks for the highlight overlay
  components/
    Dashboard.tsx        landing page: start a session + past-session library
    Studio.tsx           the recording studio (capture, style, record)
    Stage.tsx            canvas + render loop + camera drag/resize
    Sidebar.tsx          all controls
    controls.tsx         reusable toggle/slider/color/image/segmented inputs
  App.tsx                router between Dashboard and Studio
```
