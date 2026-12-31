import { useEffect, useState } from "react";

export type HudVisualMode = "cinema" | "classic";

/** Deterministic first frame; browser preference is read only after commit. */
export function useHudVisual() {
  const [hudVisualMode, setHudVisualMode] = useState<HudVisualMode>("cinema");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem("hudVisualMode");
      if (saved === "classic" || saved === "cinema") setHudVisualMode(saved);
    } catch { /* Storage can be denied; keep the deterministic default. */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded || typeof window === "undefined") return;
    try { window.localStorage.setItem("hudVisualMode", hudVisualMode); } catch { /* Optional preference only. */ }
  }, [hudVisualMode, loaded]);
  return { hudVisualMode, setHudVisualMode };
}