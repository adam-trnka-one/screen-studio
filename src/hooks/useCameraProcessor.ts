import { useEffect, useRef, useState } from "react";
import { CameraSegmenter } from "../segmentation";
import type { CameraSettings } from "../types";

export interface ProcessedCamera {
  /** Processed frame (person over new background), or null when inactive. */
  canvas: HTMLCanvasElement | null;
  ready: boolean;
  loading: boolean;
  failed: boolean;
}

/**
 * Runs selfie segmentation on the camera whenever the virtual background is
 * enabled, producing a canvas with the real background replaced or blurred.
 * Returns `{ canvas: null }` when disabled so the compositor uses raw video.
 */
export function useCameraProcessor(
  cameraVideo: HTMLVideoElement,
  cameraActive: boolean,
  settings: CameraSettings,
): ProcessedCamera {
  const segmenterRef = useRef<CameraSegmenter | null>(null);
  const bgImageRef = useRef<{ url: string; img: HTMLImageElement } | null>(null);
  const [state, setState] = useState<ProcessedCamera>({
    canvas: null,
    ready: false,
    loading: false,
    failed: false,
  });

  // Keep latest settings without restarting the loop.
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const enabled = settings.virtualBackground && cameraActive;

  // Decode the background image when the URL changes.
  useEffect(() => {
    const url = settings.backgroundImage;
    if (!url) {
      bgImageRef.current = null;
      return;
    }
    if (bgImageRef.current?.url === url) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    bgImageRef.current = { url, img };
  }, [settings.backgroundImage]);

  useEffect(() => {
    if (!enabled) {
      setState((s) => ({ ...s, canvas: null, ready: false }));
      return;
    }

    let raf = 0;
    let cancelled = false;

    const segmenter = segmenterRef.current ?? new CameraSegmenter();
    segmenterRef.current = segmenter;

    setState((s) => ({ ...s, loading: !segmenter.ready, failed: false }));

    segmenter.load().then(() => {
      if (cancelled) return;
      setState((s) => ({
        ...s,
        loading: false,
        failed: segmenter.failed,
      }));
    });

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!segmenter.ready) return;
      const s = settingsRef.current;
      const ok = segmenter.process(cameraVideo, performance.now(), {
        image: s.backgroundBlur > 0 ? null : bgImageRef.current?.img ?? null,
        color: s.backgroundColor,
        blur: s.backgroundBlur,
      });
      setState((prev) =>
        prev.ready === ok && prev.canvas === (ok ? segmenter.canvas : prev.canvas)
          ? prev
          : { ...prev, ready: ok, canvas: ok ? segmenter.canvas : null },
      );
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [enabled, cameraVideo]);

  // Tear down the segmenter on unmount.
  useEffect(() => {
    return () => segmenterRef.current?.close();
  }, []);

  return state;
}
