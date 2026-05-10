/**
 * Configuração do Firebase apontando para o Emulator Suite local.
 * Reutilizada por testes unitários (jsdom) e por specs E2E que precisam
 * inicializar SDK em código injetado na página.
 *
 * Os emuladores são iniciados pelo `webServer` do Playwright
 * (vide playwright.config.js) ou manualmente via `npm run emulator`.
 */
export const emulatorFirebaseConfig = {
  apiKey: 'fake-api-key',
  authDomain: 'localhost',
  databaseURL: 'http://localhost:9000?ns=number-guesser-emulator',
  projectId: 'number-guesser-emulator',
  storageBucket: 'localhost',
  messagingSenderId: '0',
  appId: 'fake-app-id'
};

export const emulatorPorts = {
  hosting: 5000,
  database: 9000,
  auth: 9099,
  ui: 4000
};
