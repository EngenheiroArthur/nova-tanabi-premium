// Representação de um jogo: máscara de 25 bits, dezena n no bit (25 - n).
export type Mask = number;

export const TOTAL = 3268760; // C(25,15)

export const B = (n: number): Mask => 1 << (25 - n);

/** Quantidade de bits ligados (quantas dezenas). */
export function pc(x: number): number {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export const toMask = (nums: readonly number[]): Mask => nums.reduce((m, n) => m | B(n), 0);

export function toNums(m: Mask): number[] {
  const r: number[] = [];
  for (let n = 1; n <= 25; n++) if (m & B(n)) r.push(n);
  return r;
}

export interface Stats {
  /** soma das dezenas */
  s: number;
  /** maior sequência seguida */
  best: number;
  /** pares de dezenas seguidas (como o COLOGA conta SEQUÊNCIA) */
  pairs: number;
  /** maior dezena menos menor dezena */
  amp: number;
}

export function stats(m: Mask): Stats {
  let s = 0, run = 0, best = 0, lo = 0, hi = 0, pairs = 0;
  for (let n = 1; n <= 25; n++) {
    if (m & B(n)) {
      s += n; run++;
      if (run > 1) pairs++;
      if (run > best) best = run;
      if (!lo) lo = n;
      hi = n;
    } else run = 0;
  }
  return { s, best, pairs, amp: hi - lo };
}

const CT: number[][] = [];
for (let n = 0; n <= 25; n++) {
  CT[n] = [];
  for (let k = 0; k <= 25; k++) CT[n][k] = k === 0 ? 1 : n === 0 ? 0 : CT[n - 1][k - 1] + CT[n - 1][k];
}
export const Cnk = (n: number, k: number): number => (k < 0 || k > n ? 0 : CT[n][k]);

/** CSN: posição lexicográfica do jogo (1 = 01..15, 3.268.760 = 11..25). */
export function csnOf(m: Mask): number {
  let r = 0, prev = 0, i = 0;
  for (let n = 1; n <= 25; n++)
    if (m & B(n)) {
      for (let v = prev + 1; v < n; v++) r += Cnk(25 - v, 14 - i);
      prev = n; i++;
    }
  return r + 1;
}
