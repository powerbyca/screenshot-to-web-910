import { Activity, FileText, Gauge, ShieldCheck } from "lucide-react";
import { emptySpace, useJarvis } from "@/store/jarvisStore";
import { PIPELINE_STAGES, STUDIO_AUDITORS } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { Awaiting, fmt, Metric, Panel, Pill, StatusDot } from "../primitives";
import { LiveViewer } from "./LiveViewer";

export function ActivityFeed({ spaceId }: { spaceId: string }) {
  const activity = useJarvis((s) => s.spaces[spaceId]?.activity) ?? [];
  if (activity.length === 0) return <Awaiting>Sem atividade real dos bots</Awaiting>;
  return (
    <ul className="grid max-h-72 gap-1 overflow-y-auto">
      {activity.slice(0, 60).map((a) => (
        <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 text-[12px]">
          <span className="telemetry text-[10px] text-label">{new Date(a.at).toLocaleTimeString("pt-BR")}</span>
          <span className="min-w-0">
            <b className={cn(a.level === "pass" && "text-emerald", a.level === "fail" && "text-carmine", (!a.level || a.level === "info") && "text-gold")}>{a.botName}</b>{" "}
            <span className="text-titanium">{a.text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function StageBar({ stage }: { stage: number | null }) {
  return (
    <ol className="grid grid-cols-5 gap-1">
      {PIPELINE_STAGES.map((s, i) => {
        const n = i + 1;
        const done = stage !== null && n < stage;
        const cur = stage === n;
        return (
          <li
            key={s}
            className={cn(
              "telemetry truncate rounded border px-2 py-1.5 text-center text-[10px] sm:text-[11px]",
              cur ? "border-amber bg-amber/15 text-gold" : done ? "border-emerald/40 text-emerald" : "border-hairline text-label",
            )}
          >
            {n}. {s}
          </li>
        );
      })}
    </ol>
  );
}

export function StudioSpace({ spaceId }: { spaceId: string }) {
  const space = useJarvis((s) => s.spaces[spaceId]) ?? emptySpace();
  const t = useJarvis((s) => s.telemetry);
  const agents = useJarvis((s) => s.fleet.agents);
  const auditorStatus = (name: string) => agents.find((a) => a.name.toLowerCase() === name.toLowerCase());

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 xl:grid-cols-[280px_minmax(0,1fr)_300px]">
        <div className="grid content-start gap-3">
          <Panel title="Biblioteca · Fila de OS" icon={<FileText className="size-3.5" />}>
            {space.queue.length === 0 && space.files.length === 0 ? (
              <Awaiting>Fila vazia · ponte offline ou sem OS</Awaiting>
            ) : (
              <ul className="grid gap-1 text-[12px]">
                {space.queue.map((q) => (
                  <li key={q.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                    <span className="truncate">{q.title}</span>
                    <Pill tone="muted">{q.status}</Pill>
                  </li>
                ))}
                {space.files.map((f) => (
                  <li key={f.path} className="telemetry truncate text-[11px] text-label">{f.path}</li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Atividade dos bots" icon={<Activity className="size-3.5" />}>
            <ActivityFeed spaceId={spaceId} />
          </Panel>
        </div>
        <LiveViewer spaceId={spaceId} />
        <div className="grid content-start gap-3">
          <Panel title="Métricas técnicas" icon={<Gauge className="size-3.5" />}>
            <div className="grid grid-cols-2 gap-3">
              <Metric label="Acerto PASS" value={fmt(t.passRatePct, 0, "%")} tone={t.passRatePct !== null ? "ok" : "default"} />
              <Metric label="Tokens" value={fmt(t.tokensConsumed)} />
              <Metric label="Diretor aprovado" value={fmt(t.directorApprovedPct, 0, "%")} />
              <Metric label="Diretor devolvido" value={fmt(t.directorReturnedPct, 0, "%")} />
              <Metric label="Consolidação" value={fmt(t.frontConsolidation[spaceId] ?? null, 0, "%")} />
              <Metric label="Conflitos auditor" value={fmt(t.auditorOpenConflicts)} tone={t.auditorOpenConflicts ? "error" : "default"} />
            </div>
          </Panel>
          <Panel title="Portão dos auditores" icon={<ShieldCheck className="size-3.5" />}>
            <ul className="grid gap-1.5">
              {STUDIO_AUDITORS.map((name) => {
                const a = auditorStatus(name);
                return (
                  <li key={name} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-[12px]">
                    <StatusDot state={a ? (a.status === "error" ? "error" : a.status === "running" ? "online" : "idle") : "idle"} pulse={a?.status === "running"} />
                    <span className="truncate">{name}</span>
                    <span className="telemetry text-[10px] text-label">{a ? fmt(a.passRatePct ?? null, 0, "%") : "--"}</span>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>
      </div>
      <StageBar stage={space.stage} />
      {space.deliveries.length > 0 && (
        <Panel title="Entregas prontas">
          <ul className="grid gap-1 text-[12px]">
            {space.deliveries.map((d) => (
              <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                {d.url ? <a href={d.url} target="_blank" rel="noreferrer" className="truncate text-gold underline">{d.title}</a> : <span className="truncate">{d.title}</span>}
                {d.sha256 && <span className="telemetry text-[10px] text-label">{d.sha256.slice(0, 12)}…</span>}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
