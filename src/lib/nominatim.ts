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
  /** origem do resultado: Correios (BrasilAPI) ou OpenStreetMap */
  source?: "correios" | "osm";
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

/* ---------------- CEP brasileiro (BrasilAPI → Correios, $0,00) ---------------- */

/** Retorna os 8 dígitos quando a busca é um CEP (ex.: `76385-385`); senão `null`. */
export function parseCep(query: string): string | null {
  const m = /^\s*(\d{5})[-.\s]?(\d{3})\s*$/.exec(query);
  return m ? `${m[1]}${m[2]}` : null;
}

const fmtCep = (cep: string) => `${cep.slice(0, 5)}-${cep.slice(5)}`;

async function fetchJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const d: unknown = await res.json();
    return typeof d === "object" && d !== null ? (d as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * CEP: consulta primeiro a BrasilAPI v2 (logradouro/bairro/coordenadas atualizados dos Correios).
 * Se a BrasilAPI estiver fora do ar, o endereço vem do ViaCEP (também Correios, $0,00).
 * Nominatim entra só para dar coordenadas quando a BrasilAPI não as devolve — sempre pelo
 * endereço oficial do CEP, nunca por texto livre do número (evita cair em outra cidade).
 */
export async function searchCep(cep: string): Promise<GeoResult[]> {
  const label = fmtCep(cep);
  const str = (d: Record<string, unknown>, k: string) => (typeof d[k] === "string" ? (d[k] as string) : "");
  let street = "";
  let suburb = "";
  let city = "";
  let state = "";

  const br = await fetchJson(`https://brasilapi.com.br/api/cep/v2/${cep}`);
  if (br) {
    street = str(br, "street");
    suburb = str(br, "neighborhood");
    city = str(br, "city");
    state = str(br, "state");
  } else {
    const via = await fetchJson(`https://viacep.com.br/ws/${cep}/json/`);
    if (via && !("erro" in via)) {
      street = str(via, "logradouro");
      suburb = str(via, "bairro");
      city = str(via, "localidade");
      state = str(via, "uf");
    }
  }
  if (!city) return [];

  const official = [street, suburb, [city, state].filter(Boolean).join(" - "), `CEP ${label}`].filter(Boolean).join(", ");
  const base: Pick<GeoResult, "displayName" | "postcode" | "road" | "suburb" | "city"> = { displayName: official, postcode: label, city };
  if (street) base.road = street;
  if (suburb) base.suburb = suburb;

  const loc = br?.["location"];
  const coords = typeof loc === "object" && loc !== null ? (loc as Record<string, unknown>)["coordinates"] : null;
  if (typeof coords === "object" && coords !== null) {
    const c = coords as Record<string, unknown>;
    const lat = Number(c["latitude"]);
    const lon = Number(c["longitude"]);
    if (c["latitude"] != null && c["longitude"] != null && Number.isFinite(lat) && Number.isFinite(lon)) {
      return [{ ...base, lat, lon, source: "correios" }];
    }
  }

  // sem coordenadas: geocodifica o endereço oficial, do mais preciso ao mais amplo
  const attempts = [
    street && suburb ? [street, suburb, city, state, "Brasil"] : null,
    street ? [street, city, state, "Brasil"] : null,
    [city, state, "Brasil"],
  ].filter((a): a is string[] => a !== null);
  for (const parts of attempts) {
    const found = await searchAddress(parts.filter(Boolean).join(", "));
    const hit = found[0];
    if (hit) return [{ ...base, lat: hit.lat, lon: hit.lon, source: "osm" }];
  }
  return [];
}
