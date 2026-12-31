import { useCallback, useEffect } from "react";
import { useJarvis } from "@/store/jarvisStore";
import { autoConnectIfGranted, loadPersistedConfig, silenceSpeech, stopRun } from "@/lib/jarvisBridge";
import { TelemetryBar } from "./TelemetryBar";
import { ConnectionModal } from "./ConnectionModal";
import { ApprovalsSheet } from "./SafetyLock";
import { FluidStage } from "./FluidStage";
import { Dashboard } from "./Dashboard";
import { Cockpit } from "./cockpit/Cockpit";
import { BootSplash, FloatingBubble, MiniJarvisPreview } from "./BootSplash";
import { BotRoom } from "./BotRoom";
import { Atmosphere } from "./Atmosphere";
import { ensureCoreLayers } from "./hudCore";
import { MediaPlayer } from "./MediaPlayer";
import { NeuralTransition } from "./NeuralTransition";
import { cn } from "@/lib/utils";
import { useHudVisual } from "@/hooks/use-hud-visual";

const BOOT_KEY = "jarvis.booted";

/** Organismo completo — renderizado somente no cliente (ClientOnly na rota). */
export function MetaOS() {
  const { hudVisualMode, setHudVisualMode } = useHudVisual();
  const ui = useJarvis((s) => s.ui);
  const setUI = useJarvis((s) => s.setUI);

  useEffect(() => {
    ensureCoreLayers();
    loadPersistedConfig();
    if (sessionStorage.getItem(BOOT_KEY)) setUI({ bootDone: true });
    // tela de celular abre direto no perfil S23 Ultra
    if (window.innerWidth < 768) setUI({ profile: "s23" });
    void autoConnectIfGranted();
  }, [setUI]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "Stop" && e.key !== "MediaStop") return;
      void stopRun();
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); silenceSpeech(); };
  }, []);

  const finishBoot = useCallback(() => {
    sessionStorage.setItem(BOOT_KEY, "1");
    setUI({ bootDone: true });
  }, [setUI]);

  const finishPreview = useCallback(() => setUI({ bootPreview: false, bubbleVisible: true }), [setUI]);

  return (
    <div data-hud-visual={hudVisualMode} data-device-profile={ui.profile} className={cn("relative isolate flex min-h-dvh flex-col overflow-x-clip text-titanium", ui.mode === "dashboard" ? "tech-grid" : "bg-obsidian")}>
      {(hudVisualMode === "cinema" || ui.mode !== "dashboard") && <Atmosphere gpu={hudVisualMode === "cinema"} />}
      {!ui.bootDone && <BootSplash onDone={finishBoot} />}
      {ui.bootPreview && <MiniJarvisPreview onDone={finishPreview} />}
      {!ui.minimized && !ui.presentation && !ui.stageMaximized && <TelemetryBar hudVisualMode={hudVisualMode} onVisualModeChange={setHudVisualMode} />}
      <div className={cn("flex flex-1 flex-col", ui.minimized && "hidden")}>
        {ui.mode === "stage" && <FluidStage />}
        {ui.mode === "dashboard" && <Dashboard />}
        {ui.mode === "cockpit" && <Cockpit />}
      </div>
      <ConnectionModal />
      <ApprovalsSheet />
      <BotRoom />
      <MediaPlayer />
      <NeuralTransition />
      <FloatingBubble />
    </div>
  );
}
