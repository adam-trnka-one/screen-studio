import { useEffect, useRef } from "react";
import { drawFrame } from "../compositor";
import { FRAME_HEIGHT, FRAME_WIDTH } from "../defaults";
import type { StudioSettings } from "../types";

interface StageProps {
  screenVideo: HTMLVideoElement;
  cameraVideo: HTMLVideoElement;
  cameraFrame: CanvasImageSource | null;
  screenActive: boolean;
  cameraActive: boolean;
  settings: StudioSettings;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
}

export function Stage({
  screenVideo,
  cameraVideo,
  cameraFrame,
  screenActive,
  cameraActive,
  settings,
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
  });
  latest.current = {
    screenVideo,
    cameraVideo,
    cameraFrame,
    screenActive,
    cameraActive,
    settings,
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
      });
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={(el) => {
        canvasRef.current = el;
        onCanvasReady(el);
      }}
      width={FRAME_WIDTH}
      height={FRAME_HEIGHT}
      className="stage-canvas"
    />
  );
}
