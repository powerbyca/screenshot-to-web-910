/**
 * Nominatim (OSM) — busca direta e reversa, somente por ação explícita.
 * Throttle mínimo de 1.100 ms (política 1 req/s). Proxy via Jarvis OS Bridge quando conectado.
 */
import { getJarvis } from "@/store/jarvisStore";
import { bridgeFetch } from "@/lib/jarvisBridge";

export const NOMINATIM_MIN_INTERVAL_MS = 1100;
let lastCall = 0;

export interface GeoResult {
  displayName: string;
  lat: number;
  lon: number;
  road?: string;
  houseNumber?: string;
  suburb?: string;
  city?: string;
  postcode?: string;
  country?: string;
}

async function throttle(): Promise<void> {
  const wait = lastCall + NOMINATIM_MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
}

function mapResult(r: Record<string, unknown>): GeoResult {
  const a = (typeof r["address"] === "object" && r["address"] !== null ? r["address"] : {}) as Record<string, string>;
  const out: GeoResult = {
    displayName: String(r["display_name"] ?? ""),
    lat: Number(r["lat"]),
    lon: Number(r["lon"]),
  };
  const road = a["road"] ?? a["pedestrian"] ?? a["footway"];
  if (road) out.road = road;
  if (a["house_number"]) out.houseNumber = a["house_number"];
  const suburb = a["suburb"] ?? a["neighbourhood"] ?? a["quarter"];
  if (suburb) out.suburb = suburb;
  const city = a["city"] ?? a["town"] ?? a["village"] ?? a["municipality"];
  if (city) out.city = city;
  if (a["postcode"]) out.postcode = a["postcode"];
  if (a["country"]) out.country = a["country"];
  return out;
}

async function request(path: string): Promise<unknown> {
  await throttle();
  const { connection } = getJarvis();
  if (connection.status === "connected" || connection.status === "degraded") {
    try {
      const res = await bridgeFetch(`${connection.urls.bridge}/v1/geo/nominatim${path}`);
      return await res.json();
    } catch {
      /* cai para o Nominatim público */
    }
  }
  const res = await fetch(`https://nominatim.openstreetmap.org${path}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
  return res.json();
}

export async function searchAddress(query: string): Promise<GeoResult[]> {
  const q = encodeURIComponent(query.trim());
  if (!q) return [];
  const raw = await request(`/search?format=jsonv2&addressdetails=1&accept-language=pt-BR&limit=6&q=${q}`);
  return Array.isArray(raw) ? raw.map((r) => mapResult(r as Record<string, unknown>)) : [];
}

export async function reverseGeocode(lat: number, lon: number): Promise<GeoResult | null> {
  const raw = await request(
    `/reverse?lat=${lat}&lon=${lon}&zoom=18&format=jsonv2&addressdetails=1&accept-language=pt-BR`,
  );
  if (typeof raw !== "object" || raw === null || "error" in raw) return null;
  return mapResult(raw as Record<string, unknown>);
}
