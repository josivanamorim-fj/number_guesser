import { describe, it, expect, beforeEach } from 'vitest';
import {
  contarAcertos,
  validarPalpite,
  gerarCandidatos,
  filtrarCandidatos,
  calcularSugestao,
  _resetCandidatosCache
} from '../../js/game-logic.js';

describe('contarAcertos', () => {
  it('retorna 4 quando todos os dígitos batem', () => {
    expect(contarAcertos('1234', '1234')).toBe(4);
  });

  it('retorna 0 quando nenhum dígito bate na posição', () => {
    expect(contarAcertos('1234', '5678')).toBe(0);
  });

  it('considera apenas posição (não conta dígito certo na posição errada)', () => {
    // '1' aparece em ambos, mas em posições diferentes
    expect(contarAcertos('1234', '4321')).toBe(0);
  });

  it('conta corretamente combinação parcial', () => {
    expect(contarAcertos('1234', '1299')).toBe(2);
    expect(contarAcertos('0000', '0001')).toBe(3);
  });

  it('retorna 0 para entradas inválidas (length errado, tipos errados)', () => {
    expect(contarAcertos('123', '1234')).toBe(0);
    expect(contarAcertos('1234', '12345')).toBe(0);
    expect(contarAcertos(1234, '1234')).toBe(0);
    expect(contarAcertos(null, '1234')).toBe(0);
  });
});

describe('validarPalpite', () => {
  it.each([
    ['0000', true],
    ['9999', true],
    ['1234', true]
  ])('aceita %s', (input, expected) => {
    expect(validarPalpite(input)).toBe(expected);
  });

  it.each([
    ['', false],
    ['123', false],
    ['12345', false],
    ['12a4', false],
    [' 123', false],
    ['1.23', false]
  ])('rejeita %s', (input, expected) => {
    expect(validarPalpite(input)).toBe(expected);
  });

  it('rejeita não-strings', () => {
    expect(validarPalpite(1234)).toBe(false);
    expect(validarPalpite(null)).toBe(false);
    expect(validarPalpite(undefined)).toBe(false);
  });
});

describe('gerarCandidatos', () => {
  beforeEach(() => _resetCandidatosCache());

  it('gera exatamente 10000 candidatos', () => {
    expect(gerarCandidatos()).toHaveLength(10000);
  });

  it('inclui 0000 e 9999 com padding', () => {
    const c = gerarCandidatos();
    expect(c[0]).toBe('0000');
    expect(c[9999]).toBe('9999');
  });

  it('reaproveita o mesmo array em chamadas seguintes (cache)', () => {
    const a = gerarCandidatos();
    const b = gerarCandidatos();
    expect(a).toBe(b);
  });

  it('cache é congelado (não mutável)', () => {
    const c = gerarCandidatos();
    expect(Object.isFrozen(c)).toBe(true);
  });
});

describe('filtrarCandidatos', () => {
  beforeEach(() => _resetCandidatosCache());

  it('sem palpites, retorna cópia de todos os candidatos', () => {
    const todos = gerarCandidatos();
    const filtrados = filtrarCandidatos(todos, []);
    expect(filtrados).toHaveLength(10000);
    expect(filtrados).not.toBe(todos);
  });

  it('palpite com hits=4 só admite o próprio número', () => {
    const filtrados = filtrarCandidatos(gerarCandidatos(), [
      { number: '1234', hits: 4 }
    ]);
    expect(filtrados).toEqual(['1234']);
  });

  it('palpite com hits=0 elimina todos os candidatos com algum dígito coincidente', () => {
    const filtrados = filtrarCandidatos(gerarCandidatos(), [
      { number: '1234', hits: 0 }
    ]);
    // Nenhum candidato pode ter 1 na posição 0, 2 na 1, 3 na 2, 4 na 3
    expect(filtrados.every((c) => contarAcertos('1234', c) === 0)).toBe(true);
  });

  it('múltiplos palpites são interseccionados', () => {
    const filtrados = filtrarCandidatos(gerarCandidatos(), [
      { number: '1234', hits: 2 },
      { number: '1299', hits: 2 }
    ]);
    expect(filtrados.length).toBeGreaterThan(0);
    for (const c of filtrados) {
      expect(contarAcertos('1234', c)).toBe(2);
      expect(contarAcertos('1299', c)).toBe(2);
    }
  });
});

describe('calcularSugestao', () => {
  it('retorna null com lista vazia', () => {
    expect(calcularSugestao([], [])).toBeNull();
  });

  it('retorna o único candidato quando só sobrou um', () => {
    expect(calcularSugestao(['7777'], [])).toBe('7777');
  });

  it('é determinístico (mesma entrada → mesma saída)', () => {
    const candidatos = ['1234', '5678', '9012'];
    const palpites = [{ number: '0000', hits: 0 }];
    expect(calcularSugestao(candidatos, palpites)).toBe(
      calcularSugestao(candidatos, palpites)
    );
  });

  it('escolhe candidato que minimiza o pior caso de acertos contra palpites passados', () => {
    // Contra palpite '1111', '2222' tem 0 acertos e '1234' tem 1 acerto.
    // Minimax escolhe o que minimiza o pior caso → '2222'.
    const candidatos = ['1234', '2222'];
    const palpites = [{ number: '1111', hits: 0 }];
    expect(calcularSugestao(candidatos, palpites)).toBe('2222');
  });
});
