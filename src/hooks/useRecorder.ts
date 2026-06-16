import { useCallback, useEffect, useRef, useState } from "react";
import { FRAME_RATE } from "../defaults";

export interface Recording {
  url: string;
  blob: Blob;
  createdAt: number;
  durationMs: number;
}

/** Picks the best webm codec the browser supports. */
function pickMimeType(): string {
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return "video/webm";
}

export function useRecorder(
  canvas: HTMLCanvasElement | null,
  getAudioStreams: () => MediaStream[],
) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [recording, setRecording] = useState<Recording | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const stop = useCallback(() => {
    recorderRef.current?.state !== "inactive" && recorderRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    if (!canvas) return;
    setRecording((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });

    const canvasStream = canvas.captureStream(FRAME_RATE);
    const tracks = [...canvasStream.getVideoTracks()];

    // Mix all available audio sources (mic + system) into one track.
    const audioStreams = getAudioStreams();
    if (audioStreams.length) {
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const dest = audioCtx.createMediaStreamDestination();
      audioStreams.forEach((s) => {
        if (s.getAudioTracks().length) {
          audioCtx.createMediaStreamSource(s).connect(dest);
        }
      });
      tracks.push(...dest.stream.getAudioTracks());
    }

    const mixed = new MediaStream(tracks);
    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(mixed, {
      mimeType,
      videoBitsPerSecond: 8_000_000,
    });
    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const durationMs = Date.now() - startedAtRef.current;
      setRecording({ url, blob, createdAt: Date.now(), durationMs });
      setIsRecording(false);
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
      if (timerRef.current) window.clearInterval(timerRef.current);
    };

    recorderRef.current = recorder;
    startedAtRef.current = Date.now();
    recorder.start(1000);
    setIsRecording(true);
    setElapsedMs(0);
    timerRef.current = window.setInterval(
      () => setElapsedMs(Date.now() - startedAtRef.current),
      250,
    );
  }, [canvas, getAudioStreams]);

  const clearRecording = useCallback(() => {
    setRecording((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  return {
    isRecording,
    elapsedMs,
    recording,
    start,
    stop,
    clearRecording,
  };
}
