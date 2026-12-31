import { Car, Gauge, LayoutDashboard, Monitor, Play, PlugZap, ShieldAlert, Smartphone, Sparkles, Tv, type LucideIcon } from "lucide-react";
import { useJarvis } from "@/store/jarvisStore";
import { FLOW_DAILY_LIMIT, MONITORED_PORTS, type BydOrientation, type DeviceProfile, type ViewMode } from "@/types/jarvis";
import { PORT_NAMES } from "@/lib/catalog";
import { portTone, verdictTone, type Tone } from "@/lib/snapshot";
import { cn } from "@/lib/utils";
import { fmt, OfflineSeal, Pill } from "./primitives";
import { SafetyLock } from "./SafetyLock";
import { SnapshotLoader } from "./cockpit/Controls";
import { useRef, useState } from "react";
import type { HudVisualMode } from "@/hooks/use-hud-visual";

function Cell({ label, value, tone }: { label: string; value: string; tone?: Tone | undefined }) {
  return (
    <div className="flex shrink-0 flex-col leading-none">
      <span className="text-[9px] tracking-[0.14em] text-label uppercase">{label}</span>
      <span
        className={cn(
          "telemetry mt-1 text-[12px] font-semibold",
          tone === "ok" && "text-emerald",
          tone === "error" && "text-carmine",
          tone === "amber" && "text-gold",
          (!tone || tone === "muted") && "text-titanium",
        )}
      >
        {value}
      </span>
    </div>
  );
}

const PROFILES: { id: DeviceProfile; label: string; icon: LucideIcon }[] = [
  { id: "predator", label: "Predator", icon: Monitor },
  { id: "s23", label: "S23 Ultra", icon: Smartphone },
  { id: "byd", label: "BYD DiLink", icon: Car },
  { id: "tv", label: "Smart TV", icon: Tv },
];
const VIEWS: { id: ViewMode; label: string; icon: LucideIcon }[] = [
  { id: "cockpit", label: "Cockpit", icon: Gauge },
  { id: "stage", label: "Palco Fluido", icon: Sparkles },
  { id: "dashboard", label: "Espaços", icon: LayoutDashboard },
];
const BYD_ORIENTATIONS: { id: BydOrientation; label: string; short: string }[] = [
  { id: "auto", label: "BYD Automático (segue a rotação da tela)", short: "Auto" },
  { id: "landscape", label: "BYD Horizontal", short: "Horizontal" },
  { id: "portrait", label: "BYD Vertical", short: "Vertical" },
];

/** Ordem fixa de exibição das portas vigiadas; desconhecidas vão para o fim. */
const portRank = (port: number) => {
  const i = (MONITORED_PORTS as readonly number[]).indexOf(port);
  return i < 0 ? MONITORED_PORTS.length : i;
};

const tab = (on: boolean) =>
  cn("inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[11px] transition-colors", on ? "bg-amber/15 text-gold" : "text-label hover:text-titanium");

export function TelemetryBar({ hudVisualMode, onVisualModeChange }: { hudVisualMode: HudVisualMode; onVisualModeChange: (mode: HudVisualMode) => void }) {
  const [telemetryOpen, setTelemetryOpen] = useState(true);
  const drag = useRef<{ x: number; scroll: number } | null>(null);
  const conn = useJarvis((s) => s.connection);
  const t = useJarvis((s) => s.telemetry);
  const snap = useJarvis((s) => s.snapshot.data);
  const mode = useJarvis((s) => s.ui.mode);
  const profile = useJarvis((s) => s.ui.profile);
  const bydOrientation = useJarvis((s) => s.ui.bydOrientation);
  const approvals = useJarvis((s) => s.governance.approvals.length);
  const duplicates = useJarvis((s) => s.fleet.duplicates.length);
  const setUI = useJarvis((s) => s.setUI);
  const live = conn.status === "connected" || conn.status === "degraded";

  // Snapshot real tem prioridade; sem ele, só a leitura viva da ponte; sem os dois, `--`.
  const ramFree = snap?.telemetry.ramFreeMb ?? t.ramFreeMb;
  const ramTotal = snap?.telemetry.ramTotalMb ?? t.ramTotalMb;
  const cuda = snap?.telemetry.cudaMib ?? t.vramUsedMib;
  const wpaRc = snap ? (snap.telemetry.wpaRc ?? snap.audit.wpaRc) : null;
  const grill = snap ? (snap.telemetry.grillVerdict ?? snap.audit.grillVerdict) : null;
  const ram = ramFree !== null && ramTotal !== null ? `${fmt(ramFree / 1024, 1)}/${fmt(ramTotal / 1024, 0)}G` : ramFree !== null ? `${fmt(ramFree / 1024, 1)}G` : "--";
  const ports = [...new Set([...MONITORED_PORTS, 8650, ...(snap?.telemetry.ports.map((p) => p.port) ?? [])])].sort((a, b) => portRank(a) - portRank(b)).map((p) => {
          const received = snap?.telemetry.ports.find((item) => item.port === p);
          const monitored = MONITORED_PORTS.find((item) => item === p);
          const st = received?.status ?? (monitored === undefined ? null : t.ports[monitored]) ?? null;
          const tone: Tone = st === null ? "muted" : p === 3000 ? (st === "open" ? "error" : "ok") : portTone(st);
          return { port: p, name: PORT_NAMES[p] ?? received?.name ?? null, status: st, tone };
        });

  return (
    <header className="hud-header glass sticky top-0 z-40 border-x-0 border-t-0">
      <div className="hud-header-layout grid gap-y-2 px-3 py-2">
        <div className="hud-header-top grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
          <div className="hud-brand flex min-w-0 items-center gap-3">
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
              className="inline-flex shrink-0 items-center gap-1.5 rounded border border-amber/40 bg-amber/10 px-2.5 py-1.5 text-[11px] font-medium text-gold transition-colors hover:bg-amber/20"
            >
              <PlugZap className="size-3.5" />
              <span className="hidden sm:inline">{live ? "Conexão Local" : "Conectar ao Predator"}</span>
            </button>
          </div>
          <div className="hud-actions flex items-center gap-1.5">
            <SnapshotLoader />
            <button
              type="button"
              onClick={() => setUI({ bootDone: false })}
              title="Reproduzir Abertura (com som)"
              aria-label="Reproduzir Abertura"
              className="inline-flex items-center gap-1 rounded border border-hairline px-2 py-1.5 text-[11px] text-label transition-colors hover:border-amber/50 hover:text-gold"
            >
              <Play className="size-3.5" />
              <span className="hidden 2xl:inline">Reproduzir Abertura</span>
            </button>
            <button
              type="button"
              onClick={() => setUI({ approvalsOpen: true })}
              className={cn(
                "inline-flex items-center gap-1 rounded border px-2 py-1.5 text-[11px] font-semibold",
                approvals > 0 ? "border-carmine/60 bg-carmine/15 text-carmine" : "border-hairline text-label hover:text-titanium",
              )}
              title="Trava de Segurança"
              aria-label={`Trava de Segurança: ${approvals} pendentes`}
            >
              <ShieldAlert className="size-3.5" />
              <span className="hidden md:inline">Trava de Segurança</span>
              <span className="telemetry">{approvals}</span>
            </button>
            <button type="button" aria-label="Modo Apresentação" title="Modo Apresentação" onClick={() => setUI({ mode: "stage", presentation: true })} className="ctl h-7 rounded px-2">≡</button>
            <button type="button" aria-label="Cinema / Clássico" aria-pressed={hudVisualMode === "cinema"} title="Alternar Cinema / Clássico" onClick={() => onVisualModeChange(hudVisualMode === "cinema" ? "classic" : "cinema")} className="ctl h-7 rounded px-2 text-gold">{hudVisualMode === "cinema" ? "Cinema" : "Clássico"}</button>
            <button type="button" aria-label={telemetryOpen ? "Recolher telemetria" : "Expandir telemetria"} aria-expanded={telemetryOpen} aria-controls="hud-telemetry" onClick={() => setTelemetryOpen((v) => !v)} className="ctl h-7 rounded px-2">{telemetryOpen ? "⌃" : "⌄"}</button>
          </div>
        </div>

        {/* Perfis proporcionais + visão */}
        <div className="hud-selectors scrollbar-none flex min-w-0 items-center gap-2 overflow-x-auto">
          <div className="hud-devices flex shrink-0 items-center gap-1">
          <div className="hud-profiles flex shrink-0 rounded border border-hairline p-0.5" role="tablist" aria-label="Perfil de tela">
            {PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={profile === p.id}
                aria-label={p.label}
                title={p.label}
                onClick={() => setUI(p.id === "byd" || p.id === "tv" ? { profile: p.id, mode: "cockpit" } : { profile: p.id })}
                className={tab(profile === p.id)}
              >
                <p.icon className="size-3.5" />
                <span className="hidden sm:inline">{p.label}</span>
              </button>
            ))}
          </div>
          {profile === "byd" && (
            <div className="hud-orientation flex shrink-0 rounded border border-hairline p-0.5" role="tablist" aria-label="Orientação do BYD">
              {BYD_ORIENTATIONS.map((o) => (
                <button key={o.id} type="button" role="tab" aria-selected={bydOrientation === o.id} aria-label={o.label} title={o.label} onClick={() => setUI({ bydOrientation: o.id })} className={tab(bydOrientation === o.id)}>
                  {o.short}
                </button>
              ))}
            </div>
          )}
          </div>
          <div className="hud-views ml-auto flex shrink-0 rounded border border-hairline p-0.5" role="tablist" aria-label="Modo de visão">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" role="tab" aria-selected={mode === v.id} aria-label={v.label} title={v.label} onClick={() => setUI({ mode: v.id })} className={tab(mode === v.id)}>
                <v.icon className="size-3.5" />
                <span className="hidden md:inline">{v.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Telemetria compacta à prova de foto */}
        <div id="hud-telemetry" aria-label="Faixa de telemetria" data-collapsed={!telemetryOpen} className="hud-telemetry scrollbar-none flex min-w-0 items-center gap-4 overflow-x-auto border-t border-hairline pt-2 pb-0.5"
          tabIndex={telemetryOpen ? 0 : -1}
          onWheel={(e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY; }}
          onPointerDown={(e) => { if (e.pointerType !== "mouse") return; drag.current = { x: e.clientX, scroll: e.currentTarget.scrollLeft }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (drag.current) e.currentTarget.scrollLeft = drag.current.scroll - (e.clientX - drag.current.x); }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          <Cell label="RAM livre" value={ram} />
          <Cell label="CUDA" value={fmt(cuda, 0, " MiB")} />
          <div className="flex shrink-0 items-center gap-1" aria-label="Portas">
            {ports.map((p) => (
              <Pill key={p.port} tone={p.tone} className="gap-1">
                :{p.port}
                {p.name && p.port !== 3000 && <span className="opacity-75">{p.name}</span>}
                {p.status && p.status !== "open" && <span className="opacity-75">· {p.status}</span>}
              </Pill>
            ))}
          </div>
          <Cell label="WPA_RC" value={fmt(wpaRc)} tone={wpaRc === null ? undefined : wpaRc === 0 ? "ok" : "error"} />
          <Cell label="Veredito Grill" value={grill ?? "--"} tone={verdictTone(grill)} />
          {live && (
            <>
              <Cell label="CPU" value={fmt(t.cpuPct, 0, "%")} />
              <Cell label="GPU °C" value={fmt(t.gpuTempC, 0, "°")} tone={t.gpuTempC !== null && t.gpuTempC >= 85 ? "error" : undefined} />
              <Cell label="C:\ livre" value={fmt(t.diskCFreeGb, 0, "G")} />
              <Cell label="E:\ livre" value={fmt(t.diskEFreeGb, 0, "G")} />
              <Cell label="MCP" value={fmt(t.mcpProcesses)} />
              <Cell label="Crons" value={fmt(t.activeCrons)} />
              <Cell label="Acerto PASS" value={fmt(t.passRatePct, 0, "%")} tone={t.passRatePct !== null ? "ok" : undefined} />
              <Cell label="Flow" value={`${fmt(t.flowDailyUsed)}/${FLOW_DAILY_LIMIT}d`} />
              <Cell label="Tokens" value={t.tokensConsumed === null ? "--" : t.tokensConsumed.toLocaleString("pt-BR")} />
              <Cell label="Duplicidades" value={fmt(duplicates)} tone={duplicates > 0 ? "error" : undefined} />
              <Cell label="Watchdog" value={t.watchdog === null ? "--" : t.watchdog === "ok" ? "OK" : "ALERTA"} tone={t.watchdog === "ok" ? "ok" : t.watchdog === "alert" ? "error" : undefined} />
            </>
          )}
        </div>
      </div>
      <SafetyLock />
    </header>
  );
}
