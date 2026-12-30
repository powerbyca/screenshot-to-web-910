import { create } from "zustand";
import type {
  Agent,
  Approval,
  CockpitSnapshot,
  BotCursor,
  ActivityEntry,
  ConnectionState,
  ConnectionUrls,
  FleetDuplicate,
  GovernanceState,
  Handoff,
  JarvisOSState,
  ModelOption,
  RunState,
  SecondBrainState,
  SpaceState,
  StageState,
  Telemetry,
  UIState,
  MediaState,
  EyeState,
} from "@/types/jarvis";
import { applyEnvelope, type A2UIEnvelope } from "@/lib/a2uiEngine";
import { detectPhantom } from "@/lib/fleet";
import { BIBLE_BLOCK_IDS } from "@/lib/catalog";
import { closeBlade, emptyStage, focusBlade, surfaceKey } from "@/lib/stage";

export const DEFAULT_URLS: ConnectionUrls = {
  gateway: "http://127.0.0.1:8642",
  audio: "http://127.0.0.1:8643",
  bridge: "http://127.0.0.1:8650",
  omniroute: "http://127.0.0.1:20128",
};

let seq = 0;
export function newId(prefix = "id"): string {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

export const emptyTelemetry = (): Telemetry => ({
  cpuPct: null,
  ramFreeMb: null,
  ramTotalMb: null,
  vramUsedMib: null,
  vramTotalMib: null,
  gpuTempC: null,
  gpuUtilPct: null,
  diskCFreeGb: null,
  diskEFreeGb: null,
  ports: {},
  mcpProcesses: null,
  activeCrons: null,
  watchdog: null,
  flowDailyUsed: null,
  flowMonthlyUsed: null,
  tokensConsumed: null,
  optimizationPct: null,
  passRatePct: null,
  frontConsolidation: {},
  directorApprovedPct: null,
  directorReturnedPct: null,
  auditorConvergentPct: null,
  auditorOpenConflicts: null,
  updatedAt: null,
});

export const emptySpace = (): SpaceState => ({
  streamKind: null,
  frame: null,
  streamUrl: null,
  cursors: [],
  touchTaken: false,
  activity: [],
  stage: null,
  deliveries: [],
  timeline: [],
  beforeAfter: null,
  explainerMarks: [],
  coppaMode: null,
  data: {},
  queue: [],
  files: [],
});

const emptyConnection = (): ConnectionState => ({
  status: "offline",
  urls: { ...DEFAULT_URLS },
  bearerToken: null,
  audioApiKey: null,
  googleMapsKey: null,
  persistTokensInSession: false,
  capabilities: null,
  isEmbeddedIframe: false,
  lnaPermission: "unknown",
  lastDiagnostic: null,
  healthStatus: null,
  healthChecks: [],
  wsConnected: false,
});

const emptySecondBrain = (): SecondBrainState => ({
  ecosystems: [],
  vigilia: { active: null, captured: null },
  consolidacaoP3: { lastRunAt: null, status: null },
  gepaMetrics: { gainPct: null, promoted: null, discarded: null },
  contradictions: [],
  botMemory: {},
});

const emptyGovernance = (): GovernanceState => ({
  bibleBlocks: BIBLE_BLOCK_IDS.map((id) => ({ id, title: null, status: null })),
  queue: { P0: [], P1: [], P2: [], P3: [] },
  semaphore: null,
  clientZero: null,
  tripleAudit: { s23: null, antigravity: null, hermes: null, divergences: [] },
  approvals: [],
  finance: { forecastInternal: null, confirmedRevenue: null, currency: "BRL" },
  geoPoints: [],
});

const emptyRun = (): RunState => ({
  runId: null,
  status: "idle",
  transcript: [],
  reasoning: "",
  toolProgress: null,
  finishReason: null,
  lastError: null,
  lastFinishedAt: null,
});

const emptyUI = (): UIState => ({
  mainModule: null,
  neuralTransition: null,
  mode: "cockpit",
  profile: "predator",
  bydOrientation: "auto",
  stage: emptyStage(),
  activeSpace: "studio-hub",
  bootDone: false,
  bootPreview: false,
  bubbleVisible: false,
  minimized: false,
  presentation: false,
  cascade3d: false,
  coreCorner: false,
  tactileMuted: true,
  stageMaximized: false,
  stageReceipt: null,
  permissionMode: "background",
  pendingImage: null,
  listening: false,
  connectionModalOpen: false,
  approvalsOpen: false,
  roomBotId: null,
});

export interface JarvisActions {
  patchMedia: (p: Partial<MediaState>) => void;
  patchEye: (p: Partial<EyeState>) => void;
  setConnection: (p: Partial<ConnectionState>) => void;
  setUrls: (u: Partial<ConnectionUrls>) => void;
  setTelemetry: (p: Partial<Telemetry>) => void;
  resetLiveData: () => void;
  setModelOptions: (options: ModelOption[], auxiliary?: ModelOption[]) => void;
  setActiveModel: (id: string | null) => void;
  setAgents: (agents: Agent[]) => void;
  upsertAgent: (agent: Agent) => void;
  addHandoff: (h: Handoff) => void;
  setDuplicates: (d: FleetDuplicate[]) => void;
  selectBot: (id: string | null) => void;
  patchSpace: (id: string, p: Partial<SpaceState>) => void;
  pushActivity: (id: string, e: ActivityEntry) => void;
  setCursor: (id: string, c: BotCursor) => void;
  patchSecondBrain: (p: Partial<SecondBrainState>) => void;
  patchGovernance: (p: Partial<GovernanceState>) => void;
  addApproval: (a: Approval) => void;
  removeApproval: (id: string) => void;
  setRun: (p: Partial<RunState>) => void;
  pushMessage: (role: "user" | "assistant" | "system", text: string, image?: string) => string;
  appendToMessage: (id: string, delta: string) => void;
  applyA2UI: (env: A2UIEnvelope) => void;
  clearA2UI: () => void;
  /** Snapshot real já validado por `parseCockpitSnapshot`. */
  setSnapshot: (data: CockpitSnapshot | null, fileName?: string | null) => void;
  setUI: (p: Partial<UIState>) => void;
  /** Aplica uma regra pura de `src/lib/stage.ts` ao Palco Fluido. */
  updateStage: (fn: (st: StageState) => StageState) => void;
}

export type JarvisStore = JarvisOSState & JarvisActions;

export const useJarvis = create<JarvisStore>()((set) => ({
  media: { query: "", requestId: null, results: [], status: "waiting", error: null, selected: null, view: "cascade", quiet: false, paused: false, currentTime: null, explaining: false, explanation: null, explanationRequestId: null },
  eye: { enabled: { routes: false, flights: false, ships: false, cameras: false }, points: { routes: [], flights: [], ships: [], cameras: [] } },
  patchMedia: (p) => set((s) => ({ media: { ...s.media, ...p } })),
  patchEye: (p) => set((s) => ({ eye: { ...s.eye, ...p } })),
  connection: emptyConnection(),
  telemetry: emptyTelemetry(),
  models: { options: [], auxiliary: [], activeModel: null, isPhantomModel: false, loadedAt: null },
  fleet: { agents: [], handoffs: [], duplicates: [], selectedBotId: null, updatedAt: null },
  spaces: {},
  secondBrain: emptySecondBrain(),
  governance: emptyGovernance(),
  run: emptyRun(),
  a2ui: { surfaces: {}, order: [] },
  snapshot: { data: null, fileName: null, loadedAt: null },
  ui: emptyUI(),

  setConnection: (p) => set((s) => ({ connection: { ...s.connection, ...p } })),
  setUrls: (u) => set((s) => ({ connection: { ...s.connection, urls: { ...s.connection.urls, ...u } } })),
  setTelemetry: (p) =>
    set((s) => ({ telemetry: { ...s.telemetry, ...p, updatedAt: Date.now() } })),
  resetLiveData: () =>
    set((s) => ({
      snapshot: { data: null, fileName: null, loadedAt: null },
      a2ui: { surfaces: {}, order: [] },
      run: { ...emptyRun(), transcript: s.run.transcript },
      telemetry: emptyTelemetry(),
      fleet: { ...s.fleet, agents: [], handoffs: [], duplicates: [], updatedAt: null },
      spaces: {},
      media: { ...s.media, results: [], selected: null, view: "cascade", status: "waiting", explanation: null, requestId: null, explanationRequestId: null, currentTime: null, explaining: false, paused: true, error: null },
      eye: { ...s.eye, points: { routes: [], flights: [], ships: [], cameras: [] } },
      secondBrain: emptySecondBrain(),
      governance: { ...emptyGovernance(), approvals: s.governance.approvals.filter((a) => a.source === "local") },
      models: { options: [], auxiliary: [], activeModel: null, isPhantomModel: false, loadedAt: null },
    })),
  setModelOptions: (options, auxiliary) =>
    set((s) => ({
      models: {
        ...s.models,
        options,
        auxiliary: auxiliary ?? s.models.auxiliary,
        loadedAt: Date.now(),
        isPhantomModel: detectPhantom(s.models.activeModel, options),
      },
    })),
  setActiveModel: (id) =>
    set((s) => ({
      models: { ...s.models, activeModel: id, isPhantomModel: detectPhantom(id, s.models.options) },
    })),
  setAgents: (agents) => set((s) => ({ fleet: { ...s.fleet, agents, updatedAt: Date.now() } })),
  upsertAgent: (agent) =>
    set((s) => {
      const idx = s.fleet.agents.findIndex((a) => a.id === agent.id);
      const agents = [...s.fleet.agents];
      if (idx >= 0) agents[idx] = { ...agents[idx]!, ...agent };
      else agents.push(agent);
      return { fleet: { ...s.fleet, agents, updatedAt: Date.now() } };
    }),
  addHandoff: (h) =>
    set((s) => ({ fleet: { ...s.fleet, handoffs: [h, ...s.fleet.handoffs.filter((x) => x.id !== h.id)].slice(0, 200) } })),
  setDuplicates: (d) => set((s) => ({ fleet: { ...s.fleet, duplicates: d } })),
  selectBot: (id) => set((s) => ({ fleet: { ...s.fleet, selectedBotId: id } })),
  patchSpace: (id, p) =>
    set((s) => ({ spaces: { ...s.spaces, [id]: { ...(s.spaces[id] ?? emptySpace()), ...p } } })),
  pushActivity: (id, e) =>
    set((s) => {
      const cur = s.spaces[id] ?? emptySpace();
      return { spaces: { ...s.spaces, [id]: { ...cur, activity: [e, ...cur.activity].slice(0, 300) } } };
    }),
  setCursor: (id, c) =>
    set((s) => {
      const cur = s.spaces[id] ?? emptySpace();
      const cursors = [c, ...cur.cursors.filter((x) => x.botId !== c.botId)];
      return { spaces: { ...s.spaces, [id]: { ...cur, cursors } } };
    }),
  patchSecondBrain: (p) => set((s) => ({ secondBrain: { ...s.secondBrain, ...p } })),
  patchGovernance: (p) => set((s) => ({ governance: { ...s.governance, ...p } })),
  addApproval: (a) =>
    set((s) => ({
      governance: { ...s.governance, approvals: [...s.governance.approvals.filter((x) => x.id !== a.id), a] },
    })),
  removeApproval: (id) =>
    set((s) => ({ governance: { ...s.governance, approvals: s.governance.approvals.filter((x) => x.id !== id) } })),
  setRun: (p) => set((s) => ({ run: { ...s.run, ...p } })),
  pushMessage: (role, text, image) => {
    const id = newId("msg");
    const msg = image ? { id, role, text, at: Date.now(), image } : { id, role, text, at: Date.now() };
    set((s) => ({ run: { ...s.run, transcript: [...s.run.transcript, msg].slice(-200) } }));
    return id;
  },
  appendToMessage: (id, delta) =>
    set((s) => ({
      run: {
        ...s.run,
        transcript: s.run.transcript.map((m) => (m.id === id ? { ...m, text: m.text + delta } : m)),
      },
    })),
  applyA2UI: (env) =>
    set((s) => {
      const key = surfaceKey(env.surfaceId);
      let stage = s.ui.stage;
      // surface nova nasce em Foco Frontal; surface apagada sai do palco e da bandeja
      if (env.kind === "createSurface" && !s.a2ui.surfaces[env.surfaceId]) stage = focusBlade(stage, key);
      if (env.kind === "deleteSurface") stage = closeBlade(stage, key);
      return { a2ui: applyEnvelope(s.a2ui, env, Date.now()), ui: { ...s.ui, stage } };
    }),
  clearA2UI: () => set({ a2ui: { surfaces: {}, order: [] } }),
  setSnapshot: (data, fileName = null) => set({ snapshot: { data, fileName: data ? fileName : null, loadedAt: data ? Date.now() : null } }),
  setUI: (p) => set((s) => ({ ui: { ...s.ui, ...p } })),
  updateStage: (fn) => set((s) => ({ ui: { ...s.ui, stage: fn(s.ui.stage) } })),
}));

/** Estado visual do Orbe derivado do estado real (sem inventar atividade). */
export function deriveOrbState(s: JarvisOSState): import("@/types/jarvis").OrbState {
  if (s.governance.approvals.some((a) => a.source !== "local") || s.run.status === "interrupt") return "INTERRUPT";
  if (s.run.status === "stopping") return "STOPPING";
  if (s.ui.listening) return "LISTENING";
  if (s.run.status === "streaming") return s.run.toolProgress ? "EXECUTING" : "REASONING";
  if (s.connection.status === "offline") return "OFFLINE";
  return "STANDBY";
}

export const getJarvis = () => useJarvis.getState();

