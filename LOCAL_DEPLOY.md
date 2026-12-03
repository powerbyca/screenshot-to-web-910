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

## Abertura em vídeo (opcional)
Para trocar a abertura vetorial por um vídeo próprio, copie o arquivo para `public/intro-powerbyca.mp4` **antes** do `npm run build`. O build detecta o arquivo; sem ele, a abertura vetorial 60fps roda normalmente. O vídeo termina com fade de imagem e volume nos últimos 600 ms.
