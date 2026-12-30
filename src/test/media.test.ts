import { beforeEach, describe, expect, it } from "vitest";
import { useJarvis } from "@/store/jarvisStore";
import { formatDuration, mediaOrdinal, parseEyePoints, parseMediaVideos } from "@/lib/mediaContract";
import { activateModule, shouldPlayNeural } from "@/lib/moduleNavigation";
import { handleMediaCommand, searchMedia } from "@/lib/mediaController";
import { ingestBridgeEvent } from "@/lib/jarvisBridge";
import { emptyStage } from "@/lib/stage";

const result = { id: "test", title: "Vídeo de teste", kind: "video", url: "/test.mp4", embeddable: true, durationSeconds: 0 };
beforeEach(() => {
  const s = useJarvis.getState();
  s.setConnection({ status: "offline", wsConnected: false });
  s.setUI({ mainModule: null, neuralTransition: null, mode: "stage", stage: emptyStage() });
  s.patchMedia({ results: [], selected: null, requestId: null, explanationRequestId: null, quiet: false, currentTime: null });
});
describe("mídia real incorporável", () => {
  it("requires explicit embeddability and rejects mock entries", () => {
    expect(parseMediaVideos([{ ...result, embeddable: false }, { ...result, mock_data: true }, { ...result, embeddable: undefined }])).toEqual([]);
    expect(parseMediaVideos([result])[0]?.durationSeconds).toBe(0);
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(null)).toBe("--");
    expect(parseMediaVideos([{ ...result, durationSeconds: undefined }])[0]?.durationSeconds).toBeNull();
  });
  it("allows only safe player URLs and actual YouTube embeds", () => {
    expect(parseMediaVideos([{ ...result, url: "javascript:alert(1)" }, { ...result, kind: "youtube", url: "https://evil.example/embed/123" }])).toEqual([]);
    expect(parseMediaVideos([{ ...result, kind: "youtube", url: "https://www.youtube-nocookie.com/embed/abc" }])).toHaveLength(1);
  });
  it("offline search never invents videos or triggers immersion", () => {
    searchMedia("Calcinha Preta");
    expect(useJarvis.getState().media.results).toEqual([]);
    expect(useJarvis.getState().media.status).toBe("waiting");
    expect(useJarvis.getState().ui.neuralTransition).toBeNull();
  });
  it("correlates bridge results and rejects mock snapshots", () => {
    useJarvis.getState().patchMedia({ requestId: "current" });
    ingestBridgeEvent({ type: "media_results", data: { requestId: "old", results: [result] } });
    expect(useJarvis.getState().media.results).toEqual([]);
    ingestBridgeEvent({ type: "media_results", data: { requestId: "current", mock_data: true, results: [result] } });
    expect(useJarvis.getState().media.results).toEqual([]);
    ingestBridgeEvent({ type: "media_results", data: { requestId: "current", results: [result] } });
    expect(useJarvis.getState().media.results).toHaveLength(1);
  });
  it("selects ordinal/titles only from received results", () => {
    expect(mediaOrdinal("coloca o terceiro")).toBe(2);
    expect(mediaOrdinal("coloca o 4")).toBe(3);
    expect(mediaOrdinal("coloca o 0")).toBeNull();
    useJarvis.getState().setConnection({ status: "connected", wsConnected: true });
    useJarvis.getState().setUI({ mainModule: "media-cascade" });
    useJarvis.getState().patchMedia({ results: parseMediaVideos([result]) });
    expect(handleMediaCommand("coloca o primeiro")).toBe(true);
    expect(useJarvis.getState().media.selected?.id).toBe("test");
    expect(useJarvis.getState().media.view).toBe("fullscreen");
    expect(useJarvis.getState().ui.neuralTransition).toBeNull();
  });
  it("quiet watching, explanation and minimization keep the video inside the app", () => {
    useJarvis.getState().setUI({ mainModule: "media-cascade" });
    useJarvis.getState().patchMedia({ selected: parseMediaVideos([result])[0] ?? null });
    handleMediaCommand("fica quieto");
    expect(useJarvis.getState().media.quiet).toBe(true);
    handleMediaCommand("explica o que está passando");
    expect(useJarvis.getState().media.paused).toBe(true);
    expect(useJarvis.getState().media.explanation).toBeNull();
    handleMediaCommand("minimiza");
    expect(useJarvis.getState().media.view).toBe("floating");
    handleMediaCommand("nova busca");
    expect(useJarvis.getState().media.view).toBe("cascade");
  });
});
describe("regra estrita do Motor Neural", () => {
  it("plays only for different main modules", () => {
    expect(shouldPlayNeural(null, "eye-globe", "module")).toBe(true);
    expect(shouldPlayNeural("media-cascade", "eye-globe", "module")).toBe(true);
    expect(shouldPlayNeural("eye-globe", "eye-globe", "module")).toBe(false);
    expect(shouldPlayNeural("eye-globe", "media-cascade", "quick")).toBe(false);
    activateModule("eye-globe");
    expect(useJarvis.getState().ui.neuralTransition?.moduleId).toBe("eye-globe");
    activateModule("eye-globe");
    expect(useJarvis.getState().ui.neuralTransition).toBeNull();
  });
  it("quick searches and news/conversation do not start transitions", () => {
    for (const text of ["procura Calcinha Preta", "notícias", "conversa", "esconde"]) {
      useJarvis.getState().setUI({ neuralTransition: null });
      handleMediaCommand(text);
      expect(useJarvis.getState().ui.neuralTransition).toBeNull();
    }
  });
});
describe("Olho de Deus", () => {
  it("starts with all four layers disabled and no invented geography", () => {
    expect(useJarvis.getState().eye.enabled).toEqual({ routes: false, flights: false, ships: false, cameras: false });
    expect(parseEyePoints([{ id: "x", label: "x", lat: 100, lng: 0 }, { id: "x", label: "x", lat: 0, lng: 0, mock_data: true }])).toEqual([]);
    ingestBridgeEvent({ type: "eye_data", data: { flights: [{ id: "real", label: "Recebido", lat: -15.3, lng: -49.1 }] } });
    expect(useJarvis.getState().eye.points.flights).toHaveLength(1);
  });
});
