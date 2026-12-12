// Leitura e escrita do formato de filtros .clg e compilação para o gerador.
import { toMask, pc, stats, csnOf, type Mask } from '../engine/bits.ts';
import { cicloFaltam, faixaCiclo } from './ciclo.ts';
import type { Compiled } from '../engine/generate.ts';

export type Kind = 'grp' | 'ult' | 'ciclo' | 'ac' | 'csn' | 'amp' | 'soma' | 'seq' | 'other';

export interface Filter {
  name: string;
  kind: Kind;
  min: number;
  max: number;
  /** dezenas do grupo (grp), do último concurso (ult) ou que faltam sair no ciclo (ciclo) */
  nums?: number[];
  /** k de ACERTOS k */
  k?: number;
  /** partes originais da linha, para regravar o .clg sem perder campos */
  parts: string[];
  iMin: number;
  iMax: number;
}

export function parseClg(txt: string): Filter[] {
  const out: Filter[] = [];
  for (const raw of txt.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const parts = raw.split('|'), t = parts.map((x) => x.trim()), name = t[0];
    const f: Filter = { name, kind: 'other', min: 0, max: 0, parts, iMin: 1, iMax: 2 };
    if (t[3] === '01' && t[4]) {
      f.kind = /^[ÚU]LTIMO CONCURSO/i.test(name) ? 'ult' : 'grp';
      f.nums = t[4].split(/\s+/).map(Number).filter((n) => n >= 1 && n <= 25);
    } else if (t[3] === '20') { f.kind = 'ac'; f.k = +t[4]; }
    else if (t[3] === '21') f.kind = 'ciclo';
    else if (t[3] === '19') f.kind = 'csn';
    else if (t[3] === '17') f.kind = 'amp';
    else if (/^SOMA/i.test(name)) { f.kind = 'soma'; f.iMin = 4; f.iMax = 6; }
    else if (/^SEQ/i.test(name)) { f.kind = 'seq'; f.iMin = 4; f.iMax = 6; }
    if (f.kind !== 'other') { f.min = +t[f.iMin]; f.max = +t[f.iMax]; }
    out.push(f);
  }
  return out;
}

const p2 = (n: number) => String(n).padStart(2, '0');

function setPart(f: Filter, i: number, v: number) {
  const o = f.parts[i]; const m = o.match(/\d+/); const w = m ? m[0].length : 2;
  const s = String(v).padStart(Math.min(w, 2), '0');
  f.parts[i] = m ? o.replace(/\d+/, s) : ' ' + s + ' ';
}

export function toClg(filters: Filter[]): string {
  return filters.map((f) => {
    if (f.kind === 'other') return f.parts.join('|');
    setPart(f, f.iMin, f.min); setPart(f, f.iMax, f.max);
    if ((f.kind === 'grp' || f.kind === 'ult') && f.nums) f.parts[4] = '  ' + f.nums.map(p2).join(' ');
    return f.parts.join('|');
  }).join('\r\n') + '\r\n';
}

/** Faixas de ACERTOS medidas num concurso-base, escaladas para o alvo. rows = [k, mín, máx]. */
export interface AcertosBase { ref: number; rows: Array<[number, number, number]> }

/**
 * Ajusta os filtros automáticos para o concurso alvo:
 * ÚLTIMO CONCURSO recebe as dezenas do concurso de referência, CICLO recebe as dezenas que faltam sair
 * no ciclo (com a faixa pelo tamanho do grupo) e ACERTOS são escalados.
 * hist = máscaras até o concurso de referência (inclusive).
 */
export function autoUpdate(filters: Filter[], hist: Uint32Array, base: AcertosBase): void {
  const last = toNumsOf(hist[hist.length - 1]);
  const alvo = hist.length + 1;
  for (const f of filters) {
    if (f.kind === 'ult') f.nums = last;
    if (f.kind === 'ciclo') {
      // grupo e faixa automáticos: dezenas que faltam sair no ciclo, faixa que cobre 95% pelo tamanho do grupo
      const faltam = cicloFaltam(hist)[hist.length];
      f.nums = toNumsOf(faltam);
      [f.min, f.max] = faixaCiclo(f.nums.length);
    }
    if (f.kind === 'ac') {
      const b = base.rows.find((x) => x[0] === f.k);
      if (b) { f.min = Math.round((b[1] / base.ref) * alvo); f.max = Math.round((b[2] / base.ref) * alvo); }
    }
  }
}

function toNumsOf(m: Mask): number[] { const r: number[] = []; for (let n = 1; n <= 25; n++) if (m & (1 << (25 - n))) r.push(n); return r; }

/** Valor do filtro para um jogo m (prev = sorteio anterior, para ÚLTIMO CONCURSO). */
export function valueOf(f: Filter, m: Mask, prev: Mask | null, seqPairs = true): number | null {
  switch (f.kind) {
    case 'grp': case 'ciclo': return pc(m & toMask(f.nums ?? []));
    case 'ult': return prev == null ? null : pc(m & prev);
    case 'soma': return stats(m).s;
    case 'seq': return seqPairs ? stats(m).pairs : stats(m).best;
    case 'amp': return stats(m).amp;
    case 'csn': return csnOf(m);
    default: return null;
  }
}

export interface CompileOptions { off?: readonly string[]; seqPairs?: boolean }

export function compile(filters: Filter[], hist: Uint32Array, opt: CompileOptions = {}): Compiled {
  const off = new Set(opt.off ?? []);
  const C: Compiled = { grp: [], ac: [], hist, seqP: opt.seqPairs ?? true };
  for (const f of filters) {
    if (f.kind === 'other' || off.has(f.name)) continue;
    if (f.kind === 'grp' || f.kind === 'ciclo') C.grp.push([toMask(f.nums ?? []), f.min, f.max]);
    else if (f.kind === 'ult') C.grp.push([hist[hist.length - 1], f.min, f.max]);
    else if (f.kind === 'ac') C.ac.push([f.k ?? 0, f.min, f.max]);
    else C[f.kind] = [f.min, f.max];
  }
  // filtros mais restritivos primeiro: descartam mais cedo
  C.grp.sort((a, b) => (b[1] + 25 - b[2]) - (a[1] + 25 - a[2]));
  return C;
}
