# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Visão geral

Jogo multiplayer de adivinhação de números de 4 dígitos ("Jogo dos 4 Dígitos"), entregue como PWA estático em Vanilla JS + Firebase. Identidade visual arcade retrô / CRT (verde fósforo, scanlines, áudio 8-bit gerado em runtime, Konami code). Não há build/bundler/transpiler em produção — todo o código é servido como ES Modules a partir do diretório raiz e dos CDNs `gstatic.com/firebasejs/10.8.0`. `package.json` existe apenas para `devDependencies` (Vitest, Playwright, firebase-tools, sharp).

## Comandos

```powershell
# Setup
npm install
firebase login                          # apenas para deploy

# Desenvolvimento
npm run serve                           # firebase serve em http://localhost:5000
npm run emulator                        # emulator suite (db+auth+ui)

# Testes
npm run test                            # unitários (Vitest + jsdom)
npm run test:e2e                        # E2E Playwright (sobe emulator)
npm run test:smoke                      # smoke pós-deploy (SMOKE_URL=...)

# Build assets
npm run icons                           # regenera icons/*.png a partir do SVG

# Deploy
npm run deploy                          # firebase deploy --only hosting
```

## Configuração obrigatória antes de rodar

`js/config.js` é **gitignored** e importado por `js/firebase-config.js`. Sem ele, qualquer página quebra na carga. Crie a partir de `.env.example`. Em CI, `.github/workflows/{ci,deploy}.yml` geram esse arquivo apontando para o emulator (CI) ou para os secrets do projeto (deploy).

## Testing strategy

- **Unitários** (`tests/unit/**/*.test.js`): Vitest + jsdom. Cobrem `js/game-logic.js` (lógica pura), `js/sfx.js` (áudio 8-bit), `js/easter-eggs.js` (Konami).
- **E2E** (`tests/e2e/**/*.spec.js`): Playwright + Pixel 7. Usam Firebase Emulator (auto via `webServer` em `playwright.config.js`). Cobrem login, lobby flow, multiplayer completo (2 contexts) e suíte de regressão de bugs catalogados.
- **Smoke pós-deploy** (`tests/smoke/**/*.spec.js`): Playwright contra URL pública (`SMOKE_URL`). Verifica 200, manifest válido, ícones, console sem erros. Roda automaticamente após deploy via `.github/workflows/deploy.yml`.
- Fixtures em `tests/fixtures/firebase-config.test.js`.

## Arquitetura

### Camadas

```
HTML pages → js/game-engine.js (estado + Firebase) → js/game-logic.js (lógica pura)
                              ↘ js/firebase-operations.js (CRUD de sala)
                              ↘ js/auth.js (sessão)
                              ↘ js/{sfx,haptics,toast,easter-eggs}.js (UX/estética)

styles/{tokens,base,components,effects}.css → todas as páginas
```

### Fluxo de páginas

`index.html` (login) → `pages/lobby.html` → `pages/waiting.html` (define número secreto) → `pages/game.html` (partida).

Não há roteador SPA. Navegação é `window.location.href`. Estado canônico vem do **Realtime Database** observado via `onValue`; `localStorage` guarda apenas `username`, `userType`, `userUid` e `currentRoom`. Antes de redirecionar do login para o lobby, `isAuthenticated()` (em `js/auth.js`) confirma que a sessão Firebase está coerente — sem isso, limpa localStorage e mostra login.

### Modelo de dados (Firebase RTDB)

Toda a lógica multiplayer vive sob `rooms/{roomId}`:

```
rooms/{roomId}
  id, name, creator (uid), created, status: 'waiting' | 'playing'
  players: { '0': uid, '1': uid }            # criador é sempre '0'
  playerNumbers: { '0': '1234', '1': '5678' }
  playerStatus: { '0': 'ready', '1': 'ready' }
  currentTurn: '0' | '1'
  gameState:
    startTime, endTime, winner ('0'|'1'|null)
    guesses: { '0': { 0: {number,hits,timestamp}, 1: {...} }, '1': {...} }
```

Transições importantes:
- Sala vira `playing` em `checkGameStart` (`js/firebase-operations.js`) quando ambos definem `playerNumbers` e `playerStatus='ready'`.
- Vencedor é definido em `js/game-engine.js` quando `hits === 4`. "Encerrar Sessão" / "Voltar ao Lobby" no meio do jogo concedem vitória ao oponente.
- "Nova Partida" zera `gameState`, `playerNumbers`, `playerStatus`, `currentTurn` e devolve `status: 'waiting'`.

### Autenticação (`js/auth.js`)

- **Jogador**: `signInAnonymously` — `username` vira `displayName`.
- **Desenvolvedor**: `signInWithEmailAndPassword` (credenciais cadastradas no projeto Firebase). Usuários `developer` ganham painel com candidatos restantes e sugestão minimax em `pages/game.html`.

### Lógica de jogo (`js/game-logic.js`)

Funções puras, testadas em `tests/unit/game-logic.test.js`:
- `contarAcertos(palpite, alvo)` — Mastermind sem cores: só posições exatas.
- `validarPalpite(s)` — `^\d{4}$`.
- `gerarCandidatos()` — 10 000 strings com cache de módulo (gera uma vez).
- `filtrarCandidatos(cands, palpites)` — interseção dos consistentes.
- `calcularSugestao(cands, palpites)` — minimax (menor pior caso).

### Identidade visual

Tokens em `styles/tokens.css` — paleta CRT (`--bg-deep #0A0E0E`, `--fg-phosphor #7CFFB2`, `--fg-amber #FFC857`, `--fg-magenta #FF3D81`), VT323 + Inter, escala modular. Componentes em `styles/components.css` (`.btn`, `.card`, `.input`, `.modal`, `.toast`, `.tabs`, `.guess-table`) — todos mobile-first, touch-target ≥48px, foco visível em fósforo. Efeitos opcionais em `styles/effects.css` (scanlines, vinheta, jitter idle, shake) com `prefers-reduced-motion: reduce` desativando todos.

### PWA

`manifest.json` arcade-themed. `service-worker.js` v2 usa estratégia network-first com fallback de cache. Lista de assets atualizada (sem `/script.js` órfão). Bumpe `CACHE_NAME` ao alterar assets cacheáveis.

## Segurança e cleanup

- **Regras RTDB** vivem em `database.rules.json`. Apenas usuários autenticados podem ler/escrever sob `/rooms/*`. Validações imutabilizam `creator` e `players/0`, restringem `status` a `waiting|playing`, exigem `name` 3–20 chars e `playerNumbers/playerStatus` no formato canônico (4 dígitos / strings). Trade-off: qualquer jogador *da sala* ainda pode escrever em qualquer slot da própria sala — para granularidade por slot precisaria reescrita maior.
- **Presença** em `js/presence.js` usa `onDisconnect` para limpar `rooms/{id}/presence/{idx}` quando a aba fecha. Quando o criador sozinho cai, a sala inteira é removida pelo servidor (`removeRoomIfSolo`). Quando o segundo jogador entra, esse guard é cancelado (`clearRoomDisconnectGuard`) para a partida sobreviver à desconexão do criador.
- **Cleanup proativo**: `purgeStaleWaitingRooms` é chamado no carregamento do lobby — qualquer cliente conectado remove salas em `waiting` com mais de 2h e apenas 1 jogador. Best-effort, falhas individuais não interrompem o varredor.

## Notas operacionais

- Projeto Firebase: `number-guesser-63f12` (vide `.firebaserc`).
- Hosting rewrite `**` → `/index.html` — links profundos a `/pages/...` precisam vir com `.html` explícito.
- Deploy completo precisa subir hosting **e** regras: `firebase deploy` (sem `--only`) ou `firebase deploy --only hosting,database`.

## Dívidas conhecidas (security/privacy)

1. **Chaves Firebase já expostas no histórico**: `.env` foi versionado em commits antigos (`d55cb52`, `c94b3be`) com `FIREBASE_API_KEY` e demais identificadores. **Antes de qualquer merge em produção**, rotacionar as chaves no Firebase Console e atualizar `js/config.js` local + `FIREBASE_CONFIG_JSON` no GitHub Secrets.
2. **Credenciais do dev account em código client**: `js/config.js` (gitignored) contém `devCredentials.email` e `password` para o login dev. JS roda no browser — qualquer usuário inspeciona. Para gate real, migrar para custom claims no Firebase Auth (verificar `auth.token.admin === true` em vez de email-senha conhecido).
3. **Vazamento do número secreto via leitura do RTDB**: `database.rules.json` permite que qualquer autenticado leia `rooms/*/playerNumbers`. A mecânica atual depende do client conhecer o número do oponente para calcular `hits` localmente. Resolver de verdade exige mover `contarAcertos` para Cloud Function que recebe palpite e devolve hits, mantendo o número secreto apenas no servidor.
4. **Cleanup oportunista é qualquer-um-deleta**: `purgeStaleWaitingRooms` é executado por qualquer cliente que abre o lobby. Aceitável para uso casual; abuso possível.
