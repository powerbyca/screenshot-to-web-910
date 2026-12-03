import { lazy, Suspense, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { BookOpenCheck, ExternalLink, Globe2, Search, Wallet } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useJarvis } from "@/store/jarvisStore";
import { BIBLE_BLOCK_TITLES, FINANCE_SHORTCUTS } from "@/lib/catalog";
import type { QueuePriority } from "@/types/jarvis";
import { cn } from "@/lib/utils";
import { fmt, Metric, Panel } from "./primitives";

const SatelliteGlobe = lazy(() => import("./SatelliteGlobe"));

function Bible() {
  const g = useJarvis((s) => s.governance);
  const [q, setQ] = useState("");
  const blocks = g.bibleBlocks.map((b) => ({ ...b, title: b.title ?? BIBLE_BLOCK_TITLES[b.id] ?? null })).filter((b) => !q || b.id.includes(q) || (b.title ?? "").toLowerCase().includes(q.toLowerCase()) || (b.summary ?? "").toLowerCase().includes(q.toLowerCase()));
  const sem = g.semaphore;
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 md:grid-cols-3">
        <Panel title="Semáforo">
          <div className="flex items-center gap-3">
            {(["verde", "amarelo", "vermelho"] as const).map((c) => (
              <span
                key={c}
                className={cn(
                  "size-6 rounded-full border border-hairline",
                  sem === c && c === "verde" && "bg-emerald",
                  sem === c && c === "amarelo" && "bg-amber",
                  sem === c && c === "vermelho" && "bg-carmine",
                  sem !== c && "bg-surface-2",
                )}
                aria-label={c}
              />
            ))}
            <span className="telemetry text-[12px] text-label">{sem ? sem.toUpperCase() : "--"}</span>
          </div>
        </Panel>
        <Panel title="Cliente Zero">
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} className={cn("h-3 flex-1 rounded-sm", g.clientZero !== null && n <= g.clientZero ? "bg-amber" : "bg-surface-2")} />
            ))}
            <span className="telemetry ml-2 text-[13px]">{g.clientZero ?? "--"}/5</span>
          </div>
        </Panel>
        <Panel title="Auditoria Tripla Conflitante">
          <div className="grid grid-cols-3 gap-2">
            <Metric label="1 · S23 Ultra" value={fmt(g.tripleAudit.s23, 0, "%")} />
            <Metric label="2 · Antigravity" value={fmt(g.tripleAudit.antigravity, 0, "%")} />
            <Metric label="3 · Hermes" value={fmt(g.tripleAudit.hermes, 0, "%")} />
          </div>
          {g.tripleAudit.divergences.length > 0 && (
            <ul className="mt-2 grid gap-1">
              {g.tripleAudit.divergences.map((d, i) => (
                <li key={i} className="text-[11px] text-carmine">⚠ {d}</li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <Panel title="Fila de trabalho">
        <div className="grid gap-2 md:grid-cols-4">
          {(["P0", "P1", "P2", "P3"] as QueuePriority[]).map((p) => (
            <div key={p} className="min-w-0 rounded border border-hairline p-2">
              <div className="mb-1 flex items-center justify-between">
                <span className={cn("telemetry text-[12px] font-semibold", p === "P0" ? "text-carmine" : "text-gold")}>{p}</span>
                <span className="telemetry text-[11px] text-label">{g.queue[p].length}</span>
              </div>
              {g.queue[p].length === 0 ? (
                <div className="telemetry text-[10px] text-label">--</div>
              ) : (
                <ul className="grid gap-1">
                  {g.queue[p].map((t) => (
                    <li key={t.id} className="truncate text-[12px]">{t.title}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </Panel>
      <Panel
        title="Bíblia Matriz V2.3 · Blocos 00–35"
        right={
          <label className="flex items-center gap-1 rounded border border-hairline px-2">
            <Search className="size-3.5 text-label" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar bloco" className="h-7 w-32 bg-transparent text-[12px] outline-hidden" />
          </label>
        }
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {blocks.map((b) => (
            <div key={b.id} className="min-w-0 rounded border border-hairline p-2" title={b.summary}>
              <div className="telemetry text-[11px] text-gold">BLOCO {b.id}</div>
              <div className="line-clamp-2 min-h-8 text-[12px] leading-4 text-titanium" title={b.title ?? undefined}>{b.title ?? "aguardando ponte"}</div>
              <div className="telemetry mt-1 text-[10px] text-label">{b.status ?? "-- · aguardando ponte"}</div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function Finance() {
  const f = useJarvis((s) => s.governance.finance);
  const money = (v: number | null) => (v === null ? "--" : v.toLocaleString("pt-BR", { style: "currency", currency: f.currency }));
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Panel title="Previsão interna local">
          <Metric label="Estimativa (não é receita)" value={money(f.forecastInternal)} tone="amber" />
        </Panel>
        <Panel title="Receita confirmada · read-only">
          <Metric label="Confirmada nas plataformas" value={money(f.confirmedRevenue)} />
        </Panel>
      </div>
      <Panel title="Cartões de atalho oficiais · Protocolo Dona Nauzira (Bloco 19)">
        <p className="mb-3 text-[12px] text-label">Abrem o site oficial em nova aba segura. O Meta-OS não faz login nem raspagem bancária.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {FINANCE_SHORTCUTS.map((s) => (
            <a
              key={s.label}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded border border-hairline p-3 text-[13px] hover:border-amber/50"
            >
              <span className="truncate">{s.label}</span>
              <ExternalLink className="size-3.5 shrink-0 text-label" />
            </a>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export function BibleView() {
  return (
    <Tabs defaultValue="bible" className="grid gap-3">
      <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
        <TabsTrigger value="bible" className="gap-1"><BookOpenCheck className="size-3.5" /> Bíblia Matriz</TabsTrigger>
        <TabsTrigger value="globe" className="gap-1"><Globe2 className="size-3.5" /> Globo Satélite</TabsTrigger>
        <TabsTrigger value="finance" className="gap-1"><Wallet className="size-3.5" /> Financeiro</TabsTrigger>
      </TabsList>
      <TabsContent value="bible"><Bible /></TabsContent>
      <TabsContent value="globe">
        <ClientOnly fallback={<div className="glass h-[72vh] min-h-[540px] rounded-lg" />}>
          <Suspense fallback={<div className="glass h-[72vh] min-h-[540px] rounded-lg" />}>
            <SatelliteGlobe />
          </Suspense>
        </ClientOnly>
      </TabsContent>
      <TabsContent value="finance"><Finance /></TabsContent>
    </Tabs>
  );
}

