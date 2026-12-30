/**
 * Cliente real da Ponte Local (Acer Predator).
 * - Chrome/Edge Local Network Access: `targetAddressSpace` + permissões `loopback-network` / `local-network`.
 * - Nunca dispara fetch/WebSocket para 127.0.0.1 sem gesto humano quando a permissão não está `granted`.
 * - Tokens só em memória (sessionStorage opcional). Nada em VITE_*.
 */
import { getJarvis, newId, useJarvis } from "@/store/jarvisStore";
import { parseBrainCategories } from "@/lib/catalog";
import { parseCockpitSnapshot } from "@/lib/snapshot";
import { parseEnvelope } from "@/lib/a2uiEngine";
import { normalizeAgent } from "@/lib/fleet";
import { EYE_LAYERS, parseEyePoints, parseMediaVideos } from "@/lib/mediaContract";
import type {
  AddressSpace,
  Agent,
  DiagnosticKind,
  GeoPoint,
  HealthCheck,
  LnaPermissionState,
  ModelOption,
  MonitoredPort,
  PortState,
  Telemetry,
} from "@/types/jarvis";
import { MONITORED_PORTS } from "@/types/jarvis";

/** RequestInit estendido para Local Network Access (evita TS2353). */
export interface LnaRequestInit extends RequestInit {
  targetAddressSpace?: "loopback" | "local" | "public";
}

const URLS_KEY = "jarvis.urls";
const TOKENS_KEY = "jarvis.tokens";

/* ---------------- Ambiente ---------------- */

export function isEmbeddedIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function addressSpaceFor(url: string): AddressSpace {
  try {
    const host = new URL(url).hostname;
    if (host === "localhost" || host === "::1" || host === "[::1]" || /^127\./.test(host)) return "loopback";
    if (/^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host) || host.endsWith(".local")) {
      return "local";
    }
  } catch {
    /* url inválida */
  }
  return "public";
}

/** Consulta somente os nomes atuais. PROIBIDO 'local-network-access' (derruba o renderizador). */
export async function checkLnaPermission(): Promise<LnaPermissionState> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) return "unsupported";
  let best: LnaPermissionState = "unsupported";
  for (const name of ["loopback-network", "local-network"]) {
    try {
      const res = await navigator.permissions.query({ name: name as PermissionName });
      if (res.state === "granted") return "granted";
      if (res.state === "denied") best = "denied";
      else if (best !== "denied") best = "prompt";
    } catch {
      /* nome não suportado neste navegador */
    }
  }
  return best;
}

export function loadPersistedConfig(): void {
  if (typeof window === "undefined") return;
  const { setUrls, setConnection } = getJarvis();
  try {
    const raw = localStorage.getItem(URLS_KEY);
    if (raw) setUrls(JSON.parse(raw));
  } catch {
    /* ignore */
  }
  try {
    const t = sessionStorage.getItem(TOKENS_KEY);
    if (t) {
      const parsed = JSON.parse(t) as { bearer?: string; audio?: string; maps?: string };
      setConnection({
        bearerToken: parsed.bearer ?? null,
        audioApiKey: parsed.audio ?? null,
        googleMapsKey: parsed.maps ?? null,
        persistTokensInSession: true,
      });
    }
  } catch {
    /* ignore */
  }
  setConnection({ isEmbeddedIframe: isEmbeddedIframe() });
}

export function saveConfig(): void {
  if (typeof window === "undefined") return;
  const { connection } = getJarvis();
  localStorage.setItem(URLS_KEY, JSON.stringify(connection.urls));
  if (connection.persistTokensInSession) {
    sessionStorage.setItem(
      TOKENS_KEY,
      JSON.stringify({
        bearer: connection.bearerToken ?? undefined,
        audio: connection.audioApiKey ?? undefined,
        maps: connection.googleMapsKey ?? undefined,
      }),
    );
  } else {
    sessionStorage.removeItem(TOKENS_KEY);
  }
}

/* ---------------- Fetch com LNA + diagnóstico ---------------- */

function diag(target: string, kind: DiagnosticKind, message: string) {
  getJarvis().setConnection({ lastDiagnostic: { at: Date.now(), target, kind, message } });
}

export class BridgeError extends Error {
  constructor(
    public kind: DiagnosticKind,
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

export async function bridgeFetch(url: string, init: LnaRequestInit = {}, token?: string | null): Promise<Response> {
  const headers = new Headers(init.headers);
  const bearer = token === undefined ? getJarvis().connection.bearerToken : token;
  if (bearer && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${bearer}`);
  const space = addressSpaceFor(url);
  const req: LnaRequestInit = { ...init, headers, mode: "cors" };
  if (space !== "public") req.targetAddressSpace = space;
  let res: Response;
  try {
    res = await fetch(url, req);
  } catch (e) {
    const embedded = isEmbeddedIframe();
    const perm = await checkLnaPermission();
    const kind: DiagnosticKind = embedded ? "iframe" : perm === "denied" ? "lna-denied" : "network";
    const msg =
      kind === "iframe"
        ? "Bloqueado: o navegador não permite acesso à rede local a partir do iframe do editor. Abra em nova aba ou rode em http://127.0.0.1:3100."
        : kind === "lna-denied"
          ? "Permissão de rede local negada no navegador. Libere em Configurações do site → Acesso à rede local."
          : `Sem resposta (rede, CORS ou serviço parado). Confirme API_SERVER_CORS_ORIGINS no Hermes. ${e instanceof Error ? e.message : ""}`;
    diag(url, kind, msg);
    throw new BridgeError(kind, msg);
  }
  if (res.status === 401 || res.status === 403) {
    diag(url, "auth", `HTTP ${res.status}: token Bearer recusado.`);
    throw new BridgeError("auth", `HTTP ${res.status}`, res.status);
  }
  if (!res.ok) {
    diag(url, "http", `HTTP ${res.status} ${res.statusText}`);
    throw new BridgeError("http", `HTTP ${res.status}`, res.status);
  }
  return res;
}

async function getJson<T = unknown>(url: string): Promise<T> {
  const res = await bridgeFetch(url, { method: "GET", headers: { Accept: "application/json" } });
  return (await res.json()) as T;
}

/* ---------------- Descoberta e conexão (gesto humano) ---------------- */

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function toModelOptions(raw: unknown, gateway?: string): ModelOption[] {
  const list: unknown[] = Array.isArray(raw)
    ? raw
    : isRec(raw) && Array.isArray(raw["data"])
      ? (raw["data"] as unknown[])
      : isRec(raw) && Array.isArray(raw["options"])
        ? (raw["options"] as unknown[])
        : isRec(raw) && Array.isArray(raw["models"])
          ? (raw["models"] as unknown[])
          : [];
  const out: ModelOption[] = [];
  for (const m of list) {
    if (typeof m === "string") {
      out.push(gateway ? { id: m, label: m, gateway } : { id: m, label: m });
    } else if (isRec(m)) {
      const id = typeof m["id"] === "string" ? m["id"] : typeof m["name"] === "string" ? m["name"] : null;
      if (!id) continue;
      const opt: ModelOption = { id, label: typeof m["label"] === "string" ? m["label"] : typeof m["name"] === "string" ? m["name"] : id };
      const gw = typeof m["gateway"] === "string" ? m["gateway"] : gateway;
      if (gw) opt.gateway = gw;
      const prov = typeof m["provider"] === "string" ? m["provider"] : typeof m["owned_by"] === "string" ? m["owned_by"] : undefined;
      if (prov) opt.provider = prov;
      out.push(opt);
    }
  }
  return out;
}

export async function loadModels(): Promise<void> {
  const { connection, setModelOptions, setActiveModel, models } = getJarvis();
  const { gateway, omniroute } = connection.urls;
  let options: ModelOption[] = [];
  let auxiliary: ModelOption[] = [];
  let active: string | null = models.activeModel;
  try {
    const raw = await getJson(`${gateway}/api/model/options?refresh=1`);
    options = toModelOptions(raw);
    if (isRec(raw) && typeof raw["active"] === "string") active = raw["active"];
    if (isRec(raw) && typeof raw["current"] === "string") active = raw["current"];
  } catch {
    /* tenta OmniRoute direto */
  }
  if (options.length === 0) {
    try {
      options = toModelOptions(await getJson(`${omniroute}/v1/models`), "omniroute");
    } catch {
      /* sem catálogo */
    }
  }
  try {
    auxiliary = toModelOptions(await getJson(`${gateway}/api/model/auxiliary`));
  } catch {
    /* opcional */
  }
  setModelOptions(options, auxiliary);
  setActiveModel(active);
}

function parseHealth(raw: unknown): { status: string | null; checks: HealthCheck[] } {
  if (!isRec(raw)) return { status: null, checks: [] };
  const status = typeof raw["status"] === "string" ? raw["status"] : null;
  const checks: HealthCheck[] = [];
  const readiness = raw["readiness"];
  const rc = isRec(readiness) ? readiness["checks"] : undefined;
  if (Array.isArray(rc)) {
    for (const c of rc) {
      if (isRec(c)) {
        const hc: HealthCheck = { name: String(c["name"] ?? "check"), status: String(c["status"] ?? "unknown") };
        if (typeof c["detail"] === "string") hc.detail = c["detail"];
        checks.push(hc);
      }
    }
  } else if (isRec(rc)) {
    for (const [name, v] of Object.entries(rc)) {
      checks.push({ name, status: isRec(v) ? String(v["status"] ?? "unknown") : String(v) });
    }
  }
  return { status, checks };
}

const okStatus = (s: string | null) => !!s && ["ok", "healthy", "ready", "pass", "up"].includes(s.toLowerCase());

/** Executado SOMENTE por clique em "Conectar ao Predator". */
export async function connectToPredator(): Promise<void> {
  const store = getJarvis();
  saveConfig();
  store.setConnection({ status: "connecting", isEmbeddedIframe: isEmbeddedIframe() });
  const { gateway } = store.connection.urls;
  let capabilities: string[] | null = null;
  let healthOk = false;
  try {
    const caps = await getJson(`${gateway}/v1/capabilities`);
    capabilities = Array.isArray(caps)
      ? caps.map(String)
      : isRec(caps) && Array.isArray(caps["capabilities"])
        ? (caps["capabilities"] as unknown[]).map(String)
        : isRec(caps)
          ? Object.keys(caps)
          : [];
    const health = parseHealth(await getJson(`${gateway}/health/detailed`));
    healthOk = okStatus(health.status) && health.checks.every((c) => okStatus(c.status) || c.status === "skipped");
    store.setConnection({ capabilities, healthStatus: health.status, healthChecks: health.checks });
  } catch {
    store.setConnection({ status: "offline", lnaPermission: await checkLnaPermission() });
    return;
  }
  store.setConnection({
    status: healthOk ? "connected" : "degraded",
    lnaPermission: await checkLnaPermission(),
  });
  diag(gateway, "ok", healthOk ? "Gateway saudável." : "Gateway respondeu, mas readiness.checks não está 100%.");
  await loadModels();
  await refreshBridgeSnapshot();
  openBridgeSocket();
}

export function disconnect(): void {
  closeBridgeSocket();
  const s = getJarvis();
  s.setConnection({ status: "offline", capabilities: null, healthStatus: null, healthChecks: [], wsConnected: false });
  clearDisconnectedData();
}

/** Na carga: só reconecta automático se a permissão LNA já estiver concedida. */
export async function autoConnectIfGranted(): Promise<void> {
  const perm = await checkLnaPermission();
  getJarvis().setConnection({ lnaPermission: perm });
  if (perm === "granted" && !isEmbeddedIframe()) {
    await connectToPredator();
  }
}

/* ---------------- Snapshot + WebSocket da Jarvis OS Bridge ---------------- */

export async function refreshBridgeSnapshot(): Promise<void> {
  const { bridge } = getJarvis().connection.urls;
  try {
    const snap = await getJson(`${bridge}/v1/snapshot`);
    if (isRec(snap)) {
      ingestBridgeEvent({ type: "cockpit_snapshot", data: snap });
      for (const [type, data] of Object.entries(snap)) ingestBridgeEvent({ type, data });
    }
  } catch {
    /* ponte OS opcional: gateway pode estar sem a :8650 */
  }
}

let socket: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function wsUrl(http: string): string {
  return http.replace(/^http/, "ws").replace(/\/$/, "") + "/ws";
}

export function openBridgeSocket(): void {
  if (typeof window === "undefined") return;
  closeBridgeSocket();
  const { connection } = getJarvis();
  const url = wsUrl(connection.urls.bridge) + (connection.bearerToken ? `?token=${encodeURIComponent(connection.bearerToken)}` : "");
  try {
    socket = new WebSocket(url);
  } catch {
    diag(connection.urls.bridge, "network", "WebSocket da Jarvis OS Bridge não abriu.");
    return;
  }
  socket.onopen = () => getJarvis().setConnection({ wsConnected: true, status: getJarvis().connection.healthStatus && okStatus(getJarvis().connection.healthStatus) ? "connected" : "degraded" });
  socket.onmessage = (ev) => {
    try {
      ingestBridgeEvent(JSON.parse(String(ev.data)));
    } catch {
      /* frame inválido */
    }
  };
  socket.onclose = () => {
    const st = getJarvis().connection.status;
    clearDisconnectedData();
    if (st === "connected" || st === "degraded") {
      reconnectTimer = setTimeout(openBridgeSocket, 4000);
    }
  };
}

export function closeBridgeSocket(): void {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = null;
  if (socket) {
    socket.onclose = null;
    socket.close();
    socket = null;
  }
}

export function sendBridge(msg: Record<string, unknown>): boolean {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(msg));
    return true;
  }
  return false;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function ingestTelemetry(d: Record<string, unknown>): void {
  const p: Partial<Telemetry> = {};
  const map: [keyof Telemetry, string[]][] = [
    ["cpuPct", ["cpuPct", "cpu"]],
    ["ramFreeMb", ["ramFreeMb"]],
    ["ramTotalMb", ["ramTotalMb"]],
    ["vramUsedMib", ["vramUsedMib"]],
    ["vramTotalMib", ["vramTotalMib"]],
    ["gpuTempC", ["gpuTempC"]],
    ["gpuUtilPct", ["gpuUtilPct"]],
    ["diskCFreeGb", ["diskCFreeGb"]],
    ["diskEFreeGb", ["diskEFreeGb"]],
    ["mcpProcesses", ["mcpProcesses"]],
    ["activeCrons", ["activeCrons"]],
    ["flowDailyUsed", ["flowDailyUsed"]],
    ["flowMonthlyUsed", ["flowMonthlyUsed"]],
    ["tokensConsumed", ["tokensConsumed"]],
    ["optimizationPct", ["optimizationPct"]],
    ["passRatePct", ["passRatePct"]],
    ["directorApprovedPct", ["directorApprovedPct"]],
    ["directorReturnedPct", ["directorReturnedPct"]],
    ["auditorConvergentPct", ["auditorConvergentPct"]],
    ["auditorOpenConflicts", ["auditorOpenConflicts"]],
  ];
  for (const [key, aliases] of map) {
    for (const a of aliases) {
      if (a in d) {
        (p as Record<string, number | null>)[key] = num(d[a]);
        break;
      }
    }
  }
  if (d["watchdog"] === "ok" || d["watchdog"] === "alert") p.watchdog = d["watchdog"];
  if (isRec(d["ports"])) {
    const ports: Partial<Record<MonitoredPort, PortState>> = {};
    for (const port of MONITORED_PORTS) {
      const v = d["ports"][String(port)];
      if (v === "open" || v === "closed" || v === "free") ports[port] = v;
    }
    p.ports = ports;
  }
  if (isRec(d["frontConsolidation"])) {
    const fc: Record<string, number> = {};
    for (const [k, v] of Object.entries(d["frontConsolidation"])) if (typeof v === "number") fc[k] = v;
    p.frontConsolidation = fc;
  }
  getJarvis().setTelemetry(p);
}

/** Roteia eventos tipados da ponte para a store. Desconhecidos são ignorados. */
export function ingestBridgeEvent(evt: unknown): void {
  if (!isRec(evt)) return;
  const type = typeof evt["type"] === "string" ? evt["type"] : "";
  const data = evt["data"] ?? evt;
  const s = getJarvis();
  if (isRec(data) && data["mock_data"] === true) return;
  switch (type) {
    case "snapshot":
    case "cockpit_snapshot":
    case "cockpit_live_snapshot": {
      const parsed = parseCockpitSnapshot(data);
      if (parsed.ok) s.setSnapshot(parsed.snapshot, "Ponte Predator");
      break;
    }
    case "media_results":
      if (isRec(data) && data["mock_data"] !== true && data["requestId"] === s.media.requestId) {
        s.patchMedia({ results: parseMediaVideos(data["results"]), status: "ready", error: null });
      }
      break;
    case "media_explanation":
      if (isRec(data) && data["mock_data"] !== true && data["requestId"] === s.media.explanationRequestId && data["videoId"] === s.media.selected?.id && typeof data["text"] === "string") {
        s.patchMedia({ explanation: data["text"] });
        void speak(data["text"]).catch(reportSpeechFailure);
      }
      break;
    case "eye_data":
      if (isRec(data) && data["mock_data"] !== true) {
        const points = { ...s.eye.points };
        for (const layer of EYE_LAYERS) if (layer in data) points[layer] = parseEyePoints(data[layer]);
        s.patchEye({ points });
      }
      break;
    case "telemetry":
      if (isRec(data)) ingestTelemetry(data);
      break;
    case "fleet": {
      const list = Array.isArray(data) ? data : isRec(data) && Array.isArray(data["agents"]) ? data["agents"] : [];
      const agents = (list as unknown[]).map((a) => (isRec(a) ? normalizeAgent(a) : null)).filter((a): a is Agent => !!a);
      s.setAgents(agents);
      if (isRec(data) && Array.isArray(data["duplicates"])) {
        s.setDuplicates(
          (data["duplicates"] as unknown[]).filter(isRec).map((d) => {
            const dup = { a: String(d["a"]), b: String(d["b"]) };
            return typeof d["reason"] === "string" ? { ...dup, reason: d["reason"] } : dup;
          }),
        );
      }
      break;
    }
    case "agent":
      if (isRec(data)) {
        const a = normalizeAgent(data);
        if (a) s.upsertAgent(a);
      }
      break;
    case "duplicates":
      if (Array.isArray(data)) s.setDuplicates(data.filter(isRec).map((d) => ({ a: String(d["a"]), b: String(d["b"]) })));
      break;
    case "span":
    case "handoff":
      if (isRec(data) && typeof data["fromId"] === "string" && typeof data["toId"] === "string") {
        const h = {
          id: String(data["spanId"] ?? data["id"] ?? newId("span")),
          traceId: String(data["traceId"] ?? data["trace_id"] ?? ""),
          spanId: String(data["spanId"] ?? data["span_id"] ?? ""),
          fromId: data["fromId"],
          toId: data["toId"],
          at: Date.now(),
          active: data["active"] !== false,
        };
        s.addHandoff({
          ...h,
          ...(typeof data["artifact"] === "string" ? { artifact: data["artifact"] } : {}),
          ...(typeof data["sha256"] === "string" ? { sha256: data["sha256"] } : {}),
        });
      }
      break;
    case "cursor":
      if (isRec(data) && typeof data["spaceId"] === "string" && typeof data["botId"] === "string") {
        s.setCursor(data["spaceId"], {
          botId: data["botId"],
          name: String(data["name"] ?? data["botId"]),
          color: String(data["color"] ?? "var(--gold)"),
          x: num(data["x"]) ?? 0,
          y: num(data["y"]) ?? 0,
          at: Date.now(),
        });
      }
      break;
    case "frame":
      if (isRec(data) && typeof data["spaceId"] === "string" && typeof data["data"] === "string") {
        const src = data["data"].startsWith("data:") ? data["data"] : `data:image/jpeg;base64,${data["data"]}`;
        s.patchSpace(data["spaceId"], { frame: src, streamKind: "cdp" });
      }
      break;
    case "stream":
      if (isRec(data) && typeof data["spaceId"] === "string") {
        s.patchSpace(data["spaceId"], {
          streamUrl: typeof data["url"] === "string" ? data["url"] : null,
          streamKind: data["kind"] === "webrtc" ? "webrtc" : "cdp",
        });
      }
      break;
    case "activity":
      if (isRec(data) && typeof data["spaceId"] === "string") {
        const lvl = data["level"];
        s.pushActivity(data["spaceId"], {
          id: String(data["id"] ?? newId("act")),
          botId: String(data["botId"] ?? ""),
          botName: String(data["botName"] ?? data["botId"] ?? "bot"),
          text: String(data["text"] ?? ""),
          at: Date.now(),
          ...(lvl === "pass" || lvl === "fail" || lvl === "info" ? { level: lvl } : {}),
        });
      }
      break;
    case "space":
      if (isRec(data) && typeof data["spaceId"] === "string") {
        const { spaceId, ...rest } = data;
        s.patchSpace(spaceId as string, rest as Partial<import("@/types/jarvis").SpaceState>);
      }
      break;
    case "a2ui": {
      const list = Array.isArray(data) ? data : [data];
      for (const raw of list) {
        const env = parseEnvelope(raw);
        if (env) s.applyA2UI(env);
      }
      break;
    }
    case "interrupt":
      if (isRec(data)) {
        const ap = {
          id: String(data["interruptId"] ?? data["id"] ?? newId("int")),
          title: String(data["title"] ?? data["reason"] ?? "Aprovação necessária"),
          source: "bridge" as const,
          at: Date.now(),
          payload: data,
        };
        s.addApproval({
          ...ap,
          ...(typeof data["detail"] === "string" ? { detail: data["detail"] } : {}),
          ...(typeof data["runId"] === "string" ? { runId: data["runId"] } : {}),
          ...(typeof data["interruptId"] === "string" ? { interruptId: data["interruptId"] } : {}),
        });
      }
      break;
    case "second_brain":
    case "secondBrain":
      if (isRec(data)) s.patchSecondBrain({ ...data as Partial<import("@/types/jarvis").SecondBrainState>, ...(("categories" in data || "ecosystems" in data || "macroBlocks" in data) ? { ecosystems: parseBrainCategories(data) } : {}) });
      break;
    case "governance":
      if (isRec(data)) s.patchGovernance(data as Partial<import("@/types/jarvis").GovernanceState>);
      break;
    case "geo":
      if (Array.isArray(data)) {
        const pts: GeoPoint[] = data
          .filter(isRec)
          .filter((p) => typeof p["lat"] === "number" && typeof p["lng"] === "number" && typeof p["botId"] === "string")
          .map((p) => p as unknown as GeoPoint);
        s.patchGovernance({ geoPoints: pts });
      }
      break;
    default:
      if (parseEnvelope(evt)) {
        const env = parseEnvelope(evt);
        if (env) s.applyA2UI(env);
      }
  }
}

/* ---------------- Runs: SSE + STOP + Resume ---------------- */

let runAbort: AbortController | null = null;
let assistantMsgId: string | null = null;

async function consumeSSE(res: Response): Promise<void> {
  const reader = res.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) >= 0) {
      const chunk = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      let event = "";
      const dataLines: string[] = [];
      for (const line of chunk.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
      }
      const dataStr = dataLines.join("\n");
      if (!dataStr) continue;
      if (dataStr === "[DONE]") {
        handleRunEvent("RUN_FINISHED", {});
        continue;
      }
      try {
        const data = JSON.parse(dataStr) as Record<string, unknown>;
        handleRunEvent(event || String(data["type"] ?? ""), data);
      } catch {
        /* chunk inválido */
      }
    }
  }
}

function ensureAssistant(): string {
  if (!assistantMsgId) assistantMsgId = getJarvis().pushMessage("assistant", "");
  return assistantMsgId;
}

export function handleRunEvent(type: string, data: Record<string, unknown>): void {
  const s = getJarvis();
  const runId = typeof data["runId"] === "string" ? data["runId"] : typeof data["run_id"] === "string" ? data["run_id"] : null;
  if (runId && runId !== s.run.runId) s.setRun({ runId });

  // A2UI embutido no stream
  const env = parseEnvelope(data["a2ui"] ?? data);
  if (env) {
    s.applyA2UI(env);
    return;
  }

  if (type.startsWith("REASONING")) {
    const delta = typeof data["delta"] === "string" ? data["delta"] : "";
    s.setRun({ reasoning: (s.run.reasoning + delta).slice(-4000), status: "streaming" });
    return;
  }
  switch (type) {
    case "RUN_STARTED":
      s.setRun({ status: "streaming", lastError: null, finishReason: null });
      return;
    case "TEXT_MESSAGE_CONTENT":
    case "TEXT_MESSAGE_CHUNK": {
      const delta = typeof data["delta"] === "string" ? data["delta"] : "";
      s.appendToMessage(ensureAssistant(), delta);
      return;
    }
    case "hermes.tool.progress":
    case "TOOL_CALL_START":
    case "TOOL_CALL_ARGS": {
      const label = String(data["tool"] ?? data["toolCallName"] ?? data["name"] ?? "ferramenta");
      const pct = typeof data["progress"] === "number" ? ` ${Math.round(data["progress"] * 100)}%` : "";
      s.setRun({ toolProgress: `${label}${pct}` });
      return;
    }
    case "TOOL_CALL_END":
      s.setRun({ toolProgress: null });
      return;
    case "RUN_ERROR":
      s.setRun({ status: "error", lastError: String(data["message"] ?? "Erro no run"), toolProgress: null });
      assistantMsgId = null;
      return;
    case "RUN_FINISHED": {
      const outcome = data["outcome"];
      if (outcome === "interrupt") {
        const intr = isRec(data["interrupt"]) ? data["interrupt"] : data;
        s.setRun({ status: "interrupt", toolProgress: null });
        s.addApproval({
          id: String(intr["id"] ?? newId("int")),
          title: String(intr["title"] ?? intr["reason"] ?? "O agente pediu aprovação"),
          source: "bridge",
          at: Date.now(),
          payload: intr,
          ...(s.run.runId ? { runId: s.run.runId } : {}),
          ...(typeof intr["id"] === "string" ? { interruptId: intr["id"] } : {}),
        });
      } else {
        const answer = s.run.transcript.find((m) => m.id === assistantMsgId)?.text;
        if (answer && s.run.status !== "stopping" && s.run.status !== "cancelled") void speak(answer).catch(reportSpeechFailure);
        s.setRun({
          status: s.run.status === "stopping" ? "cancelled" : "finished",
          toolProgress: null,
          lastFinishedAt: Date.now(),
        });
      }
      assistantMsgId = null;
      return;
    }
  }
  // OpenAI-compatible chunk
  const choices = data["choices"];
  if (Array.isArray(choices) && isRec(choices[0])) {
    const c = choices[0];
    const delta = isRec(c["delta"]) ? c["delta"] : null;
    if (delta && typeof delta["content"] === "string") s.appendToMessage(ensureAssistant(), delta["content"]);
    if (delta && typeof delta["reasoning"] === "string") s.setRun({ reasoning: (s.run.reasoning + delta["reasoning"]).slice(-4000) });
    const fr = c["finish_reason"];
    if (typeof fr === "string" && fr) {
      const budget = data["iteration_budget_exhausted"] === true;
      const reason = budget ? `${fr} (iteration_budget_exhausted)` : fr;
      const status = fr === "cancelled" ? "cancelled" : fr === "error" ? "error" : "finished";
      const answer = s.run.transcript.find((m) => m.id === assistantMsgId)?.text;
      if (answer && status === "finished" && s.run.status !== "stopping" && s.run.status !== "cancelled") void speak(answer).catch(reportSpeechFailure);
      s.setRun({ finishReason: reason, status, toolProgress: null, lastFinishedAt: Date.now() });
      assistantMsgId = null;
    }
  }
}

export async function startRun(input: string, image?: string | null): Promise<void> {
  const s = getJarvis();
  if (s.connection.status === "offline" || s.connection.status === "connecting") {
    s.setRun({ status: "error", lastError: "Ponte local offline — conecte ao Predator antes de enviar." });
    return;
  }
  silenceSpeech();
  runAbort?.abort();
  s.pushMessage("user", input, image ?? undefined);
  s.setRun({ runId: null, status: "streaming", reasoning: "", toolProgress: null, finishReason: null, lastError: null });
  assistantMsgId = null;
  runAbort = new AbortController();
  const content: unknown[] = [{ type: "text", text: input }];
  if (image) content.push({ type: "image_url", image_url: { url: image } });
  const body = {
    model: s.models.activeModel ?? undefined,
    input: [{ role: "user", content }],
    stream: true,
    metadata: { permission_mode: s.ui.permissionMode },
  };
  try {
    const res = await bridgeFetch(`${s.connection.urls.gateway}/v1/runs`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(body),
      signal: runAbort.signal,
    });
    const ct = res.headers.get("content-type") ?? "";
    if (ct.includes("text/event-stream")) {
      await consumeSSE(res);
    } else {
      const json = (await res.json()) as Record<string, unknown>;
      const runId = String(json["run_id"] ?? json["runId"] ?? json["id"] ?? "");
      if (!runId) throw new Error("Gateway não retornou run_id.");
      getJarvis().setRun({ runId });
      await attachRunEvents(runId);
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
    getJarvis().setRun({ status: "error", lastError: e instanceof Error ? e.message : String(e) });
  }
}

async function attachRunEvents(runId: string): Promise<void> {
  const s = getJarvis();
  runAbort = new AbortController();
  const res = await bridgeFetch(`${s.connection.urls.gateway}/v1/runs/${encodeURIComponent(runId)}/events`, {
    headers: { Accept: "text/event-stream" },
    signal: runAbort.signal,
  });
  await consumeSSE(res);
}

/** STOP: endpoint oficial; reflete stopping → cancelled sem esconder worker ativo. */
export async function stopRun(): Promise<void> {
  silenceSpeech();
  if (typeof window !== "undefined") window.dispatchEvent(new Event("jarvis-stop-audio"));
  getJarvis().setUI({ neuralTransition: null });
  const s = getJarvis();
  if (s.run.status !== "streaming" && s.run.status !== "stopping" && s.run.status !== "interrupt") return;
  const runId = s.run.runId;
  s.setRun({ status: "stopping" });
  if (!runId) {
    runAbort?.abort();
    s.setRun({ status: "cancelled", toolProgress: null });
    return;
  }
  const path = `/v1/runs/${encodeURIComponent(runId)}/stop`;
  let ok = false;
  try {
    const res = await bridgeFetch(`${s.connection.urls.gateway}${path}`, { method: "POST" });
    const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    ok = true;
    if (j["status"] === "cancelled") getJarvis().setRun({ status: "cancelled", toolProgress: null });
  } catch {
    try {
      await bridgeFetch(`${s.connection.urls.bridge}${path}`, { method: "POST" });
      ok = true;
    } catch {
      getJarvis().setRun({ lastError: "STOP não confirmado pelo gateway nem pela Jarvis OS Bridge — worker pode seguir ativo." });
    }
  }
  if (!ok) return;
  // aguarda confirmação real no stream; aborta leitura após 8s se o servidor não fechar
  setTimeout(() => {
    if (getJarvis().run.status === "stopping") {
      runAbort?.abort();
      getJarvis().setRun({ lastError: "Gateway aceitou STOP mas não confirmou 'cancelled' em 8s." });
    }
  }, 8000);
}

/** Trava de Segurança: APROVAR / VETAR → AG-UI Resume. */
export async function resolveApproval(id: string, decision: "approve" | "veto"): Promise<string | null> {
  const s = getJarvis();
  const ap = s.governance.approvals.find((a) => a.id === id);
  if (!ap) return null;
  if (s.connection.status === "offline") {
    s.removeApproval(id);
    return decision === "approve" ? "Aprovado, mas a ponte está offline: nada foi executado." : null;
  }
  try {
    if (ap.source === "local" || ap.source === "a2ui") {
      if (decision === "approve") {
        const sent = sendBridge({ type: "action", approvalId: id, payload: ap.payload ?? null });
        if (!sent) {
          await bridgeFetch(`${s.connection.urls.bridge}/v1/actions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ approvalId: id, payload: ap.payload ?? null }),
          });
        }
      }
      s.removeApproval(id);
      return null;
    }
    const runId = ap.runId ?? s.run.runId;
    if (!runId) {
      s.removeApproval(id);
      return "Interrupção sem run_id associado.";
    }
    s.setRun({ status: "streaming" });
    runAbort = new AbortController();
    const res = await bridgeFetch(`${s.connection.urls.gateway}/v1/runs/${encodeURIComponent(runId)}/resume`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify({ interruptId: ap.interruptId ?? id, decision: decision === "approve" ? "approved" : "rejected" }),
      signal: runAbort.signal,
    });
    s.removeApproval(id);
    if ((res.headers.get("content-type") ?? "").includes("text/event-stream")) {
      await consumeSSE(res);
    } else {
      const j = (await res.json()) as Record<string, unknown>;
      const newRun = String(j["run_id"] ?? j["runId"] ?? "");
      if (newRun) {
        getJarvis().setRun({ runId: newRun });
        await attachRunEvents(newRun);
      }
    }
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/* ---------------- Controle humano (Assumir Toque) ---------------- */

export function sendControlEvent(
  spaceId: string,
  event: { kind: "take" | "release" | "mouse" | "key" | "scroll"; x?: number; y?: number; key?: string; dy?: number; button?: number },
): boolean {
  return sendBridge({ type: "control", spaceId, ...event });
}

/* ---------------- Áudio :8643 ---------------- */

export async function transcribe(blob: Blob): Promise<{ text: string; filtered: boolean }> {
  const { connection } = getJarvis();
  const form = new FormData();
  form.append("file", blob, "voz.webm");
  form.append("model", "whisper-1");
  const res = await bridgeFetch(
    `${connection.urls.audio}/v1/audio/transcriptions`,
    { method: "POST", body: form },
    connection.audioApiKey ?? connection.bearerToken,
  );
  const filtered = (res.headers.get("X-Hermes-Transcript-Filtered") ?? "").toLowerCase() === "true";
  const j = (await res.json()) as Record<string, unknown>;
  return { text: String(j["text"] ?? ""), filtered };
}

let activeSpeech: HTMLAudioElement | null = null;
let activeSpeechUrl: string | null = null;
let speechAbort: AbortController | null = null;
let cancelSpeechWait: (() => void) | null = null;
let speechGeneration = 0;
function reportSpeechFailure(error: unknown) {
  if (error instanceof Error && error.name === "AbortError") return;
  diag(getJarvis().connection.urls.audio, "network", "Resposta recebida, mas a voz não pôde ser reproduzida. Verifique a Audio API e a permissão de áudio.");
}
export function silenceSpeech() {
  speechGeneration++;
  speechAbort?.abort();
  speechAbort = null;
  cancelSpeechWait?.();
  cancelSpeechWait = null;
  activeSpeech?.pause();
  activeSpeech = null;
  if (activeSpeechUrl) URL.revokeObjectURL(activeSpeechUrl);
  activeSpeechUrl = null;
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}
/** Shared audio gate: never speak over the neural slot or an active microphone. */
async function waitForSpeechSlot(generation: number): Promise<boolean> {
  if (!getJarvis().ui.neuralTransition) return generation === speechGeneration;
  return new Promise((resolve) => {
    const unsubscribe = useJarvis.subscribe((state) => {
      if (!state.ui.neuralTransition) finish(generation === speechGeneration);
    });
    const finish = (allowed: boolean) => { unsubscribe(); cancelSpeechWait = null; resolve(allowed); };
    cancelSpeechWait = () => finish(false);
  });
}
export async function speak(text: string): Promise<void> {
  silenceSpeech();
  const generation = speechGeneration;
  if (!text.trim() || getJarvis().media.quiet || getJarvis().ui.listening || getJarvis().connection.status === "offline") return;
  if (!await waitForSpeechSlot(generation) || generation !== speechGeneration) return;
  const { connection } = getJarvis();
  speechAbort = new AbortController();
  const res = await bridgeFetch(
    `${connection.urls.audio}/v1/audio/speech`,
    {
      method: "POST", signal: speechAbort.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: text, voice: "default", response_format: "mp3" }),
    },
    connection.audioApiKey ?? connection.bearerToken,
  );
  const blob = await res.blob();
  if (generation !== speechGeneration || getJarvis().media.quiet || getJarvis().ui.listening) return;
  if (!await waitForSpeechSlot(generation) || generation !== speechGeneration) return;
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  activeSpeechUrl = url;
  activeSpeech = audio;
  const release = () => { URL.revokeObjectURL(url); if (activeSpeech === audio) { activeSpeech = null; activeSpeechUrl = null; } };
  audio.onended = release;
  audio.onerror = release;
  try { await audio.play(); } catch (error) { release(); throw error; }
}
export function clearDisconnectedData() {
  silenceSpeech();
  runAbort?.abort();
  assistantMsgId = null;
  const s = getJarvis();
  s.setConnection({ wsConnected: false, status: "offline", capabilities: null, healthStatus: null, healthChecks: [] });
  s.resetLiveData();
}

/* ---------------- Bot (Sala 1:1) ---------------- */

export async function fetchBotDetail(botId: string): Promise<Record<string, unknown> | null> {
  const { connection } = getJarvis();
  if (connection.status === "offline") return null;
  try {
    return await getJson<Record<string, unknown>>(`${connection.urls.bridge}/v1/bots/${encodeURIComponent(botId)}`);
  } catch {
    return null;
  }
}
