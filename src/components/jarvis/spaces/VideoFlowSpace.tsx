import { useState } from "react";
import { AlertTriangle, Clapperboard, Film, Sparkles } from "lucide-react";
import { emptySpace, useJarvis } from "@/store/jarvisStore";
import { FLOW_MODELS, VIDEO_BOTS } from "@/lib/catalog";
import { FLOW_DAILY_LIMIT, FLOW_MONTHLY_LIMIT, type CoppaMode } from "@/types/jarvis";
import { cn } from "@/lib/utils";
import { requestLocalApproval } from "../NauziraBar";
import { fmt, Metric, Panel, Pill } from "../primitives";
import { ActivityFeed } from "./StudioSpace";
import { LiveViewer } from "./LiveViewer";

const SPACE = "video-flow";

function Timeline() {
  const timeline = useJarvis((s) => s.spaces[SPACE]?.timeline) ?? [];
  const cursors = useJarvis((s) => s.spaces[SPACE]?.cursors) ?? [];
  const tracks = timeline.length > 0 ? timeline : VIDEO_BOTS.map((b) => ({ id: b, label: b, botName: b, clips: [] }));
  const maxEnd = Math.max(10, ...tracks.flatMap((t) => t.clips.map((c) => c.end)));
  return (
    <div className="grid gap-1">
      {tracks.map((t) => {
        const cur = cursors.find((c) => c.name === (t.botName ?? t.label));
        return (
          <div key={t.id} className="grid grid-cols-[150px_minmax(0,1fr)] items-center gap-2">
            <span className="truncate text-[11px] text-label">{t.label}</span>
            <div className="relative h-6 rounded border border-hairline bg-obsidian/60">
              {t.clips.map((c) => (
                <div
                  key={c.id}
                  className="absolute top-0.5 bottom-0.5 truncate rounded bg-amber/30 px-1 text-[10px] text-gold"
                  style={{ left: `${(c.start / maxEnd) * 100}%`, width: `${((c.end - c.start) / maxEnd) * 100}%` }}
                >
                  {c.label}
                </div>
              ))}
              {cur && <div className="absolute top-0 bottom-0 w-0.5 bg-gold" style={{ left: `${cur.x * 100}%` }} title={cur.name} />}
              {t.clips.length === 0 && <span className="telemetry absolute inset-0 flex items-center px-2 text-[10px] text-label/60">--</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function VideoFlowSpace() {
  const space = useJarvis((s) => s.spaces[SPACE]) ?? emptySpace();
  const t = useJarvis((s) => s.telemetry);
  const patchSpace = useJarvis((s) => s.patchSpace);
  const [model, setModel] = useState(FLOW_MODELS[0]!.id);
  const [prompt, setPrompt] = useState("");
  const coppa = space.coppaMode;
  const setCoppa = (m: CoppaMode) => patchSpace(SPACE, { coppaMode: m });

  const generate = (kind: "clip" | "story" | "mascot") => {
    if (!coppa || !prompt.trim()) return;
    const label = kind === "clip" ? "1º Clipe" : kind === "story" ? "História Contínua" : "Comercial com Mascote Falante";
    requestLocalApproval(`Google Flow · ${label} · ${FLOW_MODELS.find((m) => m.id === model)?.name}`, {
      space: SPACE,
      kind,
      model,
      prompt,
      coppaMode: coppa,
    });
  };

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
        <LiveViewer spaceId={SPACE} />
        <div className="grid content-start gap-3">
          <Panel title="Saldo Google Flow" icon={<Film className="size-3.5" />}>
            <div className="grid grid-cols-2 gap-3">
              <Metric label="Hoje" value={`${fmt(t.flowDailyUsed)}/${FLOW_DAILY_LIMIT}`} />
              <Metric label="Mês" value={`${fmt(t.flowMonthlyUsed)}/${FLOW_MONTHLY_LIMIT.toLocaleString("pt-BR")}`} />
            </div>
          </Panel>
          <Panel title="Modelo (vigente pós-05/12/2026)" icon={<Sparkles className="size-3.5" />}>
            <div className="grid gap-2">
              {FLOW_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModel(m.id)}
                  className={cn("rounded border p-2 text-left", model === m.id ? "border-amber bg-amber/10" : "border-hairline hover:border-amber/40")}
                >
                  <div className="text-[13px] font-semibold text-titanium">{m.name}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {m.specs.map((s) => (
                      <Pill key={s} tone="muted">{s}</Pill>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      <Panel title="Trava de monetização Anti-COPPA (obrigatória)" icon={<AlertTriangle className="size-3.5" />}>
        <div className="grid gap-3 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setCoppa("general")}
            className={cn("rounded border p-3 text-left", coppa === "general" ? "border-amber bg-amber/10" : "border-hairline")}
          >
            <div className="text-[13px] font-semibold">Canal Geral / Adulto</div>
            <div className="text-[12px] text-label">RPM cheio · público 18+</div>
          </button>
          <button
            type="button"
            onClick={() => setCoppa("kids")}
            className={cn("rounded border p-3 text-left", coppa === "kids" ? "border-amber bg-amber/10" : "border-hairline")}
          >
            <div className="text-[13px] font-semibold">Infantil Educativo</div>
            <div className="text-[12px] text-label">Funil Pais → KDP / Hotmart / Kiwify</div>
          </button>
        </div>
        {coppa === "kids" && (
          <div className="mt-3 rounded border border-carmine/50 bg-carmine/10 p-3 text-[12px]">
            <b className="text-carmine">COPPA ativo:</b> RPM mediano de <span className="telemetry">US$ 0,33</span> sob marcação infantil. Monetização vem do funil para os pais.
            <div className="mt-1 font-semibold text-carmine">
              VETO ABSOLUTO a burlar a marcação "feito para crianças" — multa FTC de até <span className="telemetry">US$ 53.088</span> por violação.
            </div>
          </div>
        )}
        {!coppa && <div className="mt-3 text-[12px] text-gold">Escolha o tipo de canal para liberar a geração.</div>}
      </Panel>

      <Panel title="Pipeline · 1º Clipe → História Contínua · Mascotes Falantes" icon={<Clapperboard className="size-3.5" />}>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          placeholder="Roteiro / prompt da cena…"
          className="w-full rounded border border-hairline bg-transparent p-2 text-[13px] outline-hidden placeholder:text-label focus:border-amber"
        />
        <div className="mt-2 flex flex-wrap gap-2">
          {(
            [
              ["clip", "Gerar 1º Clipe"],
              ["story", "Continuar História"],
              ["mascot", "Comercial c/ Mascote Falante"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              disabled={!coppa || !prompt.trim()}
              onClick={() => generate(k)}
              className="rounded bg-amber px-3 py-1.5 text-[12px] font-semibold text-obsidian disabled:opacity-40"
            >
              {label}
            </button>
          ))}
        </div>
      </Panel>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel title="Timeline multi-faixa">
          <Timeline />
        </Panel>
        <Panel title="Atividade dos bots">
          <ActivityFeed spaceId={SPACE} />
        </Panel>
      </div>
    </div>
  );
}
