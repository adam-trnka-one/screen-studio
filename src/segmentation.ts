import { FilesetResolver, ImageSegmenter } from "@mediapipe/tasks-vision";

/** CDN locations for the WASM runtime and the selfie segmentation model. */
const WASM_BASE =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";

/** Width the camera frame is downscaled to before segmentation (keeps it fast).
 *  The resulting low-res mask is scaled back up with smoothing for soft edges. */
const SEG_WIDTH = 256;

export interface BackgroundOptions {
  /** Replacement background image, already decoded; null to use color. */
  image: HTMLImageElement | null;
  /** Replacement background color. */
  color: string;
  /** If > 0, blur the real background by this many px instead of replacing it. */
  blur: number;
}

/**
 * Wraps MediaPipe's selfie ImageSegmenter to produce, each frame, a canvas where
 * the person is kept and the real background is replaced (image/color) or blurred.
 */
export class CameraSegmenter {
  private segmenter: ImageSegmenter | null = null;
  private loadPromise: Promise<void> | null = null;
  ready = false;
  failed = false;

  /** Reused canvases to avoid per-frame allocation. */
  private out = document.createElement("canvas");
  private seg = document.createElement("canvas");
  private mask = document.createElement("canvas");
  private fg = document.createElement("canvas");

  get canvas(): HTMLCanvasElement {
    return this.out;
  }

  load(): Promise<void> {
    if (this.loadPromise) return this.loadPromise;
    this.loadPromise = (async () => {
      try {
        const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
        const create = (delegate: "GPU" | "CPU") =>
          ImageSegmenter.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: MODEL_URL, delegate },
            runningMode: "VIDEO",
            outputCategoryMask: false,
            outputConfidenceMasks: true,
          });
        try {
          this.segmenter = await create("GPU");
        } catch {
          this.segmenter = await create("CPU");
        }
        this.ready = true;
      } catch (e) {
        console.error("Segmenter failed to load", e);
        this.failed = true;
      }
    })();
    return this.loadPromise;
  }

  /**
   * Renders one segmented frame to `this.canvas`. Returns true on success, or
   * false if the segmenter isn't ready (caller should fall back to raw video).
   */
  process(
    video: HTMLVideoElement,
    timestampMs: number,
    bg: BackgroundOptions,
  ): boolean {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!this.segmenter || !this.ready || !vw || !vh) return false;

    // Match output to the camera resolution.
    if (this.out.width !== vw || this.out.height !== vh) {
      this.out.width = vw;
      this.out.height = vh;
    }
    const aspect = vw / vh;
    const segW = SEG_WIDTH;
    const segH = Math.round(SEG_WIDTH / aspect);
    if (this.seg.width !== segW || this.seg.height !== segH) {
      this.seg.width = segW;
      this.seg.height = segH;
      this.mask.width = segW;
      this.mask.height = segH;
    }
    if (this.fg.width !== vw || this.fg.height !== vh) {
      this.fg.width = vw;
      this.fg.height = vh;
    }

    const segCtx = this.seg.getContext("2d")!;
    segCtx.drawImage(video, 0, 0, segW, segH);

    const result = this.segmenter.segmentForVideo(this.seg, timestampMs);
    const confidence = result.confidenceMasks?.[0];
    if (!confidence) {
      result.close();
      return false;
    }
    const data = confidence.getAsFloat32Array();

    // Build a mask canvas whose alpha = person confidence.
    const maskCtx = this.mask.getContext("2d")!;
    const imgData = maskCtx.createImageData(segW, segH);
    for (let i = 0; i < data.length; i++) {
      imgData.data[i * 4 + 3] = data[i] * 255;
    }
    maskCtx.putImageData(imgData, 0, 0);
    result.close();

    // Foreground = full-res video masked to the person.
    const fgCtx = this.fg.getContext("2d")!;
    fgCtx.globalCompositeOperation = "source-over";
    fgCtx.clearRect(0, 0, vw, vh);
    fgCtx.drawImage(video, 0, 0, vw, vh);
    fgCtx.globalCompositeOperation = "destination-in";
    fgCtx.imageSmoothingEnabled = true;
    fgCtx.drawImage(this.mask, 0, 0, vw, vh);
    fgCtx.globalCompositeOperation = "source-over";

    // Compose background then the masked person.
    const outCtx = this.out.getContext("2d")!;
    outCtx.globalCompositeOperation = "source-over";
    outCtx.filter = "none";
    if (bg.blur > 0) {
      outCtx.filter = `blur(${bg.blur}px)`;
      drawCover(outCtx, video, vw, vh, vw, vh);
      outCtx.filter = "none";
    } else if (bg.image && bg.image.naturalWidth) {
      drawCover(outCtx, bg.image, bg.image.naturalWidth, bg.image.naturalHeight, vw, vh);
    } else {
      outCtx.fillStyle = bg.color;
      outCtx.fillRect(0, 0, vw, vh);
    }
    outCtx.drawImage(this.fg, 0, 0);
    return true;
  }

  close() {
    this.segmenter?.close();
    this.segmenter = null;
    this.ready = false;
  }
}

/** object-fit: cover for a source into a destination of size dw×dh. */
function drawCover(
  ctx: CanvasRenderingContext2D,
  src: CanvasImageSource,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
) {
  const scale = Math.max(dw / sw, dh / sh);
  const w = sw * scale;
  const h = sh * scale;
  ctx.drawImage(src, (dw - w) / 2, (dh - h) / 2, w, h);
}
