import { act, cleanup, renderHook, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useHudVisual } from "@/hooks/use-hud-visual";
import { ALL_SPACES, PORT_NAMES, QUOTA_PLANS, spaceCategory } from "@/lib/catalog";
import { FinanceBlock } from "@/components/jarvis/cockpit/Blocks";
import { useJarvis } from "@/store/jarvisStore";

beforeEach(() => { localStorage.clear(); useJarvis.getState().resetLiveData(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function PreferenceProbe() { const { hudVisualMode } = useHudVisual(); return <div data-hud-visual={hudVisualMode}>{hudVisualMode}</div>; }

describe("HUD visual preference", () => {
  it("always renders cinema on the server without reading storage", () => {
    const read = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("storage forbidden during SSR"); });
    expect(renderToString(<PreferenceProbe />)).toContain('data-hud-visual="cinema"');
    expect(read).not.toHaveBeenCalled();
  });
  it("restores classic after commit, persists toggles and survives remount", () => {
    localStorage.setItem("hudVisualMode", "classic");
    const hook = renderHook(() => useHudVisual());
    expect(hook.result.current.hudVisualMode).toBe("classic");
    act(() => hook.result.current.setHudVisualMode("cinema"));
    expect(localStorage.getItem("hudVisualMode")).toBe("cinema");
    act(() => hook.result.current.setHudVisualMode("classic"));
    hook.unmount();
    expect(renderHook(() => useHudVisual()).result.current.hudVisualMode).toBe("classic");
  });
  it("ignores invalid or inaccessible preferences", () => {
    localStorage.setItem("hudVisualMode", "invalid");
    expect(renderHook(() => useHudVisual()).result.current.hudVisualMode).toBe("cinema");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
    expect(renderHook(() => useHudVisual()).result.current.hudVisualMode).toBe("cinema");
  });
});

describe("Permanent corrections", () => {
  it("keeps Explainer free of the obsolete key hint", () => {
    expect(ALL_SPACES.find((s) => s.id === "explainer")?.label).toBe("Explainer Studio (ManimGL)");
    expect(ALL_SPACES.some((s) => s.label.includes("Tecla M"))).toBe(false);
  });
  it("names the four voice ports once without removing other ports", () => {
    expect([PORT_NAMES[8010], PORT_NAMES[8030], PORT_NAMES[8020], PORT_NAMES[4730]]).toEqual(["STT", "TTS", "Kokoro", "Roast"]);
    expect(Object.values(PORT_NAMES).some((s) => /Voz :/.test(s))).toBe(false);
    expect(PORT_NAMES[6379]).toBe("Redis"); expect(PORT_NAMES[8650]).toBe("Bridge"); expect(PORT_NAMES[3000]).toBe("Livre");
  });
  it("shows the one-time Metal bonus and non-cumulative daily credits, not a renewal countdown", () => {
    render(<FinanceBlock />);
    expect(screen.getByText("Lovable Lite (12m) · Bônus único 100 cr. (não renova dia 13) · Picsart Pro · NordVPN Plus")).toBeInTheDocument();
    expect(screen.getByText("5 cr./dia às 21h BRT (não cumulativos)")).toBeInTheDocument();
    expect(screen.queryByText(/Renovação · dia/)).not.toBeInTheDocument();
    expect(QUOTA_PLANS.find((p) => p.group === "Revolut Metal")?.renewsOnDay).toBe(false);
  });
  it("assigns every one of the 18 spaces to the requested category", () => {
    const counts: Record<string, number> = {};
    for (const s of ALL_SPACES.filter((s) => !["snapshot", "media-cascade", "eye-globe", "studio-hub", "mesa", "brain", "bible"].includes(s.kind))) {
      const category = spaceCategory(s.id); counts[category] = (counts[category] ?? 0) + 1;
    }
    expect(counts).toEqual({ code: 6, creative: 4, business: 3, systems: 3, personal: 2 });
  });
});