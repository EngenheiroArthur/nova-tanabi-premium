// Combinações que mais saíram juntas: de duplas até grupos de 10 dezenas.
// Conta, em cada sorteio da janela, todos os subconjuntos das 15 dezenas sorteadas.
import { Cnk } from '../engine/bits.ts';

export interface Junta { dezenas: number[]; vezes: number; total: number }
export interface Juntas { janela: number; tamanhos: { k: number; nome: string; top: Junta[]; empatadas: number }[] }

const NOMES: Record<number, string> = { 2: 'Duplas', 3: 'Trios', 4: 'Quadras', 5: 'Quinas', 6: 'Senas', 7: '7 dezenas', 8: '8 dezenas', 9: '9 dezenas', 10: '10 dezenas' };
const TAMANHOS = [2, 3, 4, 5, 6, 7, 8, 9, 10];

// posições (0..14) de todos os subconjuntos de tamanho k das 15 sorteadas
const POS = new Map<number, Int8Array[]>();
function posicoes(k: number): Int8Array[] {
  let p = POS.get(k);
  if (p) return p;
  p = [];
  const c = Array.from({ length: k }, (_, i) => i);
  while (true) {
    p.push(Int8Array.from(c));
    let i = k - 1;
    while (i >= 0 && c[i] === 15 - k + i) i--;
    if (i < 0) break;
    c[i]++;
    for (let j = i + 1; j < k; j++) c[j] = c[j - 1] + 1;
  }
  POS.set(k, p);
  return p;
}

/** dezenas (1..25) de uma máscara, em ordem */
function dezenasDe(m: number): number[] { const r: number[] = []; for (let n = 1; n <= 25; n++) if (m & (1 << (25 - n))) r.push(n); return r; }

/** rank colex de um subconjunto ordenado de 0..24 */
const rank = (ds: number[], idx: Int8Array) => { let r = 0; for (let i = 0; i < idx.length; i++) r += Cnk(ds[idx[i]] - 1, i + 1); return r; };
function desrank(r: number, k: number): number[] {
  const out: number[] = [];
  for (let i = k; i >= 1; i--) { let c = i - 1; while (Cnk(c + 1, i) <= r) c++; out.push(c + 1); r -= Cnk(c, i); }
  return out.reverse();
}

function contar(hist: Uint32Array, de: number, k: number): Int32Array {
  const cont = new Int32Array(Cnk(25, k)), P = posicoes(k);
  for (let i = de; i < hist.length; i++) { const ds = dezenasDe(hist[i]); for (const idx of P) cont[rank(ds, idx)]++; }
  return cont;
}

const cacheTotal = new Map<string, Int32Array>();
/** contagem em todo o histórico (desempate), guardada até chegar concurso novo */
function totalDe(hist: Uint32Array, k: number) {
  const chave = `${hist.length}-${k}`;
  let c = cacheTotal.get(chave);
  if (!c) { for (const x of cacheTotal.keys()) if (x.endsWith(`-${k}`)) cacheTotal.delete(x); c = contar(hist, 0, k); cacheTotal.set(chave, c); }
  return c;
}

const cacheJanela = new Map<string, Juntas>();

export function juntas(hist: Uint32Array, janela: number): Juntas {
  const chave = `${hist.length}-${janela}`;
  const pronto = cacheJanela.get(chave);
  if (pronto) return pronto;
  if (cacheJanela.size > 20) cacheJanela.clear();
  const r = calcular(hist, janela);
  cacheJanela.set(chave, r);
  return r;
}

function calcular(hist: Uint32Array, janela: number): Juntas {
  const de = Math.max(0, hist.length - janela);
  return {
    janela: hist.length - de,
    tamanhos: TAMANHOS.map((k) => {
      const tot = totalDe(hist, k), cont = de === 0 ? tot : contar(hist, de, k);
      // melhores 3: mais vezes na janela; empate: mais vezes no histórico todo; depois menor dezena
      const melhores: number[] = [];
      for (let r = 0; r < cont.length; r++) {
        if (!cont[r]) continue;
        const melhor = (a: number, b: number) => cont[a] - cont[b] || tot[a] - tot[b] || b - a;
        if (melhores.length < 3) { melhores.push(r); melhores.sort((a, b) => melhor(b, a)); }
        else if (melhor(r, melhores[2]) > 0) { melhores[2] = r; melhores.sort((a, b) => melhor(b, a)); }
      }
      const corte = melhores.length ? cont[melhores[melhores.length - 1]] : 0;
      let empatadas = 0; for (let r = 0; r < cont.length; r++) if (cont[r] === corte) empatadas++;
      const naLista = melhores.filter((r) => cont[r] === corte).length;
      return { k, nome: NOMES[k], top: melhores.map((r) => ({ dezenas: desrank(r, k), vezes: cont[r], total: tot[r] })), empatadas: Math.max(0, empatadas - naLista) };
    }),
  };
}
