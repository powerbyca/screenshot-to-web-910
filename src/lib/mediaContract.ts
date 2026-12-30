import type { EyeLayer, EyePoint, MediaVideo } from "@/types/jarvis";

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export function safeMediaUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (/^\/(?!\/)/.test(value)) return value;
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null; } catch { return null; }
}
export function parseMediaVideos(raw: unknown): MediaVideo[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).flatMap((v) => {
    if (v["mock_data"] === true || v["embeddable"] !== true || typeof v["id"] !== "string" || typeof v["title"] !== "string") return [];
    const url = safeMediaUrl(v["url"]);
    const kind = v["kind"];
    if (!url || (kind !== "video" && kind !== "youtube")) return [];
    if (kind === "youtube") {
      try { const parsed = new URL(url); if (parsed.protocol !== "https:" || !['www.youtube.com', 'www.youtube-nocookie.com'].includes(parsed.hostname) || !/^\/embed\/[\w-]+$/.test(parsed.pathname)) return []; } catch { return []; }
    }
    const duration = v["durationSeconds"];
    return [{ id: v["id"], title: v["title"], url, kind, thumbnail: safeMediaUrl(v["thumbnail"]),
      durationSeconds: typeof duration === "number" && Number.isFinite(duration) && duration >= 0 ? duration : null }];
  });
}
export const EYE_LAYERS: EyeLayer[] = ["routes", "flights", "ships", "cameras"];
export function parseEyePoints(raw: unknown): EyePoint[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).flatMap((p) => {
    const lat = p["lat"], lng = p["lng"];
    if (p["mock_data"] === true || typeof p["id"] !== "string" || typeof p["label"] !== "string" || typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return [];
    return [{ id: p["id"], label: p["label"], lat, lng }];
  });
}
export function mediaOrdinal(text: string): number | null {
  const match = /^coloca o (primeiro|segundo|terceiro|quarto|quinto|\d+)$/i.exec(text.trim());
  const word = match?.[1]?.toLowerCase();
  if (!word) return null;
  const index = ["primeiro", "segundo", "terceiro", "quarto", "quinto"].indexOf(word);
  return index >= 0 ? index : Number(word) > 0 ? Number(word) - 1 : null;
}
export function formatDuration(seconds: number | null) {
  if (seconds === null) return "--";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}