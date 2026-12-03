import { Car, LayoutDashboard, Play, PlugZap, ShieldAlert, Sparkles } from "lucide-react";
import { useJarvis } from "@/store/jarvisStore";
import { FLOW_DAILY_LIMIT, MONITORED_PORTS } from "@/types/jarvis";
import { cn } from "@/lib/utils";
import { fmt, OfflineSeal, Pill } from "./primitives";
import { NauziraBar } from "./NauziraBar";

function Cell({ label, value, tone }: { label: string; value: string; tone?: "ok" | "error" | "amber" | undefined }) {
  return (
    <div className="flex shrink-0 flex-col leading-none">
      <span className="text-[9px] tracking-[0.14em] text-label uppercase">{label}</span>
      <span
        className={cn(
          "telemetry mt-1 text-[12px] font-semibold",
          tone === "ok" && "text-emerald",
          tone === "error" && "text-carmine",
          tone === "amber" && "text-gold",
          !tone && "text-titanium",
        )}
      >
        {value}
      </span>
    </div>
  );
}

export function TelemetryBar() {
  const conn = useJarvis((s) => s.connection);
  const t = useJarvis((s) => s.telemetry);
  const mode = useJarvis((s) => s.ui.mode);
  const approvals = useJarvis((s) => s.governance.approvals.length);
  const duplicates = useJarvis((s) => s.fleet.duplicates.length);
  const setUI = useJarvis((s) => s.setUI);
  const live = conn.status === "connected" || conn.status === "degraded";

  const ram = t.ramFreeMb !== null && t.ramTotalMb !== null ? `${fmt(t.ramFreeMb / 1024, 1)}/${fmt(t.ramTotalMb / 1024, 0)}G` : "--";
  const vram = t.vramUsedMib !== null && t.vramTotalMib !== null ? `${fmt(t.vramUsedMib / 1024, 1)}/${fmt(t.vramTotalMib / 1024, 0)}G` : "--";

  return (
    <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2">
        {/* Esquerda */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <div className="truncate text-[12px] font-semibold tracking-[0.18em] text-titanium">
              JARVIS <span className="text-amber">//</span> META-OS
            </div>
            <div className="mt-1 flex items-center gap-2">
              {live ? (
                <Pill tone={conn.status === "connected" ? "ok" : "amber"}>
                  {conn.status === "connected" ? "PREDATOR CONECTADO" : "PREDATOR DEGRADADO"}
                </Pill>
              ) : conn.status === "connecting" ? (
                <Pill tone="amber">CONECTANDO…</Pill>
              ) : (
                <OfflineSeal compact />
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUI({ connectionModalOpen: true })}
            aria-label={live ? "Conexão Local" : "Conectar ao Predator"}
            className="inline-flex shrink-0 items-center gap-1.5 rounded border border-amber/50 bg-amber/10 px-2.5 py-1.5 text-[11px] font-semibold text-gold transition-colors hover:bg-amber/20"
          >
            <PlugZap className="size-3.5" />
            <span className="hidden sm:inline">{live ? "Conexão Local" : "Conectar ao Predator"}</span>
          </button>
        </div>

        {/* Direita */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setUI({ bootDone: false })}
            title="Reproduzir Abertura (com som)"
            aria-label="Reproduzir Abertura"
            className="inline-flex items-center gap-1 rounded border border-hairline px-2 py-1.5 text-[11px] text-label transition-colors hover:border-amber/50 hover:text-gold"
          >
            <Play className="size-3.5" />
            <span className="hidden xl:inline">Reproduzir Abertura</span>
          </button>
          <div className="flex rounded border border-hairline p-0.5" role="tablist" aria-label="Modo de visão">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "stage"}
              aria-label="Palco Fluido"
              onClick={() => setUI({ mode: "stage" })}
              className={cn("inline-flex items-center gap-1 rounded px-2 py-1 text-[11px]", mode === "stage" ? "bg-amber text-obsidian" : "text-label hover:text-titanium")}
            >
              <Sparkles className="size-3.5" />
              <span className="hidden md:inline">Palco Fluido</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "dashboard"}
              aria-label="Dashboard Executivo"
              onClick={() => setUI({ mode: "dashboard" })}
              className={cn("inline-flex items-center gap-1 rounded px-2 py-1 text-[11px]", mode === "dashboard" ? "bg-amber text-obsidian" : "text-label hover:text-titanium")}
            >
              <LayoutDashboard className="size-3.5" />
              <span className="hidden md:inline">Dashboard Executivo</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "automotive"}
              aria-label="Modo Automotivo BYD"
              onClick={() => setUI({ mode: "automotive" })}
              title="Modo Automotivo (BYD)"
              className={cn("inline-flex items-center gap-1 rounded px-2 py-1 text-[11px]", mode === "automotive" ? "bg-amber text-obsidian" : "text-label hover:text-titanium")}
            >
              <Car className="size-3.5" />
              <span className="hidden xl:inline">BYD</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setUI({ approvalsOpen: true })}
            className={cn(
              "inline-flex items-center gap-1 rounded border px-2 py-1.5 text-[11px] font-semibold",
              approvals > 0 ? "border-carmine/60 bg-carmine/15 text-carmine" : "border-hairline text-label hover:text-titanium",
            )}
            title="Trava Dona Nauzira"
            aria-label={`Trava Dona Nauzira: ${approvals} pendentes`}
          >
            <ShieldAlert className="size-3.5" />
            <span className="hidden md:inline">Trava Dona Nauzira</span>
            <span className="telemetry">{approvals}</span>
          </button>
        </div>

        {/* Centro — telemetria à prova de foto */}
        <div className="col-span-2 flex min-w-0 items-center gap-4 overflow-x-auto border-t border-hairline pt-2 pb-0.5 2xl:justify-between">
          <Cell label="CPU" value={fmt(t.cpuPct, 0, "%")} />
          <Cell label="RAM livre" value={ram} />
          <Cell label="RTX 5070 VRAM" value={vram} />
          <Cell label="GPU °C" value={fmt(t.gpuTempC, 0, "°")} tone={t.gpuTempC !== null && t.gpuTempC >= 85 ? "error" : undefined} />
          <Cell label="C:\ livre" value={fmt(t.diskCFreeGb, 0, "G")} />
          <Cell label="E:\ livre" value={fmt(t.diskEFreeGb, 0, "G")} />
          <div className="flex shrink-0 items-center gap-1">
            {MONITORED_PORTS.map((p) => {
              const st = t.ports[p];
              const label = p === 3000 ? (st === "free" ? ":3000 FREE" : st === "open" ? ":3000 OCUPADA" : ":3000 --") : `:${p}`;
              return (
                <Pill key={p} tone={st === "open" ? (p === 3000 ? "error" : "ok") : st === "free" ? "ok" : st === "closed" ? "error" : "muted"}>
                  {label}
                </Pill>
              );
            })}
          </div>
          <Cell label="MCP" value={fmt(t.mcpProcesses)} />
          <Cell label="Crons" value={fmt(t.activeCrons)} />
          <Cell label="Otimização" value={fmt(t.optimizationPct, 0, "%")} tone={t.optimizationPct !== null ? "amber" : undefined} />
          <Cell label="Acerto PASS" value={fmt(t.passRatePct, 0, "%")} tone={t.passRatePct !== null ? "ok" : undefined} />
          <Cell label="Diretor" value={fmt(t.directorApprovedPct, 0, "%")} />
          <Cell label="Auditor" value={fmt(t.auditorConvergentPct, 0, "%")} />
          <Cell label="Flow" value={`${fmt(t.flowDailyUsed)}/${FLOW_DAILY_LIMIT}d`} />
          <Cell label="Tokens" value={t.tokensConsumed === null ? "--" : t.tokensConsumed.toLocaleString("pt-BR")} />
          <Cell label="Duplicidades" value={live ? fmt(duplicates) : "--"} tone={live && duplicates > 0 ? "error" : undefined} />
          <Cell label="Watchdog" value={t.watchdog === null ? "--" : t.watchdog === "ok" ? "OK" : "ALERTA"} tone={t.watchdog === "ok" ? "ok" : t.watchdog === "alert" ? "error" : undefined} />
        </div>
      </div>
      <NauziraBar />
    </header>
  );
}
