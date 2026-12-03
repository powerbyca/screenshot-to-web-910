/**
 * Contrato único do Jarvis Meta-OS (Power by CA).
 * Regra Zero Mock Data: todo valor numérico é `number | null`. `null` = sem leitura real → UI mostra `--`.
 */
import type { A2UISurface } from "@/lib/a2uiEngine";

export type ConnectionStatus = "offline" | "connecting" | "connected" | "degraded";
export type LnaPermissionState = "granted" | "prompt" | "denied" | "unsupported" | "unknown";
export type AddressSpace = "loopback" | "local" | "public";

export interface ConnectionUrls {
  /** Hermes Gateway (OpenAI-compatible + runs) */
  gateway: string;
  /** Audio API hub único */
  audio: string;
  /** Jarvis OS Bridge (telemetria, frota, streams, proxy) */
  bridge: string;
  /** OmniRoute Local Gateway */
  omniroute: string;
}

export type DiagnosticKind = "ok" | "lna-denied" | "cors" | "network" | "iframe" | "http" | "auth";

export interface LnaDiagnostic {
  at: number;
  target: string;
  kind: DiagnosticKind;
  message: string;
}

export interface HealthCheck {
  name: string;
  status: string;
  detail?: string;
}

export interface ConnectionState {
  status: ConnectionStatus;
  urls: ConnectionUrls;
  /** Somente memória (ou sessionStorage se o Comandante optar). Nunca VITE_*. */
  bearerToken: string | null;
  audioApiKey: string | null;
  /** BYOK futura do Google Maps — mesma regra dos tokens (nunca VITE_*). */
  googleMapsKey: string | null;
  persistTokensInSession: boolean;
  capabilities: string[] | null;
  isEmbeddedIframe: boolean;
  lnaPermission: LnaPermissionState;
  lastDiagnostic: LnaDiagnostic | null;
  healthStatus: string | null;
  healthChecks: HealthCheck[];
  wsConnected: boolean;
}

export type PortState = "open" | "closed" | "free";

export const MONITORED_PORTS = [3100, 8642, 8643, 20128, 5432, 5678, 6379, 3000] as const;
export type MonitoredPort = (typeof MONITORED_PORTS)[number];

export interface Telemetry {
  cpuPct: number | null;
  ramFreeMb: number | null;
  ramTotalMb: number | null;
  vramUsedMib: number | null;
  vramTotalMib: number | null;
  gpuTempC: number | null;
  gpuUtilPct: number | null;
  diskCFreeGb: number | null;
  diskEFreeGb: number | null;
  ports: Partial<Record<MonitoredPort, PortState>>;
  mcpProcesses: number | null;
  activeCrons: number | null;
  watchdog: "ok" | "alert" | null;
  flowDailyUsed: number | null;
  flowMonthlyUsed: number | null;
  tokensConsumed: number | null;
  optimizationPct: number | null;
  passRatePct: number | null;
  frontConsolidation: Record<string, number>;
  directorApprovedPct: number | null;
  directorReturnedPct: number | null;
  auditorConvergentPct: number | null;
  auditorOpenConflicts: number | null;
  updatedAt: number | null;
}

/** Limites oficiais do plano Google Flow (fatos de contrato, não leituras). */
export const FLOW_DAILY_LIMIT = 50;
export const FLOW_MONTHLY_LIMIT = 1000;

export interface ModelOption {
  id: string;
  label: string;
  provider?: string;
  /** Origem declarada pelo gateway; só `omniroute` é considerado legítimo. */
  gateway?: string;
}

export interface ModelsState {
  options: ModelOption[];
  auxiliary: ModelOption[];
  activeModel: string | null;
  isPhantomModel: boolean;
  loadedAt: number | null;
}

export type AgentPrefix = "Ceo" | "Dir" | "Sup" | "Qa" | "Bot" | "Cel" | "Ext";
export type AgentLevel = 0 | 1 | 2 | 3 | "audit";
export type AgentStatus = "running" | "idle" | "parked" | "scale_to_zero" | "error";

export interface Agent {
  id: string;
  name: string;
  prefix: AgentPrefix;
  level: AgentLevel;
  status: AgentStatus;
  parentId?: string;
  task?: string;
  country?: string;
  city?: string;
  platform?: string;
  model?: string;
  progressPct?: number;
  memoryMb?: number;
  passRatePct?: number;
  pass?: number;
  fail?: number;
}

export interface Handoff {
  id: string;
  traceId: string;
  spanId: string;
  fromId: string;
  toId: string;
  artifact?: string;
  sha256?: string;
  at: number;
  active: boolean;
}

export interface FleetDuplicate {
  a: string;
  b: string;
  reason?: string;
}

export interface FleetState {
  agents: Agent[];
  handoffs: Handoff[];
  duplicates: FleetDuplicate[];
  selectedBotId: string | null;
  updatedAt: number | null;
}

export interface BotCursor {
  botId: string;
  name: string;
  color: string;
  /** coordenadas normalizadas 0..1 sobre o stream */
  x: number;
  y: number;
  at: number;
}

export interface ActivityEntry {
  id: string;
  botId: string;
  botName: string;
  text: string;
  at: number;
  level?: "info" | "pass" | "fail";
}

export interface Delivery {
  id: string;
  title: string;
  url?: string;
  sha256?: string;
  at: number;
}

export interface TimelineTrack {
  id: string;
  label: string;
  botName?: string;
  clips: { id: string; start: number; end: number; label: string }[];
}

export type CoppaMode = "general" | "kids";

export interface SpaceState {
  streamKind: "webrtc" | "cdp" | null;
  /** último frame CDP (data URL) */
  frame: string | null;
  streamUrl: string | null;
  cursors: BotCursor[];
  touchTaken: boolean;
  activity: ActivityEntry[];
  stage: 1 | 2 | 3 | 4 | 5 | null;
  deliveries: Delivery[];
  timeline: TimelineTrack[];
  beforeAfter: { before: string | null; after: string | null } | null;
  explainerMarks: number[];
  coppaMode: CoppaMode | null;
  /** métricas/valores específicos do espaço enviados pela ponte */
  data: Record<string, string | number | boolean | null>;
  queue: { id: string; title: string; status: string }[];
  files: { name: string; path: string; kind: "file" | "dir" }[];
}

export interface Contradiction {
  id: string;
  oldFact: string;
  newFact: string;
  source?: string;
  status: "open" | "reconciled";
}

export interface BotMemory {
  vectors: number | null;
  obsidianNotes: number | null;
  stateSessions: number | null;
  kanbanQueue: number | null;
  passRatePct: number | null;
  soul: string | null;
  skills: string[];
  supervisorId?: string;
  logs: string[];
  evidences: { id: string; title: string; sha256: string; at: number }[];
}

export interface SecondBrainState {
  ecosystems: { id: string; name: string; botIds: string[] }[];
  vigilia: { active: boolean | null; captured: number | null };
  consolidacaoP3: { lastRunAt: number | null; status: string | null };
  gepaMetrics: { gainPct: number | null; promoted: number | null; discarded: number | null };
  contradictions: Contradiction[];
  botMemory: Record<string, BotMemory>;
}

export type QueuePriority = "P0" | "P1" | "P2" | "P3";
export type Semaphore = "verde" | "amarelo" | "vermelho";

export interface BibleBlock {
  id: string;
  title: string | null;
  status: string | null;
  summary?: string;
}

export interface Approval {
  id: string;
  title: string;
  detail?: string;
  source: "bridge" | "a2ui" | "local";
  runId?: string;
  interruptId?: string;
  payload?: unknown;
  at: number;
}

export interface GeoPoint {
  lat: number;
  lng: number;
  pais?: string;
  cidade?: string;
  endereco?: string;
  botId: string;
  status: string;
}

export interface GovernanceState {
  bibleBlocks: BibleBlock[];
  queue: Record<QueuePriority, { id: string; title: string; owner?: string }[]>;
  semaphore: Semaphore | null;
  clientZero: number | null;
  tripleAudit: {
    s23: number | null;
    antigravity: number | null;
    hermes: number | null;
    divergences: string[];
  };
  approvals: Approval[];
  finance: { forecastInternal: number | null; confirmedRevenue: number | null; currency: string };
  geoPoints: GeoPoint[];
}

export type OrbState =
  | "OFFLINE"
  | "STANDBY"
  | "LISTENING"
  | "REASONING"
  | "EXECUTING"
  | "STOPPING"
  | "INTERRUPT";

export type RunStatus = "idle" | "streaming" | "stopping" | "cancelled" | "finished" | "error" | "interrupt";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  at: number;
  image?: string;
}

export interface RunState {
  runId: string | null;
  status: RunStatus;
  transcript: ChatMessage[];
  reasoning: string;
  toolProgress: string | null;
  finishReason: string | null;
  lastError: string | null;
  lastFinishedAt: number | null;
}

export type ViewMode = "stage" | "dashboard" | "automotive";
export type PermissionMode = "background" | "direct";

/** Palco Fluido Espacial: módulos abertos como lâmina, Foco Frontal e bandeja orbital. */
export interface StageState {
  /** ids de espaços do catálogo abertos como lâmina */
  modules: string[];
  /** chave da lâmina em Foco Frontal (`s:<surfaceId>` | `m:<spaceId>`) */
  focus: string | null;
  /** chaves guardadas na bandeja orbital */
  stowed: string[];
}

export interface UIState {
  mode: ViewMode;
  stage: StageState;
  activeSpace: string;
  bootDone: boolean;
  bootPreview: boolean;
  bubbleVisible: boolean;
  permissionMode: PermissionMode;
  pendingImage: string | null;
  listening: boolean;
  connectionModalOpen: boolean;
  approvalsOpen: boolean;
  roomBotId: string | null;
}

export interface JarvisOSState {
  connection: ConnectionState;
  telemetry: Telemetry;
  models: ModelsState;
  fleet: FleetState;
  spaces: Record<string, SpaceState>;
  secondBrain: SecondBrainState;
  governance: GovernanceState;
  run: RunState;
  a2ui: { surfaces: Record<string, A2UISurface>; order: string[] };
  ui: UIState;
}
