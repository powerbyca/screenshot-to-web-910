import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import {
  GlobeControl,
  Map as MlMap,
  Marker,
  NavigationControl,
  Popup,
  ScaleControl,
  setWorkerUrl,
  type LayerSpecification,
  type SkySpecification,
  type StyleSpecification,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { Layers, Loader2, MapPin, Search } from "lucide-react";
import { useJarvis } from "@/store/jarvisStore";
import { parseCep, reverseGeocode, searchAddress, searchCep, type GeoResult } from "@/lib/nominatim";
import { cn } from "@/lib/utils";
import { Pill } from "./primitives";


const ESRI_ATTR = "Esri, Vantor, Earthstar Geographics, and the GIS User Community";
const OFM_DARK = "https://tiles.openfreemap.org/styles/dark";
/**
 * `maxzoom: 17` na fonte: acima disso o MapLibre faz overzoom da fotografia real em vez de
 * pedir tiles inexistentes (que voltam cinza "Map data not yet available" no interior).
 */
const ESRI_SOURCE_MAXZOOM = 17;
const MAP_MAXZOOM = 20;
const esriRaster = (service: string) => ({
  type: "raster" as const,
  tiles: [`https://server.arcgisonline.com/ArcGIS/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`],
  tileSize: 256,
  maxzoom: ESRI_SOURCE_MAXZOOM,
  attribution: ESRI_ATTR,
});

const ORBITAL_ZOOM = 4;
/** Rótulos em português e globo limpo: abaixo do zoom orbital só países/continentes/oceanos. */
function localizeLabels(layers: LayerSpecification[]): LayerSpecification[] {
  return layers.map((l) => {
    if (l.type !== "symbol" || !l.layout || !("text-field" in l.layout)) return l;
    if (!JSON.stringify(l.layout["text-field"]).includes("name")) return l;
    const keepInOrbit = /country|continent|ocean/i.test(l.id);
    return {
      ...l,
      ...(keepInOrbit ? {} : { minzoom: Math.max(l.minzoom ?? 0, ORBITAL_ZOOM) }),
      layout: { ...l.layout, "text-field": ["coalesce", ["get", "name:pt"], ["get", "name"]] },
    } as LayerSpecification;
  });
}

const SKY: SkySpecification = {
  "sky-color": "#08090D",
  "horizon-color": "#1A1D27",
  "fog-color": "#11131B",
  "sky-horizon-blend": 0.6,
  "horizon-fog-blend": 0.5,
  "fog-ground-blend": 0.4,
  "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 8, 0],
};

type LayerMode = "hybrid" | "satellite" | "vector";

function pureSatellite(): StyleSpecification {
  return {
    version: 8,
    sources: { "esri-sat": esriRaster("World_Imagery") },
    layers: [{ id: "esri-sat", type: "raster", source: "esri-sat" }],
    sky: SKY,
  };
}

/** Fallback verificado: satélite + overlays transparentes Esri (vias e rótulos). */
function esriHybridFallback(): StyleSpecification {
  return {
    version: 8,
    sources: {
      "esri-sat": esriRaster("World_Imagery"),
      "esri-transport": esriRaster("Reference/World_Transportation"),
      "esri-places": esriRaster("Reference/World_Boundaries_and_Places"),
    },
    layers: [
      { id: "esri-sat", type: "raster", source: "esri-sat" },
      { id: "esri-transport", type: "raster", source: "esri-transport" },
      { id: "esri-places", type: "raster", source: "esri-places" },
    ],
    sky: SKY,
  };
}

/** Satélite na base (index 0) + vetor OpenFreeMap sem background e sem fills opacos. */
function hybridTransform(_prev: StyleSpecification | undefined, next: StyleSpecification): StyleSpecification {
  const kept = localizeLabels(next.layers.filter((l) => l.type !== "background" && l.type !== "fill" && l.type !== "raster" && l.type !== "hillshade"));
  const sym = kept.find((l) => l.type === "symbol" && l.layout && "text-font" in l.layout);
  const font = (sym && sym.type === "symbol" && sym.layout?.["text-font"]) || ["Noto Sans Regular"];
  const extras: LayerSpecification[] = [
    {
      id: "ca-building-3d",
      type: "fill-extrusion",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 15,
      paint: {
        "fill-extrusion-color": "#E69F38",
        "fill-extrusion-opacity": 0.22,
        "fill-extrusion-height": ["coalesce", ["get", "render_height"], 6],
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
      },
    },
    {
      id: "ca-housenumber",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "housenumber",
      minzoom: 14,
      layout: { "text-field": ["to-string", ["get", "housenumber"]], "text-font": font as string[], "text-size": 11 },
      paint: { "text-color": "#F6C46D", "text-halo-color": "#08090D", "text-halo-width": 1.4 },
    },
  ];
  return {
    ...next,
    sources: { ...next.sources, "esri-sat": esriRaster("World_Imagery") },
    layers: [{ id: "esri-sat", type: "raster", source: "esri-sat" }, ...kept, ...extras],
    sky: SKY,
  };
}

function vectorTransform(_prev: StyleSpecification | undefined, next: StyleSpecification): StyleSpecification {
  return { ...next, layers: localizeLabels(next.layers), sky: SKY };
}

function applyMode(map: MlMap, mode: LayerMode, fallback: boolean) {
  if (mode === "satellite") map.setStyle(pureSatellite());
  else if (mode === "vector") map.setStyle(OFM_DARK, { transformStyle: vectorTransform });
  else if (fallback) map.setStyle(esriHybridFallback());
  else map.setStyle(OFM_DARK, { transformStyle: hybridTransform });
}

function markerEl(kind: "fleet" | "a2ui" | "search") {
  const el = document.createElement("div");
  el.style.width = kind === "fleet" ? "14px" : "12px";
  el.style.height = el.style.width;
  el.style.borderRadius = "9999px";
  el.style.border = "2px solid #08090D";
  el.style.background = kind === "fleet" ? "#10B981" : "#E69F38";
  el.style.cursor = "pointer";
  if (kind === "fleet") el.className = "animate-pulse-emerald";
  return el;
}

export default function SatelliteGlobe({
  compact,
  markers,
  center,
  zoom,
  hideFleet,
  routes,
}: {
  compact?: boolean;
  hideFleet?: boolean;
  routes?: { lat: number; lng: number }[];
  markers?: { lat: number; lng: number; label: string }[];
  center?: [number, number];
  zoom?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const fleetMarkers = useRef<Marker[]>([]);
  const extraMarkers = useRef<Marker[]>([]);
  const searchMarker = useRef<Marker | null>(null);
  const fallbackRef = useRef(false);
  const busyRef = useRef(false);
  const [mode, setMode] = useState<LayerMode>("hybrid");
  const [fallback, setFallback] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const geoPoints = useJarvis((s) => s.governance.geoPoints);
  const status = useJarvis((s) => s.connection.status);
  const setUI = useJarvis((s) => s.setUI);

  // init
  useEffect(() => {
    if (!containerRef.current) return;
    setWorkerUrl(workerUrl);
    const map = new MlMap({
      container: containerRef.current,
      style: OFM_DARK,
      transformStyle: hybridTransform,
      center: center ?? [-49.1189, -15.3238],
      zoom: zoom ?? 1.6,
      maxZoom: MAP_MAXZOOM,
      attributionControl: { compact: false },
    });
    mapRef.current = map;
    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(containerRef.current);
    map.on("style.load", () => {
      map.setProjection({ type: "globe" });
    });
    map.addControl(new GlobeControl(), "top-right");
    map.addControl(new NavigationControl({ visualizePitch: true }), "top-right");
    map.addControl(new ScaleControl({ unit: "metric" }), "bottom-left");
    // ícones de POI ausentes no sprite do estilo: entrega um pixel transparente em vez de avisar no console
    map.setMissingStyleImageResolver((id) => {
      if (!map.hasImage(id)) map.addImage(id, { width: 1, height: 1, data: new Uint8Array(4) });
    });
    map.on("error", (e) => {
      const src = (e as unknown as { sourceId?: string }).sourceId;
      const msg = e.error?.message ?? "";
      if (!fallbackRef.current && (src === "openmaptiles" || msg.includes("openfreemap"))) {
        fallbackRef.current = true;
        setFallback(true);
        map.setStyle(esriHybridFallback());
      }
    });
    if (!compact) {
      map.on("click", async (ev) => {
        if (busyRef.current) return;
        busyRef.current = true;
        const popup = new Popup({ closeButton: true, maxWidth: "280px" })
          .setLngLat(ev.lngLat)
          .setHTML(`<div style="font-size:12px">Consultando endereço…</div>`)
          .addTo(map);
        try {
          const r = await reverseGeocode(ev.lngLat.lat, ev.lngLat.lng);
          const esc = (s?: string) => (s ?? "--").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
          popup.setHTML(
            r
              ? `<div style="font-size:12px;line-height:1.5"><b>${esc(r.road)}${r.houseNumber ? `, ${esc(r.houseNumber)}` : ""}</b><br/>${esc(r.suburb)} · ${esc(r.city)}<br/>CEP aproximado (OSM): ${esc(r.postcode)}<br/><span style="font-family:var(--font-mono);font-size:10px;color:#8B95A7">${ev.lngLat.lat.toFixed(6)}, ${ev.lngLat.lng.toFixed(6)} · © OpenStreetMap contributors</span></div>`
              : `<div style="font-size:12px">Sem endereço neste ponto.</div>`,
          );
        } catch {
          popup.setHTML(`<div style="font-size:12px;color:#EF4444">Falha na geocodificação reversa.</div>`);
        } finally {
          busyRef.current = false;
        }
      });
    }
    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // layer mode
  const firstMode = useRef(true);
  useEffect(() => {
    if (firstMode.current) {
      firstMode.current = false;
      return;
    }
    if (mapRef.current) applyMode(mapRef.current, mode, fallback);
  }, [mode, fallback]);

  // fleet markers (zero mock: somente pontos reais da ponte)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    fleetMarkers.current.forEach((m) => m.remove());
    fleetMarkers.current = (hideFleet || status === "offline" ? [] : geoPoints).map((p) => {
      const el = markerEl("fleet");
      el.title = `${p.botId} · ${[p.cidade, p.pais].filter(Boolean).join(", ")}`;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        setUI({ roomBotId: p.botId });
      });
      return new Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map);
    });
  }, [geoPoints, setUI, hideFleet, status]);

  // A2UI markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    extraMarkers.current.forEach((m) => m.remove());
    extraMarkers.current = (markers ?? []).map((m) =>
      new Marker({ element: markerEl("a2ui") }).setLngLat([m.lng, m.lat]).setPopup(new Popup().setText(m.label)).addTo(map),
    );
  }, [markers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const drawRoutes = () => {
      if (map.getLayer("eye-bot-routes")) map.removeLayer("eye-bot-routes");
      if (map.getSource("eye-bot-routes")) map.removeSource("eye-bot-routes");
      if (!routes?.length) return;
      map.addSource("eye-bot-routes", { type: "geojson", data: { type: "FeatureCollection", features: routes.map((p) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[-49.1189, -15.3238], [p.lng, p.lat]] } })) } });
      map.addLayer({ id: "eye-bot-routes", type: "line", source: "eye-bot-routes", paint: { "line-color": "#E69F38", "line-width": 1.5, "line-opacity": 0.6 } });
    };
    if (map.isStyleLoaded()) drawRoutes();
    map.on("style.load", drawRoutes);
    return () => { map.off("style.load", drawRoutes); };
  }, [routes]);

  const runSearch = async () => {
    if (!query.trim() || searching) return;
    setSearching(true);
    setError(null);
    try {
      const cep = parseCep(query);
      const r = cep ? await searchCep(cep) : await searchAddress(query);
      setResults(r);
      if (r.length === 0) setError(cep ? "CEP não encontrado nos Correios." : "Nenhum resultado.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSearching(false);
    }
  };

  const goTo = (r: GeoResult) => {
    const map = mapRef.current;
    if (!map) return;
    setResults([]);
    searchMarker.current?.remove();
    searchMarker.current = new Marker({ element: markerEl("search") }).setLngLat([r.lon, r.lat]).setPopup(new Popup().setText(r.displayName)).addTo(map);
    map.flyTo({ center: [r.lon, r.lat], zoom: r.houseNumber ? 19 : 17, speed: 1.4 });
  };

  return (
    <div className="glass relative w-full overflow-hidden rounded-lg">
      {!compact && (
        <div className="absolute top-3 left-3 z-10 grid w-[min(420px,calc(100%-90px))] gap-2">
          <form
            className="flex items-center gap-1 rounded border border-hairline bg-obsidian/85 p-1 backdrop-blur"
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch();
            }}
          >
            <Search className="ml-1 size-4 shrink-0 text-label" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="CEP, rua, número, bairro, cidade…"
              aria-label="Buscar endereço ou CEP"
              className="h-8 min-w-0 flex-1 bg-transparent px-1 text-[13px] outline-hidden placeholder:text-label"
            />
            <button type="submit" disabled={searching} className="inline-flex h-8 items-center gap-1 rounded bg-amber px-3 text-[12px] font-semibold text-obsidian disabled:opacity-60">
              {searching ? <Loader2 className="size-3.5 animate-spin" /> : null} Buscar
            </button>
          </form>
          {results.length > 0 && (
            <ul className="max-h-64 overflow-y-auto rounded border border-hairline bg-obsidian/95">
              {results.map((r, i) => (
                <li key={i}>
                  <button type="button" onClick={() => goTo(r)} className="flex w-full items-start gap-2 px-3 py-2 text-left text-[12px] hover:bg-accent">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-amber" />
                    <span className="min-w-0">
                      {r.displayName}
                      {r.source && (
                        <span className="telemetry mt-0.5 block text-[10px] text-label">
                          {r.source === "correios" ? "Correios · BrasilAPI" : "CEP aproximado (OSM)"}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && <div className="rounded bg-obsidian/85 px-2 py-1 text-[12px] text-carmine">{error}</div>}
        </div>
      )}
      <div className="absolute bottom-10 left-3 z-10 flex flex-wrap items-center gap-1">
        <span className="flex items-center gap-1 rounded border border-hairline bg-obsidian/85 p-0.5">
          <Layers className="mx-1 size-3.5 text-label" />
          {(
            [
              ["hybrid", "Satélite Híbrido"],
              ["satellite", "Satélite Puro"],
              ["vector", "Vetorial Escuro"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn("rounded px-2 py-1 text-[11px]", mode === m ? "bg-amber text-obsidian" : "text-label hover:text-titanium")}
            >
              {label}
            </button>
          ))}
        </span>
        {fallback && mode === "hybrid" && <Pill tone="amber">RÓTULOS ESRI (FALLBACK)</Pill>}
        {!hideFleet && (geoPoints.length === 0 ? (
          <Pill tone="muted" className="bg-obsidian/85">{status === "offline" ? "-- BOTS · PONTE OFFLINE" : "Nenhum bot geolocalizado recebido"}</Pill>
        ) : (
          <Pill tone="ok" className="bg-obsidian/85">{geoPoints.length} BOTS GEOLOCALIZADOS</Pill>
        ))}
      </div>
      <div ref={containerRef} className={cn("w-full", compact ? "h-[540px] min-h-[540px]" : "h-[72vh] min-h-[540px]")} />
    </div>
  );
}
