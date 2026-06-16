import { useCallback, useEffect, useMemo, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { Stage } from "./components/Stage";
import { defaultSettings } from "./defaults";
import { useMediaDevices } from "./hooks/useMediaDevices";
import { useRecorder } from "./hooks/useRecorder";
import { useStudioMedia } from "./hooks/useStudioMedia";
import type { StudioSettings } from "./types";

function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60)
    .toString()
    .padStart(2, "0");
  const s = (total % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function App() {
  const [settings, setSettings] = useState<StudioSettings>(defaultSettings);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [selectedCamera, setSelectedCamera] = useState("");
  const [selectedMic, setSelectedMic] = useState("");

  const { devices, refresh } = useMediaDevices();
  const media = useStudioMedia(refresh);
  const recorder = useRecorder(canvas, media.getAudioStreams);

  // Start/stop the camera as the toggle or device selection changes.
  useEffect(() => {
    if (settings.camera.enabled) {
      media.startCamera(selectedCamera || null);
    } else {
      media.stopCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.camera.enabled, selectedCamera]);

  // Start/stop the mic as the toggle or device selection changes.
  useEffect(() => {
    if (settings.audio.micEnabled) {
      media.startMic(selectedMic || null);
    } else {
      media.stopMic();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.audio.micEnabled, selectedMic]);

  // Default the device selectors once labels become available.
  useEffect(() => {
    if (!selectedCamera && devices.cameras[0]) {
      setSelectedCamera(devices.cameras[0].deviceId);
    }
    if (!selectedMic && devices.microphones[0]) {
      setSelectedMic(devices.microphones[0].deviceId);
    }
  }, [devices, selectedCamera, selectedMic]);

  const onPickScreen = useCallback(() => {
    media.startScreen(settings.audio.systemAudioEnabled);
  }, [media, settings.audio.systemAudioEnabled]);

  const downloadName = useMemo(
    () => `screen-studio-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.webm`,
    [recorder.recording],
  );

  const canRecord =
    (settings.screen.enabled && media.screenActive) ||
    (settings.camera.enabled && media.cameraActive);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="dot" />
          Screen Studio
        </div>
        <div className="topbar-actions">
          {recorder.isRecording ? (
            <>
              <span className="rec-indicator">
                <span className="rec-dot" />
                {formatTime(recorder.elapsedMs)}
              </span>
              <button className="btn record stop" onClick={recorder.stop}>
                Stop recording
              </button>
            </>
          ) : (
            <button
              className="btn record"
              onClick={recorder.start}
              disabled={!canRecord}
              title={canRecord ? "" : "Enable a screen or camera source first"}
            >
              ● Record
            </button>
          )}
        </div>
      </header>

      <div className="main">
        <Sidebar
          settings={settings}
          setSettings={setSettings}
          devices={devices}
          selectedCamera={selectedCamera}
          selectedMic={selectedMic}
          onSelectCamera={setSelectedCamera}
          onSelectMic={setSelectedMic}
          screenActive={media.screenActive}
          onPickScreen={onPickScreen}
          onStopScreen={media.stopScreen}
        />

        <div className="stage-wrap">
          {media.error && <div className="error-banner">{media.error}</div>}
          <Stage
            screenVideo={media.screenVideo}
            cameraVideo={media.cameraVideo}
            screenActive={media.screenActive}
            cameraActive={media.cameraActive}
            settings={settings}
            onCanvasReady={setCanvas}
          />
          {!canRecord && (
            <div className="stage-hint">
              Choose a screen / window or enable your camera to begin.
            </div>
          )}
        </div>
      </div>

      {recorder.recording && (
        <div className="result-bar">
          <video
            className="result-preview"
            src={recorder.recording.url}
            controls
          />
          <div className="result-meta">
            <strong>Recording ready</strong>
            <span>{formatTime(recorder.recording.durationMs)}</span>
          </div>
          <div className="result-actions">
            <a className="btn" href={recorder.recording.url} download={downloadName}>
              Download
            </a>
            <button className="btn ghost" onClick={recorder.clearRecording}>
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
