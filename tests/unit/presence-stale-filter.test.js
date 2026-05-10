import { describe, it, expect } from 'vitest';

/**
 * Testa apenas a heurística de "qual sala é stale" — replicada inline para
 * não depender do Firebase SDK. A função real em js/presence.js usa o mesmo
 * predicado.
 */
function isStaleWaitingRoom(room, now, staleMs) {
  if (!room || room.status !== 'waiting') return false;
  const createdMs = Date.parse(room.created || '');
  if (Number.isNaN(createdMs)) return false;
  const playerCount = Object.keys(room.players || {}).length;
  return playerCount === 1 && now - createdMs > staleMs;
}

describe('isStaleWaitingRoom', () => {
  const STALE = 2 * 60 * 60 * 1000;
  const NOW = Date.parse('2026-05-10T10:00:00Z');

  it('sala recém-criada não é stale', () => {
    expect(
      isStaleWaitingRoom(
        { status: 'waiting', created: '2026-05-10T09:30:00Z', players: { 0: 'a' } },
        NOW,
        STALE
      )
    ).toBe(false);
  });

  it('sala antiga com 1 jogador é stale', () => {
    expect(
      isStaleWaitingRoom(
        { status: 'waiting', created: '2026-05-10T07:00:00Z', players: { 0: 'a' } },
        NOW,
        STALE
      )
    ).toBe(true);
  });

  it('sala antiga mas com 2 jogadores não é stale', () => {
    expect(
      isStaleWaitingRoom(
        { status: 'waiting', created: '2026-05-10T07:00:00Z', players: { 0: 'a', 1: 'b' } },
        NOW,
        STALE
      )
    ).toBe(false);
  });

  it('sala em playing nunca é stale', () => {
    expect(
      isStaleWaitingRoom(
        { status: 'playing', created: '2026-05-10T05:00:00Z', players: { 0: 'a' } },
        NOW,
        STALE
      )
    ).toBe(false);
  });

  it('sala sem timestamp não é stale', () => {
    expect(
      isStaleWaitingRoom(
        { status: 'waiting', players: { 0: 'a' } },
        NOW,
        STALE
      )
    ).toBe(false);
  });
});
