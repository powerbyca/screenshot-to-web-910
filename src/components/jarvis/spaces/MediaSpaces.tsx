import { Download, Power, Share2 } from "lucide-react";
import { toast } from "sonner";
import { emptySpace, useJarvis } from "@/store/jarvisStore";
import { COLAB_BOTS } from "@/lib/catalog";
import { requestLocalApproval } from "../NauziraBar";
import { Awaiting, fmt, Panel, Pill, StatusDot } from "../primitives";
import { ActivityFeed } from "./StudioSpace";

export function ColabSpace() {
  const space = useJarvis((s) => s.spaces["colab"]) ?? emptySpace();
  const agents = useJarvis((s) => s.fleet.agents);
  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Panel
        title="Fila de lotes · Colab PRO"
        right={
          <button
            type="button"
            onClick={() => requestLocalApproval("Colab PRO · desligar runtime imediatamente", { space: "colab", action: "shutdown_runtime" })}
            className="inline-flex items-center gap-1 rounded bg-carmine px-2 py-1 text-[11px] font-bold text-titanium"
          >
            <Power className="size-3.5" /> Desligar runtime
          </button>
        }
      >
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="rounded border border-hairline p-2">
            <div className="text-[10px] text-label uppercase">GPU</div>
            <div className="telemetry text-[13px]">{String(space.data["gpu"] ?? "--")}</div>
          </div>
          <div className="rounded border border-hairline p-2">
            <div className="text-[10px] text-label uppercase">Runtime</div>
            <div className="telemetry text-[13px]">{String(space.data["runtime"] ?? "--")}</div>
          </div>
          <div className="rounded border border-hairline p-2">
            <div className="text-[10px] text-label uppercase">Unidades computação</div>
            <div className="telemetry text-[13px]">{typeof space.data["units"] === "number" ? fmt(space.data["units"], 1) : "--"}</div>
          </div>
        </div>
        <ul className="grid gap-1.5">
          {COLAB_BOTS.map((b) => {
            const a = agents.find((x) => x.name.toLowerCase().includes(b.toLowerCase()));
            const q = space.queue.find((x) => x.title.toLowerCase().includes(b.toLowerCase()));
            return (
              <li key={b} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-[12px]">
                <StatusDot state={a?.status === "running" ? "online" : a?.status === "error" ? "error" : "idle"} pulse={a?.status === "running"} />
                <span className="truncate">{b}{b === "Bot Colab Longcat16" ? " · A100 40GB" : ""}</span>
                <Pill tone="muted">{q?.status ?? "--"}</Pill>
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel title="Atividade">
        <ActivityFeed spaceId="colab" />
      </Panel>
    </div>
  );
}

export function EbooksSpace() {
  const space = useJarvis((s) => s.spaces["ebooks"]) ?? emptySpace();
  const share = async (title: string, url?: string) => {
    if (!url) return;
    if (navigator.share) await navigator.share({ title, url }).catch(() => undefined);
    else {
      await navigator.clipboard.writeText(url);
      toast("Link copiado");
    }
  };
  return (
    <Panel title="E-books & Docs">
      {space.deliveries.length === 0 ? (
        <Awaiting>Nenhum documento entregue pela ponte</Awaiting>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {space.deliveries.map((d) => (
            <div key={d.id} className="rounded border border-hairline p-3">
              <div className="truncate text-[13px] font-semibold">{d.title}</div>
              {d.sha256 && <div className="telemetry truncate text-[10px] text-label">sha256 {d.sha256}</div>}
              <div className="mt-2 flex gap-2">
                {d.url ? (
                  <a href={d.url} download className="inline-flex items-center gap-1 rounded border border-amber/50 px-2 py-1 text-[11px] text-gold">
                    <Download className="size-3.5" /> BAIXAR
                  </a>
                ) : (
                  <button type="button" disabled title="Arquivo ainda não entregue pela ponte" className="inline-flex items-center gap-1 rounded border border-hairline px-2 py-1 text-[11px] text-label opacity-40">
                    <Download className="size-3.5" /> BAIXAR
                  </button>
                )}
                <button type="button" disabled={!d.url} onClick={() => void share(d.title, d.url)} className="inline-flex items-center gap-1 rounded border border-hairline px-2 py-1 text-[11px] text-label disabled:opacity-40">
                  <Share2 className="size-3.5" /> COMPARTILHAR
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

export function BeforeAfterSpace() {
  const ba = useJarvis((s) => s.spaces["before-after"]?.beforeAfter) ?? null;
  return (
    <Panel title="Estúdio Criativo Antes / Depois">
      <div className="grid gap-3 md:grid-cols-2">
        {(
          [
            ["ENTRADA ORIGINAL", ba?.before],
            ["RESULTADO PRO", ba?.after],
          ] as const
        ).map(([label, src]) => (
          <div key={label} className="min-w-0">
            <div className="telemetry mb-1 text-[11px] tracking-widest text-label">{label}</div>
            {src ? <img src={src} alt={label} className="aspect-square w-full rounded border border-hairline object-cover" /> : <Awaiting className="aspect-square">Aguardando imagem</Awaiting>}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={!ba?.after} onClick={() => requestLocalApproval("Antes/Depois · gerar vídeo do resultado", { space: "before-after", action: "video" })} className="rounded bg-amber px-3 py-1.5 text-[12px] font-semibold text-obsidian disabled:opacity-40">
          GERAR VÍDEO
        </button>
        <button type="button" disabled={!ba?.after} onClick={() => requestLocalApproval("Antes/Depois · enviar para Kivio Shop", { space: "before-after", action: "kivio" })} className="rounded border border-amber/50 px-3 py-1.5 text-[12px] text-gold disabled:opacity-40">
          ENVIAR P/ KIVIO SHOP
        </button>
        <a href={ba?.after ?? undefined} download aria-disabled={!ba?.after} className="rounded border border-hairline px-3 py-1.5 text-[12px] text-label aria-disabled:pointer-events-none aria-disabled:opacity-40">
          BAIXAR
        </a>
      </div>
    </Panel>
  );
}
