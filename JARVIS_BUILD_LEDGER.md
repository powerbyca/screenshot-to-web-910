# JARVIS_BUILD_LEDGER — Jarvis Meta-OS (Power by CA)

Ordem obrigatória: M1 → M2 → M3 → M4 → M5 → M6. Cada marco só fecha com build limpo.

| Marco | Escopo | Status |
| --- | --- | --- |
| M1 | Contrato `JarvisOSState`, store Zustand, engine A2UI 1.0 nativa, bridge real (`:8642`/`:8643`/`:8650`/`:20128`), `AGENTS.md`, ledger | [CONCLUÍDO] |
| M2 | Ignição vetorial 60fps + prévia Mini-Jarvis, Palco Fluido + Orbe, Mural A2UI (6 componentes), Barra de Comando (voz/CAM/modelo/STOP), faixa "à prova de foto", Trava de Segurança, shell + Dock 4 grupos | [CONCLUÍDO] |
| M3 | Espaços dedicados: Visor ao Vivo multi-cursor (CDP/WebRTC WHEP), Assumir Toque, Estúdio Home Office, Vídeo Dark & Google Flow + Anti-COPPA, Explainer Studio (tecla M), Colab PRO, E-books, Antes/Depois, salas operacionais | [CONCLUÍDO] |
| M4 | Mesa Diretora `@xyflow/react` (4 anéis + anel de auditores, handoffs, duplicidades, saúde PASS/FAIL) | [CONCLUÍDO] |
| M5 | Segundo Cérebro (zoom semântico, ciclo Vigília→P3→GEPA→Contradições) + Sala 1:1 (4 abas) | [CONCLUÍDO] |
| M6 | Bíblia Matriz 00–35, Globo Satélite `maplibre-gl` v6 (Esri + OpenFreeMap + Nominatim), Financeiro seguro, Modo BYD, `LOCAL_DEPLOY.md` | [CONCLUÍDO] |
| L1 | Lapidação visual e técnica: Orbe HUD mecânico limpo, abertura cinematográfica 5 fases + trilha Web Audio + slot `.mp4`, globo (overzoom Esri z17, CEP BrasilAPI, rótulos pt), bugs auditados, títulos oficiais (7 ecossistemas, 36 blocos) | [CONCLUÍDO] |

## Arquivos por marco
- **M1:** `src/types/jarvis.ts`, `src/store/jarvisStore.ts`, `src/lib/a2uiEngine.ts`, `src/lib/jarvisBridge.ts`, `src/lib/fleet.ts`, `src/lib/catalog.ts`, `AGENTS.md`, testes `src/test/a2uiEngine.test.ts`, `src/test/fleet.test.ts`
- **M2:** `src/components/jarvis/{MetaOS,BootSplash,Orb,FluidStage,CommandBar,A2UIMural,TelemetryBar,ConnectionModal,SafetyLock,Dashboard,useMic,primitives}.tsx`, `src/routes/index.tsx`, `src/styles.css`
- **M3:** `src/components/jarvis/spaces/{LiveViewer,StudioSpace,VideoFlowSpace,ExplainerSpace,MediaSpaces,OpsSpace}.tsx`
- **M4:** `src/components/jarvis/MesaDiretora.tsx`
- **M5:** `src/components/jarvis/{SecondBrain,BotRoom}.tsx`
- **M6:** `src/components/jarvis/{SatelliteGlobe,BibleView,AutomotiveMode}.tsx`, `src/lib/nominatim.ts`, `LOCAL_DEPLOY.md`
- **L1:** `src/components/jarvis/{hudCore.ts,Orb,BootSplash,TelemetryBar,SafetyLock,ConnectionModal,SatelliteGlobe,MesaDiretora,SecondBrain,BibleView}.tsx`, `spaces/{LiveViewer,VideoFlowSpace,ExplainerSpace,MediaSpaces}.tsx`, `src/lib/{bootAudio,nominatim,catalog}.ts`, `src/types/globals.d.ts`, `vite.config.ts`, teste `src/test/nominatim.test.ts`

## Rodada de lapidação L1 — o que mudou
- **Orbe:** Canvas 60fps (`hudCore.ts`), engrenagens/anéis em sentidos opostos, centro sem texto. OFFLINE contido · STANDBY respira · LISTENING reage ao `AnalyserNode` real · REASONING/EXECUTING aceleram com pulsos Esmeralda · STOPPING/INTERRUPT em Carmim.
- **Abertura (~4,5 s):** clarão + flare → disco HUD com `POWER BY CA` → túnel → voo pelo plexo com os 4 nós reais → recolhe no Orbe limpo. Clique/ESC pula; recarga da sessão pula; botão "Reproduzir Abertura" na faixa superior toca com som.
- **Slot de vídeo:** `public/intro-powerbyca.mp4` é detectado **em build** (`__INTRO_MP4__`); presente → toca com fade de imagem e volume nos últimos 600 ms; ausente → abertura vetorial, sem requisição nem 404.
- **Globo:** fonte Esri `maxzoom 17` + mapa `maxZoom 20` (overzoom, sem tile cinza); CEP de 8 dígitos consulta BrasilAPI v2 (ViaCEP se ela estiver fora do ar) e o Nominatim só geocodifica o endereço oficial quando faltam coordenadas; clique reverso rotula `CEP aproximado (OSM)`; rótulos `name:pt` e zoom orbital limpo.
- **Bugs:** xyflow: a versão instalada (`@xyflow/react` 13) não tem `colorMode`; a prop oficial dela é `forceColorMode="dark"` (mantida) e o minimapa recebeu fundo escuro explícito; Trava de Segurança ancorada sob a telemetria; WHEP com `targetAddressSpace`; STOP ativo em `streaming`/`stopping`; cursores expiram em 15 s (visor e timeline); atalho `M` estável e bloqueado com diálogo aberto; células `Tokens`/`Duplicidades`; `BAIXAR` desabilitado sem `url`.
- **Zero Mock / sem nuvem:** nenhum dado fictício adicionado (títulos são estrutura; status segue `--`/`aguardando ponte`); Lovable Cloud/Supabase não ativados.

## Contratos assumidos da ponte (ajustar no Predator se divergirem)
- Hermes: `POST /v1/runs` aceita `{model, input:[{role,content:[text|image_url]}], stream:true}` e responde SSE (AG-UI) ou `{run_id}` + `GET /v1/runs/{id}/events`.
- Resume de interrupt: `POST /v1/runs/{id}/resume` com `{interruptId, decision: "approved"|"rejected"}`.
- Jarvis OS Bridge: WebSocket `/ws` com mensagens `{type, data}`; tipos listados em `LOCAL_DEPLOY.md`.

## PONTO EXATO DE RETOMADA MULTI-CICLO
- Todos os 6 marcos fechados neste ciclo. Nada pendente de construção.
- Próximo passo quando houver créditos: validar contra a ponte real no Predator (rodar `PORT=3100`), ajustar nomes de campos dos eventos `telemetry`/`fleet` se a Jarvis OS Bridge usar chaves diferentes (mapa em `ingestTelemetry` de `src/lib/jarvisBridge.ts`).

## Correção Integral — Núcleo Fotorrealista (2026-12-03)

- **Orbe:** desenho vetorial removido. `hudCore.ts` agora corta a fotografia real (`src/assets/jarvis-core.webp`) em 3 camadas — anel externo horário, engrenagens anti-horário, esfera central rígida — com máscara radial e `mix-blend-mode: screen`. O texto ilegível que vinha impresso no anel da fotografia foi apagado. Estados: OFFLINE giro suave/brilho contido, STANDBY nominal, LISTENING brilho pelo `AnalyserNode` (sem deformar), REASONING/EXECUTING halo Esmeralda, STOPPING/INTERRUPT pulso Carmim. Slot opcional `public/jarvis-core-loop.mp4` (define `__CORE_LOOP_MP4__`).
- **Fundo vivo:** `Atmosphere.tsx` — névoas radiais lentas + canvas 2D de partículas nascendo do Orbe; grade removida do Palco Fluido e do BYD (permanece só no Dashboard).
- **Palco Fluido Espacial:** lâminas frameless (`blade`), 1 em Foco Frontal + Cascata Lateral (faixa horizontal em telas estreitas), arrastar, Guardar na bandeja orbital, lançador lateral de módulos reais. Regras em `src/lib/stage.ts` (`src/test/stage.test.ts`).
- **Mantido:** `forceColorMode="dark"` no grafo (a versão instalada de `@xyflow/react` não tem `colorMode`); itens da seção 5 já aplicados na lapidação anterior.
- **Não verificado:** reação ao microfone, halo Esmeralda e pulso Carmim (dependem da ponte no Predator); vídeo `jarvis-core-loop.mp4` (sem arquivo).
- Zero Mock Data e Zero Supabase/Cloud preservados.

## V2.1 — Cockpit proporcional, BYD giratório e dados reais (14/12/2026)

- **Controles sóbrios:** removidos os botões gigantes VOZ/STOP do BYD e os blocos cheios âmbar/carmim do rodapé; em todas as telas ficam a pílula `Voz` e o botão `Pausar` (36 px; 40 px no BYD/TV).
- **4 perfis no cabeçalho:** Predator (grade com painéis laterais recolhíveis), S23 Ultra (pilha + barra inferior fixa), BYD DiLink (Auto/Horizontal/Vertical, 3 cards, gaveta de 3 risquinhos no rodapé) e Smart TV (painel de parede com zoom proporcional e cards focáveis).
- **Snapshot real:** botão `Carregar Snapshot JSON` importa localmente o `cockpit_live_snapshot.json`; `mock_data: true` é recusado; sem arquivo, cada bloco mostra `Aguardando snapshot`.
- **5 blocos:** Mesa 1-Clique, Inventário & Ensino 1-por-1, Kanban & REQ_INSUMO, Auditoria Grill V2 & Hardware, Financeiro Real & Cotas (renovação dia 13, alerta dias 10–12).
- **Telemetria do topo:** RAM livre, CUDA, 9 portas (CamoFox :9377 incluído), WPA_RC e Veredito Grill; as demais células só aparecem com a ponte viva.
- **Menu lateral:** novo grupo "Cockpit · Dados Reais", rótulo "Bíblia Matriz V2.3" removido, espaços sem sinal real recolhidos em "Standby".
- **Tipografia:** Inter + JetBrains Mono.
- **Contrato assumido (sem o arquivo real em mãos):** nomes dos 5 blocos e dos campos citados na ordem do Comandante são lidos literalmente; para o resto (lista de subpastas, últimas tasks, comentários, portas, skills) o leitor aceita variações comuns de nome e formato. Conferir com o arquivo real.
- **Gaveta do BYD:** os atalhos abrem áreas do próprio Jarvis (Mídia → Estúdio de Vídeo, Vídeo homologado → Mesa 1-Clique, Navegação → Globo, Configurações → Conexão); uma página web não abre aplicativos nativos do DiLink.
- **Verificação:** Vitest (snapshot: 6 regras) e Playwright nos 4 perfis, BYD horizontal/vertical/rotação real, gaveta, S23 412 px sem overflow.

## Etapa 1 de 3 — Palco espacial cristal (30/12/2026)

- Vidro frontal com um único plano de blur (16px desktop, 8px mobile/BYD), fio especular cobre/ouro e sombra suave; painéis internos e cartões traseiros sem blur sobreposto.
- Nascimento/recolhimento radial em transform/opacity com curva de mola; arraste mantém a alça acessível; Ampliar ocupa a viewport e Restaurar devolve a janela. Movimento reduzido respeitado.
- Cascata em perspectiva, comandos locais `coloca em cascata`, `traz o primeiro/segundo/terceiro`, `esconde`/`minimiza`; apresentação remove cabeçalho e controles secundários; interface recolhida conserva as janelas e retorna pela fotografia real do núcleo.
- Aura cobre/ouro por estados reais e atmosfera com transição gradual da emissão; cinema escurece o fundo. Micro-som Web Audio opcional, inicialmente mudo, bloqueado durante reprodução de vídeo.
- Recibo de uma linha com horário: Desfazer apenas operações reversíveis de organização local; Parar só durante execução real. Exclusão A2UI não oferece desfazer fictício.
- Verificação: 33 testes passaram; Playwright verificou maximização, restauração, arraste, cascata, ordem por texto, Guardar/Restaurar/Fechar/Desfazer, apresentação, recolhimento e mudo, desktop 1280×1800 e mobile 390×844, sem erros de console ou problemas DOM reportados. Typecheck limpo.
- Não verificado em hardware físico: 60 FPS no BYD, percepção acústica e fala pelo microfone; ponte real não disponível. Rotas, maplibre-gl, Orb.tsx e jarvis-core.webp preservados. Etapas 2 e 3 não incluídas neste pedido.

## Etapa 2 de 3 — Vídeos em Cascata, Olho de Deus e slots (30/12/2026)

- Nova lâmina Vídeos em Cascata com busca explícita por voz/texto, resultados numerados da ponte filtrados por `embeddable:true`, duração ausente `--`, capa ausente sem fotografia inventada. Offline: `AGUARDANDO PONTE DE MÍDIA`.
- Player interno tela cheia/janela flutuante arrastável; seleção ordinal/título; Assistir cancela fala e escurece controles; Explica pausa vídeo e espera evento real correlacionado da ponte. Nenhum navegador externo aberto. Implementação de mídia direta e iframe YouTube HTTPS incorporável; integração YouTube ainda não verificada com conteúdo real.
- Globo existente reconectado como módulo independente, lazy/ClientOnly, centro Goianésia `[-49.1189,-15.3238]`, projeção globo e worker configurado no efeito. Acesso pelo lançador, comando e BYD Navegação. Quatro camadas desligadas por padrão; sem ponte, nenhuma rota/voo/navio/câmera; espera `AGUARDANDO PONTE OLHO DE DEUS`.
- Abertura sem tarja de opacidade 0.82. Slots oficiais detectados em build em `public/media/`; Motor Neural somente via abertura/troca de módulo principal diferente. Busca/seleção/conversa/minimização não disparam o slot. Sem arquivo, expansão radial 1,5s; Pular/ESC/STOP.
- Testes: 42 testes passaram. Playwright 1280×1800 e 390×844: offline honesto, quatro seletores desligados, Globo real renderizado, ausência de requisições dos MP4 ausentes, regra de não disparo, Pular/ESC/STOP, acesso BYD Navegação, player de mídia direta com gravação de teste isolada em `/tmp` e ponte WebSocket interceptada (resultados/explicação/ordinal/cinema/arraste/nova busca). Nenhuma fixture adicionada ao app. Sem erros de console/TypeScript; nenhuma falha DOM no último teste.
- Pendente do dono: enviar os dois MP4 oficiais para verificar reprodução e voz original. Pendente de ambiente: contrato da ponte de mídia/Olho de Deus no Predator, vídeo YouTube real, microfone e BYD físico. Contrato esperado documentado em LOCAL_DEPLOY.md. Etapa 3 não incluída.


## Etapa 3 de 3 — Saneamento, BYD, S23 e voz (30/12/2026)
- SafetyLock substitui integralmente o nome antigo na interface, arquivos, imports e documentação. Regeneração via M exige aprovação manual; nenhum gatilho GPS/velocidade/movimento.
- Voz e Pausar/STOP usam obsidiana translúcida, cobre/ouro; BYD sem cartões inferiores e com margem segura; Desktop mostra os cartões sob demanda; S23 usa barra fixed com safe-area e espaço reservado.
- `useMic` protege sessões pendentes e libera recorder/tracks/AudioContext ao desmontar; STOP/ESC descartam gravação parcial e interrompem fala. Respostas reais e explicações conectadas a speak; exclusividade de voz, cancelamento da fila e espera do Motor Neural.
- Snapshots HTTP/WebSocket alimentam setSnapshot; desconexão limpa dados antigos e correlações; A2UI sideEffect:false encaminhado sem descarte. Portas de voz adicionadas; desconhecido/free/0 de 0 não são prova de saúde verde.
- Segundo Cérebro sem limite de sete módulos, aceita categorias e macro-blocos dinâmicos; catálogo de vídeo expurgado. Nenhum nome ou agrupamento oficial inventado. Sem estrutura recebida, `--` e espera da ponte. 404 e páginas de erro em PT-BR/obsidiana.
- Verificação: 52 testes automatizados; navegador 1280×1800 e 390×844 com HTTP/WebSocket isolados confirmou snapshot atualizado, limpeza onclose, cartões recolhidos/ausentes no BYD, acesso ao Globo, comando S23 fixo e 404 em português. Sem erros do app/console/SSR e sem problemas DOM reportados; 404 deliberado retorna 404 como esperado.
- Pendências externas: lista oficial das 16 categorias/4 macro-blocos; dois MP4 oficiais; validação com Predator e Audio API real, timbre masculino, microfone e BYD/S23 físicos. Nenhuma fixture adicionada ao aplicativo. Etapas 1–2 preservadas.


## Atualização unificada — Cinema / Clássico (31/12/2026)

- Modo Cinema padrão e Clássico reversível sobre a mesma árvore de controles. Preferência `hudVisualMode` lida/persistida apenas em efeitos protegidos; primeiro frame determinístico, armazenamento negado tolerado.
- Cinema: fundo global obsidiana #06070B, aura cobre/ouro, partículas CSS transform/opacity com movimento reduzido, núcleo fotográfico também em Espaços, texto gelo/prata e lâminas translúcidas. Cartões/camada 2 sem blur; cabeçalho/comando/foco 16px desktop ou 8px S23/BYD. Clássico mantém aparência anterior, com as correções permanentes.
- Cabeçalho desktop em duas faixas (76px medidos no Predator), todos os controles preservados, chave Cinema/Clássico e recolhimento sem desmontar portas. Faixa sem scrollbar nos navegadores, fade e rolagem por roda/arraste/toque. Em telas menores os controles permanecem em linhas acessíveis.
- STT :8010, TTS :8030, Kokoro :8020, Roast :4730 sem duplicação. União de portas monitoradas e recebidas conserva :6379, :3000 e demais, com :8650 Bridge visível mesmo sem snapshot (estado desconhecido, nunca saúde inventada).
- Explainer sem Tecla M; B5 sem renovação/contagem dia 13. Revolut Metal = Lovable Lite 12m, bônus único 100 cr., Picsart Pro e NordVPN Plus; Lovable Diário = 5 cr./dia às 21h BRT não cumulativos. Google/Colab sem quota inventada offline. Antigas referências do ledger à renovação de Lovable no dia 13 estão superadas por esta regra.
- Espaços mantém 11 itens estruturais + Standby e Biblioteca, com os 18 cartões em Todos e filtros por URL: Código 6 / Criativo 4 / Negócios 3 / Sistemas 3 / Pessoal 2. Cores de categoria são decorativas, não indicadores de saúde. Cursores ausentes continuam `--`.
- Preservados sem edição: jarvisBridge.ts, useMic.ts, FluidStage.tsx, Orb.tsx, jarvis-core.webp, WebSocket/SSE/WHEP, rotas existentes, Trava manual, slots oficiais, Globo, Vídeos, quatro perfis, BYD sem cartões e S23 com comando fixo/safe-area. Não habilitada nuvem nem autenticação.
- Validação: 59 testes / 10 arquivos passaram; build OK após as últimas alterações. Playwright 1280×1800 e 390×844 confirmou persistência/reload, alternância, 18/6 cartões, portas conservadas/recolhimento/roda, comando no Palco, BYD orientação sem cartões, TV e S23 sem overflow. Nenhum erro de página/console/HTTP do app durante a execução final.
- Não verificados: 60 FPS e contraste de uso em tela física do BYD de dia, serviços reais do Predator, timbre/microfone físico, MP4 oficiais ausentes. Testes de aparência não certificam WCAG integral de todas as sub-visões; tokens de texto gelo/prata e base escura foram aplicados.
- Arquivos alterados: `src/hooks/use-hud-visual.ts`, `src/components/jarvis/MetaOS.tsx`, `src/components/jarvis/TelemetryBar.tsx`, `src/components/jarvis/Atmosphere.tsx`, `src/components/jarvis/Dashboard.tsx`, `src/components/jarvis/CommandBar.tsx`, `src/components/jarvis/cockpit/Blocks.tsx`, `src/lib/catalog.ts`, `src/routes/index.tsx`, `src/styles.css`, `src/test/hud-visual.test.tsx`, `roadmap.md`, `JARVIS_BUILD_LEDGER.md`.
