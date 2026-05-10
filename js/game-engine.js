/**
 * Engine da partida: orquestra estado da sala, listeners do Realtime DB
 * e render no DOM. Lógica pura mora em js/game-logic.js.
 *
 * Convenções:
 *   - "myPlayerIndex" / "opponentPlayerIndex" são strings '0' ou '1'.
 *   - Estado canônico vem do DB (rooms/{id}); localStorage só guarda o ID
 *     da sala atual ('currentRoom') e dados de auth.
 *   - O criador joga primeiro (currentTurn = '0' ao iniciar).
 */

import {
  ref,
  get,
  update,
  onValue
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js';

import {
  contarAcertos,
  validarPalpite,
  gerarCandidatos,
  filtrarCandidatos,
  calcularSugestao
} from './game-logic.js';

import { toast } from './toast.js';
import * as sfx from './sfx.js';

const NOTIF_DEDUPE_MS = 5000;

export function startGame({ database, dom }) {
  const username = localStorage.getItem('username');
  const currentRoom = localStorage.getItem('currentRoom');
  const userUid = localStorage.getItem('userUid');
  const userType = localStorage.getItem('userType');

  if (!username || !currentRoom || !userUid) {
    toast('Sessão expirada. Volte ao login.', { tone: 'danger' });
    setTimeout(() => { window.location.href = '../index.html'; }, 1200);
    return;
  }

  sfx.init();

  const state = {
    currentRoom,
    userUid,
    userType,
    roomRef: ref(database, `rooms/${currentRoom}`),
    myPlayerIndex: null,
    opponentPlayerIndex: null,
    myNumber: null,
    opponentNumber: null,
    isMyTurn: false,
    gameFinished: false,
    gameStartTime: null,
    lastNotifiedOpponentTimestamp: null,
    unsubscribe: null
  };

  bootstrap(state, dom).catch((err) => {
    console.error('Erro ao inicializar a partida:', err);
    toast('Erro ao carregar a partida.', { tone: 'danger' });
  });
}

async function bootstrap(state, dom) {
  const snapshot = await get(state.roomRef);
  const roomData = snapshot.val();

  if (!roomData || roomData.status !== 'playing') {
    toast('Sala não está em jogo. Voltando ao lobby.', { tone: 'warn' });
    setTimeout(() => { window.location.href = 'lobby.html'; }, 1200);
    return;
  }

  const players = roomData.players || {};
  if (!Object.values(players).includes(state.userUid)) {
    toast('Você não pertence a esta sala.', { tone: 'danger' });
    setTimeout(() => { window.location.href = 'lobby.html'; }, 1200);
    return;
  }

  for (const [index, uid] of Object.entries(players)) {
    if (uid === state.userUid) state.myPlayerIndex = index;
    else state.opponentPlayerIndex = index;
  }

  const numbers = roomData.playerNumbers || {};
  state.myNumber = numbers[state.myPlayerIndex];
  state.opponentNumber = numbers[state.opponentPlayerIndex];

  dom.myNumberDisplay.textContent = state.myNumber || '????';

  // Inicializa gameState se ainda não existir; criador começa.
  const creatorIndex = roomData.creator === players['0'] ? '0' : '1';
  if (!roomData.gameState) {
    const initial = {
      currentTurn: creatorIndex,
      startTime: new Date().toISOString(),
      guesses: {},
      winner: null
    };
    await update(state.roomRef, { gameState: initial, currentTurn: creatorIndex });
    state.gameStartTime = initial.startTime;
  } else {
    state.gameStartTime = roomData.gameState.startTime;
  }

  bindForm(state, dom);
  bindActions(state, dom);
  bindTabs(dom);

  state.unsubscribe = onValue(state.roomRef, (snap) => render(state, dom, snap.val()));

  // Render inicial síncrono para evitar flash
  render(state, dom, roomData);
}

function bindForm(state, dom) {
  dom.guessForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.gameFinished) return;
    if (!state.isMyTurn) {
      toast('Aguarde sua vez.', { tone: 'warn' });
      return;
    }
    const guess = dom.guessInput.value.trim();
    if (!validarPalpite(guess)) {
      toast('Palpite inválido — use 4 dígitos.', { tone: 'danger' });
      dom.guessInput.classList.remove('shake');
      // Forçar reflow para reiniciar a animação
      void dom.guessInput.offsetWidth;
      dom.guessInput.classList.add('shake');
      sfx.buzz();
      return;
    }

    const hits = contarAcertos(guess, state.opponentNumber);

    try {
      const snap = await get(state.roomRef);
      const roomData = snap.val();
      const gameState = roomData.gameState || {};
      const guesses = gameState.guesses || {};
      const myGuesses = guesses[state.myPlayerIndex] || {};
      const guessIndex = Object.keys(myGuesses).length;

      const newGuess = {
        number: guess,
        hits,
        timestamp: new Date().toISOString()
      };

      const updatedGuesses = {
        ...guesses,
        [state.myPlayerIndex]: { ...myGuesses, [guessIndex]: newGuess }
      };

      const updatedGameState = { ...gameState, guesses: updatedGuesses };

      if (hits === 4) {
        updatedGameState.winner = state.myPlayerIndex;
        updatedGameState.endTime = new Date().toISOString();
      }

      const nextTurn = state.myPlayerIndex === '0' ? '1' : '0';

      await update(state.roomRef, {
        gameState: updatedGameState,
        currentTurn: updatedGameState.winner ? state.myPlayerIndex : nextTurn
      });

      dom.guessInput.value = '';

      if (hits === 4) {
        sfx.jingleWin();
        if (navigator.vibrate) navigator.vibrate([60, 40, 60, 40, 200]);
        toast('Você venceu!', { tone: 'success' });
      } else {
        sfx.cling(hits);
        if (navigator.vibrate) navigator.vibrate(20);
        toast(`Você acertou ${hits} ${hits === 1 ? 'dígito' : 'dígitos'}.`, { tone: 'success' });
      }
    } catch (err) {
      console.error('Erro ao enviar palpite:', err);
      toast('Erro ao enviar palpite.', { tone: 'danger' });
    }
  });
}

function bindActions(state, dom) {
  dom.newGameBtn.addEventListener('click', () => resetForNewGame(state));
  dom.modalNewGameBtn.addEventListener('click', () => resetForNewGame(state));

  dom.endSessionBtn.addEventListener('click', () => endSession(state));
  dom.modalEndSessionBtn.addEventListener('click', () => endSession(state));

  dom.lobbyBtn.addEventListener('click', async () => {
    if (!state.gameFinished) {
      const ok = window.confirm('Voltar ao lobby concede a vitória ao oponente. Continuar?');
      if (!ok) return;
      try {
        await update(state.roomRef, {
          gameState: { winner: state.opponentPlayerIndex, endTime: new Date().toISOString() }
        });
      } catch (err) {
        console.error('Erro ao conceder vitória:', err);
      }
    }
    window.location.href = 'lobby.html';
  });

  if (dom.sfxToggle) {
    dom.sfxToggle.setAttribute('aria-pressed', String(sfx.isEnabled()));
    dom.sfxToggle.addEventListener('click', () => {
      const enabled = sfx.toggle();
      dom.sfxToggle.setAttribute('aria-pressed', String(enabled));
      if (enabled) sfx.beep();
    });
  }
}

function bindTabs(dom) {
  for (const group of [dom.historyTabs, dom.lastGuessTabs]) {
    if (!group) continue;
    const tabs = group.tabs;
    const panels = group.panels;
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => t.setAttribute('aria-selected', t === tab ? 'true' : 'false'));
        panels.forEach((p) => {
          p.dataset.active = p.dataset.tab === tab.dataset.tab ? 'true' : 'false';
        });
      });
    });
  }
}

async function resetForNewGame(state) {
  try {
    await update(state.roomRef, {
      status: 'waiting',
      gameState: null,
      currentTurn: null,
      playerNumbers: null,
      playerStatus: null
    });
    window.location.href = 'waiting.html';
  } catch (err) {
    console.error('Erro ao iniciar nova partida:', err);
    toast('Erro ao iniciar nova partida.', { tone: 'danger' });
  }
}

async function endSession(state) {
  try {
    if (!state.gameFinished) {
      const snap = await get(state.roomRef);
      const roomData = snap.val();
      const gameState = roomData?.gameState || {};
      gameState.winner = state.opponentPlayerIndex;
      gameState.endTime = new Date().toISOString();
      await update(state.roomRef, { gameState });
    }
  } catch (err) {
    console.error('Erro ao encerrar sessão:', err);
  } finally {
    localStorage.removeItem('currentRoom');
    window.location.href = 'lobby.html';
  }
}

function render(state, dom, roomData) {
  if (!roomData) return;

  const gs = roomData.gameState || {};
  if (gs.winner) {
    handleGameEnd(state, dom, gs);
    return;
  }

  const currentTurn = roomData.currentTurn ?? gs.currentTurn ?? '0';
  state.isMyTurn = currentTurn === state.myPlayerIndex;
  updateTurnBanner(dom, state.isMyTurn);

  if (gs.guesses) {
    renderGuesses(state, dom, gs.guesses);
    notifyOpponentGuess(state, gs.guesses);
  }

  if (state.userType === 'developer') renderAdminPanel(state, dom, gs);
}

function updateTurnBanner(dom, isMyTurn) {
  const banner = dom.turnIndicator;
  banner.classList.remove('status-banner--mine', 'status-banner--opponent', 'status-banner--over');
  if (isMyTurn) {
    banner.textContent = 'Sua vez · faça um palpite';
    banner.classList.add('status-banner--mine');
    dom.guessInput.disabled = false;
    dom.guessSubmit.disabled = false;
  } else {
    banner.textContent = 'Aguardando oponente';
    banner.classList.add('status-banner--opponent');
    dom.guessInput.disabled = true;
    dom.guessSubmit.disabled = true;
  }
}

function renderGuesses(state, dom, guesses) {
  const my = collectGuesses(guesses[state.myPlayerIndex]);
  const opp = collectGuesses(guesses[state.opponentPlayerIndex]);

  fillGuessTable(dom.myHistoryBody, my);
  fillGuessTable(dom.opponentHistoryBody, opp);

  fillLastGuess(dom.myLastGuessDisplay, dom.myLastGuessResult, my);
  fillLastGuess(dom.opponentLastGuessDisplay, dom.opponentLastGuessResult, opp);
}

function collectGuesses(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  return Object.keys(raw)
    .sort((a, b) => Number(a) - Number(b))
    .map((k) => raw[k])
    .filter(Boolean);
}

function fillGuessTable(tbody, guesses) {
  if (!tbody) return;
  tbody.replaceChildren();
  for (const g of guesses) {
    const tr = document.createElement('tr');
    const tdNum = document.createElement('td');
    const tdHits = document.createElement('td');
    tdNum.textContent = g.number;
    tdHits.textContent = String(g.hits);
    tr.append(tdNum, tdHits);
    tbody.appendChild(tr);
  }
}

function fillLastGuess(displayEl, resultEl, guesses) {
  if (!displayEl || !resultEl) return;
  if (guesses.length === 0) {
    displayEl.textContent = '----';
    resultEl.textContent = '—';
    return;
  }
  const last = guesses[guesses.length - 1];
  displayEl.textContent = last.number;
  resultEl.textContent = `${last.hits} ${last.hits === 1 ? 'dígito' : 'dígitos'}`;
}

function notifyOpponentGuess(state, guesses) {
  const oppGuesses = collectGuesses(guesses[state.opponentPlayerIndex]);
  if (oppGuesses.length === 0) return;
  const last = oppGuesses[oppGuesses.length - 1];
  if (!last.timestamp) return;
  if (state.lastNotifiedOpponentTimestamp === last.timestamp) return;
  // Apenas notifica eventos recentes para não disparar no carregamento inicial.
  const ageMs = Date.now() - new Date(last.timestamp).getTime();
  if (ageMs < NOTIF_DEDUPE_MS) {
    toast(`Oponente acertou ${last.hits} ${last.hits === 1 ? 'dígito' : 'dígitos'}.`, { tone: 'warn' });
  }
  state.lastNotifiedOpponentTimestamp = last.timestamp;
}

function renderAdminPanel(state, dom, gameState) {
  if (!dom.adminSection) return;
  dom.adminSection.hidden = false;
  const myGuesses = collectGuesses((gameState.guesses || {})[state.myPlayerIndex]);
  const candidatos = filtrarCandidatos(gerarCandidatos(), myGuesses);
  dom.adminCandidates.textContent = String(candidatos.length);
  dom.adminSuggestion.textContent = calcularSugestao(candidatos, myGuesses) || '—';
}

function handleGameEnd(state, dom, gameState) {
  if (state.gameFinished) return;
  state.gameFinished = true;

  const startTime = state.gameStartTime ? new Date(state.gameStartTime) : new Date();
  const endTime = gameState.endTime ? new Date(gameState.endTime) : new Date();
  const seconds = Math.max(0, Math.floor((endTime - startTime) / 1000));
  const minutes = Math.floor(seconds / 60);

  const winnerIsMe = gameState.winner === state.myPlayerIndex;
  dom.winnerName.textContent = winnerIsMe ? 'Você' : 'Oponente';
  dom.gameDuration.textContent = `${minutes}m ${seconds % 60}s`;
  dom.gameEndModal.dataset.open = 'true';

  dom.turnIndicator.textContent = 'Fim de jogo';
  dom.turnIndicator.classList.remove('status-banner--mine', 'status-banner--opponent');
  dom.turnIndicator.classList.add('status-banner--over');
  dom.guessInput.disabled = true;
  dom.guessSubmit.disabled = true;

  if (winnerIsMe) sfx.jingleWin();
  else sfx.jingleLose();
}
