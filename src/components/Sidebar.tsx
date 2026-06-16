import type {
  CameraSettings,
  Corner,
  DeviceOption,
  LayoutMode,
  ScreenSettings,
  StudioSettings,
} from "../types";
import {
  ColorField,
  ImageField,
  Section,
  Segmented,
  SelectField,
  Slider,
  Toggle,
} from "./controls";

const cornerOptions: { value: Corner; label: string }[] = [
  { value: "top-left", label: "↖" },
  { value: "top-right", label: "↗" },
  { value: "bottom-left", label: "↙" },
  { value: "bottom-right", label: "↘" },
];

const layoutOptions: { value: LayoutMode; label: string }[] = [
  { value: "screen-main", label: "Screen + cam" },
  { value: "camera-main", label: "Cam + screen" },
  { value: "screen-only", label: "Screen" },
  { value: "camera-only", label: "Camera" },
];

interface SidebarProps {
  settings: StudioSettings;
  setSettings: (updater: (s: StudioSettings) => StudioSettings) => void;
  devices: { cameras: DeviceOption[]; microphones: DeviceOption[] };
  selectedCamera: string;
  selectedMic: string;
  onSelectCamera: (id: string) => void;
  onSelectMic: (id: string) => void;
  screenActive: boolean;
  onPickScreen: () => void;
  onStopScreen: () => void;
}

export function Sidebar({
  settings,
  setSettings,
  devices,
  selectedCamera,
  selectedMic,
  onSelectCamera,
  onSelectMic,
  screenActive,
  onPickScreen,
  onStopScreen,
}: SidebarProps) {
  const patchScreen = (p: Partial<ScreenSettings>) =>
    setSettings((s) => ({ ...s, screen: { ...s.screen, ...p } }));
  const patchCamera = (p: Partial<CameraSettings>) =>
    setSettings((s) => ({ ...s, camera: { ...s.camera, ...p } }));

  return (
    <aside className="sidebar">
      <Section title="Layout">
        <Segmented
          value={settings.layout}
          options={layoutOptions}
          onChange={(layout) => setSettings((s) => ({ ...s, layout }))}
        />
      </Section>

      <Section
        title="Screen"
        right={
          <Toggle
            label=""
            checked={settings.screen.enabled}
            onChange={(enabled) => patchScreen({ enabled })}
          />
        }
      >
        <div className="button-row">
          <button type="button" className="btn" onClick={onPickScreen}>
            {screenActive ? "Change source" : "Choose screen / window"}
          </button>
          {screenActive && (
            <button type="button" className="btn ghost" onClick={onStopScreen}>
              Stop
            </button>
          )}
        </div>
        <Segmented
          label="Display"
          value={settings.screen.fit}
          options={[
            { value: "contain", label: "Fit (show all)" },
            { value: "cover", label: "Fill (crop)" },
          ]}
          onChange={(fit) => patchScreen({ fit })}
        />
        <Slider
          label="Corner radius"
          value={settings.screen.borderRadius}
          min={0}
          max={80}
          unit="px"
          onChange={(borderRadius) => patchScreen({ borderRadius })}
        />
        <Slider
          label="Padding"
          value={settings.screen.padding}
          min={0}
          max={160}
          unit="px"
          onChange={(padding) => patchScreen({ padding })}
        />
        <Slider
          label="Shadow"
          value={settings.screen.shadow}
          min={0}
          max={80}
          unit="px"
          onChange={(shadow) => patchScreen({ shadow })}
        />
        <ColorField
          label="Background"
          value={settings.screen.backgroundColor}
          onChange={(backgroundColor) => patchScreen({ backgroundColor })}
        />
        <ImageField
          label="Background image"
          value={settings.screen.backgroundImage}
          onChange={(backgroundImage) => patchScreen({ backgroundImage })}
        />
        {settings.layout === "camera-main" && (
          <>
            <Slider
              label="Overlay size"
              value={settings.screen.size}
              min={0.12}
              max={0.5}
              step={0.01}
              onChange={(size) => patchScreen({ size })}
            />
            <Segmented
              label="Overlay corner"
              value={settings.screen.corner}
              options={cornerOptions}
              onChange={(corner) => patchScreen({ corner })}
            />
          </>
        )}
      </Section>

      <Section
        title="Camera"
        right={
          <Toggle
            label=""
            checked={settings.camera.enabled}
            onChange={(enabled) => patchCamera({ enabled })}
          />
        }
      >
        <SelectField
          label="Camera device"
          value={selectedCamera}
          options={devices.cameras.map((c) => ({
            value: c.deviceId,
            label: c.label,
          }))}
          onChange={onSelectCamera}
        />
        <div className="inline-toggles">
          <Toggle
            label="Circle"
            checked={!!settings.camera.circle}
            onChange={(circle) => patchCamera({ circle })}
          />
          <Toggle
            label="Mirror"
            checked={settings.camera.mirror}
            onChange={(mirror) => patchCamera({ mirror })}
          />
        </div>
        <Toggle
          label="Virtual background (remove real bg)"
          checked={settings.camera.virtualBackground}
          onChange={(virtualBackground) => patchCamera({ virtualBackground })}
        />
        {settings.camera.virtualBackground && (
          <>
            <Slider
              label="Background blur"
              value={settings.camera.backgroundBlur}
              min={0}
              max={30}
              unit="px"
              onChange={(backgroundBlur) => patchCamera({ backgroundBlur })}
            />
            <p className="hint-text">
              {settings.camera.backgroundBlur > 0
                ? "Blurring your real background. Set blur to 0 to use a color or image instead."
                : "Your real background is replaced by the background image (or color) below."}
            </p>
          </>
        )}
        {!settings.camera.circle && (
          <Slider
            label="Corner radius"
            value={settings.camera.borderRadius}
            min={0}
            max={120}
            unit="px"
            onChange={(borderRadius) => patchCamera({ borderRadius })}
          />
        )}
        <Slider
          label="Padding"
          value={settings.camera.padding}
          min={0}
          max={120}
          unit="px"
          onChange={(padding) => patchCamera({ padding })}
        />
        <Slider
          label="Shadow"
          value={settings.camera.shadow}
          min={0}
          max={80}
          unit="px"
          onChange={(shadow) => patchCamera({ shadow })}
        />
        <ColorField
          label="Background"
          value={settings.camera.backgroundColor}
          onChange={(backgroundColor) => patchCamera({ backgroundColor })}
        />
        <ImageField
          label="Background image"
          value={settings.camera.backgroundImage}
          onChange={(backgroundImage) => patchCamera({ backgroundImage })}
        />
        {(settings.layout === "screen-main" ||
          settings.layout === "camera-only") && (
          <Slider
            label={
              settings.layout === "camera-only" ? "Frame size" : "Bubble size"
            }
            value={settings.camera.size}
            min={0.1}
            max={0.6}
            step={0.01}
            onChange={(size) => patchCamera({ size })}
          />
        )}
        {settings.layout === "screen-main" && (
          <>
            <Segmented
              label="Overlay corner"
              value={settings.camera.corner}
              options={cornerOptions}
              onChange={(corner) => patchCamera({ corner, position: null })}
            />
            <p className="hint-text">
              Drag the bubble in the preview to move it, or scroll over it to
              resize.
              {settings.camera.position ? " Custom position set." : ""}
            </p>
            {settings.camera.position && (
              <button
                type="button"
                className="mini-btn"
                onClick={() => patchCamera({ position: null })}
              >
                Reset to corner
              </button>
            )}
          </>
        )}
      </Section>

      <Section title="Audio">
        <Toggle
          label="Microphone"
          checked={settings.audio.micEnabled}
          onChange={(micEnabled) =>
            setSettings((s) => ({
              ...s,
              audio: { ...s.audio, micEnabled },
            }))
          }
        />
        <SelectField
          label="Microphone device"
          value={selectedMic}
          disabled={!settings.audio.micEnabled}
          options={devices.microphones.map((m) => ({
            value: m.deviceId,
            label: m.label,
          }))}
          onChange={onSelectMic}
        />
        <Toggle
          label="System / tab audio"
          checked={settings.audio.systemAudioEnabled}
          onChange={(systemAudioEnabled) =>
            setSettings((s) => ({
              ...s,
              audio: { ...s.audio, systemAudioEnabled },
            }))
          }
        />
      </Section>

      <Section
        title="Click highlights"
        right={
          <Toggle
            label=""
            checked={settings.clicks.enabled}
            onChange={(enabled) =>
              setSettings((s) => ({ ...s, clicks: { ...s.clicks, enabled } }))
            }
          />
        }
      >
        <ColorField
          label="Color"
          value={settings.clicks.color}
          onChange={(color) =>
            setSettings((s) => ({ ...s, clicks: { ...s.clicks, color } }))
          }
        />
        <Slider
          label="Size"
          value={settings.clicks.size}
          min={0.015}
          max={0.08}
          step={0.005}
          onChange={(size) =>
            setSettings((s) => ({ ...s, clicks: { ...s.clicks, size } }))
          }
        />
        <p className="hint-text">
          Highlights your clicks on the recording. The browser only sees clicks
          while the cursor is over this app, and positions line up best when you
          share your <strong>whole screen</strong>.
        </p>
      </Section>

      <Section title="Stage background">
        <ColorField
          label="Color"
          value={settings.stage.backgroundColor}
          onChange={(backgroundColor) =>
            setSettings((s) => ({
              ...s,
              stage: { ...s.stage, backgroundColor },
            }))
          }
        />
        <ImageField
          label="Image"
          value={settings.stage.backgroundImage}
          onChange={(backgroundImage) =>
            setSettings((s) => ({
              ...s,
              stage: { ...s.stage, backgroundImage },
            }))
          }
        />
      </Section>
    </aside>
  );
}
