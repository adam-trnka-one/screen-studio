import { useCallback, useEffect, useState } from "react";
import type { DeviceOption } from "../types";

interface DeviceList {
  cameras: DeviceOption[];
  microphones: DeviceOption[];
}

/**
 * Enumerates available cameras and microphones. Labels are only populated once
 * the page has been granted media permission, so call `refresh` after the first
 * getUserMedia() prompt to get human-readable names.
 */
export function useMediaDevices() {
  const [devices, setDevices] = useState<DeviceList>({
    cameras: [],
    microphones: [],
  });

  const refresh = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const all = await navigator.mediaDevices.enumerateDevices();
    const cameras: DeviceOption[] = [];
    const microphones: DeviceOption[] = [];
    all.forEach((d, i) => {
      if (d.kind === "videoinput") {
        cameras.push({ deviceId: d.deviceId, label: d.label || `Camera ${i + 1}` });
      } else if (d.kind === "audioinput") {
        microphones.push({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${i + 1}`,
        });
      }
    });
    setDevices({ cameras, microphones });
  }, []);

  useEffect(() => {
    refresh();
    navigator.mediaDevices?.addEventListener("devicechange", refresh);
    return () =>
      navigator.mediaDevices?.removeEventListener("devicechange", refresh);
  }, [refresh]);

  return { devices, refresh };
}
