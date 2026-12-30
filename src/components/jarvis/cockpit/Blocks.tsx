import type { ReactNode } from "react";
import { Boxes, HeartPulse, ListTodo, PackageCheck, ShieldCheck, Wallet } from "lucide-react";
import { useJarvis } from "@/store/jarvisStore";
import type { SnapshotBlockId } from "@/types/jarvis";
import { DELIVERIES_PATH, QUOTA_PLANS, QUOTA_RENEWAL_DAY } from "@/lib/catalog";
import { formatBRL, portTone, renewalStatus, verdictTone, type Tone } from "@/lib/snapshot";
import { cn } from "@/lib/utils";
import { Awaiting, fmt, Metric, Panel, Pill } from "../primitives";

const useSnap = () => useJarvis((s) => s.snapshot.data);
const Wait = () => <Awaiting>Aguardando snapshot</Awaiting>;
const metricTone = (t: Tone): "ok" | "error" | "amber" | "default" => (t === "muted" ? "default" : t);
const yesNo = (v: boolean | null) => (v === null ? "--" : String(v));

export function MesaBlock({ hero }: { hero?: boolean }) {
  const snap = useSnap();
  const m = snap?.present.mesa ? snap.mesa : null;
  return (
    <Panel
      title="B1 · Mesa 1-Clique"
      icon={<PackageCheck className="size-3.5" />}
      right={m && m.count !== null ? <Pill tone={m.count > 0 ? "amber" : "muted"}>{m.count > 0 ? "PRONTO PARA 1-CLIQUE" : "MESA VAZIA"}</Pill> : null}
    >
      {!m ? (
        <Wait />
      ) : (
        <div className={cn("grid gap-3", hero && "sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start")}>
          <div className="min-w-0">
            <div className={cn("telemetry leading-none font-semibold text-gold", hero ? "text-5xl" : "text-4xl")}>{fmt(m.count)}</div>
            <div className="mt-1.5 text-[11px] text-label">pacotes aprovados em</div>
            <div className="telemetry text-[10px] break-all text-titanium/80">{m.path ?? DELIVERIES_PATH}</div>
          </div>
          {m.folders.length === 0 ? (
            <div className="text-[11px] text-label">Nenhuma subpasta listada no snapshot.</div>
          ) : (
            <ul className="grid max-h-44 min-w-0 gap-1 overflow-y-auto pr-1">
              {m.folders.map((f) => (
                <li key={f.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded border border-hairline px-2 py-1">
                  <span className="telemetry text-[11px] [overflow-wrap:anywhere] text-titanium">{f.name}</span>
                  {f.status && <Pill tone="muted">{f.status}</Pill>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}

export function RegistryBlock() {
  const snap = useSnap();
  const r = snap?.present.registry ? snap.registry : null;
  return (
    <Panel title="B2 · Inventário & Ensino 1-por-1" icon={<Boxes className="size-3.5" />}>
      {!r ? (
        <Wait />
      ) : (
        <div className="grid gap-3">
          <div className="grid grid-cols-3 gap-2">
            <Metric label="Itens" value={fmt(r.totalItems)} />
            <Metric label="Com MP4" value={fmt(r.comprovadoMp4)} tone={r.comprovadoMp4 ? "ok" : "default"} />
            <Metric label="Aguardam MP4" value={fmt(r.instaladoAguardandoMp4)} tone={r.instaladoAguardandoMp4 ? "amber" : "default"} />
          </div>
          <div className="rounded border border-hairline p-2">
            <div className="text-[12px] text-titanium">
              <span className="telemetry font-semibold text-gold">{fmt(r.certifiedSkills)}</span> skills certificadas ·{" "}
              <span className="telemetry font-semibold text-gold">{fmt(r.readOnlyFiles)}</span> arquivos ReadOnly
            </div>
            {[...r.certifiedSkillNames, ...r.readOnlyFileNames].length > 0 && (
              <ul className="telemetry mt-1.5 grid gap-0.5 text-[10px] text-label">
                {[...r.certifiedSkillNames, ...r.readOnlyFileNames].map((n, i) => (
                  <li key={`${n}-${i}`} className="break-all">{n}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}

export function KanbanBlock() {
  const snap = useSnap();
  const k = snap?.present.kanban ? snap.kanban : null;
  const integrityOk = k?.integrityCheck ? /^ok$/i.test(k.integrityCheck) : null;
  return (
    <Panel
      title="B3 · Kanban & REQ_INSUMO"
      icon={<ListTodo className="size-3.5" />}
      right={k?.integrityCheck ? <Pill tone={integrityOk ? "ok" : "error"}>integrity {k.integrityCheck}</Pill> : null}
    >
      {!k ? (
        <Wait />
      ) : (
        <div className="grid gap-3">
          <div className="grid grid-cols-3 gap-2">
            <Metric label="Tasks" value={fmt(k.tasks)} />
            <Metric label="Eventos" value={fmt(k.taskEvents)} />
            <Metric label="Runs" value={fmt(k.taskRuns)} />
          </div>
          <div>
            <div className="mb-1 text-[10px] tracking-[0.12em] text-label uppercase">Últimas tasks</div>
            {k.recent.length === 0 ? (
              <div className="text-[11px] text-label">Nenhuma task listada no snapshot.</div>
            ) : (
              <ul className="grid max-h-64 gap-1 overflow-y-auto pr-1">
                {k.recent.map((t, i) => (
                  <li key={`${t.id ?? "t"}-${i}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded border border-hairline px-2 py-1">
                    <div className="min-w-0">
                      <div className="text-[12px] leading-snug text-titanium">{t.title ?? "--"}</div>
                      <div className="telemetry truncate text-[10px] text-label">
                        {[t.id, t.assignee, t.updatedAt].filter(Boolean).join(" · ") || "--"}
                      </div>
                    </div>
                    {t.status && <Pill tone="muted">{t.status}</Pill>}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <div className="mb-1 text-[10px] tracking-[0.12em] text-label uppercase">REQ_INSUMO</div>
            {k.reqInsumo.length === 0 ? (
              <div className="text-[11px] text-label">Nenhum comentário REQ_INSUMO no snapshot.</div>
            ) : (
              <ul className="grid max-h-40 gap-1 overflow-y-auto pr-1">
                {k.reqInsumo.map((c, i) => (
                  <li key={i} className="rounded border border-hairline px-2 py-1">
                    <div className="text-[12px] text-titanium">{c.text}</div>
                    <div className="telemetry text-[10px] text-label">{[c.taskId, c.author, c.at].filter(Boolean).join(" · ")}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}

export function AuditBlock() {
  const snap = useSnap();
  const a = snap?.present.audit ? snap.audit : null;
  return (
    <Panel title="B4 · Auditoria Grill V2 & Hardware" icon={<ShieldCheck className="size-3.5" />}>
      {!a ? (
        <Wait />
      ) : (
        <div className="grid gap-3">
          {a.statuses.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {a.statuses.map((s) => (
                <Pill key={s} tone={s.startsWith("PASS") ? "ok" : "error"}>{s}</Pill>
              ))}
            </div>
          )}
          <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
            <Metric label="Grill" value={a.grillVerdict ?? "--"} tone={metricTone(verdictTone(a.grillVerdict))} />
            <Metric label="WPA_RC" value={fmt(a.wpaRc)} tone={a.wpaRc === null ? "default" : a.wpaRc === 0 ? "ok" : "error"} />
            <Metric label="YAMLs" value={fmt(a.yamls)} />
          </div>
          <div className="rounded border border-hairline p-2">
            <div className="mb-1 text-[10px] tracking-[0.12em] text-label uppercase">CamoFox :9377</div>
            <dl className="telemetry grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 text-[11px]">
              <dt className="truncate text-label">activeTabs</dt>
              <dd className="text-titanium">{fmt(a.camofox.activeTabs)}</dd>
              <dt className="truncate text-label">browserRunning</dt>
              <dd className="text-titanium">{yesNo(a.camofox.browserRunning)}</dd>
              <dt className="truncate text-label">crash_report_enabled</dt>
              <dd className="text-titanium">{yesNo(a.camofox.crashReportEnabled)}</dd>
            </dl>
          </div>
        </div>
      )}
    </Panel>
  );
}

export function FinanceBlock() {
  const snap = useSnap();
  const f = snap?.present.finance ? snap.finance : null;
  const renewal = renewalStatus(new Date());
  return (
    <Panel title="B5 · Financeiro Real & Cotas" icon={<Wallet className="size-3.5" />}>
      <div className="grid gap-3">
        {!f ? (
          <Wait />
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Metric label="A receber" value={formatBRL(f.valorAReceberBrl)} />
            <Metric label="Ganho possível" value={formatBRL(f.possibilidadeGanhoBrl)} />
            <Metric label="Tempo médio/escopo" value={fmt(f.tempoMedioEscopoHoras, 1, " h")} className="col-span-2" />
          </div>
        )}
        <div className="rounded border border-hairline p-2">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <div className="truncate text-[10px] tracking-[0.12em] text-label uppercase">Renovação · dia {QUOTA_RENEWAL_DAY}</div>
            <Pill tone={renewal.alert || renewal.dueToday ? "amber" : "muted"}>
              {renewal.dueToday ? "RENOVA HOJE" : renewal.alert ? `ALERTA · ${renewal.daysLeft} d` : `em ${renewal.daysLeft} d`}
            </Pill>
          </div>
          <ul className="mt-1.5 grid gap-1.5">
            {QUOTA_PLANS.map((p) => (
              <li key={p.group}>
                <div className="text-[12px] text-titanium">{p.group}</div>
                <div className="telemetry text-[10px] text-label">{p.items.join(" · ")}</div>
              </li>
            ))}
            {f?.quotas.map((q) => (
              <li key={q.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-[12px]">
                <span className="truncate text-titanium">{q.name}</span>
                <span className="telemetry text-gold">{fmt(q.remaining)}{q.limit !== null ? ` / ${fmt(q.limit)}` : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  );
}

export function SnapshotBlock({ id }: { id: SnapshotBlockId }) {
  switch (id) {
    case "mesa":
      return <MesaBlock hero />;
    case "registry":
      return <RegistryBlock />;
    case "kanban":
      return <KanbanBlock />;
    case "audit":
      return <AuditBlock />;
    case "finance":
      return <FinanceBlock />;
  }
}

function StatCard({ icon, label, value, sub, tone }: { icon: ReactNode; label: string; value: string; sub: string; tone?: Tone }) {
  return (
    <div className="glass min-w-0 rounded-xl p-4">
      <div className="flex min-w-0 items-center gap-2 text-[11px] tracking-[0.14em] text-label uppercase">
        <span className="shrink-0 text-amber">{icon}</span>
        <span className="min-w-0 leading-snug">{label}</span>
      </div>
      <div
        className={cn(
          "telemetry mt-2 text-3xl leading-none font-semibold",
          tone === "ok" ? "text-emerald" : tone === "error" ? "text-carmine" : "text-titanium",
        )}
      >
        {value}
      </div>
      <div className="telemetry mt-2 text-[11px] leading-snug [overflow-wrap:anywhere] text-label">{sub}</div>
    </div>
  );
}

/** Desktop-only on-demand cards; never rendered in the car. */
export function BydCards() {
  const snap = useSnap();
  const lastFinishedAt = useJarvis((s) => s.run.lastFinishedAt);
  const wait = "Aguardando snapshot";
  const ports = snap?.telemetry.ports ?? [];
  const up = ports.filter((p) => portTone(p.status) === "ok").length;
  const down = ports.some((p) => portTone(p.status) === "error");
  const grill = snap?.audit.grillVerdict ?? snap?.telemetry.grillVerdict ?? null;
  return (
    <>
      <StatCard
        icon={<PackageCheck className="size-4" />}
        label="Última Execução"
        value={lastFinishedAt === null ? "--" : new Date(lastFinishedAt).toLocaleTimeString("pt-BR")}
        sub={lastFinishedAt === null ? "Aguardando execução real" : new Date(lastFinishedAt).toLocaleDateString("pt-BR")}
      />
      <StatCard
        icon={<ListTodo className="size-4" />}
        label="Tarefas Kanban"
        value={snap?.present.kanban ? fmt(snap.kanban.tasks) : "--"}
        sub={snap?.present.kanban ? `integrity ${snap.kanban.integrityCheck ?? "--"} · REQ_INSUMO ${snap.kanban.reqInsumo.length}` : wait}
      />
      <StatCard
        icon={<HeartPulse className="size-4" />}
        label="Saúde & Serviços"
        value={ports.length > 0 ? `${up}/${ports.length}` : "--"}
        sub={snap ? `Grill ${grill ?? "--"} · WPA_RC ${fmt(snap.audit.wpaRc ?? snap.telemetry.wpaRc)}` : wait}
        {...(ports.length > 0 ? { tone: down ? ("error" as const) : up === ports.length ? ("ok" as const) : ("muted" as const) } : {})}
      />
    </>
  );
}
