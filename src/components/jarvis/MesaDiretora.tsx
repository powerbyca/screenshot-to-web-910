import "@xyflow/react/dist/style.css";
import { memo, useMemo, useState } from "react";
import { Background, BackgroundVariant, Controls, Handle, MiniMap, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { Search } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useJarvis } from "@/store/jarvisStore";
import { findNameCollisions } from "@/lib/fleet";
import type { Agent, AgentPrefix, Handoff } from "@/types/jarvis";
import { cn } from "@/lib/utils";
import { Awaiting, OfflineSeal, Panel, Pill } from "./primitives";

const RING_R = { 0: 0, 1: 280, 2: 560, 3: 900 } as const;
const AUDIT_CENTER = { x: 1350, y: 0 };
const AUDIT_R = 220;
const PREFIXES: AgentPrefix[] = ["Ceo", "Dir", "Sup", "Qa", "Bot", "Cel", "Ext"];

type AgentNodeData = { agent: Agent; duplicate: boolean; dim: boolean };
type RingNodeData = { label: string; r: number };

const AgentNode = memo(function AgentNode({ data }: NodeProps<Node<AgentNodeData>>) {
  const a = data.agent;
  const parked = a.status === "parked" || a.status === "scale_to_zero";
  return (
    <div
      className={cn(
        "flex max-w-[170px] items-center gap-1.5 rounded-full border bg-surface px-2 py-1 text-[10px] transition-opacity",
        data.duplicate ? "border-carmine text-carmine" : a.status === "error" ? "border-carmine/70" : a.status === "running" ? "border-emerald/60" : "border-hairline",
        (parked || data.dim) && "opacity-35",
      )}
      title={`${a.name}${a.task ? ` · ${a.task}` : ""}${a.model ? ` · ${a.model}` : ""}`}
    >
      <Handle type="target" position={Position.Top} className="!size-1 !border-0 !bg-transparent" />
      <span className={cn("size-2 shrink-0 rounded-full", a.status === "running" ? "animate-pulse-emerald bg-emerald" : a.status === "error" ? "bg-carmine" : "bg-label/40")} />
      <span className="truncate text-titanium in-[.zoom-far]:hidden">{a.name}</span>
      {a.status === "running" && a.progressPct !== undefined && <span className="telemetry text-emerald in-[.zoom-far]:hidden">{Math.round(a.progressPct)}%</span>}
      <Handle type="source" position={Position.Bottom} className="!size-1 !border-0 !bg-transparent" />
    </div>
  );
});

const RingNode = memo(function RingNode({ data }: NodeProps<Node<RingNodeData>>) {
  return (
    <div className="pointer-events-none relative" style={{ width: data.r * 2, height: data.r * 2 }}>
      <div className="absolute inset-0 rounded-full border border-dashed border-amber/15" />
      <span className="telemetry absolute left-1/2 -translate-x-1/2 text-[26px] tracking-[0.25em] whitespace-nowrap text-label/70" style={{ top: -40 }}>
        {data.label}
      </span>
    </div>
  );
});

const nodeTypes = { agent: AgentNode, ring: RingNode };

function placeOnRing(list: Agent[], r: number, cx = 0, cy = 0) {
  return list.map((a, i) => {
    const ang = (i / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2;
    return { a, x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r };
  });
}

export default function MesaDiretora() {
  const fleet = useJarvis((s) => s.fleet);
  const status = useJarvis((s) => s.connection.status);
  const setUI = useJarvis((s) => s.setUI);
  const [query, setQuery] = useState("");
  const [prefixFilter, setPrefixFilter] = useState<AgentPrefix | null>(null);
  const [far, setFar] = useState(false);
  const [selHandoff, setSelHandoff] = useState<Handoff | null>(null);

  const duplicates = useMemo(() => {
    const local = findNameCollisions(fleet.agents);
    const all = [...fleet.duplicates, ...local];
    const seen = new Set<string>();
    return all.filter((d) => {
      const k = [d.a, d.b].sort().join("|");
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [fleet.agents, fleet.duplicates]);
  const dupNames = useMemo(() => new Set(duplicates.flatMap((d) => [d.a, d.b])), [duplicates]);

  const { nodes, edges } = useMemo(() => {
    const ringNodes: Node[] = [
      { id: "ring-1", type: "ring", position: { x: -RING_R[1], y: -RING_R[1] }, data: { label: "NÍVEL 1 · DIR", r: RING_R[1] }, draggable: false, selectable: false, zIndex: -1 },
      { id: "ring-2", type: "ring", position: { x: -RING_R[2], y: -RING_R[2] }, data: { label: "NÍVEL 2 · SUP", r: RING_R[2] }, draggable: false, selectable: false, zIndex: -1 },
      { id: "ring-3", type: "ring", position: { x: -RING_R[3], y: -RING_R[3] }, data: { label: "NÍVEL 3 · BOT / CEL / EXT", r: RING_R[3] }, draggable: false, selectable: false, zIndex: -1 },
      { id: "ring-audit", type: "ring", position: { x: AUDIT_CENTER.x - AUDIT_R, y: AUDIT_CENTER.y - AUDIT_R }, data: { label: "AUDITORES INDEPENDENTES · QA", r: AUDIT_R }, draggable: false, selectable: false, zIndex: -1 },
    ];
    const q = query.trim().toLowerCase();
    const matches = (a: Agent) => (!q || a.name.toLowerCase().includes(q)) && (!prefixFilter || a.prefix === prefixFilter);
    const byLevel = (l: Agent["level"]) => fleet.agents.filter((a) => a.level === l);
    const placed = [
      ...placeOnRing(byLevel(0), byLevel(0).length > 1 ? 60 : 0),
      ...placeOnRing(byLevel(1), RING_R[1]),
      ...placeOnRing(byLevel(2), RING_R[2]),
      ...placeOnRing(byLevel(3), RING_R[3]),
      ...placeOnRing(byLevel("audit"), AUDIT_R, AUDIT_CENTER.x, AUDIT_CENTER.y),
    ];
    const agentNodes: Node[] = placed.map(({ a, x, y }) => ({
      id: a.id,
      type: "agent",
      position: { x, y },
      data: { agent: a, duplicate: dupNames.has(a.name), dim: !matches(a) },
    }));
    const ids = new Set(fleet.agents.map((a) => a.id));
    const hier: Edge[] = fleet.agents
      .filter((a) => a.parentId && ids.has(a.parentId))
      .map((a) => ({
        id: `h-${a.parentId}-${a.id}`,
        source: a.parentId!,
        target: a.id,
        style: { stroke: a.status === "running" ? "var(--emerald)" : "var(--hairline)", strokeWidth: a.status === "running" ? 1.5 : 1 },
        animated: a.status === "running",
      }));
    const hand: Edge[] = fleet.handoffs
      .filter((h) => h.active && ids.has(h.fromId) && ids.has(h.toId))
      .map((h) => ({
        id: `x-${h.id}`,
        source: h.fromId,
        target: h.toId,
        animated: true,
        label: h.artifact,
        style: { stroke: "var(--gold)", strokeWidth: 2 },
        labelStyle: { fill: "var(--gold)", fontSize: 10 },
        labelBgStyle: { fill: "var(--obsidian)" },
        data: { handoff: h },
      }));
    return { nodes: [...ringNodes, ...agentNodes], edges: [...hier, ...hand] };
  }, [fleet.agents, fleet.handoffs, query, prefixFilter, dupNames]);

  const chart = useMemo(
    () =>
      PREFIXES.map((p) => {
        const list = fleet.agents.filter((a) => a.prefix === p);
        return { p, pass: list.reduce((s, a) => s + (a.pass ?? 0), 0), fail: list.reduce((s, a) => s + (a.fail ?? 0), 0) };
      }),
    [fleet.agents],
  );
  const hasChart = chart.some((c) => c.pass + c.fail > 0);
  const running = fleet.agents.filter((a) => a.status === "running").length;

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className={cn("glass relative h-[70vh] min-h-[540px] w-full overflow-hidden rounded-lg", far && "zoom-far")}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          forceColorMode="dark"
          fitView
          minZoom={0.08}
          maxZoom={2.5}
          onlyRenderVisibleElements
          nodesConnectable={false}
          proOptions={{ hideAttribution: true }}
          onMove={(_, vp) => setFar(vp.zoom < 0.45)}
          onNodeClick={(_, n) => n.type === "agent" && setUI({ roomBotId: n.id })}
          onEdgeClick={(_, e) => {
            const h = (e.data as { handoff?: Handoff } | undefined)?.handoff;
            if (h) setSelHandoff(h);
          }}
          className="h-full w-full"
        >
          <Background variant={BackgroundVariant.Lines} gap={48} color="oklch(0.966 0.007 260.7 / 0.03)" />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable bgColor="var(--card)" nodeColor={(n) => ((n.data as AgentNodeData | undefined)?.agent?.status === "running" ? "#10B981" : "#2a2e3a")} maskColor="oklch(0.141 0.009 273.2 / 0.7)" />
        </ReactFlow>
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
          {status === "offline" && <OfflineSeal compact />}
          <Pill tone="muted">{fleet.agents.length} AGENTES</Pill>
          <Pill tone={running > 0 ? "ok" : "muted"}>{running} EM EXECUÇÃO</Pill>
          <Pill tone={fleet.handoffs.filter((h) => h.active).length > 0 ? "amber" : "muted"}>{fleet.handoffs.filter((h) => h.active).length} HANDOFFS</Pill>
        </div>
        {fleet.agents.length === 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
            <Awaiting className="bg-obsidian/80">Inventário da frota não recebido · 0 perfis</Awaiting>
          </div>
        )}
      </div>

      <div className="grid content-start gap-3">
        <Panel title="Saúde da frota · PASS / FAIL">
          {hasChart ? (
            <div className="h-40">
              <ResponsiveContainer>
                <BarChart data={chart}>
                  <XAxis dataKey="p" stroke="var(--label)" fontSize={10} />
                  <YAxis stroke="var(--label)" fontSize={10} width={28} />
                  <Tooltip contentStyle={{ background: "var(--surface-2)", border: "1px solid var(--hairline)" }} />
                  <Bar dataKey="pass" stackId="a" fill="var(--emerald)" />
                  <Bar dataKey="fail" stackId="a" fill="var(--carmine)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Awaiting>Sem laudos PASS/FAIL</Awaiting>
          )}
        </Panel>
        <Panel title="Busca · prefixo">
          <label className="flex items-center gap-2 rounded border border-hairline px-2">
            <Search className="size-3.5 text-label" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nome do agente" className="h-8 min-w-0 flex-1 bg-transparent text-[12px] outline-hidden" />
          </label>
          <div className="mt-2 flex flex-wrap gap-1">
            {PREFIXES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPrefixFilter(prefixFilter === p ? null : p)}
                className={cn("telemetry rounded border px-2 py-0.5 text-[11px]", prefixFilter === p ? "border-amber bg-amber/15 text-gold" : "border-hairline text-label")}
              >
                {p}* {fleet.agents.filter((a) => a.prefix === p).length}
              </button>
            ))}
          </div>
        </Panel>
        <Panel title="Detector de duplicidades">
          {duplicates.length === 0 ? (
            <Awaiting>Nenhum par colidente</Awaiting>
          ) : (
            <ul className="grid gap-1">
              {duplicates.map((d) => (
                <li key={`${d.a}|${d.b}`} className="text-[12px] text-carmine">
                  {d.a} <span className="text-label">vs.</span> {d.b}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Handoff selecionado">
          {selHandoff ? (
            <div className="telemetry grid gap-1 text-[11px]">
              <div>trace {selHandoff.traceId || "--"}</div>
              <div>span {selHandoff.spanId || "--"}</div>
              <div className="text-gold">{selHandoff.artifact ?? "--"}</div>
              <div className="break-all text-label">sha256 {selHandoff.sha256 ?? "--"}</div>
            </div>
          ) : (
            <Awaiting>Clique num fio de handoff</Awaiting>
          )}
        </Panel>
      </div>
    </div>
  );
}
