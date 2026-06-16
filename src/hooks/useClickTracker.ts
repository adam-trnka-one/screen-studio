import { useEffect, useRef } from "react";
import type { ClickRipple } from "../types";

const KEEP_MS = 1000;

/**
 * Records pointer clicks while enabled, in normalized OS-screen coordinates
 * (using `screenX/screenY` ÷ screen size). The returned ref holds the recent
 * clicks for the render loop to draw as ripples.
 *
 * Browser limitation: pointer events only fire while the cursor is over this
 * page, so clicks are captured when you interact with this app/tab. The
 * normalized screen-space mapping lines up with a *whole-screen* capture; for a
 * single-window/tab capture the position is approximate.
 */
export function useClickTracker(enabled: boolean) {
  const clicksRef = useRef<ClickRipple[]>([]);

  useEffect(() => {
    if (!enabled) {
      clicksRef.current = [];
      return;
    }
    const onDown = (e: PointerEvent | MouseEvent) => {
      const sw = window.screen.width || 1;
      const sh = window.screen.height || 1;
      clicksRef.current.push({
        x: Math.min(1, Math.max(0, e.screenX / sw)),
        y: Math.min(1, Math.max(0, e.screenY / sh)),
        t: performance.now(),
      });
      // Drop stale entries so the array stays small.
      const cutoff = performance.now() - KEEP_MS;
      clicksRef.current = clicksRef.current.filter((c) => c.t >= cutoff);
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [enabled]);

  return clicksRef;
}
