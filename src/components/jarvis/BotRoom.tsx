import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useJarvis } from "@/store/jarvisStore";
import { fetchBotDetail } from "@/lib/jarvisBridge";
import { Awaiting, fmt, Metric, Pill } from "./primitives";
import { LiveViewer } from "./spaces/LiveViewer";

/** Sala 1:1 dedicada por bot (abre ao clicar num nó da Mesa, do Segundo Cérebro ou num pin do Globo). */
export function BotRoom() {
  const botId = useJarvis((s) => s.ui.roomBotId);
  const agent = useJarvis((s) => s.fleet.agents.find((a) => a.id === s.ui.roomBotId));
  const memory = useJarvis((s) => (s.ui.roomBotId ? s.secondBrain.botMemory[s.ui.roomBotId] : undefined));
  const setUI = useJarvis((s) => s.setUI);
  const patchSecondBrain = useJarvis((s) => s.patchSecondBrain);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!botId) return;
    setLoading(true);
    void fetchBotDetail(botId).then((d) => {
      setLoading(false);
      if (d && typeof d === "object") {
        const cur = useJarvis.getState().secondBrain.botMemory;
        patchSecondBrain({ botMemory: { ...cur, [botId]: { ...(cur[botId] ?? emptyMemory()), ...(d as object) } } });
      }
    });
  }, [botId, patchSecondBrain]);

  const spaceId = `bot:${botId ?? ""}`;
  return (
    <Dialog open={!!botId} onOpenChange={(o) => !o && setUI({ roomBotId: null })}>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-hairline bg-card sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            Sala 1:1 · {agent?.name ?? botId}
            {agent && <Pill tone={agent.status === "running" ? "ok" : agent.status === "error" ? "error" : "muted"}>{agent.status.toUpperCase()}</Pill>}
          </DialogTitle>
          <DialogDescription>{loading ? "Lendo dados reais do bot na ponte…" : agent ? `${agent.prefix}* · nível ${agent.level}` : "Bot não presente no inventário atual."}</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="live">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
            <TabsTrigger value="live">Tempo Real</TabsTrigger>
            <TabsTrigger value="brain">Segundo Cérebro</TabsTrigger>
            <TabsTrigger value="identity">Identidade</TabsTrigger>
            <TabsTrigger value="evidence">Evidências</TabsTrigger>
          </TabsList>
          <TabsContent value="live" className="grid gap-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric label="Tarefa" value={agent?.task ?? "--"} />
              <Metric label="País / local" value={[agent?.country, agent?.city].filter(Boolean).join(" · ") || "--"} />
              <Metric label="Plataforma" value={agent?.platform ?? "--"} />
              <Metric label="Progresso" value={fmt(agent?.progressPct ?? null, 0, "%")} />
            </div>
            <LiveViewer spaceId={spaceId} />
            <div className="telemetry max-h-40 overflow-y-auto rounded border border-hairline p-2 text-[11px] text-label">
              {memory?.logs?.length ? memory.logs.map((l, i) => <div key={i}>{l}</div>) : "Sem logs recebidos."}
            </div>
          </TabsContent>
          <TabsContent value="brain">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Metric label="Vetores pgvector" value={fmt(memory?.vectors ?? null)} />
              <Metric label="Notas Obsidian" value={fmt(memory?.obsidianNotes ?? null)} />
              <Metric label="Sessões state.db" value={fmt(memory?.stateSessions ?? null)} />
              <Metric label="Fila kanban.db" value={fmt(memory?.kanbanQueue ?? null)} />
              <Metric label="PASS/FAIL" value={fmt(memory?.passRatePct ?? agent?.passRatePct ?? null, 0, "%")} />
            </div>
          </TabsContent>
          <TabsContent value="identity" className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Metric label="Modelo OmniRoute" value={agent?.model ?? "--"} />
              <Metric label="Gerência" value={memory?.supervisorId ?? agent?.parentId ?? "--"} />
            </div>
            <div>
              <div className="mb-1 text-[10px] tracking-widest text-label uppercase">SOUL.md</div>
              {memory?.soul ? <pre className="telemetry max-h-64 overflow-auto rounded border border-hairline p-2 text-[11px] whitespace-pre-wrap">{memory.soul}</pre> : <Awaiting>SOUL.md não lido</Awaiting>}
            </div>
            <div className="flex flex-wrap gap-1">
              {memory?.skills?.length ? memory.skills.map((s) => <Pill key={s}>{s}</Pill>) : <span className="text-[12px] text-label">Skills em C:\ não listadas.</span>}
            </div>
          </TabsContent>
          <TabsContent value="evidence">
            {memory?.evidences?.length ? (
              <ul className="grid gap-1">
                {memory.evidences.map((e) => (
                  <li key={e.id} className="grid gap-0.5 rounded border border-hairline p-2">
                    <span className="text-[12px]">{e.title}</span>
                    <span className="telemetry text-[10px] break-all text-label">sha256 {e.sha256}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Awaiting>Nenhum laudo recebido</Awaiting>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function emptyMemory() {
  return { vectors: null, obsidianNotes: null, stateSessions: null, kanbanQueue: null, passRatePct: null, soul: null, skills: [], logs: [], evidences: [] };
}
