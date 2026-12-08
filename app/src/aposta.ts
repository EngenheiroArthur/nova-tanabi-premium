// Contas de custo e simulação de apostas, feitas no próprio aparelho.
/** Valor da aposta simples de 15 dezenas na Lotofácil (CAIXA). Atualizar aqui se a CAIXA mudar. */
export const PRECO_APOSTA = 3.5;
/** Prêmios fixos da Lotofácil (11, 12 e 13 acertos). 14 e 15 variam a cada concurso. */
export const PREMIO_FIXO: Record<number, number> = { 11: 7, 12: 14, 13: 35 };

export const comb = (n: number, k: number) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return Math.round(r); };
export const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const custo = (jogos: number) => jogos * PRECO_APOSTA;

export interface Sugestao { total: number; fixas: number; jogos: number; custo: number }
/** O que cabe no bolso em fechamento completo: para cada quantidade de dezenas, o menor número de fixas que cabe. */
export function sugestoesOrcamento(valor: number): Sugestao[] {
  const max = Math.floor(valor / PRECO_APOSTA + 1e-9);
  if (max < 1) return [];
  const r: Sugestao[] = [];
  for (let total = 15; total <= 25; total++) {
    for (let f = 0; f <= 14; f++) {
      const j = comb(total - f, 15 - f);
      if (j >= 1 && j <= max) { r.push({ total, fixas: f, jogos: j, custo: custo(j) }); break; }
    }
  }
  // do jeito mais livre (menos fixas) para o mais ousado (mais dezenas, mais fixas); 4 opções
  r.sort((a, b) => a.fixas - b.fixas || b.total - a.total);
  const out: Sugestao[] = [];
  for (const s of r) if (!out.length || s.total > out[out.length - 1].total) out.push(s);
  return out.slice(0, 4);
}

export interface Simulacao {
  concursos: number; jogos: number;
  /** total de jogos que fizeram 11..15 somando todos os concursos */
  faixas: Record<number, number>;
  /** concursos em que pelo menos um jogo fez 14 ou 15 */
  com14: number; com15: number;
  /** quanto os prêmios fixos (11, 12, 13) teriam pago e quanto teria custado */
  fixos: number; gasto: number;
  porConcurso: { concurso: number; melhor: number }[];
}

const bits = (ds: number[]) => ds.reduce((m, d) => m | (1 << d), 0);
const pc = (x: number) => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };

export function simular(jogos: number[][], historico: { concurso: number; dezenas: number[] }[]): Simulacao {
  const ms = jogos.map(bits);
  const faixas: Record<number, number> = { 11: 0, 12: 0, 13: 0, 14: 0, 15: 0 };
  let com14 = 0, com15 = 0, fixos = 0;
  const porConcurso = historico.map((h) => {
    const r = bits(h.dezenas);
    let melhor = 0;
    for (const m of ms) { const a = pc(m & r); if (a >= 11) { faixas[a]++; fixos += PREMIO_FIXO[a] ?? 0; } if (a > melhor) melhor = a; }
    if (melhor >= 14) com14++;
    if (melhor === 15) com15++;
    return { concurso: h.concurso, melhor };
  });
  return { concursos: historico.length, jogos: jogos.length, faixas, com14, com15, fixos, gasto: custo(jogos.length) * historico.length, porConcurso };
}

/**
 * Escolha inteligente de n jogos de uma lista: a cada passo pega, entre alguns candidatos ao acaso,
 * o jogo que mais equilibra as dezenas (cada dezena aparecendo um número parecido de vezes)
 * e menos se repete com os já escolhidos. Serve também de "equalizador".
 */
export function escolherInteligente(jogos: number[][], n: number, aleatorio = Math.random): number[][] {
  if (n >= jogos.length) return jogos.slice();
  const usados = new Uint8Array(jogos.length), cont = new Float64Array(26), esc: number[][] = [];
  const pares = new Map<number, number>();
  const AMOSTRA = Math.min(jogos.length, 250);
  for (let passo = 0; passo < n; passo++) {
    let melhor = -1, nota = Infinity;
    for (let t = 0; t < AMOSTRA; t++) {
      const i = Math.floor(aleatorio() * jogos.length);
      if (usados[i]) continue;
      const j = jogos[i];
      let s = 0;
      for (const d of j) s += cont[d] * cont[d];
      // penaliza pares de dezenas que já apareceram juntos muitas vezes
      for (let a = 0; a < j.length; a += 3) for (let b = a + 1; b < j.length; b += 2) s += (pares.get(j[a] * 32 + j[b]) ?? 0) * 0.5;
      if (s < nota) { nota = s; melhor = i; }
    }
    if (melhor < 0) { melhor = usados.indexOf(0); if (melhor < 0) break; }
    usados[melhor] = 1;
    const j = jogos[melhor];
    esc.push(j);
    for (const d of j) cont[d]++;
    for (let a = 0; a < j.length; a += 3) for (let b = a + 1; b < j.length; b += 2) { const k = j[a] * 32 + j[b]; pares.set(k, (pares.get(k) ?? 0) + 1); }
  }
  return esc;
}

/** Quantas vezes cada dezena aparece numa lista de jogos (1..25). */
export const frequencia = (jogos: number[][]) => { const f = Array(26).fill(0); for (const j of jogos) for (const d of j) f[d]++; return f; };

// ---- Minhas apostas (guardadas só neste aparelho) ----
// "Jogo" = um conjunto guardado com nome; "apostas" = as linhas de 15 dezenas dentro dele.
export interface ApostaSalva { nome: string; quando: string; cartao: number[]; meta: { total: number; fixas: number } | null; matriz: '15' | 'colo'; tol: number; usarFiltros: boolean; jogos?: number[][] }
/** Quantos jogos guardados cada plano pode ter. As apostas dentro de cada jogo não têm limite. */
export const LIMITE_GUARDADOS = { gratis: 1, premium: 5 };
const CHAVE = 'ntp-apostas';
// cada aposta vira a máscara das dezenas em base 36 (uns 5 caracteres em vez de ~45), para caber um fechamento inteiro
const codificar = (js: number[][]) => js.map((j) => bits(j).toString(36)).join(',');
const decodificar = (t: string) => t.split(',').filter(Boolean).map((x) => { const m = parseInt(x, 36), r: number[] = []; for (let d = 1; d <= 25; d++) if (m & (1 << d)) r.push(d); return r; });
type Gravada = Omit<ApostaSalva, 'jogos'> & { jogos?: number[][]; jc?: string };
export const lerApostas = (): ApostaSalva[] => {
  try { return (JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as Gravada[]).map(({ jc, ...a }) => (jc != null ? { ...a, jogos: decodificar(jc) } : a)); } catch { return []; }
};
const gravar = (l: ApostaSalva[]) => localStorage.setItem(CHAVE, JSON.stringify(l.map(({ jogos, ...a }) => (jogos ? { ...a, jc: codificar(jogos) } : a))));
/** Guarda (ou substitui, se o nome já existe). Devolve um aviso, ou null se deu certo. */
export function salvarAposta(a: ApostaSalva, limite: number): string | null {
  const atuais = lerApostas();
  const outras = atuais.filter((x) => x.nome !== a.nome);
  if (outras.length === atuais.length && atuais.length >= limite)
    return limite === 1 ? 'No plano grátis dá para guardar 1 jogo. Apague o guardado ou use o mesmo nome para substituir.' : `Você já tem ${limite} jogos guardados, o máximo. Apague um ou use o mesmo nome para substituir.`;
  try { gravar([a, ...outras]); return null; }
  catch { try { gravar([{ ...a, jogos: undefined }, ...outras]); return 'O aparelho não tem espaço para todas as apostas deste jogo: guardei só a montagem (dezenas e painel).'; } catch { return 'Não consegui guardar neste aparelho.'; } }
}
export const apagarAposta = (nome: string) => { try { gravar(lerApostas().filter((x) => x.nome !== nome)); } catch { /* sem armazenamento */ } };

// ---- Conferir apostas contra um resultado ----
/** Valor de uma aposta com n dezenas (15 = simples). */
export const precoAposta = (n: number) => comb(n, 15) * PRECO_APOSTA;
export interface Conferencia { acertos: number[]; faixas: Record<number, number>; melhor: number; gasto: number }
export function conferirApostas(jogos: number[][], resultado: number[]): Conferencia {
  const r = bits(resultado);
  const faixas: Record<number, number> = { 11: 0, 12: 0, 13: 0, 14: 0, 15: 0 };
  let melhor = 0, gasto = 0;
  const acertos = jogos.map((j) => { const a = pc(bits(j) & r); if (a >= 11) faixas[a]++; gasto += precoAposta(j.length); return a; });
  acertos.forEach((a, i) => { if (a > acertos[melhor]) melhor = i; });
  return { acertos, faixas, melhor, gasto };
}

// ---- Meus filtros: filtros simples escolhidos pelo próprio jogador (não têm nada a ver com as Pedras) ----
const PRIMOS = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23]);
const MOLDURA = new Set([1, 2, 3, 4, 5, 6, 10, 11, 15, 16, 20, 21, 22, 23, 24, 25]);
export type CampoFiltro = 'soma' | 'pares' | 'primos' | 'moldura' | 'repetidas' | 'sequencia';
export const CAMPOS: { id: CampoFiltro; nome: string; ajuda: string; min: number; max: number; padrao: [number, number] }[] = [
  { id: 'soma', nome: 'Soma das dezenas', ajuda: 'a maioria dos sorteios fica entre 170 e 220', min: 120, max: 270, padrao: [170, 220] },
  { id: 'pares', nome: 'Pares', ajuda: 'o mais comum é 6, 7 ou 8', min: 0, max: 15, padrao: [6, 9] },
  { id: 'primos', nome: 'Primos', ajuda: '2 3 5 7 11 13 17 19 23; o mais comum é 4 a 6', min: 0, max: 9, padrao: [4, 6] },
  { id: 'moldura', nome: 'Na moldura', ajuda: 'dezenas da borda do volante; o mais comum é 9 a 11', min: 0, max: 15, padrao: [9, 11] },
  { id: 'repetidas', nome: 'Repetidas do último concurso', ajuda: 'o mais comum é 8 a 10', min: 0, max: 15, padrao: [8, 10] },
  { id: 'sequencia', nome: 'Maior sequência seguida', ajuda: 'ex.: 04 05 06 07 = 4; o mais comum é 3 a 5', min: 1, max: 15, padrao: [3, 6] },
];
export function medida(j: number[], campo: CampoFiltro, ultimo: number[]): number {
  switch (campo) {
    case 'soma': return j.reduce((a, b) => a + b, 0);
    case 'pares': return j.filter((d) => d % 2 === 0).length;
    case 'primos': return j.filter((d) => PRIMOS.has(d)).length;
    case 'moldura': return j.filter((d) => MOLDURA.has(d)).length;
    case 'repetidas': return j.filter((d) => ultimo.includes(d)).length;
    case 'sequencia': { const s = [...j].sort((a, b) => a - b); let m = 1, c = 1; for (let i = 1; i < s.length; i++) { c = s[i] === s[i - 1] + 1 ? c + 1 : 1; m = Math.max(m, c); } return m; }
  }
}
export type MeusFiltrosCfg = Partial<Record<CampoFiltro, [number, number]>>;
export const passa = (j: number[], cfg: MeusFiltrosCfg, ultimo: number[]) => Object.entries(cfg).every(([c, [a, b]]) => { const v = medida(j, c as CampoFiltro, ultimo); return v >= a && v <= b; });

// ---- Verificar garantia ----
export interface Garantia { condicao: number; casos: number; garante: number; dist: Record<number, number> }
/**
 * Para cada condição (acertar 15, 14 ou 13 entre as dezenas escolhidas), olha todas as combinações
 * possíveis de sorteio dentro das escolhidas e diz o mínimo de pontos que pelo menos um jogo faz (a garantia)
 * e em quantos casos cada nível acontece. Devolve null quando a conta fica grande demais para o aparelho.
 */
export function verificarGarantia(jogos: number[][], escolhidas: number[], condicao: number, limiteOps = 60e6, fixas: number[] = []): Garantia | null {
  // com fixas, a condição pressupõe que todas as fixas saíram: só variam as demais dezenas sorteadas
  const fx = fixas.filter((d) => escolhidas.includes(d));
  const livres = escolhidas.filter((d) => !fx.includes(d));
  const n = livres.length, r = condicao - fx.length;
  if (condicao > escolhidas.length || condicao < 11 || r < 0 || r > n) return null;
  const casos = comb(n, r);
  if (casos * jogos.length > limiteOps) return null;
  const base = fx.reduce((m, d) => m | (1 << d), 0);
  const ms = Int32Array.from(jogos.map((j) => j.reduce((m, d) => m | (1 << d), 0)));
  const dist: Record<number, number> = {};
  let garante = 15;
  const c = Array.from({ length: r }, (_, i) => i);
  while (true) {
    let s = base;
    for (const i of c) s |= 1 << livres[i];
    let melhor = 0;
    for (let t = 0; t < ms.length && melhor < condicao; t++) { const a = pc(ms[t] & s); if (a > melhor) melhor = a; }
    dist[melhor] = (dist[melhor] ?? 0) + 1;
    if (melhor < garante) garante = melhor;
    let i = r - 1;
    while (i >= 0 && c[i] === n - r + i) i--;
    if (i < 0) break;
    c[i]++;
    for (let j = i + 1; j < r; j++) c[j] = c[j - 1] + 1;
  }
  return { condicao, casos, garante, dist };
}

// ---- Garantia sob medida: gera poucos jogos que asseguram X pontos se acertar Y entre as escolhidas ----
/**
 * Fechamento guloso: enquanto houver um caso (Y dezenas sorteadas entre as escolhidas) sem garantia,
 * testa vários jogos candidatos que garantem esse caso e fica com o que resolve mais casos de uma vez.
 * Roda em pedaços para não travar a tela. Limite: até 20 dezenas escolhidas.
 */
export async function gerarSobMedida(escolhidas: number[], fixas: number[], garantia: number, condicao: number, progresso: (p: number) => void, cancelado: () => boolean = () => false): Promise<number[][]> {
  const n = escolhidas.length;
  if (n < 15 || n > 20 || garantia > condicao || condicao > 15 || garantia < 11) throw new Error('Use de 15 a 20 dezenas, garantia de 11 a 15 e condição maior ou igual à garantia.');
  const idx = (d: number) => escolhidas.indexOf(d);
  const fxIdx = fixas.map(idx).filter((i) => i >= 0);
  // casos: todas as combinações de "condicao" posições entre as escolhidas (em bits de 0..n-1)
  const casos: number[] = [];
  const c = Array.from({ length: condicao }, (_, i) => i);
  while (true) { let m = 0; for (const i of c) m |= 1 << i; casos.push(m); let i = condicao - 1; while (i >= 0 && c[i] === n - condicao + i) i--; if (i < 0) break; c[i]++; for (let j = i + 1; j < condicao; j++) c[j] = c[j - 1] + 1; }
  const vivo = new Uint8Array(casos.length).fill(1);
  let restantes = casos.length, cursor = 0;
  const jogos: number[] = [];
  const fxMask = fxIdx.reduce((m, i) => m | (1 << i), 0);
  const embaralha = (a: number[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const bitsDe = (m: number) => { const r: number[] = []; for (let i = 0; i < n; i++) if (m & (1 << i)) r.push(i); return r; };
  const cobre = (j: number) => { let k = 0; for (let t = 0; t < casos.length; t++) if (vivo[t] && pc(casos[t] & j) >= garantia) k++; return k; };
  const CAND = casos.length > 20000 ? 24 : 48;
  while (restantes > 0) {
    if (cancelado()) throw new Error('cancelado');
    while (!vivo[cursor]) cursor++;
    const alvo = casos[cursor];
    let melhor = 0, nota = -1;
    for (let t = 0; t < CAND; t++) {
      // o jogo leva as fixas, "garantia" dezenas do caso e completa com outras escolhidas
      let j = fxMask;
      for (const i of embaralha(bitsDe(alvo & ~j))) { if (pc(j & alvo) >= garantia) break; j |= 1 << i; }
      for (const i of embaralha(bitsDe(~j & ((1 << n) - 1)))) { if (pc(j) >= 15) break; j |= 1 << i; }
      if (pc(j) !== 15 || pc(j & alvo) < garantia) continue;
      const k = cobre(j);
      if (k > nota) { nota = k; melhor = j; }
    }
    if (nota <= 0) break;
    jogos.push(melhor);
    for (let t = 0; t < casos.length; t++) if (vivo[t] && pc(casos[t] & melhor) >= garantia) { vivo[t] = 0; restantes--; }
    progresso(1 - restantes / casos.length);
    if (jogos.length % 3 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  return jogos.map((m) => bitsDe(m).map((i) => escolhidas[i]));
}
