import { useCallback, useEffect } from "react";
import { useJarvis } from "@/store/jarvisStore";
import { autoConnectIfGranted, loadPersistedConfig } from "@/lib/jarvisBridge";
import { TelemetryBar } from "./TelemetryBar";
import { ConnectionModal } from "./ConnectionModal";
import { ApprovalsSheet, NauziraBar } from "./NauziraBar";
import { FluidStage } from "./FluidStage";
import { Dashboard } from "./Dashboard";
import { AutomotiveMode } from "./AutomotiveMode";
import { BootSplash, FloatingBubble, MiniJarvisPreview } from "./BootSplash";
import { BotRoom } from "./BotRoom";

const BOOT_KEY = "jarvis.booted";

/** Organismo completo — renderizado somente no cliente (ClientOnly na rota). */
export function MetaOS() {
  const ui = useJarvis((s) => s.ui);
  const setUI = useJarvis((s) => s.setUI);

  useEffect(() => {
    loadPersistedConfig();
    if (sessionStorage.getItem(BOOT_KEY)) setUI({ bootDone: true });
    void autoConnectIfGranted();
  }, [setUI]);

  const finishBoot = useCallback(() => {
    sessionStorage.setItem(BOOT_KEY, "1");
    setUI({ bootDone: true });
  }, [setUI]);

  const finishPreview = useCallback(() => setUI({ bootPreview: false, bubbleVisible: true }), [setUI]);

  return (
    <div className="tech-grid min-h-dvh overflow-x-hidden text-titanium">
      {!ui.bootDone && <BootSplash onDone={finishBoot} />}
      {ui.bootPreview && <MiniJarvisPreview onDone={finishPreview} />}
      <TelemetryBar />
      {ui.mode === "stage" && <FluidStage />}
      {ui.mode === "dashboard" && <Dashboard />}
      {ui.mode === "automotive" && <AutomotiveMode />}
      <ConnectionModal />
      <ApprovalsSheet />
      <BotRoom />
      <NauziraBar />
      <FloatingBubble />
    </div>
  );
}
