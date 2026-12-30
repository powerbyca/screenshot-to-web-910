import { useJarvis } from "@/store/jarvisStore";
import { focusBlade, parseStageCommand, stageOrdinalKey } from "./stage";
import type { StageState } from "@/types/jarvis";
import { activateModule } from "./moduleNavigation";

/** Browser APIs are invoked only after explicit user interaction. No media files. */
export function stageFeedback(action: string, sound = false, undoStage?: StageState) {
  const state = useJarvis.getState();
  state.setUI({ stageReceipt: { action, at: Date.now(), ...(undoStage ? { undoStage } : {}) } });
  if (!sound || state.ui.tactileMuted || (state.media.selected && !state.media.paused) || [...document.querySelectorAll("video")].some((video) => !video.paused && !video.ended)) return;
  try {
    const ctx = new AudioContext();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(520, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + 0.07);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.018, ctx.currentTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.onended = () => { void ctx.close(); };
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.1);
  } catch { /* Optional audio must never block the action. */ }
}

export function handleStageCommand(text: string): boolean {
  const state = useJarvis.getState();
  if (state.ui.mode !== "stage") return false;
  const command = parseStageCommand(text);
  if (command === null) return false;
  if (command === "minimize") {
    state.setUI({ minimized: true, bubbleVisible: true });
    stageFeedback("Interface recolhida");
  } else if (command === "cascade") {
    state.setUI({ cascade3d: true });
    stageFeedback("Cascata 3D ativada", true);
  } else {
    const key = stageOrdinalKey(state.a2ui.order, state.ui.stage, command);
    if (key) {
      if (key.startsWith("m:")) activateModule(key.slice(2));
      else state.updateStage((st) => focusBlade(st, key));
      stageFeedback("Janela trazida à frente", true);
    } else stageFeedback("Essa janela não está aberta");
  }
  return true;
}