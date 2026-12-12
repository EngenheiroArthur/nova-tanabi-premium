// CICLO: dezenas que ainda não saíram no ciclo atual (o ciclo fecha quando as 25 dezenas já saíram).
// O grupo muda a cada concurso e a faixa é automática pelo tamanho do grupo.
import { Cnk, pc, type Mask } from '../engine/bits.ts';

const TODAS = (1 << 25) - 1;

/**
 * faltam[i] = máscara das dezenas que faltam sair no ciclo, sabendo só os i primeiros sorteios.
 * Logo depois de um ciclo fechar, o grupo volta a ser as 25 dezenas (o filtro fica sem efeito).
 */
export function cicloFaltam(hist: ArrayLike<Mask>): Uint32Array {
  const out = new Uint32Array(hist.length + 1);
  let saiu = 0;
  for (let i = 0; i <= hist.length; i++) {
    out[i] = (TODAS & ~saiu) >>> 0;
    if (i < hist.length) { saiu |= hist[i]; if ((saiu & TODAS) === TODAS) saiu = 0; }
  }
  return out;
}

const cacheFaixa = new Map<string, [number, number]>();
/**
 * Menor faixa [mín, máx] de dezenas do grupo (tamanho m) que um jogo de 15 dezenas
 * tem com probabilidade de pelo menos `cobertura` (hipergeométrica). Empate: a de maior probabilidade.
 */
export function faixaCiclo(m: number, cobertura = 0.95): [number, number] {
  const chave = `${m}:${cobertura}`;
  const c = cacheFaixa.get(chave);
  if (c) return c;
  const total = Cnk(25, 15);
  const p = Array.from({ length: 16 }, (_, k) => (Cnk(m, k) * Cnk(25 - m, 15 - k)) / total);
  let melhor: [number, number] = [0, 15], massa = 0;
  for (let lo = 0; lo <= 15; lo++) {
    let s = 0;
    for (let hi = lo; hi <= 15; hi++) {
      s += p[hi];
      if (s >= cobertura - 1e-12) {
        const w = hi - lo, wm = melhor[1] - melhor[0];
        if (w < wm || (w === wm && s > massa)) { melhor = [lo, hi]; massa = s; }
        break;
      }
    }
  }
  cacheFaixa.set(chave, melhor);
  return melhor;
}

/** O resultado (ou jogo) m passa no CICLO com o grupo `faltam`? */
export function passaCiclo(m: Mask, faltam: Mask, cobertura = 0.95): boolean {
  const [lo, hi] = faixaCiclo(pc(faltam), cobertura);
  const v = pc(m & faltam);
  return v >= lo && v <= hi;
}
