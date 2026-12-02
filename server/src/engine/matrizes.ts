// Matrizes de fechamento "puras" (só matemática, sem filtros).
// A matriz reduzida de 14 pontos depende só de quantas variáveis (nv) e quantas entram em cada jogo (k):
// é calculada uma vez sobre índices 0..nv-1 e depois trocada pelas dezenas escolhidas.
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { run, reduce14 } from './generate.ts';
import type { Mask } from './bits.ts';

const memoria = new Map<string, Uint32Array>();
/** acima disso, a matriz reduzida demora minutos: só é usada depois de pré-calculada (npm run matrizes) */
export const LIMITE_NA_HORA = 700_000;
const arquivo = (pasta: string, nv: number, k: number) => join(pasta, `reduzida-v2-${nv}-${k}.json`);
export function matrizPronta(nv: number, k: number, pasta?: string): boolean {
  if (memoria.has(`${nv}-${k}`)) return true;
  return !!pasta && existsSync(arquivo(pasta, nv, k));
}

/** Jogos da matriz reduzida (garantia 14 se as 15 sorteadas estiverem entre as dezenas), como subconjuntos de índices. */
export function matrizReduzidaIdx(nv: number, k: number, pasta?: string): Uint32Array {
  const chave = `${nv}-${k}`;
  const m = memoria.get(chave);
  if (m) return m;
  const arq = pasta ? arquivo(pasta, nv, k) : '';
  if (arq) {
    try { const r = Uint32Array.from(JSON.parse(readFileSync(arq, 'utf8'))); memoria.set(chave, r); return r; } catch { /* ainda não calculada */ }
  }
  const id = Array.from({ length: nv }, (_, i) => (1 << i) >>> 0);
  // o gerador tira o "k" das fixas: usa 15 - k fixas falsas em bits acima das variáveis e depois remove
  let falsas = 0;
  for (let i = 0; i < 15 - k; i++) falsas |= 1 << (nv + i);
  const todos = run({ grp: [], ac: [], hist: new Uint32Array(0) }, 0, 0, 1, falsas >>> 0, id);
  const A = new Uint32Array(todos.length / 2);
  for (let i = 0; i < A.length; i++) A[i] = (todos[i * 2] & ~falsas) >>> 0;
  const R = reduce14(A, id);
  const out = Uint32Array.from(R, (i) => A[i]);
  memoria.set(chave, out);
  if (arq) {
    try { mkdirSync(pasta!, { recursive: true }); writeFileSync(arq + '.tmp', JSON.stringify([...out])); renameSync(arq + '.tmp', arq); } catch { /* sem disco: fica só na memória */ }
  }
  return out;
}

/** Troca os índices pelas dezenas reais (fixas + variáveis escolhidas). */
export function aplicarDezenas(idx: Uint32Array, fx: Mask, vb: readonly Mask[]): Uint32Array {
  const out = new Uint32Array(idx.length);
  for (let j = 0; j < idx.length; j++) {
    let m = fx, t = idx[j];
    while (t) { const b = t & -t; m |= vb[31 - Math.clz32(b)]; t ^= b; }
    out[j] = m >>> 0;
  }
  return out;
}
