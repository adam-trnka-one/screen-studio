import type { StudioSettings } from "./types";

/** Output frame size used by the compositor and recorder (16:9 1080p). */
export const FRAME_WIDTH = 1920;
export const FRAME_HEIGHT = 1080;
export const FRAME_RATE = 30;

export const defaultSettings: StudioSettings = {
  layout: "screen-main",
  stage: {
    backgroundColor: "#0e1116",
    backgroundImage: null,
  },
  screen: {
    enabled: true,
    size: 0.32,
    corner: "bottom-right",
    borderRadius: 16,
    padding: 0,
    backgroundColor: "#000000",
    backgroundImage: null,
    shadow: 24,
    fit: "contain",
  },
  camera: {
    enabled: true,
    size: 0.22,
    corner: "bottom-right",
    borderRadius: 24,
    padding: 0,
    backgroundColor: "#111418",
    backgroundImage: null,
    shadow: 28,
    fit: "cover",
    circle: true,
    mirror: true,
    virtualBackground: false,
    backgroundBlur: 0,
    position: null,
  },
  audio: {
    micEnabled: true,
    systemAudioEnabled: true,
  },
  clicks: {
    enabled: false,
    color: "#5b8cff",
    size: 0.035,
  },
};
