import { useJarvis, newId } from "@/store/jarvisStore";
import { sendBridge, silenceSpeech } from "./jarvisBridge";
import { activateModule } from "./moduleNavigation";
import { mediaOrdinal } from "./mediaContract";
import type { MediaVideo } from "@/types/jarvis";

export function mediaBridgeReady() {
  const c = useJarvis.getState().connection;
  return c.wsConnected && (c.status === "connected" || c.status === "degraded");
}
export function searchMedia(query: string) {
  const text = query.trim();
  if (!text) return;
  activateModule("media-cascade", "stage", "quick");
  const s = useJarvis.getState();
  const requestId = newId("media");
  s.patchMedia({ query: text, requestId, results: [], selected: null, view: "cascade", explaining: false, explanation: null, explanationRequestId: null, currentTime: null, error: null, status: "waiting" });
  if (!mediaBridgeReady()) return;
  const sent = sendBridge({ type: "media_search", query: text, requestId, embeddableOnly: true, sideEffect: false });
  if (sent) s.patchMedia({ status: "searching" });
}
export function selectMedia(video: MediaVideo) {
  if (!mediaBridgeReady()) return;
  useJarvis.getState().patchMedia({ selected: video, view: "fullscreen", paused: false, currentTime: null, explaining: false, explanation: null });
  useJarvis.getState().setUI({ coreCorner: true });
}
export function watchQuietly() {
  silenceSpeech();
  useJarvis.getState().patchMedia({ quiet: true, explaining: false, paused: false });
}
export function explainMedia() {
  const s = useJarvis.getState();
  if (!s.media.selected) return;
  silenceSpeech();
  const requestId = newId("explain");
  s.patchMedia({ paused: true, quiet: false, explaining: true, explanation: null, explanationRequestId: requestId });
  if (mediaBridgeReady()) sendBridge({ type: "media_explain", requestId, videoId: s.media.selected.id, currentTime: s.media.currentTime, sideEffect: false });
}
export function returnMediaCascade() {
  useJarvis.getState().patchMedia({ selected: null, view: "cascade", explaining: false, paused: true, explanationRequestId: null });
}
export function handleMediaCommand(text: string) {
  const t = text.trim().replace(/[.!?]+$/, "").toLowerCase();
  if (useJarvis.getState().ui.neuralTransition && ["stop", "pular"].includes(t)) { useJarvis.getState().setUI({ neuralTransition: null }); return true; }
  if (["mostra o globo", "abrir olho de deus", "abre olho de deus"].includes(t)) { activateModule("eye-globe"); return true; }
  if (["abrir videos em cascata", "abrir vídeos em cascata"].includes(t)) { activateModule("media-cascade"); return true; }
  const search = /^(?:procura|buscar|busca)(?: videos? de| vídeos? de)?\s+(.+)$/.exec(t)?.[1];
  if (search) { searchMedia(search); return true; }
  const s = useJarvis.getState();
  if (s.ui.mainModule !== "media-cascade" && !s.media.selected) return false;
  if (["fica quieto", "assistir"].includes(t)) { watchQuietly(); return true; }
  if (t === "explica o que está passando" || t === "explica o que esta passando") { explainMedia(); return true; }
  if (t === "minimiza" && s.media.selected) { s.patchMedia({ view: "floating" }); return true; }
  if (["muda", "nova busca"].includes(t)) { returnMediaCascade(); return true; }
  const ordinal = mediaOrdinal(t);
  if (ordinal !== null) {
    const video = s.media.results[ordinal];
    if (video) selectMedia(video);
    else s.patchMedia({ error: "Esse vídeo não está nos resultados reais." });
    return true;
  }
  const byTitle = s.media.results.find((v) => v.title.toLowerCase() === t || `coloca ${v.title.toLowerCase()}` === t);
  if (byTitle) { selectMedia(byTitle); return true; }
  if (!s.media.selected && /^anos \d{2,4}$/.test(t)) { searchMedia(text); return true; }
  return false;
}