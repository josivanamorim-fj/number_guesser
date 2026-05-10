import { describe, it, expect, beforeEach, vi } from 'vitest';
import { registerKonami, gameOverAscii } from '../../js/easter-eggs.js';

function press(key) {
  document.dispatchEvent(new KeyboardEvent('keydown', { key }));
}

describe('Konami code', () => {
  beforeEach(() => {
    document.body.className = '';
    localStorage.clear();
  });

  it('a sequência exata ativa crt--intense no body', () => {
    registerKonami();
    ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
      .forEach(press);
    expect(document.body.classList.contains('crt--intense')).toBe(true);
    expect(localStorage.getItem('crt.intense')).toBe('true');
  });

  it('sequência incorreta não ativa', () => {
    registerKonami();
    ['ArrowUp', 'ArrowDown', 'b', 'a'].forEach(press);
    expect(document.body.classList.contains('crt--intense')).toBe(false);
  });

  it('chama callbacks de ativação/desativação', () => {
    const onActivate = vi.fn();
    const onDeactivate = vi.fn();
    registerKonami({ onActivate, onDeactivate });
    const seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    seq.forEach(press);
    expect(onActivate).toHaveBeenCalledTimes(1);
    seq.forEach(press);
    expect(onDeactivate).toHaveBeenCalledTimes(1);
  });

  it('gameOverAscii devolve string multiline não-vazia', () => {
    const ascii = gameOverAscii();
    expect(typeof ascii).toBe('string');
    expect(ascii.split('\n').length).toBeGreaterThan(3);
  });
});
