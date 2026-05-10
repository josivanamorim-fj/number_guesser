/**
 * Lógica pura do jogo dos 4 dígitos. Sem DOM, sem Firebase.
 * Tudo aqui é determinístico e testável de forma isolada.
 *
 * Mecânica: Mastermind simplificado — conta apenas dígitos iguais
 * na mesma posição (não há "cor errada / posição errada").
 */

export const NUM_LENGTH = 4;
export const PALPITE_REGEX = /^\d{4}$/;

/**
 * Conta quantos dígitos do palpite estão na posição correta em relação ao alvo.
 * @param {string} palpite Quatro dígitos.
 * @param {string} alvo    Quatro dígitos.
 * @returns {number} 0..NUM_LENGTH
 */
export function contarAcertos(palpite, alvo) {
  if (typeof palpite !== 'string' || typeof alvo !== 'string') return 0;
  if (palpite.length !== NUM_LENGTH || alvo.length !== NUM_LENGTH) return 0;
  let acertos = 0;
  for (let i = 0; i < NUM_LENGTH; i++) {
    if (palpite[i] === alvo[i]) acertos++;
  }
  return acertos;
}

/**
 * Valida se a string é um palpite legal: exatamente 4 dígitos.
 * @param {string} palpite
 * @returns {boolean}
 */
export function validarPalpite(palpite) {
  return typeof palpite === 'string' && PALPITE_REGEX.test(palpite);
}

let _candidatosCache = null;

/**
 * Gera os 10000 candidatos possíveis ('0000' a '9999'), com cache de módulo —
 * a primeira chamada gera; chamadas subsequentes devolvem a mesma referência.
 * @returns {readonly string[]}
 */
export function gerarCandidatos() {
  if (_candidatosCache) return _candidatosCache;
  const candidatos = new Array(10000);
  for (let i = 0; i < 10000; i++) {
    candidatos[i] = i.toString().padStart(NUM_LENGTH, '0');
  }
  _candidatosCache = Object.freeze(candidatos);
  return _candidatosCache;
}

/**
 * Filtra a lista de candidatos mantendo apenas aqueles consistentes com
 * todos os palpites já feitos (cada palpite tem `number` e `hits` esperados).
 * @param {readonly string[]} candidatos
 * @param {Array<{number: string, hits: number}>} palpites
 * @returns {string[]}
 */
export function filtrarCandidatos(candidatos, palpites) {
  if (!Array.isArray(palpites) || palpites.length === 0) return [...candidatos];
  return candidatos.filter((candidato) =>
    palpites.every((palpite) => contarAcertos(palpite.number, candidato) === palpite.hits)
  );
}

/**
 * Sugestão minimax: dentre os candidatos restantes, escolhe o que minimiza
 * o pior caso de "máximo de acertos com qualquer palpite anterior". Empata
 * pelo primeiro encontrado.
 * @param {string[]} candidatos
 * @param {Array<{number: string, hits: number}>} palpites
 * @returns {string|null}
 */
export function calcularSugestao(candidatos, palpites) {
  if (!Array.isArray(candidatos) || candidatos.length === 0) return null;
  if (!Array.isArray(palpites) || palpites.length === 0) return candidatos[0];

  let melhor = null;
  let menorMaxAcertos = Infinity;

  for (const candidato of candidatos) {
    let maxAcertos = 0;
    for (const palpite of palpites) {
      const acertos = contarAcertos(palpite.number, candidato);
      if (acertos > maxAcertos) maxAcertos = acertos;
    }
    if (maxAcertos < menorMaxAcertos) {
      menorMaxAcertos = maxAcertos;
      melhor = candidato;
    }
  }

  return melhor;
}

/**
 * Reseta o cache de candidatos (uso interno em testes).
 */
export function _resetCandidatosCache() {
  _candidatosCache = null;
}
