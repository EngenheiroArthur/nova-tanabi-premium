// Posições das marcas no volante oficial, em milímetros, medidas a partir do canto de cima à esquerda.
// Os valores padrão são um ponto de partida: cada impressora puxa o volante de um jeito,
// então o lotérico ajusta uma vez (tela "Ajustar volante") e o app guarda neste aparelho.

export interface LayoutVolante {
  /** tamanho do volante */
  largura: number; altura: number;
  /** quantos jogos (cartelas) cabem em um volante */
  jogosPorVolante: number;
  /** centro da dezena 01 do primeiro jogo */
  x01: number; y01: number;
  /** distância entre os centros de duas dezenas vizinhas */
  passoX: number; passoY: number;
  /** quanto o próximo jogo do mesmo volante anda (para baixo e/ou para o lado) */
  jogoX: number; jogoY: number;
  /** 'linhas': 01 02 03 04 05 na primeira linha · 'colunas': 01 a 05 descendo na primeira coluna */
  ordem: 'linhas' | 'colunas';
  /** tamanho da marca */
  marcaL: number; marcaA: number;
  /** marca "quantos números" (uma por volante): posição do quadrinho [15] e distância até o [16] */
  extra: boolean; extraX: number; extraY: number; extraPasso: number;
  /** ajuste fino da impressora: + empurra para a direita / para baixo */
  ajusteX: number; ajusteY: number;
  /** o volante entra na impressora pela parte de baixo (rodapé CAIXA primeiro): a página sai girada 180° */
  girar: boolean;
  /** quanto a impressora encolhe a página, em % (100 = tamanho real); o app compensa */
  escala: number;
}

// Medido na foto do volante atual da Lotofácil (3 jogos; colunas 21-25, 16-20, 11-15, 06-10, 01-05
// da esquerda para a direita, cada coluna descendo). Medidas a partir do canto de cima à esquerda.
export const PADRAO: LayoutVolante = {
  largura: 82, altura: 188, jogosPorVolante: 3,
  x01: 64.4, y01: 45.8, passoX: -12.8, passoY: 4.53, jogoX: 0, jogoY: 25.45, ordem: 'colunas',
  marcaL: 3.6, marcaA: 2.4, extra: true, extraX: 12.9, extraY: 122.7, extraPasso: 6.6, ajusteX: 0, ajusteY: 0, girar: false, escala: 100,
};

/** Ajuste testado na Epson L3250 da lotérica (02/12/2026): volante entra de cabeça para baixo e o
 *  PDF é impresso no Foxit com papel "Volante Fácil" (8 x 18 cm), margens 0, centralizar automaticamente
 *  e dimensão 100%. (O teste que acertou usou 93,5% no app e 93,5% no Foxit: as duas escalas se anulam,
 *  então 100% nos dois dá exatamente o mesmo resultado.) */
export const L3250: LayoutVolante = { ...PADRAO, girar: true, escala: 100, ajusteX: 0.5, ajusteY: 3.7 };

const CHAVE = 'ntp-volante-v2'; // v2: medidas do volante atual (ajustes antigos eram estimativa)
export function lerLayout(): LayoutVolante {
  try { const s = localStorage.getItem(CHAVE); if (s) return { ...PADRAO, ...JSON.parse(s) }; } catch { /* sem armazenamento */ }
  return { ...PADRAO };
}
export function salvarLayout(l: LayoutVolante) {
  try { localStorage.setItem(CHAVE, JSON.stringify(l)); } catch { /* sem armazenamento */ }
}

export interface Marca { x: number; y: number; l: number; a: number }

/** Centro de uma dezena (1 a 25) no jogo de posição `j` do volante. */
export function posicao(L: LayoutVolante, j: number, dezena: number) {
  const i = dezena - 1, a = Math.floor(i / 5), b = i % 5;
  const [col, lin] = L.ordem === 'linhas' ? [b, a] : [a, b];
  return { x: L.x01 + col * L.passoX + j * L.jogoX + L.ajusteX, y: L.y01 + lin * L.passoY + j * L.jogoY + L.ajusteY };
}

/** Marcas de um volante (até `jogosPorVolante` jogos). */
export function marcasDoVolante(L: LayoutVolante, jogos: number[][]): Marca[] {
  const m: Marca[] = [];
  jogos.forEach((jogo, j) => {
    for (const d of jogo) { const p = posicao(L, j, d); m.push({ x: p.x - L.marcaL / 2, y: p.y - L.marcaA / 2, l: L.marcaL, a: L.marcaA }); }
  });
  // quantos números o jogo tem (15 a 20): marca o quadrinho certo da linha "Assinale quantos números"
  const tam = jogos[0]?.length ?? 15, qtd = tam > 20 ? 15 : Math.max(15, tam); // > 20 = folha de teste
  if (L.extra && jogos.length) m.push({ x: L.extraX + (qtd - 15) * L.extraPasso + L.ajusteX - L.marcaL / 2, y: L.extraY + L.ajusteY - L.marcaA / 2, l: L.marcaL, a: L.marcaA });
  return m;
}

/** Leva as marcas (medidas no volante) para a página que vai à impressora: compensa a escala
 *  da impressora (encolhe em volta do centro) e gira 180° quando o volante entra de cabeça para baixo. */
export function paraImpressora(L: LayoutVolante, marcas: Marca[]): Marca[] {
  const cx = L.largura / 2, cy = L.altura / 2, k = 100 / (L.escala > 0 ? L.escala : 100);
  return marcas.map((m) => {
    let x = cx + (m.x - cx) * k, y = cy + (m.y - cy) * k;
    const l = m.l * k, a = m.a * k;
    if (L.girar) { x = L.largura - x - l; y = L.altura - y - a; }
    return { x, y, l, a };
  });
}

/** Separa os jogos em volantes. */
export function emVolantes(L: LayoutVolante, jogos: number[][]): number[][][] {
  const n = Math.max(1, Math.floor(L.jogosPorVolante));
  const v: number[][][] = [];
  for (let i = 0; i < jogos.length; i += n) v.push(jogos.slice(i, i + n));
  return v;
}

/** Sorteio sem repetição, mantendo a ordem original. */
export function sortear<T>(lista: T[], n: number): T[] {
  if (n >= lista.length) return lista.slice();
  const idx = lista.map((_, i) => i);
  const r = new Uint32Array(1);
  for (let i = idx.length - 1; i > 0; i--) {
    crypto.getRandomValues(r);
    const j = r[0] % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, n).sort((a, b) => a - b).map((i) => lista[i]);
}
