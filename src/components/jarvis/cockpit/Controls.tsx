import { useRef } from "react";
import { FileJson, Mic, MicOff, Square } from "lucide-react";
import { toast } from "sonner";
import { useJarvis } from "@/store/jarvisStore";
import { parseCockpitSnapshot } from "@/lib/snapshot";
import { cn } from "@/lib/utils";

/** Pílula discreta de voz: 36 px (40 px no BYD/TV), nunca largura total. */
export function VoiceButton({ listening, onToggle, tall }: { listening: boolean; onToggle: () => void; tall?: boolean }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={listening}
      aria-label={listening ? "Parar gravação" : "Voz"}
      className={cn("ctl ctl-voice rounded-full", tall ? "h-10" : "h-9", listening && "ctl-voice-on")}
    >
      {listening ? <MicOff className="size-4" strokeWidth={1.75} /> : <Mic className="size-4" strokeWidth={1.75} />}
      <span>Voz</span>
    </button>
  );
}

/** Parada sóbria: contorno coral suave, mesma altura compacta da voz. */
export function PauseButton({ onPause, disabled, tall }: { onPause: () => void; disabled?: boolean; tall?: boolean }) {
  return (
    <button type="button" onClick={onPause} disabled={disabled} aria-label="Pausar execução" className={cn("ctl ctl-pause rounded-lg", tall ? "h-10" : "h-9")}>
      <Square className="size-3.5" strokeWidth={1.5} />
      <span>Pausar</span>
    </button>
  );
}

/** Importa localmente o cockpit_live_snapshot.json — nada sai da máquina. */
export function SnapshotLoader({ className, showLabel }: { className?: string; showLabel?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const loaded = useJarvis((s) => s.snapshot.data !== null);
  const setSnapshot = useJarvis((s) => s.setSnapshot);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const result = parseCockpitSnapshot(JSON.parse(await file.text()));
      if (!result.ok) {
        toast.error("Snapshot não carregado", { description: result.error });
        return;
      }
      setSnapshot(result.snapshot, file.name);
      toast("Snapshot real carregado", { description: file.name });
    } catch {
      toast.error("Snapshot não carregado", { description: "O arquivo não é um JSON válido." });
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        title="Carregar Snapshot JSON"
        aria-label="Carregar Snapshot JSON"
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded border px-2 py-1.5 text-[11px] transition-colors hover:border-amber/50 hover:text-gold",
          loaded ? "border-amber/40 text-gold" : "border-hairline text-label",
          className,
        )}
      >
        <FileJson className="size-3.5" />
        <span className={cn(!showLabel && "hidden xl:inline")}>Carregar Snapshot JSON</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        data-testid="snapshot-input"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </>
  );
}
