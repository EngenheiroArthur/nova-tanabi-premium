// Painel estatístico (tela inicial): ciclo, último concurso, atrasos e recordes, e a consulta
// de qualquer combinação ("minha dupla ainda está atrasada?"). Tudo calculado do histórico oficial.
import { B, pc, toMask, toNums } from '../engine/bits.ts';
import type { Resultado } from '../results/types.ts';
import { cicloInverso } from './painel.ts';

const PRIMOS = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23]);
const MOLDURA = new Set([1, 2, 3, 4, 5, 6, 10, 11, 15, 16, 20, 21, 22, 23, 24, 25]);
const ALL = (1 << 25) - 1;

const comb = (n: number, k: number) => { let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r; };

export interface Perfil { pares: number; impares: number; soma: number; primos: number; moldura: number; centro: number }
export const perfil = (ds: number[]): Perfil => {
  const pares = ds.filter((d) => d % 2 === 0).length, moldura = ds.filter((d) => MOLDURA.has(d)).length;
  return { pares, impares: ds.length - pares, soma: ds.reduce((a, b) => a + b, 0), primos: ds.filter((d) => PRIMOS.has(d)).length, moldura, centro: ds.length - moldura };
};

export interface Consulta {
  dezenas: number[];
  concursos: number;
  /** vezes que todas as dezenas saíram juntas */
  vezes: number;
  /** quantas vezes se esperaria só pelo acaso */
  esperado: number;
  ultimos: { janela: number; vezes: number }[];
  /** concursos seguidos sem sair juntas (0 = saiu no último) */
  atraso: number;
  /** maior atraso já visto */
  maiorAtraso: number;
  /** de quantos em quantos concursos costuma sair, em média */
  intervaloMedio: number | null;
  ultimoConcurso: number | null;
}

/** Estatística de uma combinação de 1 a 15 dezenas. */
export function consultar(hist: Uint32Array, dezenas: number[]): Consulta {
  const m = toMask(dezenas), n = hist.length;
  let vezes = 0, ultimo = -1, maior = 0;
  for (let i = 0; i < n; i++) if ((hist[i] & m) === m) { maior = Math.max(maior, i - ultimo - 1); ultimo = i; vezes++; }
  const atraso = n - 1 - ultimo;
  maior = Math.max(maior, atraso);
  const ultimos = [5, 10, 15, 20, 30, 60, 100].map((j) => { let v = 0; for (let i = Math.max(0, n - j); i < n; i++) if ((hist[i] & m) === m) v++; return { janela: j, vezes: v }; });
  const k = dezenas.length;
  return {
    dezenas: toNums(m), concursos: n, vezes, esperado: (n * comb(25 - k, 15 - k)) / comb(25, 15), ultimos, atraso, maiorAtraso: maior,
    intervaloMedio: vezes ? n / vezes : null, ultimoConcurso: ultimo >= 0 ? ultimo + 1 : null,
  };
}

export interface Atrasada { dezenas: number[]; atraso: number; recorde: number; vezes: number }
export interface Geral {
  concurso: number;
  data: string;
  ultimo: { dezenas: number[]; perfil: Perfil; repetidas: number | null; voltaram: number[] };
  /** perfil mais comum no histórico, para comparar com o último */
  comum: { pares: number; soma: [number, number]; primos: number; moldura: number; repetidas: number };
  ciclo: { numero: number; concursos: number; fechouAgora: boolean; faltam: { dezena: number; atraso: number }[]; media: number; ultimos: number[] };
  inverso: { inicio: number; concursos: number; faltam: number[] };
  dezenasAtrasadas: Atrasada[];
  duplasAtrasadas: Atrasada[];
  triosAtrasados: Atrasada[];
  quentes: { dezena: number; vezes: number }[];
  frias: { dezena: number; vezes: number }[];
  seguidas: { dezena: number; seguidas: number }[];
}

/** Atraso atual e recorde de atraso de cada combinação de tamanho k. */
function atrasos(hist: Uint32Array, k: number, top: number): Atrasada[] {
  const n = hist.length, r: Atrasada[] = [];
  const c = Array.from({ length: k }, (_, i) => i + 1);
  while (true) {
    const m = toMask(c);
    let ultimo = -1, maior = 0, vezes = 0;
    for (let i = 0; i < n; i++) if ((hist[i] & m) === m) { maior = Math.max(maior, i - ultimo - 1); ultimo = i; vezes++; }
    const atraso = n - 1 - ultimo;
    r.push({ dezenas: c.slice(), atraso, recorde: Math.max(maior, atraso), vezes });
    let i = k - 1;
    while (i >= 0 && c[i] === 25 - k + i + 1) i--;
    if (i < 0) break;
    c[i]++;
    for (let j = i + 1; j < k; j++) c[j] = c[j - 1] + 1;
  }
  return r.sort((a, b) => b.atraso - a.atraso || b.recorde - a.recorde).slice(0, top);
}

let cache: { n: number; g: Geral } | null = null;

export function geral(resultados: Resultado[], hist: Uint32Array): Geral {
  const n = hist.length;
  if (cache && cache.n === n) return cache.g;
  const ult = resultados[n - 1];
  // ciclos: começa vazio; fecha quando as 25 dezenas aparecem
  let visto = 0, inicio = 0, numero = 1, fechou = false;
  const duracoes: number[] = [];
  for (let i = 0; i < n; i++) {
    if (fechou) { visto = 0; numero++; inicio = i; }
    visto |= hist[i];
    fechou = visto === ALL;
    if (fechou) duracoes.push(i - inicio + 1);
  }
  const atrasoDe = (d: number) => { let a = 0; for (let i = n - 1; i >= 0 && !(hist[i] & B(d)); i--) a++; return a; };
  const faltam = fechou ? [] : toNums(~visto & ALL).map((d) => ({ dezena: d, atraso: atrasoDe(d) }));

  // perfil mais comum
  const moda = (f: (i: number) => number) => { const c = new Map<number, number>(); for (let i = 0; i < n; i++) { const v = f(i); c.set(v, (c.get(v) ?? 0) + 1); } return [...c].sort((a, b) => b[1] - a[1])[0][0]; };
  const perfis = resultados.map((r) => perfil(r.dezenas));
  const somas = perfis.map((p) => p.soma).sort((a, b) => a - b);
  const g: Geral = {
    concurso: ult.concurso, data: ult.data,
    ultimo: {
      dezenas: ult.dezenas, perfil: perfis[n - 1],
      repetidas: n > 1 ? pc(hist[n - 1] & hist[n - 2]) : null,
      // dezenas do último que estavam atrasadas 3+ concursos antes de sair
      voltaram: ult.dezenas.filter((d) => { let a = 0; for (let i = n - 2; i >= 0 && !(hist[i] & B(d)); i--) a++; return a >= 3; }),
    },
    comum: {
      pares: moda((i) => perfis[i].pares), primos: moda((i) => perfis[i].primos), moldura: moda((i) => perfis[i].moldura),
      soma: [somas[Math.floor(n * 0.25)], somas[Math.floor(n * 0.75)]],
      repetidas: moda((i) => (i ? pc(hist[i] & hist[i - 1]) : -1)),
    },
    ciclo: {
      numero, concursos: n - inicio, fechouAgora: fechou, faltam,
      media: duracoes.length ? duracoes.reduce((a, b) => a + b, 0) / duracoes.length : 0,
      ultimos: duracoes.slice(-8),
    },
    inverso: cicloInverso(hist),
    dezenasAtrasadas: atrasos(hist, 1, 5),
    duplasAtrasadas: atrasos(hist, 2, 5),
    triosAtrasados: atrasos(hist, 3, 5),
    quentes: [], frias: [], seguidas: [],
  };
  const rec = Array.from({ length: 25 }, (_, i) => { let v = 0; for (let j = Math.max(0, n - 10); j < n; j++) if (hist[j] & B(i + 1)) v++; return { dezena: i + 1, vezes: v }; });
  g.quentes = rec.slice().sort((a, b) => b.vezes - a.vezes || a.dezena - b.dezena).slice(0, 5);
  g.frias = rec.slice().sort((a, b) => a.vezes - b.vezes || a.dezena - b.dezena).slice(0, 5);
  g.seguidas = Array.from({ length: 25 }, (_, i) => { let s = 0; for (let j = n - 1; j >= 0 && hist[j] & B(i + 1); j--) s++; return { dezena: i + 1, seguidas: s }; })
    .filter((x) => x.seguidas >= 3).sort((a, b) => b.seguidas - a.seguidas || a.dezena - b.dezena).slice(0, 8);
  cache = { n, g };
  return g;
}
