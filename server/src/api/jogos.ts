// Pedido de geração de jogos vindo do app. Só recebe ids públicos dos filtros.
import { B, toMask, toNums, Cnk } from '../engine/bits.ts';
import { run, reduce14 } from '../engine/generate.ts';
import { matrizReduzidaIdx, aplicarDezenas } from '../engine/matrizes.ts';
import { pc } from '../engine/bits.ts';
import { compile, type Filter } from '../filters/clg.ts';

export interface PedidoJogos {
  fixas: number[];
  fora?: number[];
  /** quantos filtros podem falhar (0 a 3) */
  tolerancia?: number;
  /** '15': matriz completa; 'colo': matriz reduzida 14 pontos (fechada antes dos filtros); '14': filtra e depois reduz (antigo) */
  matriz?: '15' | '14' | 'colo';
  /** ids públicos dos filtros que o assinante desligou */
  desligados?: string[];
  /** Premium: sorteia só esta quantidade entre todos os aprovados (sem: fechamento completo) */
  quantidade?: number;
  /** false: devolve só a matriz pura, sem os filtros da programação (padrão: true) */
  usarFiltros?: boolean;
}

export interface Plano { premium: boolean }

export const LIMITE_GRATIS = 15;
export const LIMITE_RESPOSTA = 20000;
/** maior espaço de combinações aceito numa geração (fixas + variáveis) */
export const MAX_COMBINACOES = 3268760;

export class ErroPedido extends Error {}

function lista(v: unknown, nome: string): number[] {
  if (v == null) return [];
  if (!Array.isArray(v) || v.some((n) => !Number.isInteger(n) || n < 1 || n > 25)) throw new ErroPedido(`${nome}: use dezenas de 1 a 25`);
  return [...new Set(v as number[])].sort((a, b) => a - b);
}

export interface Preparado {
  fx: number; vb: number[]; tol: number; matriz: '15' | '14' | 'colo'; off: string[]; totalCombinacoes: number; quantidade?: number; usarFiltros: boolean;
}

/** Valida o pedido e aplica as regras do plano. */
export function preparar(p: PedidoJogos, plano: Plano, filtros: Filter[], gratis: Set<string>, porId: Map<string, string>): Preparado {
  const fixas = lista(p.fixas, 'fixas'), fora = lista(p.fora, 'fora');
  if (fixas.some((n) => fora.includes(n))) throw new ErroPedido('uma dezena não pode ser fixa e fora ao mesmo tempo');
  if (fixas.length > 15) throw new ErroPedido('no máximo 15 fixas');
  const variaveis = Array.from({ length: 25 }, (_, i) => i + 1).filter((n) => !fixas.includes(n) && !fora.includes(n));
  const k = 15 - fixas.length;
  if (variaveis.length < k) throw new ErroPedido('dezenas insuficientes: tire algumas da lista "fora"');
  const tol = p.tolerancia ?? 0;
  if (!Number.isInteger(tol) || tol < 0 || tol > 3) throw new ErroPedido('tolerância de 0 a 3');
  const matriz = p.matriz ?? '15';
  if (!['15', '14', 'colo'].includes(matriz)) throw new ErroPedido('matriz inválida');
  if (!plano.premium && matriz !== '15') throw new ErroPedido('matrizes de fechamento são do plano Premium');
  const totalCombinacoes = Cnk(variaveis.length, k);
  if (totalCombinacoes > MAX_COMBINACOES) throw new ErroPedido('combinações demais');
  const off = new Set<string>();
  for (const id of p.desligados ?? []) {
    const nome = porId.get(id);
    if (!nome) throw new ErroPedido(`filtro desconhecido: ${id}`);
    off.add(nome);
  }
  if (!plano.premium) for (const f of filtros) if (!gratis.has(f.name)) off.add(f.name);
  const q = p.quantidade;
  if (q != null && (!Number.isInteger(q) || q < 1 || q > LIMITE_RESPOSTA)) throw new ErroPedido(`quantidade de 1 a ${LIMITE_RESPOSTA}`);
  if (q != null && !plano.premium) throw new ErroPedido('escolher a quantidade é do plano Premium');
  return { fx: toMask(fixas), vb: variaveis.map(B), tol, matriz, off: [...off], totalCombinacoes, quantidade: q ?? undefined, usarFiltros: p.usarFiltros !== false };
}

/** Quanto cada filtro reprova do fechamento (nome real: o servidor troca pelo codinome antes de responder). */
export interface CorteFiltro { nome: string; kind: string; reprovados: number; base: number }
export interface RespostaJogos { /** jogos da matriz pura, antes dos filtros */ matrizPura: number; filtrado: boolean;
  /** por filtro: em quantos jogos da base ele reprova (base = fechamento inteiro ou amostra) */ cortes?: CorteFiltro[]; cortesAmostra?: boolean; total: number; jogos: number[][]; truncado: boolean; matriz: string; premium: boolean; sorteados: boolean }

/** Embaralhamento simples (Fisher-Yates) para a amostra do plano grátis. */
function amostra<T>(a: T[], n: number, aleatorio: () => number): T[] {
  const c = a.slice();
  for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(aleatorio() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
  return c.slice(0, n);
}

const SEM_FILTROS = { grp: [], ac: [], hist: new Uint32Array(0) };
/** acima disso o relatório por filtro usa uma amostra do fechamento */
export const AMOSTRA_CORTES = 5000;

function amostraFechamento(pr: Preparado, pura: Uint32Array | null, aleatorio: () => number): { base: Uint32Array; amostra: boolean } {
  const total = pura ? pura.length : pr.totalCombinacoes;
  if (total <= AMOSTRA_CORTES) {
    if (pura) return { base: pura, amostra: false };
    const o = run(SEM_FILTROS, 0, 0, 1, pr.fx, pr.vb);
    return { base: Uint32Array.from(o.filter((_, i) => i % 2 === 0)), amostra: false };
  }
  const base = new Uint32Array(AMOSTRA_CORTES), k = 15 - pc(pr.fx), idx = pr.vb.map((_, i) => i);
  for (let j = 0; j < AMOSTRA_CORTES; j++) {
    if (pura) { base[j] = pura[Math.floor(aleatorio() * pura.length)]; continue; }
    for (let i = 0; i < k; i++) { const r = i + Math.floor(aleatorio() * (idx.length - i)); [idx[i], idx[r]] = [idx[r], idx[i]]; }
    let m = pr.fx; for (let i = 0; i < k; i++) m |= pr.vb[idx[i]];
    base[j] = m >>> 0;
  }
  return { base, amostra: true };
}

/** Em quantos jogos da base cada filtro ativo reprova, sozinho. */
function cortesPorFiltro(base: Uint32Array, filtros: Filter[], hist: Uint32Array, off: string[]): CorteFiltro[] {
  const desligados = new Set(off);
  return filtros.filter((f) => f.kind !== 'other' && !desligados.has(f.name)).map((f) => {
    const C = compile([f], hist);
    let reprovados = 0;
    for (const m of base) if (run(C, 0, 0, 1, m, []).length === 0) reprovados++;
    return { nome: f.name, kind: f.kind, reprovados, base: base.length };
  });
}

/** 1º monta a matriz pura (só matemática); 2º aplica os filtros da programação, se pedidos. */
export function gerar(pr: Preparado, filtros: Filter[], hist: Uint32Array, plano: Plano, aleatorio = Math.random, pastaMatrizes?: string): RespostaJogos {
  const C = pr.usarFiltros ? compile(filtros, hist, { off: pr.off }) : SEM_FILTROS;
  let mascaras: number[];
  let matrizPura = pr.totalCombinacoes;
  let pura: Uint32Array | null = null;
  if (pr.matriz === 'colo') {
    pura = aplicarDezenas(matrizReduzidaIdx(pr.vb.length, 15 - pc(pr.fx), pastaMatrizes), pr.fx, pr.vb);
    matrizPura = pura.length;
    mascaras = pr.usarFiltros ? [...pura].filter((m) => run(C, pr.tol, 0, 1, m, []).length > 0) : [...pura];
  } else {
    const o = run(C, pr.tol, 0, 1, pr.fx, pr.vb);
    mascaras = o.filter((_, i) => i % 2 === 0);
    if (pr.matriz === '14') { const A = Uint32Array.from(mascaras); mascaras = [...reduce14(A, pr.vb)].map((i) => A[i]); }
  }
  const total = mascaras.length;
  const limite = plano.premium ? Math.min(pr.quantidade ?? LIMITE_RESPOSTA, LIMITE_RESPOSTA) : LIMITE_GRATIS;
  const sortear = total > limite && (!plano.premium || pr.quantidade != null);
  let escolhidos = total > limite ? (sortear ? amostra(mascaras, limite, aleatorio) : mascaras.slice(0, limite)) : mascaras;
  // o sorteio mantém a ordem original dos jogos, para facilitar a conferência
  if (sortear) { const pos = new Map(mascaras.map((m, i) => [m, i])); escolhidos = escolhidos.sort((a, b) => pos.get(a)! - pos.get(b)!); }
  let cortes: CorteFiltro[] | undefined, cortesAmostra: boolean | undefined;
  if (pr.usarFiltros) { const a = amostraFechamento(pr, pura, aleatorio); cortes = cortesPorFiltro(a.base, filtros, hist, pr.off); cortesAmostra = a.amostra; }
  return { matrizPura, filtrado: pr.usarFiltros, cortes, cortesAmostra, total, jogos: escolhidos.map(toNums), truncado: total > limite, matriz: pr.matriz, premium: plano.premium, sorteados: sortear };
}
