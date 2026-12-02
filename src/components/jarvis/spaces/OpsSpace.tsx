import { ExternalLink, ShieldCheck } from "lucide-react";
import { emptySpace, useJarvis } from "@/store/jarvisStore";
import type { DockSpace } from "@/lib/catalog";
import { requestLocalApproval } from "../NauziraBar";
import { Panel, Pill } from "../primitives";
import { ActivityFeed } from "./StudioSpace";
import { LiveViewer } from "./LiveViewer";

function display(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined || v === "") return "--";
  if (typeof v === "boolean") return v ? "ATIVO" : "INATIVO";
  if (typeof v === "number") return v.toLocaleString("pt-BR");
  return v;
}

export function OpsSpace({ def }: { def: DockSpace }) {
  const space = useJarvis((s) => s.spaces[def.id]) ?? emptySpace();
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(def.panels ?? []).map((p) => (
          <Panel key={p.title} title={p.title}>
            <dl className="grid gap-2">
              {p.fields.map((f) => {
                const v = space.data[f.key];
                return (
                  <div key={f.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <dt className="truncate text-[12px] text-label">{f.label}</dt>
                    <dd className="telemetry text-[12px] text-titanium">
                      {f.key === "reg_backup" ? (
                        <Pill tone={v === true ? "ok" : "muted"}>
                          <ShieldCheck className="size-3" /> {v === true ? "BACKUP .REG ATIVO" : "--"}
                        </Pill>
                      ) : (
                        display(v)
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </Panel>
        ))}
      </div>
      {(def.actions?.length || def.links?.length) && (
        <div className="flex flex-wrap gap-2">
          {def.actions?.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => requestLocalApproval(`${def.label} · ${a}`, { space: def.id, action: a })}
              className="rounded border border-amber/50 px-3 py-1.5 text-[12px] text-gold hover:bg-amber/10"
            >
              {a}
            </button>
          ))}
          {def.links?.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 rounded border border-hairline px-3 py-1.5 text-[12px] text-label">
              {l.label} <ExternalLink className="size-3" />
            </a>
          ))}
        </div>
      )}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
        <LiveViewer spaceId={def.id} />
        <Panel title="Atividade dos bots">
          <ActivityFeed spaceId={def.id} />
        </Panel>
      </div>
    </div>
  );
}
