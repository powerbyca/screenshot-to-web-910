import { silenceSpeech } from "./jarvisBridge";
import { useJarvis } from "@/store/jarvisStore";
import { openModule } from "./stage";
import { findSpace } from "./catalog";

export function shouldPlayNeural(previous: string | null, next: string, intent: "module" | "quick") {
  return intent === "module" && previous !== next;
}

/** The only app-opening boundary. Layout/search/selection never call it with module intent. */
export function activateModule(id: string, target: "stage" | "dashboard" = "stage", intent: "module" | "quick" = "module") {
  if (!findSpace(id)) return;
  const s = useJarvis.getState();
  const play = shouldPlayNeural(s.ui.mainModule, id, intent);
  if (play) silenceSpeech();
  if (id !== "media-cascade" && s.media.selected) s.patchMedia({ paused: true, view: "floating", explaining: false });
  s.setUI({ mainModule: id, mode: target, activeSpace: id, minimized: false,
    neuralTransition: play ? { id: Date.now(), moduleId: id } : null });
  if (target === "stage") s.updateStage((st) => openModule(st, id));
}