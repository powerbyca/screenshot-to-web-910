import { useCallback, useState } from "react";
import { useJarvis, deriveOrbState } from "@/store/jarvisStore";
import { startRun } from "@/lib/jarvisBridge";
import { cn } from "@/lib/utils";
import { Orb } from "./Orb";
import { CommandBar } from "./CommandBar";
import { A2UIMural } from "./A2UIMural";
import { OfflineSeal, Pill } from "./primitives";
import { useMic } from "./useMic";

function Transcript() {
  const transcript = useJarvis((s) => s.run.transcript);
  const run = useJarvis((s) => s.run);
  const last = transcript.slice(-6);
  if (last.length === 0 && !run.lastError) return null;
  return (
    <div className="grid max-h-[32vh] w-full gap-2 overflow-y-auto">
      {last.map((m) => (
        <div key={m.id} className={cn("max-w-[85%] rounded-lg px-3 py-2 text-[13px]", m.role === "user" ? "justify-self-end bg-amber/15 text-titanium" : "justify-self-start border border-hairline bg-surface text-titanium")}>
          {m.image && <img src={m.image} alt="Frame enviado" className="mb-1 h-16 rounded" />}
          <span className="whitespace-pre-wrap">{m.text || (m.role === "assistant" ? "…" : "")}</span>
        </div>
      ))}
      {run.toolProgress && <div className="telemetry text-[11px] text-gold">⟳ {run.toolProgress}</div>}
      {run.finishReason && run.status !== "streaming" && <div className="telemetry text-[10px] text-label">finish_reason: {run.finishReason}</div>}
      {run.lastError && <div className="text-[12px] text-carmine">{run.lastError}</div>}
    </div>
  );
}

export function FluidStage() {
  const orb = useJarvis(deriveOrbState);
  const hasSurfaces = useJarvis((s) => s.a2ui.order.length > 0);
  const status = useJarvis((s) => s.connection.status);
  const pendingImage = useJarvis((s) => s.ui.pendingImage);
  const runId = useJarvis((s) => s.run.runId);
  const [, force] = useState(0);
  const onText = useCallback((t: string) => {
    void startRun(t);
    force((x) => x + 1);
  }, []);
  const mic = useMic(onText);

  return (
    <div className="relative flex min-h-[calc(100dvh-104px)] flex-col">
      <div className="pointer-events-none absolute top-4 left-1/2 z-10 -translate-x-1/2">
        {status === "offline" && <OfflineSeal />}
      </div>
      <div
        className={cn(
          "grid flex-1 items-center gap-6 px-4 py-8 transition-all duration-500",
          hasSurfaces ? "lg:grid-cols-[300px_minmax(0,1fr)]" : "grid-cols-1 justify-items-center",
        )}
      >
        <div className={cn("flex flex-col items-center transition-all duration-500", hasSurfaces && "lg:sticky lg:top-24 lg:self-start")}>
          <Orb state={orb} size={hasSurfaces ? 200 : 280} analyser={mic.analyser} camOn={!!pendingImage} />
          {runId && <Pill tone="muted" className="mt-2">run {runId.slice(0, 12)}</Pill>}
        </div>
        {hasSurfaces && (
          <div className="min-w-0">
            <A2UIMural />
          </div>
        )}
      </div>
      <div className="sticky bottom-0 mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-3 px-4 pb-4">
        <Transcript />
        <CommandBar mic={mic} />
      </div>
    </div>
  );
}
