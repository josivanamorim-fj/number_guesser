# 4 Dígitos · Arcade Retrô

Jogo multiplayer de adivinhação de números de 4 dígitos, entregue como PWA com identidade visual arcade / CRT (verde fósforo, scanlines, áudio 8-bit gerado em runtime, easter eggs). Mecânica de Mastermind: cada jogador escolhe um número secreto e tenta adivinhar o do oponente — só posições exatas contam como acerto.

> Stack: Vanilla JS + Firebase (Realtime Database + Auth) + Service Worker. Sem build/bundle. `package.json` existe apenas para devDependencies (testes/deploy).

## Setup

```powershell
npm install
firebase login                     # uma vez, para deploy
```

Crie `js/config.js` (gitignored) baseado em `.env.example`:

```js
export const firebaseConfig = {
  apiKey: '…',
  authDomain: '…',
  databaseURL: '…',
  projectId: '…',
  storageBucket: '…',
  messagingSenderId: '…',
  appId: '…'
};
```

## Comandos

```powershell
npm run serve          # firebase serve em http://localhost:5000
npm run emulator       # emulator suite (hosting+db+auth, UI em :4000)

npm run test           # unitários (Vitest + jsdom)
npm run test:watch     # unitários em watch mode
npm run test:e2e       # E2E Playwright (sobe emulator automaticamente)
npm run test:e2e:ui    # E2E em modo interativo
npm run test:smoke     # smoke pós-deploy (define SMOKE_URL)

npm run icons          # regenera icons/*.png a partir do SVG
npm run deploy         # firebase deploy --only hosting
```

## Arquitetura

- `index.html` — login (jogador anônimo / dev com email-senha).
- `pages/lobby.html` — criar e listar salas.
- `pages/waiting.html` — definir número secreto. Vai para `game.html` quando ambos prontos.
- `pages/game.html` — partida. Render via `js/game-engine.js`; lógica pura em `js/game-logic.js`.
- `js/firebase-operations.js` — CRUD de sala, observers, transição `waiting → playing`.
- `js/auth.js` — sign in/out e `isAuthenticated()` para gate de redirect.
- `js/sfx.js`, `js/haptics.js`, `js/easter-eggs.js`, `js/toast.js` — camada estética e feedback.
- `styles/{tokens,base,components,effects}.css` — design system arcade CRT, mobile-first, com `prefers-reduced-motion`.
- `service-worker.js` — cache estático + estratégia network-first.

Estado canônico vive em `rooms/{id}` no Realtime DB; `localStorage` guarda apenas `username`, `userType`, `userUid` e `currentRoom`.

## Identidade visual

Paleta CRT (vide `styles/tokens.css`): `#0A0E0E` fundo profundo, `#7CFFB2` fósforo verde como ação, `#FFC857` âmbar como atenção, `#FF3D81` magenta como perigo. Tipografia: VT323 para display/dígitos, Inter para corpo. Scanlines e vinheta são opcionais via classe `crt` no `<body>` e respeitam `prefers-reduced-motion`.

## Easter eggs

- **Konami code** (↑↑↓↓←→←→BA) intensifica o modo CRT (toast confirma).
- **Áudio 8-bit** desligado por padrão. Toggle pelo botão `♪` na partida.
- Modo dev (login `admin` / senha cadastrada no Firebase Auth) habilita painel com candidatos restantes e sugestão minimax.

## Testes

- **Unitários** (`tests/unit/**`): cobrem lógica pura de `js/game-logic.js`, áudio (`sfx.js`), Konami (`easter-eggs.js`).
- **E2E** (`tests/e2e/**`): login, lobby flow, multiplayer completo (2 contexts), regressão de bugs catalogados (SDK uniforme, service-worker sem `/script.js`, manifest válido, redirect prematuro).
- **Smoke** (`tests/smoke/**`): valida URL pública pós-deploy (200, manifest, ícones, console limpo).
- **CI**: `.github/workflows/ci.yml` (unit + e2e) e `.github/workflows/deploy.yml` (deploy → smoke automático).

## Deploy

```powershell
npm run deploy
```

A pipeline GitHub Actions empurra para Firebase Hosting em push para `main` e roda smoke contra a URL pública. Configure `FIREBASE_CONFIG_JSON` e `FIREBASE_SERVICE_ACCOUNT` como secrets do repositório.

## Fora de escopo conhecido

- Regras de segurança do Realtime DB (qualquer cliente autenticado lê/escreve qualquer sala).
- Cleanup automático de salas órfãs (jogador desconectado deixa sala em `playing`).
- Sistema de ranking / histórico de partidas.

Documentado em [`CLAUDE.md`](./CLAUDE.md) para futuros contributors.
