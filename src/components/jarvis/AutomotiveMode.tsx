import { useCallback } from "react";
import { Mic, MicOff, Square } from "lucide-react";
import { deriveOrbState, useJarvis } from "@/store/jarvisStore";
import { startRun, stopRun } from "@/lib/jarvisBridge";
import { fmt } from "./primitives";
import { Orb } from "./Orb";
import { useMic } from "./useMic";

/** Modo Compacto Automotivo (BYD): Orbe grande, 3 cards, Voz/STOP grandes. */
export function AutomotiveMode() {
  const orb = useJarvis(deriveOrbState);
  const queue = useJarvis((s) => s.governance.queue);
  const run = useJarvis((s) => s.run);
  const ports = useJarvis((s) => s.telemetry.ports);
  const live = useJarvis((s) => s.connection.status !== "offline");
  const onText = useCallback((t: string) => void startRun(t), []);
  const mic = useMic(onText);

  const tasks = live ? queue.P0.length + queue.P1.length + queue.P2.length + queue.P3.length : null;
  const portValues = Object.values(ports);
  const online = live && portValues.length > 0 ? portValues.filter((p) => p === "open").length : null;
  const lastExec = run.lastFinishedAt ? new Date(run.lastFinishedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "--";

  return (
    <div className="flex min-h-[calc(100dvh-112px)] flex-col items-center justify-center gap-8 px-4 py-6">
      <Orb state={orb} size={300} analyser={mic.analyser} />
      <div className="grid w-full max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: "TAREFAS", value: fmt(tasks) },
          { label: "ÚLTIMA EXECUÇÃO", value: lastExec },
          { label: "SERVIÇOS ONLINE", value: fmt(online) },
        ].map((c) => (
          <div key={c.label} className="glass rounded-xl p-6 text-center">
            <div className="text-[13px] tracking-[0.2em] text-label">{c.label}</div>
            <div className="telemetry mt-2 text-5xl font-semibold text-titanium">{c.value}</div>
          </div>
        ))}
      </div>
      <div className="grid w-full max-w-4xl grid-cols-2 gap-4">
        <button
          type="button"
          onClick={mic.listening ? mic.stop : mic.start}
          className="flex h-24 items-center justify-center gap-3 rounded-2xl bg-amber text-2xl font-bold text-obsidian"
        >
          {mic.listening ? <MicOff className="size-8" /> : <Mic className="size-8" />} VOZ
        </button>
        <button
          type="button"
          onClick={() => void stopRun()}
          className="flex h-24 items-center justify-center gap-3 rounded-2xl bg-carmine text-2xl font-bold text-titanium"
        >
          <Square className="size-7 fill-current" /> STOP
        </button>
      </div>
    </div>
  );
}
