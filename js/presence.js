/**
 * Presença usando Firebase Realtime Database `onDisconnect`. Quando o
 * cliente fecha aba / perde conexão, o servidor executa as ações
 * registradas (limpar `presence/{idx}`, e quando aplicável remover a sala).
 *
 * Estratégia:
 *   - Cada jogador grava `rooms/{id}/presence/{playerIdx} = serverTimestamp`.
 *   - onDisconnect remove esse caminho.
 *   - Se a sala está em `waiting` e só tem o criador (sem player 1), o
 *     onDisconnect remove a sala inteira para evitar acúmulo de salas
 *     órfãs no lobby.
 *
 * Cleanup proativo (independente do onDisconnect):
 *   - `purgeStaleWaitingRooms()` varre `/rooms` e remove salas em `waiting`
 *     com `created` mais antigo que `STALE_WAIT_MS` (2 horas) ou cuja
 *     presença do criador é antiga. Chamado uma vez ao entrar no lobby.
 */

import {
  ref,
  onDisconnect,
  set,
  remove,
  serverTimestamp,
  get
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js';

const STALE_WAIT_MS = 2 * 60 * 60 * 1000; // 2 horas

/**
 * Liga presença para um jogador na sala. Devolve uma função `dispose()`
 * para soltar manualmente (ex: ao sair voluntariamente).
 *
 * @param {import('firebase/database').Database} database
 * @param {string} roomId
 * @param {'0'|'1'} playerIdx
 * @param {{ removeRoomIfSolo?: boolean }} [options]
 */
export function attachPresence(database, roomId, playerIdx, options = {}) {
  const { removeRoomIfSolo = false } = options;
  const presenceRef = ref(database, `rooms/${roomId}/presence/${playerIdx}`);
  const roomRef = ref(database, `rooms/${roomId}`);

  set(presenceRef, serverTimestamp()).catch((err) =>
    console.warn('[presence] não consegui marcar presença:', err.message)
  );

  onDisconnect(presenceRef).remove().catch((err) =>
    console.warn('[presence] onDisconnect falhou:', err.message)
  );

  if (removeRoomIfSolo) {
    onDisconnect(roomRef).remove().catch((err) =>
      console.warn('[presence] onDisconnect.removeRoom falhou:', err.message)
    );
  }

  let disposed = false;
  return async function dispose() {
    if (disposed) return;
    disposed = true;
    try {
      await onDisconnect(presenceRef).cancel();
      if (removeRoomIfSolo) await onDisconnect(roomRef).cancel();
      await remove(presenceRef);
    } catch (err) {
      console.warn('[presence] dispose falhou:', err.message);
    }
  };
}

/**
 * Cancela apenas o onDisconnect do roomRef (útil quando um segundo
 * jogador entra: o criador não deve mais derrubar a sala se cair).
 */
export async function clearRoomDisconnectGuard(database, roomId) {
  const roomRef = ref(database, `rooms/${roomId}`);
  try {
    await onDisconnect(roomRef).cancel();
  } catch (err) {
    console.warn('[presence] clearRoomDisconnectGuard falhou:', err.message);
  }
}

/**
 * Remove salas em `waiting` mais antigas que `STALE_WAIT_MS`. Best-effort:
 * uma falha em uma sala não interrompe as demais. Chamado pelo lobby ao
 * carregar — qualquer cliente conectado faz a limpeza.
 *
 * @param {import('firebase/database').Database} database
 */
export async function purgeStaleWaitingRooms(database) {
  const roomsRef = ref(database, 'rooms');
  let snapshot;
  try {
    snapshot = await get(roomsRef);
  } catch (err) {
    console.warn('[presence] purge: leitura falhou:', err.message);
    return;
  }

  const rooms = snapshot.val() || {};
  const now = Date.now();
  const tasks = [];

  for (const [id, room] of Object.entries(rooms)) {
    if (!room || room.status !== 'waiting') continue;
    const createdMs = Date.parse(room.created || '');
    if (Number.isNaN(createdMs)) continue;
    const ageMs = now - createdMs;
    const playerCount = Object.keys(room.players || {}).length;
    // Só salas em espera, com 1 jogador, antigas demais.
    if (playerCount === 1 && ageMs > STALE_WAIT_MS) {
      tasks.push(
        remove(ref(database, `rooms/${id}`)).catch((err) =>
          console.warn(`[presence] purge falhou para sala ${id}:`, err.message)
        )
      );
    }
  }

  await Promise.all(tasks);
}
