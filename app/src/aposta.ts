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
