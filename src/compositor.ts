import type {
  Corner,
  LayerStyle,
  StudioSettings,
} from "./types";

/** A video source plus whether it currently has live frames to draw. */
export interface VideoSource {
  el: HTMLVideoElement | null;
  ready: boolean;
  /** Optional pre-processed frame (e.g. camera with virtual background) drawn
   *  instead of the raw video element. */
  frame?: CanvasImageSource | null;
}

export interface CompositorInputs {
  screen: VideoSource;
  camera: VideoSource;
  settings: StudioSettings;
}

/**
 * Caches decoded background images by URL so we don't reload them every frame.
 * Returns the image only once it has finished loading.
 */
class ImageCache {
  private cache = new Map<string, HTMLImageElement>();

  get(url: string | null): HTMLImageElement | null {
    if (!url) return null;
    const existing = this.cache.get(url);
    if (existing) return existing.complete && existing.naturalWidth > 0 ? existing : null;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    this.cache.set(url, img);
    return null;
  }
}

const imageCache = new ImageCache();

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A drawable frame plus its intrinsic dimensions. */
interface Frame {
  src: CanvasImageSource;
  w: number;
  h: number;
}

/** Resolves the best frame for a source: a pre-processed frame if present,
 *  otherwise the raw video element. Returns null if nothing is drawable. */
function frameOf(source: VideoSource): Frame | null {
  if (source.frame) {
    const f = source.frame as HTMLCanvasElement | HTMLVideoElement;
    const w = "videoWidth" in f ? f.videoWidth : f.width;
    const h = "videoHeight" in f ? f.videoHeight : f.height;
    if (w && h) return { src: source.frame, w, h };
  }
  const el = source.el;
  if (el && el.videoWidth) return { src: el, w: el.videoWidth, h: el.videoHeight };
  return null;
}

/** Draws `frame` to fill `rect` using object-fit: cover semantics. */
function drawFrameCover(
  ctx: CanvasRenderingContext2D,
  frame: Frame,
  x: number,
  y: number,
  w: number,
  h: number,
  mirror = false,
) {
  const { src, w: vw, h: vh } = frame;
  if (!vw || !vh) return;

  const scale = Math.max(w / vw, h / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;

  ctx.save();
  if (mirror) {
    // Flip horizontally about the rect's vertical center line.
    ctx.translate(2 * x + w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(src, dx, dy, dw, dh);
  ctx.restore();
}

/** Draws an image to fill `rect` using object-fit: cover semantics. */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function pipRect(
  frameW: number,
  frameH: number,
  fraction: number,
  corner: Corner,
  aspect: number, // w/h
): Rect {
  const margin = Math.round(frameW * 0.025);
  const w = Math.round(frameW * fraction);
  const h = Math.round(w / aspect);
  const x =
    corner === "top-left" || corner === "bottom-left"
      ? margin
      : frameW - w - margin;
  const y =
    corner === "top-left" || corner === "top-right"
      ? margin
      : frameH - h - margin;
  return { x, y, w, h };
}

/**
 * Draws one styled layer (screen or camera): optional drop shadow, a rounded
 * background (color + optional image) in the padding area, then the video
 * clipped to the rounded inner rect.
 */
function drawLayer(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  style: LayerStyle,
  frame: Frame | null,
  mirror = false,
) {
  const { x, y, w, h } = rect;
  const radius = style.circle ? Math.min(w, h) / 2 : style.borderRadius;

  // Drop shadow drawn via a filled rounded rect underneath the layer.
  if (style.shadow > 0) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = style.shadow;
    ctx.shadowOffsetY = Math.round(style.shadow / 3);
    ctx.fillStyle = "#000";
    roundedRectPath(ctx, x, y, w, h, radius);
    ctx.fill();
    ctx.restore();
  }

  // Background (color + image) fills the whole layer rect, visible in padding.
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = style.backgroundColor;
  ctx.fillRect(x, y, w, h);
  const bg = imageCache.get(style.backgroundImage);
  if (bg) drawImageCover(ctx, bg, x, y, w, h);
  ctx.restore();

  // Video clipped to the padded inner rounded rect.
  const p = style.padding;
  const ix = x + p;
  const iy = y + p;
  const iw = Math.max(0, w - p * 2);
  const ih = Math.max(0, h - p * 2);
  if (iw <= 0 || ih <= 0) return;
  const innerRadius = style.circle
    ? Math.min(iw, ih) / 2
    : Math.max(0, radius - p);

  ctx.save();
  roundedRectPath(ctx, ix, iy, iw, ih, innerRadius);
  ctx.clip();
  if (frame) {
    drawFrameCover(ctx, frame, ix, iy, iw, ih, mirror);
  }
  ctx.restore();
}

/** Renders one full frame of the studio output onto `ctx`. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  inputs: CompositorInputs,
) {
  const { screen, camera, settings } = inputs;

  // Stage background.
  ctx.fillStyle = settings.stage.backgroundColor;
  ctx.fillRect(0, 0, width, height);
  const stageBg = imageCache.get(settings.stage.backgroundImage);
  if (stageBg) drawImageCover(ctx, stageBg, 0, 0, width, height);

  const screenOn = settings.screen.enabled && screen.ready;
  const cameraOn = settings.camera.enabled && camera.ready;

  const fullRect: Rect = { x: 0, y: 0, w: width, h: height };

  const screenFrame = frameOf(screen);
  const cameraFrame = frameOf(camera);
  const cameraAspect = cameraFrame ? cameraFrame.w / cameraFrame.h : 16 / 9;

  // Decide effective layout based on what's actually available.
  let layout = settings.layout;
  if (layout === "screen-main" && !screenOn) layout = "camera-only";
  if (layout === "camera-main" && !cameraOn) layout = "screen-only";
  if (layout === "screen-only" && !screenOn && cameraOn) layout = "camera-only";
  if (layout === "camera-only" && !cameraOn && screenOn) layout = "screen-only";

  const drawScreenFull = () =>
    drawLayer(ctx, fullRect, settings.screen, screenFrame);
  const drawCameraFull = () =>
    drawLayer(ctx, fullRect, settings.camera, cameraFrame, settings.camera.mirror);

  const drawScreenPip = () => {
    const rect = pipRect(width, height, settings.screen.size, settings.screen.corner, 16 / 9);
    drawLayer(ctx, rect, settings.screen, screenFrame);
  };
  const drawCameraPip = () => {
    const aspect = settings.camera.circle ? 1 : cameraAspect;
    const rect = pipRect(width, height, settings.camera.size, settings.camera.corner, aspect);
    drawLayer(ctx, rect, settings.camera, cameraFrame, settings.camera.mirror);
  };

  switch (layout) {
    case "screen-main":
      if (screenOn) drawScreenFull();
      if (cameraOn) drawCameraPip();
      break;
    case "camera-main":
      if (cameraOn) drawCameraFull();
      if (screenOn) drawScreenPip();
      break;
    case "screen-only":
      if (screenOn) drawScreenFull();
      break;
    case "camera-only":
      if (cameraOn) drawCameraFull();
      break;
  }
}
