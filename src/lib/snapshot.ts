/**
 * Leitor do `cockpit_live_snapshot.json` (5 blocos reais).
 * Regras: `mock_data: true` é recusado; campo ausente vira `null` (nunca um valor inventado);
 * zero real continua zero.
 */
import type {
  CockpitSnapshot,
  SnapshotComment,
  SnapshotFolder,
  SnapshotPort,
  SnapshotQuota,
  SnapshotTask,
} from "@/types/jarvis";
import { PORT_NAMES, QUOTA_ALERT_DAYS, QUOTA_RENEWAL_DAY } from "@/lib/catalog";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

const num = (v: unknown): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};
const bool = (v: unknown): boolean | null => {
  if (typeof v === "boolean") return v;
  if (v === "true") return true;
  if (v === "false") return false;
  return null;
};
const str = (v: unknown): string | null => {
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return null;
};
const arr = (v: unknown): unknown[] | null => (Array.isArray(v) ? v : null);
const rec = (v: unknown): Rec | null => (isRec(v) ? v : null);

/** Primeira chave (sem diferenciar maiúsculas) cujo valor é aceito; busca em largura, até 5 níveis. */
function find<T>(root: unknown, aliases: readonly string[], accept: (v: unknown) => T | null): T | null {
  if (!isRec(root)) return null;
  const want = aliases.map((a) => a.toLowerCase());
  let level: Rec[] = [root];
  for (let depth = 0; depth < 5 && level.length > 0; depth++) {
    for (const alias of want) {
      for (const r of level) {
        for (const [k, v] of Object.entries(r)) {
          if (k.toLowerCase() !== alias) continue;
          const got = accept(v);
          if (got !== null) return got;
        }
      }
    }
    level = level.flatMap((r) => Object.values(r).filter(isRec));
  }
  return null;
}

function block(root: Rec, exact: string, hint: string): Rec | null {
  const direct = rec(root[exact]);
  if (direct) return direct;
  for (const [k, v] of Object.entries(root)) if (k.toLowerCase().includes(hint) && isRec(v)) return v;
  return null;
}

/** Aceita número, lista (conta os itens) ou objeto com `count`/`total`. */
function countAndNames(root: unknown, aliases: readonly string[]): { count: number | null; names: string[] } {
  const list = find(root, aliases, arr);
  if (list) {
    const names = list
      .map((it) => (isRec(it) ? find(it, ["name", "nome", "file", "arquivo", "path", "id"], str) : str(it)))
      .filter((n): n is string => n !== null);
    return { count: list.length, names };
  }
  return { count: find(root, [...aliases, ...aliases.map((a) => `${a}_count`)], num), names: [] };
}

function parsePorts(root: unknown): SnapshotPort[] {
  const raw = find(root, ["ports_9", "ports", "portas"], (v) => (Array.isArray(v) || isRec(v) ? v : null));
  if (!raw) return [];
  const out: SnapshotPort[] = [];
  const push = (port: number | null, name: string | null, status: string | null) => {
    if (port === null || out.some((p) => p.port === port)) return;
    out.push({ port, name: name ?? PORT_NAMES[port] ?? null, status });
  };
  const fromRec = (r: Rec, keyPort: number | null, keyName: string | null) => {
    const open = bool(r["open"]);
    push(
      keyPort ?? find(r, ["port", "porta", "number"], num),
      find(r, ["name", "nome", "service", "servico", "label"], str) ?? keyName,
      find(r, ["status", "state", "estado", "mode"], str) ?? (open === null ? null : open ? "open" : "closed"),
    );
  };
  if (Array.isArray(raw)) {
    for (const it of raw) {
      if (isRec(it)) fromRec(it, null, null);
      else push(num(String(it).replace(/^:/, "")), null, null);
    }
  } else {
    for (const [k, v] of Object.entries(raw)) {
      const keyPort = num(k.replace(/^:/, ""));
      if (isRec(v)) fromRec(v, keyPort, keyPort === null ? k : null);
      else push(keyPort, null, typeof v === "boolean" ? (v ? "open" : "closed") : str(v));
    }
  }
  return out;
}

function parseGrill(root: unknown): string | null {
  const direct = find(root, ["veredito_grill", "grill_verdict", "grill_veredito", "grill", "veredito", "verdict"], (v) =>
    typeof v === "string" ? str(v) : null,
  );
  if (direct) return direct;
  const g = find(root, ["grill", "veredito_grill", "grill_v2"], rec) ?? root;
  const pass = find(g, ["grill_pass", "pass", "passed"], num);
  const total = find(g, ["grill_total", "total", "checks"], num);
  if (pass === null || total === null || total <= 0) return null;
  return `${pass}/${total} ${pass === total ? "PASS" : "FAIL"}`;
}

function collectVerdicts(root: unknown, out: string[] = [], depth = 0): string[] {
  if (depth > 5) return out;
  const values = Array.isArray(root) ? root : isRec(root) ? Object.values(root) : [];
  for (const v of values) {
    if (typeof v === "string" && /^(PASS|FAIL)[A-Z0-9_]+$/.test(v.trim())) {
      if (!out.includes(v.trim())) out.push(v.trim());
    } else if (typeof v === "object" && v !== null) collectVerdicts(v, out, depth + 1);
  }
  return out;
}

function parseTasks(k: Rec): SnapshotTask[] {
  const list =
    find(k, ["ultimas_10_tasks", "last_10_tasks", "ultimas_tasks", "recent_tasks", "latest_tasks", "last_tasks", "tasks_recentes", "tasks"], arr) ?? [];
  return list.filter(isRec).slice(0, 10).map((t) => ({
    id: find(t, ["id", "task_id"], str),
    title: find(t, ["title", "titulo", "name", "nome", "subject"], str),
    status: find(t, ["status", "state", "column", "coluna"], str),
    assignee: find(t, ["assignee", "owner", "responsavel", "bot", "profile"], str),
    updatedAt: find(t, ["updated_at", "updated", "created_at", "ts"], str),
  }));
}

function parseComments(k: Rec): SnapshotComment[] {
  const list = find(k, ["req_insumo", "req_insumo_comments", "comentarios_req_insumo", "req_insumo_feed", "comments", "comentarios"], arr) ?? [];
  const out: SnapshotComment[] = [];
  for (const c of list) {
    const text = isRec(c) ? find(c, ["text", "body", "comment", "comentario", "content", "message"], str) : str(c);
    if (!text) continue;
    out.push({
      text,
      taskId: isRec(c) ? find(c, ["task_id", "task", "id"], str) : null,
      author: isRec(c) ? find(c, ["author", "autor", "by", "bot"], str) : null,
      at: isRec(c) ? find(c, ["created_at", "at", "ts", "data"], str) : null,
    });
  }
  return out.slice(0, 20);
}

function parseFolders(m: Rec): SnapshotFolder[] {
  const list = find(m, ["subpastas", "subpastas_prontas", "pastas", "subfolders", "folders", "entregas", "pacotes", "items"], arr) ?? [];
  const out: SnapshotFolder[] = [];
  for (const f of list) {
    const name = isRec(f) ? find(f, ["name", "nome", "pasta", "folder", "path"], str) : str(f);
    if (name) out.push({ name, status: isRec(f) ? find(f, ["status", "state", "estado"], str) : null });
  }
  return out;
}

function parseQuotas(f: Rec): SnapshotQuota[] {
  const list = find(f, ["cotas", "quotas", "radar_cotas", "radar_de_cotas"], arr) ?? [];
  const out: SnapshotQuota[] = [];
  for (const q of list) {
    if (!isRec(q)) continue;
    const name = find(q, ["name", "nome", "servico", "service"], str);
    if (!name) continue;
    out.push({ name, remaining: find(q, ["restante", "remaining", "saldo", "disponivel"], num), limit: find(q, ["limite", "limit", "total", "mensal"], num) });
  }
  return out;
}

export type SnapshotParseResult = { ok: true; snapshot: CockpitSnapshot } | { ok: false; error: string };

export function parseCockpitSnapshot(raw: unknown): SnapshotParseResult {
  if (!isRec(raw)) return { ok: false, error: "Arquivo inválido: o snapshot precisa ser um objeto JSON." };
  if (bool(raw["mock_data"]) === true) return { ok: false, error: "Snapshot recusado: mock_data = true. O cockpit só exibe dados reais." };

  const mesa = block(raw, "bloco_4_mesa_entregas", "mesa");
  const registry = block(raw, "bloco_1_factory_registry", "registry");
  const kanban = block(raw, "bloco_2_kanban_db", "kanban");
  const audit = block(raw, "bloco_3_auditoria_hardware", "auditoria");
  const finance = block(raw, "bloco_5_financeiro_e_cotas", "financeiro");
  const ports = parsePorts(raw);
  const ramFreeMb = find(raw, ["ram_free_mb"], num);
  if (!mesa && !registry && !kanban && !audit && !finance && ports.length === 0 && ramFreeMb === null) {
    return { ok: false, error: "Nenhum dos 5 blocos do cockpit_live_snapshot.json foi encontrado neste arquivo." };
  }

  const skills = countAndNames(registry, ["skills_certificadas", "certified_skills", "skills_certified"]);
  const readOnly = countAndNames(registry, ["arquivos_readonly", "readonly_files", "read_only_files", "arquivos_read_only", "readonly"]);
  const camofox = find(audit ?? raw, ["camofox"], rec) ?? audit;

  return {
    ok: true,
    snapshot: {
      generatedAt: find(raw, ["generated_at", "gerado_em", "snapshot_at", "timestamp", "updated_at"], str),
      mockDeclaredFalse: bool(raw["mock_data"]) === false,
      present: { mesa: !!mesa, registry: !!registry, kanban: !!kanban, audit: !!audit, finance: !!finance },
      telemetry: {
        ramFreeMb,
        ramTotalMb: find(raw, ["ram_total_mb"], num),
        cudaMib: find(raw, ["cuda_mib"], num),
        ports,
        wpaRc: find(raw, ["wpa_rc"], num),
        grillVerdict: parseGrill(raw),
      },
      mesa: {
        path: find(mesa, ["path", "pasta", "caminho", "dir"], str),
        count: find(mesa, ["entregas_aprovadas_count"], num),
        folders: mesa ? parseFolders(mesa) : [],
      },
      registry: {
        totalItems: find(registry, ["total_items"], num),
        comprovadoMp4: find(registry, ["comprovado_mp4"], num),
        instaladoAguardandoMp4: find(registry, ["instalado_aguardando_mp4"], num),
        certifiedSkills: skills.count,
        certifiedSkillNames: skills.names,
        readOnlyFiles: readOnly.count,
        readOnlyFileNames: readOnly.names,
      },
      kanban: {
        integrityCheck: find(kanban, ["integrity_check"], str),
        tasks: find(kanban, ["tasks", "tasks_total", "total_tasks", "tasks_count"], num),
        taskEvents: find(kanban, ["task_events", "task_events_total", "task_events_count"], num),
        taskRuns: find(kanban, ["task_runs", "task_runs_total", "task_runs_count"], num),
        recent: kanban ? parseTasks(kanban) : [],
        reqInsumo: kanban ? parseComments(kanban) : [],
      },
      audit: {
        statuses: audit ? collectVerdicts(audit).slice(0, 6) : [],
        grillVerdict: audit ? parseGrill(audit) : null,
        wpaRc: find(audit, ["wpa_rc"], num),
        yamls: find(audit, ["yamls_287", "yamls", "yamls_count", "yaml_count"], num),
        camofox: {
          activeTabs: find(camofox, ["activeTabs", "active_tabs"], num),
          browserRunning: find(camofox, ["browserRunning", "browser_running"], bool),
          crashReportEnabled: find(camofox, ["crash_report_enabled", "crashReportEnabled"], bool),
        },
      },
      finance: {
        valorAReceberBrl: find(finance, ["valor_a_receber_brl"], num),
        tempoMedioEscopoHoras: find(finance, ["tempo_medio_escopo_horas"], num),
        possibilidadeGanhoBrl: find(finance, ["possibilidade_ganho_brl"], num),
        quotas: finance ? parseQuotas(finance) : [],
      },
    },
  };
}

export type Tone = "ok" | "error" | "amber" | "muted";

/** Esmeralda só para estado provado; scale_to_zero é espera saudável (âmbar). */
export function portTone(status: string | null): Tone {
  if (!status) return "muted";
  const s = status.trim().toLowerCase();
  if (/closed|down|offline|error|fail|dead/.test(s)) return "error";
  if (/scale_to_zero|standby|idle|parked|sleep/.test(s)) return "amber";
  if (/^(open|online|up|listening|running|ok|active|ativo|ativa)$/.test(s)) return "ok";
  return "muted";
}

export function verdictTone(verdict: string | null): Tone {
  if (!verdict) return "muted";
  if (/fail|offline|error|not\s+(?:pass|ok)/i.test(verdict)) return "error";
  const m = /^\s*(\d+)\s*\/\s*(\d+)(?:\s+PASS)?\s*$/i.exec(verdict);
  if (m) return Number(m[2]) > 0 && Number(m[1]) === Number(m[2]) ? "ok" : "error";
  return /^\s*(?:PASS(?:_[A-Z0-9_]+)?|OK)\s*$/i.test(verdict) ? "ok" : "muted";
}

/** `null` → `--`; zero real → `R$ 0,00`. */
export function formatBRL(v: number | null): string {
  if (v === null) return "--";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
}

/** Renovação mensal fixa no dia 13, com alerta preventivo nos dias 10–12. */
export function renewalStatus(now: Date, day: number = QUOTA_RENEWAL_DAY) {
  const today = now.getDate();
  const next = new Date(now.getFullYear(), now.getMonth() + (today > day ? 1 : 0), day);
  const start = new Date(now.getFullYear(), now.getMonth(), today);
  const daysLeft = Math.round((next.getTime() - start.getTime()) / 86_400_000);
  return { daysLeft, dueToday: today === day, alert: today >= QUOTA_ALERT_DAYS[0] && today <= QUOTA_ALERT_DAYS[1], next };
}
