import { act, renderHook, render, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useJarvis } from "@/store/jarvisStore";
import { openBridgeSocket, closeBridgeSocket, clearDisconnectedData, handleRunEvent, ingestBridgeEvent, silenceSpeech, speak, stopRun } from "@/lib/jarvisBridge";
import { parseBrainCategories, VIDEO_BOTS } from "@/lib/catalog";
import { portTone, verdictTone } from "@/lib/snapshot";
import { SurfaceBody } from "@/components/jarvis/A2UIMural";
import { useMic } from "@/components/jarvis/useMic";

beforeEach(() => { useJarvis.getState().resetLiveData(); useJarvis.getState().setConnection({ status: "connected", wsConnected: true }); useJarvis.getState().setUI({ listening: false, neuralTransition: null }); useJarvis.getState().patchMedia({ quiet: false }); });
afterEach(() => { silenceSpeech(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("Etapa 3 — dados reais", () => {
  it("updates all cockpit blocks through bridge events and refuses mock snapshots", () => {
    ingestBridgeEvent({ type: "cockpit_snapshot", data: { bloco_2_kanban_db: { tasks: 23 } } });
    expect(useJarvis.getState().snapshot.data?.kanban.tasks).toBe(23);
    ingestBridgeEvent({ type: "snapshot", data: { mock_data: true, bloco_2_kanban_db: { tasks: 99 } } });
    expect(useJarvis.getState().snapshot.data?.kanban.tasks).toBe(23);
  });
  it("clears stale data and request correlations on disconnect", () => {
    ingestBridgeEvent({ type: "snapshot", data: { bloco_2_kanban_db: { tasks: 3 } } });
    useJarvis.getState().setTelemetry({ ramFreeMb: 10 });
    useJarvis.getState().patchMedia({ requestId: "old", explanationRequestId: "old" });
    clearDisconnectedData();
    expect(useJarvis.getState().snapshot.data).toBeNull();
    expect(useJarvis.getState().telemetry.ramFreeMb).toBeNull();
    expect(useJarvis.getState().media.requestId).toBeNull();
    expect(useJarvis.getState().connection.status).toBe("offline");
  });
  it("keeps all 16 received categories in four real macro-blocks, including named modules", () => {
    const names = ["Blaboo", "Auditoria IA / Selo Trust Proof", "Protocolo Égide", "Categoria recebida"];
    const macroBlocks = Array.from({ length: 4 }, (_, m) => ({ name: `Bloco recebido ${m}`, categories: Array.from({ length: 4 }, (_, i) => ({ id: `${m}-${i}`, name: names[i], botIds: [] })) }));
    ingestBridgeEvent({ type: "second_brain", data: { macroBlocks } });
    expect(useJarvis.getState().secondBrain.ecosystems).toHaveLength(16);
    expect(new Set(useJarvis.getState().secondBrain.ecosystems.map((c) => c.macroBlock)).size).toBe(4);
    expect(parseBrainCategories({ mock_data: true, macroBlocks })).toEqual([]);
    expect(VIDEO_BOTS).not.toContain("Bot Audio Fishspeech");
    expect(VIDEO_BOTS).not.toContain("Bot Moneyprinterturbo");
  });
  it("never marks offline or unknown voice ports green", () => {
    for (const status of [null, "offline", "unknown", "NOT OK", "NOT PASS"]) expect(portTone(status)).not.toBe("ok");
    expect(verdictTone("0/0 PASS")).not.toBe("ok");
    expect(verdictTone("NOT PASS")).not.toBe("ok");
  });
});
describe("Etapa 3 — voz", () => {
  it("STOP cancels waiting speech and does not stop an old completed run", async () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    useJarvis.getState().setRun({ status: "finished", runId: "old" });
    useJarvis.getState().setUI({ neuralTransition: { id: 8, moduleId: "eye-globe" } });
    const pending = speak("Resposta aguardando vídeo");
    await stopRun(); await pending;
    expect(fetch).not.toHaveBeenCalled();
    expect(useJarvis.getState().ui.neuralTransition).toBeNull();
    expect(useJarvis.getState().run.status).toBe("finished");
  });
  it("queues response speech until neural video finishes and STOP cancels queued speech", async () => {
    const fetch = vi.fn().mockRejectedValue(new Error("test endpoint")); vi.stubGlobal("fetch", fetch);
    useJarvis.getState().setUI({ neuralTransition: { id: 1, moduleId: "eye-globe" } });
    const queued = speak("Resposta real");
    expect(fetch).not.toHaveBeenCalled();
    silenceSpeech();
    useJarvis.getState().setUI({ neuralTransition: null });
    await queued;
    expect(fetch).not.toHaveBeenCalled();
    useJarvis.getState().setUI({ neuralTransition: { id: 2, moduleId: "eye-globe" } });
    const allowed = speak("Resposta seguinte");
    useJarvis.getState().setUI({ neuralTransition: null });
    await expect(allowed).rejects.toThrow();
    expect(fetch).toHaveBeenCalledOnce();
  });
  it("invokes the real speech endpoint for a completed assistant response", async () => {
    const fetch = vi.fn().mockRejectedValue(new Error("test endpoint")); vi.stubGlobal("fetch", fetch);
    handleRunEvent("TEXT_MESSAGE_CONTENT", { delta: "Resposta recebida" });
    handleRunEvent("RUN_FINISHED", {});
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body).input).toBe("Resposta recebida");
  });
  it("stops recorder, tracks and AudioContext on unmount", async () => {
    const trackStop = vi.fn(), close = vi.fn().mockResolvedValue(undefined), recorderStop = vi.fn();
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: trackStop }] }) } });
    vi.stubGlobal("AudioContext", class { state = "running"; close = close; createMediaStreamSource() { return { connect: vi.fn() }; } createAnalyser() { return { fftSize: 0 }; } });
    vi.stubGlobal("MediaRecorder", class { state = "inactive"; onstop = null; ondataavailable = null; start() { this.state = "recording"; } stop = recorderStop; });
    const hook = renderHook(() => useMic(vi.fn()));
    await act(async () => { await hook.result.current.start(); });
    expect(useJarvis.getState().ui.listening).toBe(true);
    hook.unmount();
    expect(trackStop).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    expect(recorderStop).toHaveBeenCalledOnce();
    expect(useJarvis.getState().ui.listening).toBe(false);
  });
  it("disposes pending microphone access after unmount without transcribing", async () => {
    const trackStop = vi.fn();
    let grant!: (s: MediaStream) => void;
    const getUserMedia = vi.fn(() => new Promise<MediaStream>((resolve) => { grant = resolve; }));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    const hook = renderHook(() => useMic(vi.fn()));
    let pending!: Promise<void>;
    act(() => { pending = hook.result.current.start(); });
    hook.unmount();
    grant({ getTracks: () => [{ stop: trackStop }] } as unknown as MediaStream);
    await pending;
    expect(trackStop).toHaveBeenCalledOnce();
    expect(useJarvis.getState().ui.listening).toBe(false);
  });
});

describe("Etapa 3 — ações A2UI", () => {
  it("forwards explicit sideEffect false actions instead of discarding them", () => {
    const send = vi.fn();
    vi.stubGlobal("WebSocket", class { static OPEN = 1; readyState = 1; send = send; close() {} });
    // Use the real bridge socket factory, never patch application source modules.
    openBridgeSocket();
    ingestBridgeEvent({ type: "a2ui", data: [{ createSurface: { surfaceId: "action-test" } }, { updateComponents: { surfaceId: "action-test", components: [{ id: "root", component: "InsightCardsSurface", actions: [{ name: "select", label: "Selecionar item", sideEffect: false }] }] } }] });
    const ui = render(<SurfaceBody surfaceId="action-test" />);
    fireEvent.click(screen.getByRole("button", { name: "Selecionar item" }));
    expect(JSON.parse(send.mock.calls[0]?.[0])).toMatchObject({ type: "action", action: { name: "select", sideEffect: false } });
    expect(useJarvis.getState().governance.approvals).toHaveLength(0);
    ui.unmount(); closeBridgeSocket();
  });
});
