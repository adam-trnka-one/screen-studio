// Shared types for the recording studio.

/** Where the small picture-in-picture layer sits over the main layer. */
export type Corner =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

/** Which source occupies the full frame. */
export type LayoutMode =
  | "screen-main" // screen fills the frame, camera is a PiP overlay (default Loom layout)
  | "camera-main" // camera fills the frame, screen is a PiP overlay
  | "screen-only" // only the screen
  | "camera-only"; // only the camera

/** Visual styling shared by the screen and camera layers. */
export interface LayerStyle {
  /** Corner rounding in px (applied at the 1920px-wide canvas scale). */
  borderRadius: number;
  /** Inner padding in px between the layer's background and the video. */
  padding: number;
  /** Background color shown in the padding area (CSS color). */
  backgroundColor: string;
  /** Optional background image (object URL / data URL) shown behind the video. */
  backgroundImage: string | null;
  /** Drop-shadow blur in px. 0 disables the shadow. */
  shadow: number;
  /** How the video fills its box: "contain" shows all of it (letterboxed),
   *  "cover" fills the box and crops the overflow. */
  fit: "contain" | "cover";
  /** Camera-only: render the camera as a circle instead of a rounded rect. */
  circle?: boolean;
}

export interface CameraSettings extends LayerStyle {
  enabled: boolean;
  /** PiP size as a fraction of the frame width (when camera is the overlay). */
  size: number;
  /** PiP corner (when camera is the overlay). */
  corner: Corner;
  /** Mirror the camera horizontally (selfie view). */
  mirror: boolean;
  /** Replace the real background behind the person via segmentation. */
  virtualBackground: boolean;
  /** When virtual background is on, blur the real background by this many px
   *  instead of replacing it with the color/image (0 = use color/image). */
  backgroundBlur: number;
  /** Free-drag position of the camera bubble as a normalized center (0..1).
   *  When null, the bubble snaps to `corner` instead. */
  position: { x: number; y: number } | null;
}

/** Click-highlight overlay drawn on top of the screen. */
export interface ClickSettings {
  enabled: boolean;
  color: string;
  /** Ripple radius as a fraction of the frame width. */
  size: number;
}

export interface ScreenSettings extends LayerStyle {
  enabled: boolean;
  /** PiP size as a fraction of the frame width (when screen is the overlay). */
  size: number;
  /** PiP corner (when screen is the overlay). */
  corner: Corner;
}

export interface AudioSettings {
  /** Capture from the selected microphone. */
  micEnabled: boolean;
  /** Capture system / tab audio shared alongside the screen. */
  systemAudioEnabled: boolean;
}

export interface StageSettings {
  /** Background shown behind everything (also visible behind PiP gaps). */
  backgroundColor: string;
  backgroundImage: string | null;
}

export interface StudioSettings {
  layout: LayoutMode;
  stage: StageSettings;
  screen: ScreenSettings;
  camera: CameraSettings;
  audio: AudioSettings;
  clicks: ClickSettings;
}

/** A single recorded click, with normalized screen-space position and time. */
export interface ClickRipple {
  /** Normalized position in OS-screen space (0..1). */
  x: number;
  y: number;
  /** Timestamp (performance.now()) when the click happened. */
  t: number;
}

export interface DeviceOption {
  deviceId: string;
  label: string;
}
