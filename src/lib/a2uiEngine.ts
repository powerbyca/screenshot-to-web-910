/**
 * Motor A2UI 1.0 nativo (TypeScript puro, zero dependência experimental).
 * Envelopes: createSurface · updateComponents · updateDataModel · deleteSurface.
 * Bindings: v1.0 `{"@path": "/x"}` / `{"@call": {name, args}}` e v0.9 `{"path": "/x"}`.
 * Trava de Segurança: ação com efeito colateral só emite evento de confirmação.
 */

export type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

export interface A2UIComponent {
  id: string;
  component: string;
  children?: string[];
  [prop: string]: unknown;
}

export interface A2UISurface {
  surfaceId: string;
  catalogId: string | null;
  components: Record<string, A2UIComponent>;
  rootId: string;
  dataModel: JsonValue;
  createdAt: number;
}

export type A2UIEnvelope =
  | { kind: "createSurface"; surfaceId: string; catalogId: string | null; rootId: string }
  | { kind: "updateComponents"; surfaceId: string; components: A2UIComponent[] }
  | {
      kind: "updateDataModel";
      surfaceId: string;
      path: string;
      op: "replace" | "add" | "remove";
      value: JsonValue;
    }
  | { kind: "deleteSurface"; surfaceId: string };

export const A2UI_NATIVE_CATALOG = [
  "MapSurface",
  "SplitCompareSurface",
  "MediaGridSurface",
  "InsightCardsSurface",
  "ChartSurface",
  "FileExplorerSurface",
] as const;
export type A2UINativeComponent = (typeof A2UI_NATIVE_CATALOG)[number];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Aceita envelope bruto `{createSurface:{...}}` ou `{type:"createSurface", ...}`. */
export function parseEnvelope(raw: unknown): A2UIEnvelope | null {
  if (!isRecord(raw)) return null;
  let kind: string | null = null;
  let body: Record<string, unknown> | null = null;
  for (const k of ["createSurface", "updateComponents", "updateDataModel", "deleteSurface"]) {
    const v = raw[k];
    if (isRecord(v)) {
      kind = k;
      body = v;
      break;
    }
  }
  if (!kind && typeof raw["type"] === "string") {
    kind = raw["type"];
    body = raw;
  }
  if (!kind || !body) return null;
  const surfaceId = body["surfaceId"];
  if (typeof surfaceId !== "string" || !surfaceId) return null;

  switch (kind) {
    case "createSurface": {
      const catalogId = typeof body["catalogId"] === "string" ? body["catalogId"] : null;
      const rootId = typeof body["root"] === "string" ? body["root"] : "root";
      return { kind, surfaceId, catalogId, rootId };
    }
    case "updateComponents": {
      const list = body["components"];
      if (!Array.isArray(list)) return null;
      const components: A2UIComponent[] = [];
      for (const c of list) {
        if (isRecord(c) && typeof c["id"] === "string" && typeof c["component"] === "string") {
          components.push(c as A2UIComponent);
        }
      }
      return { kind, surfaceId, components };
    }
    case "updateDataModel": {
      const path = typeof body["path"] === "string" ? body["path"] : "";
      const opRaw = body["op"];
      const op = opRaw === "add" || opRaw === "remove" ? opRaw : "replace";
      const value = (body["value"] ?? null) as JsonValue;
      return { kind, surfaceId, path, op, value };
    }
    case "deleteSurface":
      return { kind, surfaceId };
    default:
      return null;
  }
}

/* ---------------- JSON Pointer (RFC 6901) ---------------- */

export function parsePointer(pointer: string): string[] {
  if (pointer === "" || pointer === "/") return [];
  const p = pointer.startsWith("/") ? pointer.slice(1) : pointer;
  return p.split("/").map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"));
}

export function getAtPointer(doc: JsonValue | undefined, pointer: string): JsonValue | undefined {
  let cur: JsonValue | undefined = doc;
  for (const seg of parsePointer(pointer)) {
    if (Array.isArray(cur)) {
      cur = cur[Number(seg)];
    } else if (isRecord(cur)) {
      cur = (cur as Record<string, JsonValue>)[seg];
    } else {
      return undefined;
    }
  }
  return cur;
}

function cloneContainer(v: JsonValue | undefined, nextSeg: string | undefined): JsonValue {
  if (Array.isArray(v)) return [...v];
  if (isRecord(v)) return { ...(v as Record<string, JsonValue>) };
  return nextSeg !== undefined && /^\d+$/.test(nextSeg) ? [] : {};
}

/** Patch imutável: replace/add cria caminho; remove apaga a chave/índice. */
export function patchAtPointer(
  doc: JsonValue,
  pointer: string,
  op: "replace" | "add" | "remove",
  value: JsonValue,
): JsonValue {
  const segs = parsePointer(pointer);
  if (segs.length === 0) return op === "remove" ? {} : value;
  const write = (node: JsonValue | undefined, i: number): JsonValue => {
    const seg = segs[i]!;
    const container = cloneContainer(node, seg);
    const last = i === segs.length - 1;
    if (Array.isArray(container)) {
      const idx = seg === "-" ? container.length : Number(seg);
      if (last) {
        if (op === "remove") container.splice(idx, 1);
        else if (op === "add") container.splice(idx, 0, value);
        else container[idx] = value;
      } else {
        container[idx] = write(container[idx], i + 1);
      }
      return container;
    }
    const obj = container as Record<string, JsonValue>;
    if (last) {
      if (op === "remove") delete obj[seg];
      else obj[seg] = value;
    } else {
      obj[seg] = write(obj[seg], i + 1);
    }
    return obj;
  };
  return write(doc, 0);
}

/* ---------------- Bindings ---------------- */

export type A2UIFunction = (...args: JsonValue[]) => JsonValue;

/** Funções puras permitidas em `@call` (somente formatação, nunca efeito colateral). */
export const DEFAULT_FUNCTIONS: Record<string, A2UIFunction> = {
  concat: (...args) => args.map((a) => (a === null ? "" : String(a))).join(""),
  formatNumber: (v, digits) =>
    typeof v === "number" ? v.toFixed(typeof digits === "number" ? digits : 0) : "--",
  percent: (v) => (typeof v === "number" ? `${v.toFixed(1)}%` : "--"),
  length: (v) => (Array.isArray(v) ? v.length : 0),
};

export function isBinding(v: unknown): boolean {
  if (!isRecord(v)) return false;
  if ("@path" in v || "@call" in v) return true;
  const keys = Object.keys(v);
  return keys.length === 1 && keys[0] === "path" && typeof v["path"] === "string";
}

export function resolveBinding(
  value: unknown,
  dataModel: JsonValue,
  fns: Record<string, A2UIFunction> = DEFAULT_FUNCTIONS,
): unknown {
  if (Array.isArray(value)) return value.map((v) => resolveBinding(v, dataModel, fns));
  if (!isRecord(value)) return value;
  if (typeof value["@path"] === "string") return getAtPointer(dataModel, value["@path"]);
  if (isRecord(value["@call"])) {
    const call = value["@call"];
    const name = call["name"];
    const fn = typeof name === "string" ? fns[name] : undefined;
    if (!fn) return null;
    const args = Array.isArray(call["args"]) ? call["args"] : [];
    return fn(...(args.map((a) => resolveBinding(a, dataModel, fns)) as JsonValue[]));
  }
  if (isBinding(value)) return getAtPointer(dataModel, value["path"] as string);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) out[k] = resolveBinding(v, dataModel, fns);
  return out;
}

/** Resolve todas as props de um componente contra o data model da surface. */
export function resolveProps(comp: A2UIComponent, dataModel: JsonValue): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(comp)) {
    if (k === "id" || k === "component" || k === "children") continue;
    out[k] = resolveBinding(v, dataModel);
  }
  return out;
}

/* ---------------- Reducer ---------------- */

export interface A2UIState {
  surfaces: Record<string, A2UISurface>;
  order: string[];
}

export function applyEnvelope(state: A2UIState, env: A2UIEnvelope, now: number): A2UIState {
  const surfaces = { ...state.surfaces };
  let order = state.order;
  switch (env.kind) {
    case "createSurface": {
      surfaces[env.surfaceId] = {
        surfaceId: env.surfaceId,
        catalogId: env.catalogId,
        components: {},
        rootId: env.rootId,
        dataModel: {},
        createdAt: now,
      };
      if (!order.includes(env.surfaceId)) order = [...order, env.surfaceId];
      break;
    }
    case "updateComponents": {
      const s = surfaces[env.surfaceId];
      if (!s) return state;
      const components = { ...s.components };
      for (const c of env.components) components[c.id] = c;
      surfaces[env.surfaceId] = { ...s, components };
      break;
    }
    case "updateDataModel": {
      const s = surfaces[env.surfaceId];
      if (!s) return state;
      surfaces[env.surfaceId] = {
        ...s,
        dataModel: patchAtPointer(s.dataModel, env.path, env.op, env.value),
      };
      break;
    }
    case "deleteSurface": {
      delete surfaces[env.surfaceId];
      order = order.filter((id) => id !== env.surfaceId);
      break;
    }
  }
  return { surfaces, order };
}

/* ---------------- Ações + Trava de Segurança ---------------- */

export interface A2UIAction {
  name: string;
  label?: string;
  context?: Record<string, unknown>;
  /** Só `false` explícito libera execução local (ex.: selecionar, expandir). */
  sideEffect?: boolean;
}

export type ActionOutcome =
  | { kind: "local"; name: string; context: Record<string, unknown> }
  | {
      kind: "confirmation-required";
      approval: { id: string; title: string; surfaceId: string; action: A2UIAction };
    };

export function parseAction(v: unknown): A2UIAction | null {
  if (!isRecord(v) || typeof v["name"] !== "string") return null;
  const a: A2UIAction = { name: v["name"] };
  if (typeof v["label"] === "string") a.label = v["label"];
  if (isRecord(v["context"])) a.context = v["context"];
  if (typeof v["sideEffect"] === "boolean") a.sideEffect = v["sideEffect"];
  return a;
}

/**
 * Nunca executa silenciosamente: qualquer ação sem `sideEffect: false`
 * vira pedido de aprovação para a Trava de Segurança.
 */
export function dispatchAction(surfaceId: string, action: A2UIAction, id: string): ActionOutcome {
  if (action.sideEffect === false) {
    return { kind: "local", name: action.name, context: action.context ?? {} };
  }
  return {
    kind: "confirmation-required",
    approval: { id, title: action.label ?? action.name, surfaceId, action },
  };
}
