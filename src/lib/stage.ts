import type { StageState } from "@/types/jarvis";

/**
 * Regras do Palco Fluido Espacial. Uma lâmina é uma surface A2UI (`s:<id>`) ou um módulo
 * real aberto pelo lançador (`m:<id>`). Sempre 1 lâmina em Foco Frontal; as demais ficam
 * em Cascata Lateral ou guardadas na bandeja orbital.
 */
export const surfaceKey = (id: string) => `s:${id}`;
export const moduleKey = (id: string) => `m:${id}`;

/** Only explicit, local layout commands; everything else stays with Hermes. */
export function parseStageCommand(text: string): "minimize" | "cascade" | 0 | 1 | 2 | null {
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[.!?]+$/, "");
  if (/^(esconde|minimiza)( a interface| o jarvis)?$/.test(normalized)) return "minimize";
  if (normalized === "coloca em cascata") return "cascade";
  const ordinal = /^traz o (primeiro|segundo|terceiro)$/.exec(normalized)?.[1];
  return ordinal === "primeiro" ? 0 : ordinal === "segundo" ? 1 : ordinal === "terceiro" ? 2 : null;
}

export function stageOrdinalKey(surfaceOrder: readonly string[], st: StageState, index: number): string | null {
  return [...surfaceOrder.map(surfaceKey), ...st.modules.map(moduleKey)].filter((key) => !st.stowed.includes(key))[index] ?? null;
}

/** Keep the drag handle reachable, while allowing movement to every screen corner. */
export function constrainBladePosition(x: number, y: number, rect: { left: number; top: number; width: number }, viewport: { width: number; height: number }) {
  return {
    x: Math.max(48 - rect.width - rect.left, Math.min(viewport.width - 48 - rect.left, x)),
    y: Math.max(-rect.top, Math.min(viewport.height - 48 - rect.top, y)),
  };
}

export const emptyStage = (): StageState => ({ modules: [], focus: null, stowed: [] });

export interface StageView {
  focus: string | null;
  cascade: string[];
  stowed: string[];
}

export function resolveStage(surfaceOrder: readonly string[], st: StageState): StageView {
  const all = [...surfaceOrder.map(surfaceKey), ...st.modules.map(moduleKey)];
  const stowed = st.stowed.filter((k) => all.includes(k));
  const open = all.filter((k) => !stowed.includes(k));
  const focus = st.focus !== null && open.includes(st.focus) ? st.focus : (open[open.length - 1] ?? null);
  return { focus, cascade: open.filter((k) => k !== focus), stowed };
}

/** Traz a lâmina para o Foco Frontal (tirando-a da bandeja, se estava guardada). */
export function focusBlade(st: StageState, key: string): StageState {
  return { ...st, focus: key, stowed: st.stowed.filter((k) => k !== key) };
}

export function openModule(st: StageState, spaceId: string): StageState {
  const modules = st.modules.includes(spaceId) ? st.modules : [...st.modules, spaceId];
  return focusBlade({ ...st, modules }, moduleKey(spaceId));
}

export function stowBlade(st: StageState, key: string): StageState {
  return { ...st, focus: st.focus === key ? null : st.focus, stowed: st.stowed.includes(key) ? st.stowed : [...st.stowed, key] };
}

export function closeBlade(st: StageState, key: string): StageState {
  return {
    modules: st.modules.filter((id) => moduleKey(id) !== key),
    focus: st.focus === key ? null : st.focus,
    stowed: st.stowed.filter((k) => k !== key),
  };
}
