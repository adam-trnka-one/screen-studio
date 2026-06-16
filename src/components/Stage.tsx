import { useEffect, useRef, type MutableRefObject } from "react";
import { cameraOverlayRect, drawFrame } from "../compositor";
import { FRAME_HEIGHT, FRAME_WIDTH } from "../defaults";
import type { ClickRipple, StudioSettings } from "../types";

interface StageProps {
  screenVideo: HTMLVideoElement;
  cameraVideo: HTMLVideoElement;
  cameraFrame: CanvasImageSource | null;
  screenActive: boolean;
  cameraActive: boolean;
  settings: StudioSettings;
  clicksRef: MutableRefObject<ClickRipple[]>;
  onCameraMove: (center: { x: number; y: number }) => void;
  onCameraResize: (size: number) => void;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
}

export function Stage({
  screenVideo,
  cameraVideo,
  cameraFrame,
  screenActive,
  cameraActive,
  settings,
  clicksRef,
  onCameraMove,
  onCameraResize,
  onCanvasReady,
}: StageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Keep the latest props in a ref so the rAF loop always reads fresh values
  // without restarting the loop on every render.
  const latest = useRef({
    screenVideo,
    cameraVideo,
    cameraFrame,
    screenActive,
    cameraActive,
    settings,
    onCameraMove,
    onCameraResize,
  });
  latest.current = {
    screenVideo,
    cameraVideo,
    cameraFrame,
    screenActive,
    cameraActive,
    settings,
    onCameraMove,
    onCameraResize,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let raf = 0;
    const render = () => {
      const cur = latest.current;
      drawFrame(ctx, canvas.width, canvas.height, {
        screen: { el: cur.screenVideo, ready: cur.screenActive },
        camera: {
          el: cur.cameraVideo,
          ready: cur.cameraActive,
          frame: cur.cameraFrame,
        },
        settings: cur.settings,
        clicks: clicksRef.current,
      });
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [clicksRef]);

  // Scroll over the camera bubble to resize it (non-passive so we can stop the
  // page from scrolling while doing it).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      const cur = latest.current;
      if (!cur.cameraActive) return;
      const { x, y } = clientToCanvas(canvas, e.clientX, e.clientY);
      const aspect = cur.cameraVideo.videoWidth
        ? cur.cameraVideo.videoWidth / cur.cameraVideo.videoHeight
        : 16 / 9;
      const rect = cameraOverlayRect(FRAME_WIDTH, FRAME_HEIGHT, cur.settings, aspect);
      if (
        !rect ||
        x < rect.x ||
        x > rect.x + rect.w ||
        y < rect.y ||
        y > rect.y + rect.h
      ) {
        return;
      }
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.05 : 0.95;
      const next = Math.min(0.6, Math.max(0.1, cur.settings.camera.size * factor));
      cur.onCameraResize(Number(next.toFixed(3)));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  // --- Drag / resize the camera bubble ------------------------------------
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  /** Maps client coords to intrinsic canvas (1920×1080) coordinates. */
  const clientToCanvas = (el: HTMLCanvasElement, clientX: number, clientY: number) => {
    const r = el.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * FRAME_WIDTH,
      y: ((clientY - r.top) / r.height) * FRAME_HEIGHT,
    };
  };
  const toCanvas = (e: React.PointerEvent<HTMLCanvasElement>) =>
    clientToCanvas(e.currentTarget, e.clientX, e.clientY);

  const cameraAspect = () => {
    const v = latest.current.cameraVideo;
    return v.videoWidth ? v.videoWidth / v.videoHeight : 16 / 9;
  };

  const hitCameraRect = (cx: number, cy: number) => {
    const rect = cameraOverlayRect(
      FRAME_WIDTH,
      FRAME_HEIGHT,
      latest.current.settings,
      cameraAspect(),
    );
    if (!rect) return null;
    const inside =
      cx >= rect.x && cx <= rect.x + rect.w && cy >= rect.y && cy <= rect.y + rect.h;
    return inside ? rect : null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!latest.current.cameraActive) return;
    const { x, y } = toCanvas(e);
    const rect = hitCameraRect(x, y);
    if (!rect) return;
    // Offset between the pointer and the bubble center.
    drag.current = { dx: x - (rect.x + rect.w / 2), dy: y - (rect.y + rect.h / 2) };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = toCanvas(e);
    if (!drag.current) {
      // Hover cursor feedback.
      e.currentTarget.style.cursor = hitCameraRect(x, y) ? "grab" : "default";
      return;
    }
    e.currentTarget.style.cursor = "grabbing";
    latest.current.onCameraMove({
      x: (x - drag.current.dx) / FRAME_WIDTH,
      y: (y - drag.current.dy) / FRAME_HEIGHT,
    });
  };

  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drag.current = null;
    e.currentTarget.style.cursor = "default";
  };

  return (
    <canvas
      ref={(el) => {
        canvasRef.current = el;
        onCanvasReady(el);
      }}
      width={FRAME_WIDTH}
      height={FRAME_HEIGHT}
      className="stage-canvas"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    />
  );
}
