import { useEffect, useRef, useState } from "react";
import { BookMarked, GraduationCap, Upload } from "lucide-react";
import { toast } from "sonner";
import { emptySpace, useJarvis } from "@/store/jarvisStore";
import { sendBridge } from "@/lib/jarvisBridge";
import { EXPLAINER_PROFESSORS } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { requestLocalApproval } from "../NauziraBar";
import { Awaiting, Panel, Pill } from "../primitives";

const SPACE = "explainer";

export function ExplainerSpace() {
  const space = useJarvis((s) => s.spaces[SPACE]) ?? emptySpace();
  const patchSpace = useJarvis((s) => s.patchSpace);
  const [prof, setProf] = useState(EXPLAINER_PROFESSORS[0]!);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const episode = space.deliveries.find((d) => d.url);

  const mark = () => {
    const v = videoRef.current;
    if (!v || !episode) {
      toast("Sem episódio carregado para marcar");
      return;
    }
    const sec = Math.round(v.currentTime * 10) / 10;
    patchSpace(SPACE, { explainerMarks: [...space.explainerMarks, sec] });
    const sent = sendBridge({ type: "explainer_feedback", episodeId: episode.id, second: sec, professor: prof, action: "regenerate_v2" });
    toast(`Segundo ${sec}s marcado`, { description: sent ? "Feedback enviado ao agente para gerar v2." : "Ponte offline: marcado só localmente." });
  };

  // atalho M: listener único (deps estáveis) lendo sempre a versão atual de `mark`
  const markRef = useRef(mark);
  useEffect(() => {
    markRef.current = mark;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "m" && e.key !== "M") return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable) return;
      // nunca dispara com Dialog/Sheet aberto
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      markRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="grid gap-3 xl:grid-cols-[300px_minmax(0,1fr)]">
      <div className="grid content-start gap-3">
        <Panel title="Ingestão" icon={<Upload className="size-3.5" />}>
          <p className="mb-2 text-[12px] text-label">PDF, livro, código ou manual → ManimGL + LaTeX + FFmpeg + voz local ($0,00).</p>
          <button type="button" onClick={() => fileRef.current?.click()} className="w-full rounded border border-amber/50 px-3 py-2 text-[12px] text-gold hover:bg-amber/10">
            Escolher arquivo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.epub,.md,.txt,.py,.ts,.js,.docx"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) requestLocalApproval(`Explainer Studio · ingerir "${f.name}" com professor ${prof}`, { space: SPACE, file: f.name, size: f.size, professor: prof });
            }}
          />
        </Panel>
        <Panel title="Professores" icon={<GraduationCap className="size-3.5" />}>
          <div className="grid grid-cols-5 gap-1">
            {EXPLAINER_PROFESSORS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setProf(p)}
                className={cn("rounded border py-2 text-[11px]", prof === p ? "border-amber bg-amber/15 text-gold" : "border-hairline text-label")}
              >
                {p}
              </button>
            ))}
          </div>
        </Panel>
        <Panel title="Episódios planejados" icon={<BookMarked className="size-3.5" />}>
          {space.queue.length === 0 ? (
            <Awaiting>Nenhum episódio recebido</Awaiting>
          ) : (
            <ul className="grid gap-1 text-[12px]">
              {space.queue.map((q) => (
                <li key={q.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <span className="truncate">{q.title}</span>
                  <Pill tone="muted">{q.status}</Pill>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <Panel
        title="Player local"
        right={
          <button type="button" onClick={mark} className="telemetry rounded border border-amber/50 px-2 py-1 text-[11px] text-gold">
            [M] Marcar segundo confuso
          </button>
        }
      >
        {episode?.url ? (
          <video ref={videoRef} src={episode.url} controls preload="none" className="aspect-video w-full rounded bg-obsidian" />
        ) : (
          <Awaiting className="aspect-video">Aguardando episódio renderizado no Predator</Awaiting>
        )}
        <div className="mt-2 flex flex-wrap gap-1">
          {space.explainerMarks.map((s, i) => (
            <Pill key={i} tone="amber">M @ {s}s</Pill>
          ))}
        </div>
      </Panel>
    </div>
  );
}
