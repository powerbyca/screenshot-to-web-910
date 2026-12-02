import { lazy, Suspense } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { File, Folder, X } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useJarvis } from "@/store/jarvisStore";
import { dispatchAction, parseAction, resolveProps, type A2UIComponent, type A2UISurface } from "@/lib/a2uiEngine";
import { requestLocalApproval } from "./NauziraBar";
import { Awaiting, Panel } from "./primitives";

const SatelliteGlobe = lazy(() => import("./SatelliteGlobe"));

type Props = Record<string, unknown>;
const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : []);
const str = (v: unknown, d = ""): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : d);

function MapSurface({ p }: { p: Props }) {
  const markers = arr(p["markers"])
    .filter((m) => typeof m["lat"] === "number" && typeof m["lng"] === "number")
    .map((m) => ({ lat: m["lat"] as number, lng: m["lng"] as number, label: str(m["label"]) }));
  const center = Array.isArray(p["center"]) && p["center"].length === 2 ? (p["center"] as [number, number]) : undefined;
  return (
    <ClientOnly fallback={<div className="min-h-[540px]" />}>
      <Suspense fallback={<div className="min-h-[540px]" />}>
        <SatelliteGlobe compact markers={markers} {...(center ? { center } : {})} {...(typeof p["zoom"] === "number" ? { zoom: p["zoom"] } : {})} />
      </Suspense>
    </ClientOnly>
  );
}

function SplitCompareSurface({ p }: { p: Props }) {
  const side = (v: unknown) => (typeof v === "object" && v !== null ? (v as Props) : {});
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {[side(p["left"]), side(p["right"])].map((s, i) => (
        <div key={i} className="min-w-0 rounded border border-hairline p-3">
          <div className="mb-2 text-[11px] tracking-widest text-label uppercase">{str(s["title"], i === 0 ? "A" : "B")}</div>
          {typeof s["image"] === "string" && <img src={s["image"]} alt={str(s["title"])} className="mb-2 w-full rounded object-cover" loading="lazy" />}
          <p className="text-[13px] text-titanium">{str(s["text"])}</p>
        </div>
      ))}
    </div>
  );
}

function MediaGridSurface({ p }: { p: Props }) {
  const cols = p["columns"] === 2 ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3";
  const items = arr(p["items"]);
  return (
    <div className={`grid gap-2 ${cols}`}>
      {items.map((m, i) => (
        <a key={i} href={str(m["src"])} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded border border-hairline">
          {m["kind"] === "video" ? (
            <video src={str(m["src"])} preload="none" controls className="aspect-video w-full object-cover" />
          ) : (
            <img src={str(m["src"])} alt={str(m["caption"])} loading="lazy" className="aspect-video w-full object-cover transition-transform group-hover:scale-105" />
          )}
          {typeof m["caption"] === "string" && <div className="truncate px-2 py-1 text-[11px] text-label">{m["caption"]}</div>}
        </a>
      ))}
    </div>
  );
}

function InsightCardsSurface({ p }: { p: Props }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {arr(p["cards"]).map((c, i) => (
        <div key={i} className="rounded border border-hairline p-3">
          <div className={c["emphasis"] ? "text-[14px] font-semibold text-gold" : "text-[14px] font-semibold text-titanium"}>{str(c["title"])}</div>
          <p className="mt-1 text-[12px] text-label">{str(c["text"])}</p>
        </div>
      ))}
    </div>
  );
}

function ChartSurface({ p }: { p: Props }) {
  const data = arr(p["data"]).map((d) => ({ x: str(d["x"]), y: typeof d["y"] === "number" ? d["y"] : 0 }));
  if (data.length === 0) return <Awaiting>Sem série recebida</Awaiting>;
  const Chart = p["kind"] === "bar" ? BarChart : LineChart;
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <Chart data={data}>
          <CartesianGrid stroke="var(--hairline)" />
          <XAxis dataKey="x" stroke="var(--label)" fontSize={11} />
          <YAxis stroke="var(--label)" fontSize={11} />
          <Tooltip contentStyle={{ background: "var(--surface-2)", border: "1px solid var(--hairline)" }} />
          {p["kind"] === "bar" ? <Bar dataKey="y" fill="var(--amber)" /> : <Line dataKey="y" stroke="var(--amber)" dot={false} strokeWidth={2} />}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}

function FileExplorerSurface({ p }: { p: Props }) {
  const entries = arr(p["entries"]);
  return (
    <div>
      <div className="telemetry mb-2 truncate text-[11px] text-gold">{str(p["path"], "/")}</div>
      <ul className="grid gap-0.5">
        {entries.map((e, i) => (
          <li key={i} className="flex min-w-0 items-center gap-2 rounded px-2 py-1 text-[12px] hover:bg-accent">
            {e["kind"] === "dir" ? <Folder className="size-3.5 shrink-0 text-amber" /> : <File className="size-3.5 shrink-0 text-label" />}
            <span className="truncate">{str(e["name"])}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const RENDERERS: Record<string, (x: { p: Props }) => React.ReactNode> = {
  MapSurface,
  SplitCompareSurface,
  MediaGridSurface,
  InsightCardsSurface,
  ChartSurface,
  FileExplorerSurface,
};

function ComponentView({ comp, surface }: { comp: A2UIComponent; surface: A2UISurface }) {
  const p = resolveProps(comp, surface.dataModel);
  const R = RENDERERS[comp.component];
  const actions = Array.isArray(p["actions"]) ? p["actions"].map(parseAction).filter((a) => a !== null) : [];
  return (
    <div className="grid gap-3">
      {R ? <R p={p} /> : <Awaiting>Componente fora do catálogo nativo: {comp.component}</Awaiting>}
      {(comp.children ?? []).map((cid) => {
        const child = surface.components[cid];
        return child ? <ComponentView key={cid} comp={child} surface={surface} /> : null;
      })}
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {actions.map((a) => (
            <button
              key={a.name}
              type="button"
              onClick={() => {
                const out = dispatchAction(surface.surfaceId, a, `${surface.surfaceId}:${a.name}`);
                if (out.kind === "confirmation-required") requestLocalApproval(out.approval.title, { surfaceId: surface.surfaceId, action: a }, "a2ui");
              }}
              className="rounded border border-amber/50 px-3 py-1.5 text-[12px] text-gold hover:bg-amber/10"
            >
              {a.label ?? a.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function A2UIMural() {
  const surfaces = useJarvis((s) => s.a2ui);
  const applyA2UI = useJarvis((s) => s.applyA2UI);
  return (
    <div className="grid w-full gap-3">
      {surfaces.order.map((id) => {
        const surface = surfaces.surfaces[id];
        if (!surface) return null;
        const root = surface.components[surface.rootId];
        const title = root && typeof root["title"] === "string" ? root["title"] : root?.component ?? "Surface";
        return (
          <Panel
            key={id}
            title={title}
            right={
              <button type="button" aria-label="Fechar surface" onClick={() => applyA2UI({ kind: "deleteSurface", surfaceId: id })} className="text-label hover:text-titanium">
                <X className="size-4" />
              </button>
            }
          >
            {root ? <ComponentView comp={root} surface={surface} /> : <Awaiting>Aguardando updateComponents</Awaiting>}
          </Panel>
        );
      })}
    </div>
  );
}
