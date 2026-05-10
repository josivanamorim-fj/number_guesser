import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as sfx from '../../js/sfx.js';

describe('sfx', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('começa desabilitado mesmo após init() sem preferência salva', () => {
    sfx.init();
    expect(sfx.isEnabled()).toBe(false);
  });

  it('toggle alterna e persiste', () => {
    sfx.init();
    expect(sfx.toggle()).toBe(true);
    expect(localStorage.getItem('sfx.enabled')).toBe('true');
    expect(sfx.toggle()).toBe(false);
    expect(localStorage.getItem('sfx.enabled')).toBe('false');
  });

  it('beep no-op quando desabilitado (sem instanciar AudioContext)', () => {
    const ctorSpy = vi.fn();
    globalThis.AudioContext = function () { ctorSpy(); };
    sfx.setEnabled(false);
    sfx.beep();
    expect(ctorSpy).not.toHaveBeenCalled();
  });
});
