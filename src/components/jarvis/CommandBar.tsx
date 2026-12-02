import { useRef, useState } from "react";
import { AlertTriangle, Camera, Mic, MicOff, Send, Square, X } from "lucide-react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useJarvis } from "@/store/jarvisStore";
import { startRun, stopRun } from "@/lib/jarvisBridge";
import { REFERENCE_MODEL_CATALOG } from "@/lib/catalog";
import { cn } from "@/lib/utils";

export function PhantomBanner() {
  const phantom = useJarvis((s) => s.models.isPhantomModel);
  const active = useJarvis((s) => s.models.activeModel);
  if (!phantom) return null;
  return (
    <div role="alert" className="flex items-center gap-2 rounded border border-carmine/60 bg-carmine/15 px-3 py-2 text-[12px] text-titanium">
      <AlertTriangle className="size-4 shrink-0 text-carmine" />
      <span>
        <b className="text-carmine">ALERTA MODELO FANTASMA:</b> <span className="telemetry">{active}</span> não pertence ao OMNIROUTE LOCAL GATEWAY.
      </span>
    </div>
  );
}

export function ModelSelector({ className }: { className?: string }) {
  const models = useJarvis((s) => s.models);
  const setActiveModel = useJarvis((s) => s.setActiveModel);
  const hasOptions = models.options.length > 0;
  return (
    <Select value={models.activeModel ?? ""} onValueChange={(v) => setActiveModel(v)}>
      <SelectTrigger
        className={cn("telemetry h-8 min-w-0 border-hairline text-[11px]", models.isPhantomModel && "border-carmine text-carmine", className)}
        aria-label="Modelo ativo (OmniRoute Local Gateway)"
      >
        <SelectValue placeholder={hasOptions ? "Modelo ativo" : "OMNIROUTE · aguardando gateway"} />
      </SelectTrigger>
      <SelectContent className="border-hairline bg-card">
        <SelectGroup>
          <SelectLabel className="telemetry text-[10px] text-label">OMNIROUTE LOCAL GATEWAY</SelectLabel>
          {hasOptions
            ? models.options.map((m) => (
                <SelectItem key={m.id} value={m.id} className="telemetry text-[12px]">
                  {m.label}
                </SelectItem>
              ))
            : REFERENCE_MODEL_CATALOG.map((m) => (
                <SelectItem key={m} value={m} disabled className="telemetry text-[12px]">
                  {m} · aguardando gateway
                </SelectItem>
              ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function CommandBar({ mic }: { mic: { listening: boolean; start: () => void; stop: () => void } }) {
  const [text, setText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const run = useJarvis((s) => s.run);
  const pendingImage = useJarvis((s) => s.ui.pendingImage);
  const permissionMode = useJarvis((s) => s.ui.permissionMode);
  const setUI = useJarvis((s) => s.setUI);
  const runActive = run.status === "streaming" || run.status === "stopping";

  const send = () => {
    const t = text.trim();
    if (!t) return;
    setText("");
    setUI({ pendingImage: null });
    void startRun(t, pendingImage);
  };

  const onImage = (f: File | undefined) => {
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setUI({ pendingImage: String(reader.result) });
    reader.readAsDataURL(f);
  };

  return (
    <div className="glass w-full min-w-0 rounded-xl p-2">
      <PhantomBanner />
      {pendingImage && (
        <div className="mb-2 flex items-center gap-2">
          <img src={pendingImage} alt="Frame anexado (CAM ON)" className="h-12 w-16 rounded border border-hairline object-cover" />
          <span className="telemetry text-[10px] text-gold">CAM ON · image_url anexado</span>
          <button type="button" onClick={() => setUI({ pendingImage: null })} aria-label="Remover imagem" className="text-label hover:text-titanium">
            <X className="size-4" />
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          placeholder="Ordem para o Jarvis…"
          aria-label="Barra de comando universal"
          className="max-h-40 min-h-10 min-w-0 flex-1 basis-full resize-y sm:basis-auto bg-transparent px-2 py-2 text-[14px] text-titanium outline-hidden placeholder:text-label"
        />
        <button
          type="button"
          onClick={mic.listening ? mic.stop : mic.start}
          aria-label={mic.listening ? "Parar gravação" : "Falar (voz :8643)"}
          className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg border", mic.listening ? "border-amber bg-amber text-obsidian" : "border-hairline text-label hover:text-gold")}
        >
          {mic.listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="CAM ON — anexar frame"
          className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg border", pendingImage ? "border-amber text-gold" : "border-hairline text-label hover:text-gold")}
        >
          <Camera className="size-4" />
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onImage(e.target.files?.[0])} />
        <button
          type="button"
          onClick={send}
          aria-label="Enviar"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber text-obsidian disabled:opacity-40"
          disabled={!text.trim()}
        >
          <Send className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => void stopRun()}
          disabled={!runActive}
          aria-label="STOP"
          className="ml-auto flex h-10 shrink-0 items-center justify-center gap-1 rounded-lg bg-carmine px-3 sm:ml-0 text-[12px] font-bold tracking-wider text-titanium disabled:opacity-35"
        >
          <Square className="size-3.5 fill-current" /> STOP
        </button>
      </div>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <ModelSelector className="w-full sm:max-w-sm" />
        <button
          type="button"
          onClick={() => setUI({ permissionMode: permissionMode === "background" ? "direct" : "background" })}
          className={cn(
            "telemetry max-w-full justify-self-start truncate rounded border px-2 py-1 text-[10px] tracking-wider sm:justify-self-end",
            permissionMode === "direct" ? "border-amber text-gold" : "border-hairline text-label",
          )}
          title="Alternar modo de permissão"
        >
          {permissionMode === "direct" ? "ORDEM DIRETA DO COMANDANTE" : "AUTONOMIA EM SEGUNDO PLANO · PERÍMETRO BLINDADO"}
        </button>
      </div>
    </div>
  );
}
