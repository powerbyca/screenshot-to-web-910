# JARVIS_BUILD_LEDGER — Jarvis Meta-OS (Power by CA)

Ordem obrigatória: M1 → M2 → M3 → M4 → M5 → M6. Cada marco só fecha com build limpo.

| Marco | Escopo | Status |
| --- | --- | --- |
| M1 | Contrato `JarvisOSState`, store Zustand, engine A2UI 1.0 nativa, bridge real (`:8642`/`:8643`/`:8650`/`:20128`), `AGENTS.md`, ledger | [CONCLUÍDO] |
| M2 | Ignição vetorial 60fps + prévia Mini-Jarvis, Palco Fluido + Orbe, Mural A2UI (6 componentes), Barra de Comando (voz/CAM/modelo/STOP), faixa "à prova de foto", Trava Dona Nauzira, shell + Dock 4 grupos | [CONCLUÍDO] |
| M3 | Espaços dedicados: Visor ao Vivo multi-cursor (CDP/WebRTC WHEP), Assumir Toque, Estúdio Home Office, Vídeo Dark & Google Flow + Anti-COPPA, Explainer Studio (tecla M), Colab PRO, E-books, Antes/Depois, salas operacionais | [CONCLUÍDO] |
| M4 | Mesa Diretora `@xyflow/react` (4 anéis + anel de auditores, handoffs, duplicidades, saúde PASS/FAIL) | [CONCLUÍDO] |
| M5 | Segundo Cérebro (zoom semântico, ciclo Vigília→P3→GEPA→Contradições) + Sala 1:1 (4 abas) | [CONCLUÍDO] |
| M6 | Bíblia Matriz 00–35, Globo Satélite `maplibre-gl` v6 (Esri + OpenFreeMap + Nominatim), Financeiro seguro, Modo BYD, `LOCAL_DEPLOY.md` | [CONCLUÍDO] |

## Arquivos por marco
- **M1:** `src/types/jarvis.ts`, `src/store/jarvisStore.ts`, `src/lib/a2uiEngine.ts`, `src/lib/jarvisBridge.ts`, `src/lib/fleet.ts`, `src/lib/catalog.ts`, `AGENTS.md`, testes `src/test/a2uiEngine.test.ts`, `src/test/fleet.test.ts`
- **M2:** `src/components/jarvis/{MetaOS,BootSplash,Orb,FluidStage,CommandBar,A2UIMural,TelemetryBar,ConnectionModal,NauziraBar,Dashboard,useMic,primitives}.tsx`, `src/routes/index.tsx`, `src/styles.css`
- **M3:** `src/components/jarvis/spaces/{LiveViewer,StudioSpace,VideoFlowSpace,ExplainerSpace,MediaSpaces,OpsSpace}.tsx`
- **M4:** `src/components/jarvis/MesaDiretora.tsx`
- **M5:** `src/components/jarvis/{SecondBrain,BotRoom}.tsx`
- **M6:** `src/components/jarvis/{SatelliteGlobe,BibleView,AutomotiveMode}.tsx`, `src/lib/nominatim.ts`, `LOCAL_DEPLOY.md`

## Contratos assumidos da ponte (ajustar no Predator se divergirem)
- Hermes: `POST /v1/runs` aceita `{model, input:[{role,content:[text|image_url]}], stream:true}` e responde SSE (AG-UI) ou `{run_id}` + `GET /v1/runs/{id}/events`.
- Resume de interrupt: `POST /v1/runs/{id}/resume` com `{interruptId, decision: "approved"|"rejected"}`.
- Jarvis OS Bridge: WebSocket `/ws` com mensagens `{type, data}`; tipos listados em `LOCAL_DEPLOY.md`.

## PONTO EXATO DE RETOMADA MULTI-CICLO
- Todos os 6 marcos fechados neste ciclo. Nada pendente de construção.
- Próximo passo quando houver créditos: validar contra a ponte real no Predator (rodar `PORT=3100`), ajustar nomes de campos dos eventos `telemetry`/`fleet` se a Jarvis OS Bridge usar chaves diferentes (mapa em `ingestTelemetry` de `src/lib/jarvisBridge.ts`).
