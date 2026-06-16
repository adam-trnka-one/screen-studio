import { useCallback, useEffect, useRef, useState } from "react";

/** Creates a muted, autoplaying hidden <video> used as a compositor source. */
function makeVideoEl(): HTMLVideoElement {
  const el = document.createElement("video");
  el.muted = true;
  el.autoplay = true;
  el.playsInline = true;
  return el;
}

export interface StudioMedia {
  screenVideo: HTMLVideoElement;
  cameraVideo: HTMLVideoElement;
  screenActive: boolean;
  cameraActive: boolean;
  micActive: boolean;
  error: string | null;
  /** Live audio streams for the recorder to mix. */
  getAudioStreams: () => MediaStream[];
  startScreen: (withSystemAudio: boolean) => Promise<void>;
  stopScreen: () => void;
  startCamera: (deviceId: string | null) => Promise<void>;
  stopCamera: () => void;
  startMic: (deviceId: string | null) => Promise<void>;
  stopMic: () => void;
  onDeviceChange?: () => void;
}

export function useStudioMedia(onPermissionGranted?: () => void): StudioMedia {
  const screenVideoRef = useRef<HTMLVideoElement>(makeVideoEl());
  const cameraVideoRef = useRef<HTMLVideoElement>(makeVideoEl());

  const screenStreamRef = useRef<MediaStream | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);

  const [screenActive, setScreenActive] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopScreen = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    screenVideoRef.current.srcObject = null;
    setScreenActive(false);
  }, []);

  const startScreen = useCallback(
    async (withSystemAudio: boolean) => {
      setError(null);
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 30 },
          audio: withSystemAudio,
        });
        // If the user stops sharing via the browser's native bar, sync state.
        stream.getVideoTracks()[0]?.addEventListener("ended", stopScreen);
        screenStreamRef.current?.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = stream;
        screenVideoRef.current.srcObject = stream;
        await screenVideoRef.current.play().catch(() => {});
        setScreenActive(true);
        onPermissionGranted?.();
      } catch (e) {
        if ((e as DOMException).name !== "NotAllowedError") {
          setError(`Screen capture failed: ${(e as Error).message}`);
        }
      }
    },
    [onPermissionGranted, stopScreen],
  );

  const stopCamera = useCallback(() => {
    cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    cameraStreamRef.current = null;
    cameraVideoRef.current.srcObject = null;
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (deviceId: string | null) => {
      setError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: deviceId
            ? { deviceId: { exact: deviceId } }
            : { facingMode: "user" },
          audio: false,
        });
        cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = stream;
        cameraVideoRef.current.srcObject = stream;
        await cameraVideoRef.current.play().catch(() => {});
        setCameraActive(true);
        onPermissionGranted?.();
      } catch (e) {
        if ((e as DOMException).name !== "NotAllowedError") {
          setError(`Camera failed: ${(e as Error).message}`);
        }
      }
    },
    [onPermissionGranted],
  );

  const stopMic = useCallback(() => {
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    setMicActive(false);
  }, []);

  const startMic = useCallback(
    async (deviceId: string | null) => {
      setError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: deviceId ? { deviceId: { exact: deviceId } } : true,
          video: false,
        });
        micStreamRef.current?.getTracks().forEach((t) => t.stop());
        micStreamRef.current = stream;
        setMicActive(true);
        onPermissionGranted?.();
      } catch (e) {
        if ((e as DOMException).name !== "NotAllowedError") {
          setError(`Microphone failed: ${(e as Error).message}`);
        }
      }
    },
    [onPermissionGranted],
  );

  const getAudioStreams = useCallback(() => {
    const streams: MediaStream[] = [];
    if (micStreamRef.current) streams.push(micStreamRef.current);
    if (screenStreamRef.current && screenStreamRef.current.getAudioTracks().length) {
      streams.push(screenStreamRef.current);
    }
    return streams;
  }, []);

  // Clean up all tracks on unmount.
  useEffect(() => {
    const screenVideo = screenVideoRef.current;
    const cameraVideo = cameraVideoRef.current;
    return () => {
      [screenStreamRef, cameraStreamRef, micStreamRef].forEach((r) =>
        r.current?.getTracks().forEach((t) => t.stop()),
      );
      screenVideo.srcObject = null;
      cameraVideo.srcObject = null;
    };
  }, []);

  return {
    screenVideo: screenVideoRef.current,
    cameraVideo: cameraVideoRef.current,
    screenActive,
    cameraActive,
    micActive,
    error,
    getAudioStreams,
    startScreen,
    stopScreen,
    startCamera,
    stopCamera,
    startMic,
    stopMic,
  };
}
