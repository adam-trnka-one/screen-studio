import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

/** Single-threaded core: works without COOP/COEP headers (no SharedArrayBuffer). */
const CORE_BASE = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd";

let ffmpeg: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

async function getFFmpeg(onLog?: (msg: string) => void): Promise<FFmpeg> {
  if (ffmpeg) return ffmpeg;
  if (!loadPromise) {
    loadPromise = (async () => {
      const instance = new FFmpeg();
      if (onLog) instance.on("log", ({ message }) => onLog(message));
      await instance.load({
        coreURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.wasm`, "application/wasm"),
      });
      ffmpeg = instance;
      return instance;
    })();
  }
  return loadPromise;
}

/**
 * Transcodes a recorded webm blob to MP4 (H.264 video + AAC audio) entirely in
 * the browser. `onProgress` reports 0..1 during the transcode.
 */
export async function convertWebmToMp4(
  webm: Blob,
  onProgress?: (ratio: number) => void,
): Promise<Blob> {
  const instance = await getFFmpeg();

  const progressHandler = ({ progress }: { progress: number }) => {
    onProgress?.(Math.max(0, Math.min(1, progress)));
  };
  instance.on("progress", progressHandler);

  try {
    await instance.writeFile("input.webm", await fetchFile(webm));
    await instance.exec([
      "-i",
      "input.webm",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "output.mp4",
    ]);
    const data = await instance.readFile("output.mp4");
    await instance.deleteFile("input.webm").catch(() => {});
    await instance.deleteFile("output.mp4").catch(() => {});
    // data is a Uint8Array; copy into a fresh ArrayBuffer for the Blob.
    const bytes = data as Uint8Array;
    return new Blob([bytes.slice()], { type: "video/mp4" });
  } finally {
    instance.off("progress", progressHandler);
  }
}
