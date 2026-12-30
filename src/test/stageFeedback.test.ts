import { afterEach, describe, expect, it, vi } from "vitest";
import { handleStageCommand, stageFeedback } from "@/lib/stageFeedback";
import { useJarvis } from "@/store/jarvisStore";
import { emptyStage, openModule } from "@/lib/stage";

afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = ""; });

describe("feedback do palco", () => {
  it("keeps tactile audio optional and muted by default", () => {
    const audio = vi.fn(); vi.stubGlobal("AudioContext", audio);
    useJarvis.getState().setUI({ tactileMuted: true });
    stageFeedback("Janela aberta", true);
    expect(audio).not.toHaveBeenCalled();
    expect(useJarvis.getState().ui.stageReceipt?.action).toBe("Janela aberta");
  });
  it("silences tactile audio during video playback", () => {
    const audio = vi.fn(); vi.stubGlobal("AudioContext", audio);
    const video = document.createElement("video");
    Object.defineProperty(video, "paused", { value: false });
    document.body.append(video);
    useJarvis.getState().setUI({ tactileMuted: false });
    stageFeedback("Cascata", true);
    expect(audio).not.toHaveBeenCalled();
  });
  it("minimizes locally without starting a bridge run", () => {
    useJarvis.getState().setUI({ mode: "stage", minimized: false });
    const before = useJarvis.getState().run;
    expect(handleStageCommand("esconde")).toBe(true);
    expect(useJarvis.getState().ui.minimized).toBe(true);
    expect(useJarvis.getState().ui.bubbleVisible).toBe(true);
    expect(useJarvis.getState().run).toBe(before);
  });
  it("brings the requested open window to the front", () => {
    useJarvis.getState().setUI({ mode: "stage", stage: openModule(openModule(emptyStage(), "mesa"), "brain") });
    expect(handleStageCommand("traz o primeiro")).toBe(true);
    expect(useJarvis.getState().ui.stage.focus).toBe("m:mesa");
  });
  it("does not intercept commands outside the stage or business requests", () => {
    useJarvis.getState().setUI({ mode: "cockpit" });
    expect(handleStageCommand("esconde")).toBe(false);
    useJarvis.getState().setUI({ mode: "stage" });
    expect(handleStageCommand("envia o relatório")).toBe(false);
  });
});
