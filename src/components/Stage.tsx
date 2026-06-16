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
  });
  latest.current = {
    screenVideo,
    cameraVideo,
    cameraFrame,
    screenActive,
    cameraActive,
    settings,
    onCameraMove,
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

  // --- Drag the camera bubble ---------------------------------------------
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  /** Maps a pointer event to intrinsic canvas (1920×1080) coordinates. */
  const toCanvas = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * FRAME_WIDTH,
      y: ((e.clientY - r.top) / r.height) * FRAME_HEIGHT,
    };
  };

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
