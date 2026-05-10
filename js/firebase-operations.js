import { ref, set, onValue, remove, update, get } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js';
import { database } from './firebase-config.js';
import { getCurrentUser } from './auth.js';

/**
 * Cria uma sala vazia com o usuário atual como criador (player '0').
 * @param {string} [roomId] Se omitido, gera um ID baseado em timestamp.
 * @param {{ name: string }} roomData
 * @returns {Promise<string>} ID da sala criada.
 */
export const createRoom = async (roomId, roomData) => {
  const user = await getCurrentUser();

  const newRoom = {
    id: roomId || Date.now().toString(),
    name: roomData.name,
    creator: user.uid,
    players: { 0: user.uid },
    created: new Date().toISOString(),
    status: 'waiting'
  };

  await set(ref(database, `rooms/${newRoom.id}`), newRoom);
  return newRoom.id;
};

/**
 * Entra numa sala existente como player '1'. Falha se a sala já está cheia.
 * @param {string} roomId
 */
export const joinRoom = async (roomId) => {
  const user = await getCurrentUser();
  const roomRef = ref(database, `rooms/${roomId}`);

  // get() é one-shot — não dispara múltiplas vezes como onValue.
  const snapshot = await get(roomRef);
  const room = snapshot.val();
  if (!room) throw new Error('Sala não encontrada');
  if (room.players?.['1']) throw new Error('Sala já está cheia');

  await update(roomRef, {
    'players/1': user.uid,
    status: 'waiting'
  });
  return true;
};

export const deleteRoom = async (roomId) => {
  await getCurrentUser();
  await remove(ref(database, `rooms/${roomId}`));
  return true;
};

export const observeRoom = (roomId, callback) => {
  return onValue(ref(database, `rooms/${roomId}`), (snapshot) => callback(snapshot.val()));
};

export const observeAvailableRooms = (callback) => {
  return onValue(ref(database, 'rooms'), (snapshot) => {
    const rooms = snapshot.val() || {};
    const available = Object.entries(rooms)
      .filter(([, room]) => {
        if (!room || !room.players) return false;
        const playerCount = Object.keys(room.players).length;
        return playerCount === 1 && room.players['0'] && room.status === 'waiting';
      })
      .map(([id, room]) => ({
        id,
        name: room.name,
        creator: room.creator,
        created: room.created,
        status: room.status
      }));
    callback(available);
  });
};

/**
 * Define o número secreto do jogador atual na sala. Marca-o como ready
 * e dispara checagem para iniciar o jogo se ambos estiverem prontos.
 * @param {string} roomId
 * @param {string} playerNumber Número de 4 dígitos.
 */
export const setPlayerNumber = async (roomId, playerNumber) => {
  const user = await getCurrentUser();
  const roomRef = ref(database, `rooms/${roomId}`);

  const snapshot = await get(roomRef);
  const room = snapshot.val();
  if (!room) throw new Error('Sala não encontrada');

  const playerEntry = Object.entries(room.players || {}).find(([, uid]) => uid === user.uid);
  if (!playerEntry) throw new Error('Jogador não pertence à sala');
  const [playerIndex] = playerEntry;

  if (room.playerNumbers?.[playerIndex]) {
    throw new Error('Número já definido');
  }

  await update(roomRef, {
    [`playerNumbers/${playerIndex}`]: playerNumber,
    [`playerStatus/${playerIndex}`]: 'ready'
  });

  await checkGameStart(roomId);
  return true;
};

/**
 * Promove a sala de 'waiting' para 'playing' quando ambos os jogadores
 * estão prontos e definiram seus números. Idempotente.
 * @param {string} roomId
 */
export const checkGameStart = async (roomId) => {
  const roomRef = ref(database, `rooms/${roomId}`);
  const snapshot = await get(roomRef);
  const room = snapshot.val();
  if (!room) return false;

  const playerCount = Object.keys(room.players || {}).length;
  if (playerCount < 2) return false;

  const allReady = Object.values(room.playerStatus || {}).every((status) => status === 'ready');
  const numbers = room.playerNumbers || {};
  const allNumbersSet = Object.keys(room.players).every((idx) => numbers[idx]);

  if (allReady && allNumbersSet && room.status !== 'playing') {
    await update(roomRef, {
      status: 'playing',
      gameStarted: new Date().toISOString()
    });
    return true;
  }
  return false;
};
