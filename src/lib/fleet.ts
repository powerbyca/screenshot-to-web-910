import type { Agent, AgentLevel, AgentPrefix, ModelOption } from "@/types/jarvis";

const PREFIXES: AgentPrefix[] = ["Ceo", "Dir", "Sup", "Qa", "Bot", "Cel", "Ext"];

/** Diretores que pertencem ao anel lateral de auditores independentes. */
export const AUDIT_DIRECTORS = ["Dir Auditoria Grill", "Dir Autocorrecao Sre"];

export function prefixOf(name: string): AgentPrefix | null {
  const head = name.trim().split(/[\s_-]+/)[0] ?? "";
  const match = PREFIXES.find((p) => head.toLowerCase() === p.toLowerCase());
  return match ?? null;
}

export function levelOf(name: string, prefix: AgentPrefix): AgentLevel {
  if (prefix === "Qa") return "audit";
  if (AUDIT_DIRECTORS.some((d) => d.toLowerCase() === name.trim().toLowerCase())) return "audit";
  if (prefix === "Ceo") return 0;
  if (prefix === "Dir") return 1;
  if (prefix === "Sup") return 2;
  return 3;
}

/** Normaliza um agente cru da ponte; descarta nomes sem um dos 6 prefixos reais. */
export function normalizeAgent(raw: Record<string, unknown>): Agent | null {
  const name = typeof raw["name"] === "string" ? raw["name"] : null;
  if (!name) return null;
  const prefix = prefixOf(name);
  if (!prefix) return null;
  const id = typeof raw["id"] === "string" ? raw["id"] : name;
  const st = raw["status"];
  const status: Agent["status"] =
    st === "running" || st === "idle" || st === "parked" || st === "scale_to_zero" || st === "error"
      ? st
      : "idle";
  const agent: Agent = { id, name, prefix, level: levelOf(name, prefix), status };
  const str = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string) : undefined);
  const num = (k: string) => (typeof raw[k] === "number" ? (raw[k] as number) : undefined);
  const parentId = str("parentId") ?? str("parent_id");
  if (parentId) agent.parentId = parentId;
  for (const k of ["task", "country", "city", "platform", "model"] as const) {
    const v = str(k);
    if (v) agent[k] = v;
  }
  const progress = num("progressPct") ?? num("progress");
  if (progress !== undefined) agent.progressPct = progress;
  const mem = num("memoryMb");
  if (mem !== undefined) agent.memoryMb = mem;
  const pass = num("pass");
  const fail = num("fail");
  if (pass !== undefined) agent.pass = pass;
  if (fail !== undefined) agent.fail = fail;
  if (pass !== undefined && fail !== undefined && pass + fail > 0) {
    agent.passRatePct = (pass / (pass + fail)) * 100;
  }
  return agent;
}

/**
 * Modelo fantasma: modelo ativo que não pertence ao OMNIROUTE LOCAL GATEWAY.
 * Sem modelo ativo não há alerta. Com modelo ativo e lista vazia, não há prova de origem → fantasma.
 */
export function detectPhantom(activeModel: string | null, options: ModelOption[]): boolean {
  if (!activeModel) return false;
  const legit = options.filter((o) => !o.gateway || o.gateway.toLowerCase().includes("omniroute"));
  return !legit.some((o) => o.id === activeModel || o.label === activeModel);
}

/** Pares colidentes simples (nome contido em outro do mesmo prefixo), complementar ao detector da ponte. */
export function findNameCollisions(agents: Agent[]): { a: string; b: string }[] {
  const out: { a: string; b: string }[] = [];
  const names = agents.map((a) => a.name.toLowerCase().trim());
  for (let i = 0; i < agents.length; i++) {
    for (let j = i + 1; j < agents.length; j++) {
      const ai = names[i]!;
      const bj = names[j]!;
      if (ai === bj || bj.startsWith(ai + " ") || ai.startsWith(bj + " ")) {
        out.push({ a: agents[i]!.name, b: agents[j]!.name });
      }
    }
  }
  return out;
}
