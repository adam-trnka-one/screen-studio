import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sidebar } from "./Sidebar";
import { Stage } from "./Stage";
import { defaultSettings } from "../defaults";
import { formatDuration } from "../format";
import { useCameraProcessor } from "../hooks/useCameraProcessor";
import { useClickTracker } from "../hooks/useClickTracker";
import { useMediaDevices } from "../hooks/useMediaDevices";
import { useRecorder } from "../hooks/useRecorder";
import { useStudioMedia } from "../hooks/useStudioMedia";
import { convertWebmToMp4 } from "../mp4";
import type { NewSession } from "../db";
import type { StudioSettings } from "../types";

interface StudioProps {
  onExit: () => void;
  addSession: (input: NewSession) => Promise<{ id: string }>;
  removeSession: (id: string) => Promise<void>;
}

export function Studio({ onExit, addSession, removeSession }: StudioProps) {
  const [settings, setSettings] = useState<StudioSettings>(defaultSettings);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [selectedCamera, setSelectedCamera] = useState("");
  const [selectedMic, setSelectedMic] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);

  const [mp4State, setMp4State] = useState<{
    status: "idle" | "converting" | "done" | "error";
    progress: number;
    url: string | null;
    error?: string;
  }>({ status: "idle", progress: 0, url: null });

  const { devices, refresh } = useMediaDevices();
  const media = useStudioMedia(refresh);
  const recorder = useRecorder(canvas, media.getAudioStreams);
  const processedCamera = useCameraProcessor(
    media.cameraVideo,
    media.cameraActive,
    settings.camera,
  );
  const clicksRef = useClickTracker(settings.clicks.enabled);

  const handleCameraMove = useCallback(
    (position: { x: number; y: number }) =>
      setSettings((s) => ({ ...s, camera: { ...s.camera, position } })),
    [],
  );
  const handleCameraResize = useCallback(
    (size: number) =>
      setSettings((s) => ({ ...s, camera: { ...s.camera, size } })),
    [],
  );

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

  const baseName = useMemo(
    () => `screen-studio-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}`,
    [recorder.recording],
  );

  // Reset any prior MP4 conversion whenever the recording changes.
  useEffect(() => {
    setMp4State((prev) => {
      if (prev.url) URL.revokeObjectURL(prev.url);
      return { status: "idle", progress: 0, url: null };
    });
  }, [recorder.recording]);

  // Persist each finished recording to the library (once per recording).
  const savedForRef = useRef<number | null>(null);
  useEffect(() => {
    const rec = recorder.recording;
    if (!rec || savedForRef.current === rec.createdAt) return;
    savedForRef.current = rec.createdAt;
    const thumbnail = canvas
      ? canvas.toDataURL("image/jpeg", 0.6)
      : null;
    const name = `Session ${new Date(rec.createdAt).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })}`;
    addSession({
      name,
      durationMs: rec.durationMs,
      blob: rec.blob,
      thumbnail,
    })
      .then((m) => setSavedId(m.id))
      .catch(() => setSavedId(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder.recording]);

  const handleConvertMp4 = useCallback(async () => {
    if (!recorder.recording) return;
    setMp4State({ status: "converting", progress: 0, url: null });
    try {
      const mp4 = await convertWebmToMp4(recorder.recording.blob, (p) =>
        setMp4State((s) => ({ ...s, progress: p })),
      );
      setMp4State({ status: "done", progress: 1, url: URL.createObjectURL(mp4) });
    } catch (e) {
      setMp4State({
        status: "error",
        progress: 0,
        url: null,
        error: (e as Error).message,
      });
    }
  }, [recorder.recording]);

  const discard = useCallback(async () => {
    if (savedId) await removeSession(savedId);
    setSavedId(null);
    recorder.clearRecording();
  }, [savedId, removeSession, recorder]);

  const canRecord =
    (settings.screen.enabled && media.screenActive) ||
    (settings.camera.enabled && media.cameraActive);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <button className="icon-btn" aria-label="Back to dashboard" onClick={onExit}>
            ←
          </button>
          <span className="dot" />
          Screen Studio
        </div>
        <div className="topbar-actions">
          {recorder.isRecording ? (
            <>
              <span className="rec-indicator">
                <span className="rec-dot" />
                {formatDuration(recorder.elapsedMs)}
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
            cameraFrame={processedCamera.canvas}
            screenActive={media.screenActive}
            cameraActive={media.cameraActive}
            settings={settings}
            clicksRef={clicksRef}
            onCameraMove={handleCameraMove}
            onCameraResize={handleCameraResize}
            onCanvasReady={setCanvas}
          />
          {settings.camera.virtualBackground && processedCamera.loading && (
            <div className="stage-hint">Loading background model…</div>
          )}
          {settings.camera.virtualBackground && processedCamera.failed && (
            <div className="error-banner">
              Couldn't load the background model (offline?). Showing raw camera.
            </div>
          )}
          {!canRecord && (
            <div className="stage-hint">
              Choose a screen / window or enable your camera to begin.
            </div>
          )}
        </div>
      </div>

      {recorder.recording && (
        <div className="result-overlay" role="dialog" aria-label="Recording ready">
          <div className="result-card">
            <header className="result-card-head">
              <div className="result-meta">
                <strong>Recording ready</strong>
                <span>
                  {formatDuration(recorder.recording.durationMs)} · saved to your
                  sessions
                </span>
              </div>
              <button
                className="icon-btn"
                aria-label="Discard recording"
                onClick={discard}
              >
                ✕
              </button>
            </header>
            <video
              className="result-preview"
              src={recorder.recording.url}
              controls
              autoPlay
            />
            <div className="result-actions">
              <a
                className="btn primary"
                href={recorder.recording.url}
                download={`${baseName}.webm`}
              >
                ↓ Download WebM
              </a>
              {mp4State.status === "done" && mp4State.url ? (
                <a className="btn primary" href={mp4State.url} download={`${baseName}.mp4`}>
                  ↓ Download MP4
                </a>
              ) : (
                <button
                  className="btn"
                  onClick={handleConvertMp4}
                  disabled={mp4State.status === "converting"}
                >
                  {mp4State.status === "converting"
                    ? `Converting… ${Math.round(mp4State.progress * 100)}%`
                    : "Convert to MP4"}
                </button>
              )}
              <button className="btn ghost" onClick={discard}>
                Discard
              </button>
            </div>
            <div className="result-footer">
              <button className="btn" onClick={() => recorder.clearRecording()}>
                Record another
              </button>
              <button className="btn ghost" onClick={onExit}>
                Done — view sessions
              </button>
            </div>
            {mp4State.status === "error" && (
              <span className="result-error">MP4 failed: {mp4State.error}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
