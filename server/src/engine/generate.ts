import { pc, stats, csnOf, Cnk, type Mask } from './bits.ts';

/** Filtros já compilados para o gerador. */
export interface Compiled {
  /** grupos: [máscara do grupo, mínimo, máximo] de dezenas do jogo dentro do grupo */
  grp: Array<[Mask, number, number]>;
  soma?: [number, number];
  seq?: [number, number];
  /** true: SEQUÊNCIA conta pares seguidos (COLOGA); false: maior sequência */
  seqP?: boolean;
  amp?: [number, number];
  csn?: [number, number];
  /** ACERTOS: [k, mín, máx] de sorteios do histórico com k acertos */
  ac: Array<[number, number, number]>;
  /** histórico (máscaras) até o concurso de referência */
  hist: Uint32Array;
}

export type Progress = (fraction: number, found: number) => void;

/**
 * Percorre todas as combinações de (15 - fixas) variáveis e devolve, em pares,
 * [máscara, csn, máscara, csn, ...] dos jogos aprovados.
 * tol = quantos filtros podem falhar. w/W dividem o trabalho entre W processos (este é o w).
 */
export function run(F: Compiled, tol: number, w: number, W: number, fx: Mask, vb: readonly Mask[], onProg?: Progress): number[] {
  const out: number[] = [];
  const nv = vb.length, k = 15 - pc(fx);
  if (k < 0 || k > nv) return out;
  const g = F.grp, ng = g.length, H = F.hist, nh = H.length, ac = F.ac, tot = Cnk(nv, k);
  const acMax = new Int32Array(16).fill(1e9), acMin = new Int32Array(16);
  for (const [a, b, c] of ac) { acMin[a] = b; acMax[a] = c; }
  const useAc = ac.length > 0, cnt = new Int32Array(16);
  let s = k ? (1 << k) - 1 : 0, idx = 0;
  const lim = k ? 1 << nv : 1;
  while (s < lim && idx < tot) {
    if (idx % W === w) {
      let m = fx, t = s;
      while (t) { const b = t & -t; m |= vb[31 - Math.clz32(b)]; t ^= b; }
      let fail = 0;
      for (let i = 0; i < ng; i++) {
        const c = pc(m & g[i][0]);
        if (c < g[i][1] || c > g[i][2]) { if (++fail > tol) break; }
      }
      let csn = 0;
      if (fail <= tol) {
        if (F.csn) { csn = csnOf(m); if (csn < F.csn[0] || csn > F.csn[1]) fail++; }
        if (fail <= tol && (F.soma || F.seq || F.amp)) {
          const st = stats(m);
          if (F.soma && (st.s < F.soma[0] || st.s > F.soma[1])) fail++;
          if (F.seq) { const q = F.seqP ? st.pairs : st.best; if (q < F.seq[0] || q > F.seq[1]) fail++; }
          if (F.amp && (st.amp < F.amp[0] || st.amp > F.amp[1])) fail++;
        }
        if (fail <= tol && useAc) {
          cnt.fill(0); let bad = false;
          for (let j = 0; j < nh; j++) { const h = pc(m & H[j]); if (++cnt[h] > acMax[h]) { bad = true; break; } }
          if (!bad) for (const [a] of ac) if (cnt[a] < acMin[a]) { bad = true; break; }
          if (bad) fail++;
        }
        if (fail <= tol) out.push(m, csn || csnOf(m));
      }
    }
    if (!k) break;
    const t = s & -s, r = s + t;
    s = r | (((s ^ r) >>> 2) / t);
    idx++;
    if (onProg && (idx & 0x3ffff) < W) onProg(idx / tot, out.length / 2);
  }
  return out;
}

/**
 * Fechamento 14 pontos: escolhe, entre os jogos A, um subconjunto em que todo jogo de A
 * tem ao menos um escolhido com 14+ dezenas em comum (troca de 1 variável). Guloso com baldes.
 * Devolve os índices escolhidos em A.
 */
export function reduce14(A: Uint32Array, vb: readonly Mask[], onProg?: (fraction: number) => void): Int32Array {
  const N = A.length;
  if (!N) return new Int32Array(0);
  let size = 1; while (size < N * 2) size <<= 1;
  const K = new Uint32Array(size), V = new Int32Array(size), mk = size - 1;
  const h = (m: number) => (Math.imul(m, 0x9e3779b1) >>> 0) & mk;
  for (let i = 0; i < N; i++) { let p = h(A[i]); while (K[p]) p = (p + 1) & mk; K[p] = A[i]; V[p] = i; }
  const get = (m: number) => { let p = h(m); while (K[p]) { if (K[p] === m) return V[p]; p = (p + 1) & mk; } return -1; };
  const nv = vb.length, ins = new Uint32Array(nv), outs = new Uint32Array(nv), cov = new Uint8Array(N);
  const nb = (i: number, cb: (j: number) => void) => {
    const m = A[i]; cb(i);
    let a = 0, o = 0;
    for (let t = 0; t < nv; t++) { const b = vb[t]; if (m & b) ins[a++] = b; else outs[o++] = b; }
    for (let x = 0; x < a; x++) for (let y = 0; y < o; y++) { const j = get((m ^ ins[x] ^ outs[y]) >>> 0); if (j >= 0) cb(j); }
  };
  let sc = 0;
  const cnt = (j: number) => { if (!cov[j]) sc++; };
  const score = (i: number) => { sc = 0; nb(i, cnt); return sc; };
  const bk: number[][] = []; let top = 0;
  for (let i = N - 1; i >= 0; i--) { const s = score(i); (bk[s] ||= []).push(i); if (s > top) top = s; }
  const out: number[] = []; let covered = 0;
  const mark = (j: number) => { if (!cov[j]) { cov[j] = 1; covered++; } };
  for (let b = top; b > 0 && covered < N; b--) {
    const q = bk[b]; if (!q) continue;
    while (q.length && covered < N) {
      const i = q.pop()!; const s = score(i); if (!s) continue;
      if (s === b) { out.push(i); nb(i, mark); if (onProg && (out.length & 255) === 0) onProg(covered / N); }
      else (bk[s] ||= []).push(i);
    }
  }
  return Int32Array.from(out);
}

/** Estilo COLOGA: fecha a matriz inteira (garantia 14 se os 15 estiverem na matriz) e depois filtra o fechamento. */
export function coloStyle(F: Compiled, tol: number, fx: Mask, vb: readonly Mask[], onProg?: (fraction: number) => void) {
  const all = run({ grp: [], ac: [], hist: new Uint32Array(0) }, 0, 0, 1, fx, vb);
  const M = new Uint32Array(all.length / 2);
  for (let i = 0; i < M.length; i++) M[i] = all[i * 2];
  const R = reduce14(M, vb, (p) => onProg?.(p * 0.9));
  const cover = new Uint32Array(R.length);
  for (let i = 0; i < R.length; i++) cover[i] = M[R[i]];
  const out: number[] = [];
  for (const m of cover) { const o = run(F, tol, 0, 1, m, []); if (o.length) out.push(o[0], o[1]); }
  return { out: Uint32Array.from(out), cover: cover.length, matrix: M.length };
}
