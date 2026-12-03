import type { StageState } from "@/types/jarvis";

/**
 * Regras do Palco Fluido Espacial. Uma lâmina é uma surface A2UI (`s:<id>`) ou um módulo
 * real aberto pelo lançador (`m:<id>`). Sempre 1 lâmina em Foco Frontal; as demais ficam
 * em Cascata Lateral ou guardadas na bandeja orbital.
 */
export const surfaceKey = (id: string) => `s:${id}`;
export const moduleKey = (id: string) => `m:${id}`;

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
