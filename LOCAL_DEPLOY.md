# LOCAL_DEPLOY — Jarvis Meta-OS no Acer Predator

Deploy soberano, sem nuvem. Porta **3100** (nunca 3000).

## 1. Obter o código
- **GitHub Sync:** clone o repositório conectado ao projeto.
- **.zip:** baixe o código e extraia (sem pastas `.git` internas).

## 2. Requisitos
- Node.js **22** (`node -v`)
- npm 10+

## 3. Build node-server
Não altere `vite.config.ts`: ele usa `@lovable.dev/vite-tanstack-config` e já preserva todas as opções de `defineConfig` (inclusive `tanstackStart.server.entry`). O preset do Nitro é escolhido por variável de ambiente:

```powershell
npm ci
$env:NITRO_PRESET="node-server"; npm run build
```
```bash
npm ci
NITRO_PRESET=node-server npm run build
```

## 4. Rodar na porta 3100
```powershell
$env:PORT="3100"; $env:HOST="127.0.0.1"; node .output/server/index.mjs
```
```bash
PORT=3100 HOST=127.0.0.1 node .output/server/index.mjs
```
Abra `http://127.0.0.1:3100`. A porta `:3000` deve permanecer livre (a faixa de telemetria mostra `:3000 FREE`).

## 5. Liberar CORS no Hermes Gateway (:8642)
No `.env` do Hermes:
```
API_SERVER_CORS_ORIGINS=http://127.0.0.1:3100,http://localhost:3100
```
Inclua também a URL de preview HTTPS se for usar o painel fora do Predator. Reinicie o Hermes após alterar.

## 6. Endpoints esperados pela UI
| Serviço | URL padrão | Uso |
| --- | --- | --- |
| Hermes Gateway | `http://127.0.0.1:8642` | `GET /v1/capabilities`, `GET /health/detailed` (`status` + `readiness.checks`), `GET /api/model/options?refresh=1`, `GET /api/model/auxiliary`, `POST /v1/runs` (SSE), `GET /v1/runs/{id}/events`, `POST /v1/runs/{id}/stop`, `POST /v1/runs/{id}/resume` |
| Audio API | `http://127.0.0.1:8643` | `POST /v1/audio/transcriptions` (header `X-Hermes-Transcript-Filtered`), `POST /v1/audio/speech` |
| Jarvis OS Bridge | `http://127.0.0.1:8650` | `GET /v1/snapshot`, WebSocket `/ws` (eventos `telemetry`, `fleet`, `agent`, `span`, `cursor`, `frame`, `stream`, `activity`, `space`, `a2ui`, `interrupt`, `second_brain`, `governance`, `geo`), `POST /v1/actions`, `GET /v1/bots/{id}`, proxy `GET /v1/geo/nominatim/*`, fallback `POST /v1/runs/{id}/stop` |
| OmniRoute | `http://127.0.0.1:20128` | `GET /v1/models` |

## 7. Segurança
- Tokens (`API_SERVER_KEY`, `AUDIO_API_KEY`) são digitados no modal **Conectar ao Predator** e ficam só na memória da aba. Nunca em `VITE_*`.
- Abrir o painel dentro de iframe bloqueia acesso à rede local (LNA): use aba própria.

## Vídeos oficiais (opcionais, locais)
Coloque os arquivos em `public/media/` **antes** de compilar:
- `intro_powerbyca_limpa_hd.mp4`: abertura uma vez por sessão; Pular/ESC; sem arquivo, núcleo vivo sem tarja.
- `motor_neural_oficial_hd_voz_sistema.mp4`: somente ao abrir módulo principal diferente. Áudio original sem substituição; Pular/ESC/STOP. Sem arquivo, expansão radial de 1,5s, sem WebGL extra.

Os slots são detectados em build: nunca há sondagem HTTP de arquivo ausente. Reinicie a compilação após adicionar MP4. A reprodução com áudio continua sujeita à ativação exigida pelo navegador.

## Contrato da Ponte de Mídia / Olho de Deus — Etapa 2
Este é o contrato **esperado pelo cliente**, ainda não confirmado no Predator. Nenhum serviço de busca ou geração foi adicionado ao repositório: a ponte local precisa implementar estes eventos no WebSocket existente `/ws`.

- Saída `media_search`: `{type, requestId, query, embeddableOnly:true, sideEffect:false}`.
- Entrada `media_results`: `{type:"media_results",data:{requestId,results:[...]}}`. Cada resultado precisa de `id`, `title`, `embeddable:true`, `kind:"video"|"youtube"`, `url`; opcionais `thumbnail`, `durationSeconds` (ausente = `null`/`--`). `video` é mídia direta HTTP(S) ou caminho local; `youtube` somente URL HTTPS `/embed/<id>` de `www.youtube.com` ou `www.youtube-nocookie.com`. Não envie página watch externa. Resultados não incorporáveis ou marcados `mock_data:true` são recusados.
- Saída `media_explain`: `{type,requestId,videoId,currentTime:number|null,sideEffect:false}`; a ponte deve obter o contexto real do vídeo, sem inventar uma descrição.
- Entrada `media_explanation`: `{type:"media_explanation",data:{requestId,videoId,text}}`; somente a solicitação e o vídeo atuais são aceitos.
- Saída `eye_subscribe`: `{type,layers:["routes"|"flights"|"ships"|"cameras"],sideEffect:false}`. Todas as camadas começam desligadas.
- Entrada `eye_data`: `{type:"eye_data",data:{routes:[],flights:[],ships:[],cameras:[]}}`. Pontos: `{id,label,lat,lng}` com coordenadas reais válidas. Rotas desenham Goianésia-GO → ponto recebido. Sem WebSocket conectado, não há overlay de tráfego.

Busca por texto/voz e reprodução não abrem janela externa. O player usa mídia direta ou iframe incorporado. A explicação pausa o vídeo e espera texto real da ponte; não existe análise de imagem gerada localmente neste cliente. "Assistir" cancela fala ativa e impede nova fala enquanto estiver quieto.


## Alinhamento com o Predator — Etapa 3
- Snapshot: `GET /v1/snapshot` pode entregar os cinco blocos diretamente ou sob `cockpit_snapshot`; WebSocket aceita `{type:"cockpit_snapshot"|"cockpit_live_snapshot"|"snapshot",data:{...}}`. Mesmo parser da importação manual; nunca inserir dados mock. Ao fechar a ponte, snapshot, telemetria, frota, surfaces, mídia e correlações antigas são limpos.
- Segundo Cérebro: `second_brain.data.ecosystems` ou `.categories` recebe todos os módulos `{id,name,botIds,macroBlock?}`. Alternativamente `.macroBlocks` recebe grupos `{name,categories:[...]}`. Sem truncamento; nomes e distribuição das 16 categorias / 4 macro-blocos devem vir do Predator. Blaboo, Auditoria IA / Selo Trust Proof e Protocolo Égide aparecem quando enviados, sem inventar associação. Lista oficial ainda pendente do dono.
- Voz: respostas completas de runs e `media_explanation` chamam a Audio API existente `POST /v1/audio/speech`; a voz padrão é definida no serviço local, não há garantia de timbre masculino sem conferir a configuração real. Motor Neural mantém seu áudio original. A fala do Jarvis aguarda a transição acabar; microfone/STOP/ESC interrompem áudio e cancelam espera. Nova fala substitui a anterior. Falha de áudio conserva texto e diagnóstico.
- Portas adicionais :8010 / :8030 / :8020 / :4730 são monitoradas, não substituem automaticamente o endereço de Audio API configurado. Só estado online/open/listening/running/ok/active explícito acende verde. `free` ou desconhecido não provam serviço ativo.
- Trava de Segurança: aprovação humana APROVAR/VETAR para efeitos colaterais, incluindo regeneração pelo atalho M. Nenhum acionamento por GPS, movimento ou velocidade. Ações A2UI explicitamente `sideEffect:false` seguem pelo WebSocket como `{type:"action",surfaceId,action:{name,context,sideEffect:false}}`; offline não executam nem fingem sucesso.
- BYD sem os três cartões inferiores; cartões sob demanda no Desktop, recolhidos por padrão. S23 com comando fixo e safe area. Navegação do BYD continua abrindo o Globo.
