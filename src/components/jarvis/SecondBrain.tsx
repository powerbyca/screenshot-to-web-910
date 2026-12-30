import "@xyflow/react/dist/style.css";
import { memo, useMemo, useState } from "react";
import { Background, BackgroundVariant, Controls, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { ArrowRight, Database } from "lucide-react";
import { useJarvis } from "@/store/jarvisStore";
import { cn } from "@/lib/utils";
import { requestLocalApproval } from "./SafetyLock";
import { Awaiting, fmt, Metric, OfflineSeal, Panel, Pill } from "./primitives";

type BrainNodeData = { botId?: string; label: string; kind: "vault" | "eco" | "bot"; sub?: string; live?: boolean };

const BrainNode = memo(function BrainNode({ data }: NodeProps<Node<BrainNodeData>>) {
  return (
    <div
      className={cn(
        "rounded-lg border text-center",
        data.kind === "vault" && "glow-amber border-amber bg-surface px-4 py-3",
        data.kind === "eco" && "border-amber/40 bg-surface px-3 py-2",
        data.kind === "bot" && "rounded-full border-hairline bg-surface px-2 py-0.5",
      )}
    >
      <Handle type="target" position={Position.Top} className="!size-1 !border-0 !bg-transparent" />
      <div className={cn("whitespace-nowrap", data.kind === "vault" ? "text-[13px] font-semibold text-gold" : data.kind === "eco" ? "text-[11px] font-semibold text-titanium" : "text-[10px] text-titanium")}>
        {data.kind === "bot" && <span className={cn("mr-1 inline-block size-1.5 rounded-full", data.live ? "bg-emerald" : "bg-label/40")} />}
        {data.label}
      </div>
      {data.sub && <div className="telemetry mt-0.5 text-[9px] whitespace-nowrap text-label">{data.sub}</div>}
      <Handle type="source" position={Position.Bottom} className="!size-1 !border-0 !bg-transparent" />
    </div>
  );
});

const nodeTypes = { brain: BrainNode };

export default function SecondBrain() {
  const brain = useJarvis((s) => s.secondBrain);
  const agents = useJarvis((s) => s.fleet.agents);
  const status = useJarvis((s) => s.connection.status);
  const setUI = useJarvis((s) => s.setUI);
  const [zoom, setZoom] = useState(0.6);
  const showBots = zoom >= 0.75;

  const { nodes, edges } = useMemo(() => {
    const eco = brain.ecosystems;
    const fromBridge = brain.ecosystems.length > 0;
    const n: Node[] = [
      { id: "vault", type: "brain", position: { x: -110, y: -30 }, data: { label: "VAULT CENTRAL", kind: "vault", sub: "pgvector 2048d · Obsidian · state.db · kanban.db · Bot Limbic Memoria" } },
    ];
    const e: Edge[] = [];
    const R = 380;
    eco.forEach((ec, i) => {
      const ang = (i / eco.length) * Math.PI * 2 - Math.PI / 2;
      const ex = Math.cos(ang) * R;
      const ey = Math.sin(ang) * R;
      n.push({ id: ec.id, type: "brain", position: { x: ex - 70, y: ey - 18 }, data: { label: ec.name, kind: "eco", sub: fromBridge ? `${ec.macroBlock ? `${ec.macroBlock} · ` : ""}${ec.botIds.length} bots` : "aguardando ponte" } });
      e.push({ id: `v-${ec.id}`, source: "vault", target: ec.id, style: { stroke: "var(--amber)", strokeOpacity: 0.4 } });
      ec.botIds.forEach((bid, j) => {
        const a = agents.find((x) => x.id === bid);
        const bang = ang + ((j - (ec.botIds.length - 1) / 2) * 0.12);
        const br = R + 170 + (j % 3) * 40;
        n.push({
          id: `b-${ec.id}-${bid}`,
          type: "brain",
          position: { x: Math.cos(bang) * br - 40, y: Math.sin(bang) * br - 10 },
          data: { botId: bid, label: a?.name ?? bid, kind: "bot", live: a?.status === "running" },
          hidden: !showBots,
        });
        e.push({ id: `e-${ec.id}-${bid}`, source: ec.id, target: `b-${ec.id}-${bid}`, hidden: !showBots, style: { stroke: "var(--hairline)" } });
      });
    });
    return { nodes: n, edges: e };
  }, [brain.ecosystems, agents, showBots]);

  const cycle = [
    { label: "Vigília", value: brain.vigilia.active === null ? "--" : brain.vigilia.active ? "CAPTURANDO" : "PAUSADA", sub: `${fmt(brain.vigilia.captured)} capturas`, ok: brain.vigilia.active === true },
    { label: "Consolidação P3", value: brain.consolidacaoP3.status ?? "--", sub: brain.consolidacaoP3.lastRunAt ? new Date(brain.consolidacaoP3.lastRunAt).toLocaleString("pt-BR") : "--", ok: false },
    { label: "Poda DSPy + GEPA", value: fmt(brain.gepaMetrics.gainPct, 1, "%"), sub: `${fmt(brain.gepaMetrics.promoted)} promovidas · ${fmt(brain.gepaMetrics.discarded)} descartadas`, ok: false },
    { label: "Contradições", value: fmt(status === "offline" ? null : brain.contradictions.filter((c) => c.status === "open").length), sub: "abertas", ok: false },
  ];

  return (
    <div className="grid gap-3">
      {brain.ecosystems.length === 0 && <Awaiting>Categorias / Macro-Blocos · -- · Aguardando estrutura oficial do Predator</Awaiting>}
      <Panel title="Ciclo evolutivo em tempo real" icon={<Database className="size-3.5" />}>
        <div className="grid items-center gap-2 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">
          {cycle.map((c, i) => (
            <div key={c.label} className="contents">
              <div className="rounded border border-hairline p-3">
                <Metric label={c.label} value={c.value} sub={c.sub} tone={c.ok ? "ok" : "default"} />
              </div>
              {i < cycle.length - 1 && <ArrowRight className="mx-auto hidden size-4 text-amber md:block" />}
            </div>
          ))}
        </div>
      </Panel>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="glass relative h-[64vh] min-h-[540px] w-full overflow-hidden rounded-lg">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            forceColorMode="dark"
            fitView
            minZoom={0.15}
            maxZoom={2.5}
            onlyRenderVisibleElements
            nodesConnectable={false}
            proOptions={{ hideAttribution: true }}
            onMove={(_, vp) => setZoom(vp.zoom)}
            onNodeClick={(_, n) => {
              if (n.id.startsWith("b-")) setUI({ roomBotId: typeof n.data["botId"] === "string" ? n.data["botId"] : null });
            }}
            className="h-full w-full"
          >
            <Background variant={BackgroundVariant.Lines} gap={48} color="oklch(0.966 0.007 260.7 / 0.03)" />
            <Controls showInteractive={false} />
          </ReactFlow>
          <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-2">
            {status === "offline" && <OfflineSeal compact />}
            <Pill tone="muted">ZOOM {zoom.toFixed(2)} · {showBots ? "BOTS VISÍVEIS" : "APROXIME PARA VER BOTS"}</Pill>
          </div>
        </div>
        <Panel title="Detector de contradições">
          {brain.contradictions.length === 0 ? (
            <Awaiting>Nenhuma contradição recebida</Awaiting>
          ) : (
            <ul className="grid gap-2">
              {brain.contradictions.map((c) => (
                <li key={c.id} className="grid gap-1 rounded border border-hairline p-2 text-[12px]">
                  <div><span className="text-label">Fato antigo:</span> {c.oldFact}</div>
                  <div><span className="text-gold">Fato novo:</span> {c.newFact}</div>
                  {c.status === "open" ? (
                    <button
                      type="button"
                      onClick={() => requestLocalApproval(`Reconciliar contradição: ${c.newFact.slice(0, 60)}`, { contradictionId: c.id })}
                      className="justify-self-start rounded border border-amber/50 px-2 py-1 text-[11px] text-gold"
                    >
                      Reconciliar
                    </button>
                  ) : (
                    <Pill tone="ok">RECONCILIADA</Pill>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
