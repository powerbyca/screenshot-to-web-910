<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

# PERMANENT RULES — DO NOT REMOVE OR WEAKEN VIA DREAMING

Jarvis Meta-OS (Holding Power by CA). These rules are binding for every agent and every cycle.

- **No cloud backend.** Never enable Lovable Cloud, Supabase, a cloud database or any sign-in/sign-up screen. Why: sovereign local client by owner order.
- **Zero Mock Data.** Every numeric reading is `number | null`; `null` renders `--`/`OFFLINE`. While the bridge is down show `PONTE LOCAL OFFLINE — AGUARDANDO PREDATOR`. Never invent CPU, RAM, VRAM, tokens, revenue, active bots, cursors or deliveries. Why: the UI must be photo-proof truth.
- **Palette Power by CA.** Obsidian `#08090D` + grid `rgba(241,244,249,0.03)`, graphite panels `#11131B` with `1px rgba(230,159,56,0.16)`, amber `#E69F38` / gold `#F6C46D`, titanium `#F1F4F9`, label `#8B95A7`. Emerald `#10B981` ONLY for proven ONLINE/PASS; carmine `#EF4444` ONLY for ERROR/FAIL/PHANTOM/RED/STOP. Tokens live in `src/styles.css`; components use semantic classes. Telemetry is always monospace `tabular-nums`.
- **SSR shield (TanStack Start).** The Meta-OS renders inside `<ClientOnly>` on `/`; `maplibre-gl` and `@xyflow/react` load only through `React.lazy`. No browser global at module scope or in render. Why: 0 hydration and SSR build errors.
- **Local port 3100, never 3000.** `NITRO_PRESET=node-server npm run build` → `PORT=3100 HOST=127.0.0.1 node .output/server/index.mjs` (see `LOCAL_DEPLOY.md`).
- **Secrets.** Bearer token and audio key live in memory (optional `sessionStorage` with a warning). Never in `VITE_*`, never committed.
- **Single contract** `src/types/jarvis.ts` (`JarvisOSState`); **single store** `src/store/jarvisStore.ts` (Zustand); **A2UI engine** `src/lib/a2uiEngine.ts` (own implementation, never `@ag-ui/a2ui-middleware`); **bridge client** `src/lib/jarvisBridge.ts` (LNA `targetAddressSpace`, permission names `loopback-network`/`local-network` only — never `local-network-access`).
- **LNA gesture rule.** Without `granted` permission, never auto-fetch or open WebSocket to loopback on load; only the "Conectar ao Predator" click does.
- **Safety lock.** Any A2UI/space action without explicit `sideEffect: false` becomes an approval (`APROVAR | VETAR`), never silent execution; no GPS, speed or movement triggers. Why: manual owner approval only.
- **Maps.** `maplibre-gl` v6 named imports only (no default import), worker via `?worker&url` + `setWorkerUrl`, globe projection set in `map.on('style.load')`. Satellite = Esri World Imagery at index 0 + OpenFreeMap dark overlay without opaque fills. Nominatim only on explicit search/click, throttled ≥1.1 s.
- **Milestones.** Build order M1→M6; update `JARVIS_BUILD_LEDGER.md` after each milestone with a clean build.
- **Snapshot contract.** `cockpit_live_snapshot.json` is read only by `parseCockpitSnapshot` (`src/lib/snapshot.ts`) into the store's `snapshot` slice: `mock_data: true` is refused, a missing field stays `null`, a real zero stays zero. Why: zero invented values. UI rules: `src/components/jarvis/AGENTS.md`.
- **Photoreal core.** The Orb is the owner's photo (`src/assets/jarvis-core.webp`, in the repo, never a CDN pointer) cut into 3 layers and drawn only by `hudCore.ts`; Orb, BootSplash and MiniJarvisPreview reuse it. No vector redraw; the sphere never deforms, voice only changes brightness. Why: one look; :3100 serves it offline.
- **Core loop slot.** `public/jarvis-core-loop.mp4` is detected by the build-time `__CORE_LOOP_MP4__` define, never probed at runtime. Why: no console 404.
- **Atmosphere.** Cockpit and Stage use `Atmosphere.tsx` (decorative particles born at `[data-orb-core]`); `tech-grid` stays only on the Dashboard. Why: owner wants a living background, no grid.
- **Spatial stage.** Blade rules live as pure functions in `src/lib/stage.ts` over `ui.stage`; blade controls hide only under `@media(hover:hover)`. Why: testable, reachable on touch.
- **Brand text.** `POWER BY CA` is rendered only in `BootSplash`/`MiniJarvisPreview`; the Orb centre never holds text. Why: legibility on PC, S23 Ultra and BYD.
- **Official video slots.** `public/media/intro_powerbyca_limpa_hd.mp4` and `public/media/motor_neural_oficial_hd_voz_sistema.mp4` are detected at build time via `__INTRO_MP4__`/`__NEURAL_MP4__`. App openings use `activateModule`; quick commands never trigger the neural slot. Why: no missing-file 404 or unsolicited immersion.
- **Boot audio.** `src/lib/bootAudio.ts` synthesises with Web Audio only, starts only after user activation and always ends with a gain release. Why: autoplay policy and no click/cut.
- **Esri imagery.** Raster source `maxzoom` stays 17 with map `maxZoom` 20 (overzoom). Why: higher source zoom returns grey "Map data not yet available" tiles.
- **CEP search.** 8-digit CEP goes to BrasilAPI v2 first, ViaCEP if it is down; Nominatim only geocodes that official address when no coordinates came back, never the CEP digits as free text. Why: free-text CEP lands in the wrong city.

