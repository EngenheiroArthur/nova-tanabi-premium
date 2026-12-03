// "Pergunte ao app": o cliente escreve o que quer ("5 dezenas fortes dos últimos 25 concursos")
// e um interpretador de frases responde só com contas sobre o histórico oficial. Sem IA externa.
import { B, toMask } from '../engine/bits.ts';

const PRIMOS = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23]);
const MOLDURA = new Set([1, 2, 3, 4, 5, 6, 10, 11, 15, 16, 20, 21, 22, 23, 24, 25]);
const PALAVRAS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20,
};
const NUM = `(\\d+|${Object.keys(PALAVRAS).join('|')})`;
const valor = (s: string) => (/^\d+$/.test(s) ? Number(s) : PALAVRAS[s]);
const p2 = (d: number) => String(d).padStart(2, '0');

export type Criterio = 'mais' | 'menos' | 'atraso' | 'ciclo' | 'ultimo';
export interface Pedido {
  quantidade: number; tamanho: number; criterio: Criterio; janela: number | null;
  filtros: ('pares' | 'impares' | 'primos' | 'moldura' | 'centro')[]; sem: number[];
  avisos: string[];
}
export interface Item { dezenas: number[]; vezes: number; atraso: number; texto: string }
export interface RespostaPergunta { entendi: string; janela: number; itens: Item[]; dezenas: number[]; avisos: string[] }

export const EXEMPLOS = [
  'quero 5 dezenas fortes',
  '2 dezenas fracas dos últimos 25 concursos',
  '3 dezenas mais atrasadas',
  '5 duplas que mais saíram nos últimos 50 concursos',
  '4 dezenas ímpares quentes sem o 13',
  'quais dezenas faltam para fechar o ciclo',
];

/** Lê a frase do cliente e transforma em um pedido matemático. */
export function interpretar(frase: string): Pedido {
  let t = ' ' + frase.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ';
  const avisos: string[] = [];
  // janela: "últimos 25 concursos", "último concurso", "todo o histórico"
  let janela: number | null = null;
  const mj = t.match(new RegExp(` ultim[oa]s? ${NUM}( concursos?| sorteios?| jogos?| resultados?)? `));
  if (mj) { janela = valor(mj[1]); t = t.replace(mj[0], ' '); }
  else if (/ (todo|toda|todos|historico|sempre|geral) /.test(t)) janela = 0;
  // dezenas a excluir: "sem o 13", "tirando 05 e 10", "exceto 7"
  const sem: number[] = [];
  const ms = t.match(/ (sem|tirando|exceto|menos a|menos o|menos as|menos os|fora) ((?:(?:o|a|os|as|e|dezenas?|numeros?) )*(?:\d{1,2} (?:(?:e|o|a) )*)+)/);
  if (ms) { for (const x of ms[2].match(/\d{1,2}/g) ?? []) { const d = Number(x); if (d >= 1 && d <= 25) sem.push(d); } t = t.replace(ms[0], ' '); }
  // tamanho do grupo
  let tamanho = 1;
  if (/ (duplas?|duques?|pares de dezenas|par de dezenas) /.test(t)) tamanho = 2;
  else if (/ (trios?|ternos?|trincas?) /.test(t)) tamanho = 3;
  else if (/ quadras? /.test(t)) tamanho = 4;
  else if (/ quinas? /.test(t)) tamanho = 5;
  t = t.replace(/ pares? de dezenas /, ' duplas ');
  // critério
  let criterio: Criterio = 'mais';
  if (/ (ciclo|fechar) /.test(t)) criterio = 'ciclo';
  else if (/ atrasad/.test(t) || / (sem sair|nao sai|nao saem|demoram?) /.test(t)) criterio = 'atraso';
  else if (/ (fracas?|frias?|fracos|frios|menos|piores|raras?) /.test(t)) criterio = 'menos';
  else if (/ (repet|ultimo concurso|ultimo sorteio|ultimo resultado)/.test(t)) criterio = 'ultimo';
  else if (!/ (fortes?|quentes?|mais|melhores|boas?|bons) /.test(t)) avisos.push('Não ficou claro se você quer dezenas fortes, fracas ou atrasadas; mostrei as fortes (que mais saíram).');
  // quantidade: primeiro número que sobrou
  const mq = t.match(new RegExp(` ${NUM} `));
  let quantidade = mq ? valor(mq[1]) : 5;
  if (!mq && criterio !== 'ciclo') avisos.push('Você não disse quantas; mostrei 5.');
  const maxQ = tamanho === 1 ? 25 : 20;
  if (quantidade < 1 || quantidade > maxQ) { quantidade = Math.min(maxQ, Math.max(1, quantidade)); avisos.push(`Mostro no máximo ${maxQ}.`); }
  const filtros: Pedido['filtros'] = [];
  if (/ impar(es)? /.test(t)) filtros.push('impares'); else if (/ pares /.test(t)) filtros.push('pares');
  if (/ primos? /.test(t)) filtros.push('primos');
  if (/ (moldura|bordas?) /.test(t)) filtros.push('moldura'); else if (/ (centro|miolo|meio) /.test(t)) filtros.push('centro');
  return { quantidade, tamanho, criterio, janela, filtros, sem, avisos };
}

const NOME_FILTRO = { pares: 'pares', impares: 'ímpares', primos: 'primas', moldura: 'da moldura', centro: 'do centro' };
const GRUPO = ['', 'dezena', 'dupla', 'trio', 'quadra', 'quina'];
const GRUPOS = ['', 'dezenas', 'duplas', 'trios', 'quadras', 'quinas'];

/** Responde ao pedido usando só o histórico (hist[0] = primeiro concurso). */
export function responder(hist: Uint32Array, pedido: Pedido): RespostaPergunta {
  const n = hist.length, avisos = [...pedido.avisos];
  const { tamanho: k, criterio } = pedido;
  let janela = pedido.janela === null ? (criterio === 'mais' || criterio === 'menos' ? 25 : n) : pedido.janela === 0 ? n : Math.min(n, pedido.janela);
  if (janela < 1) janela = 1;
  const permitidas = Array.from({ length: 25 }, (_, i) => i + 1).filter((d) => !pedido.sem.includes(d) && pedido.filtros.every((f) =>
    f === 'pares' ? d % 2 === 0 : f === 'impares' ? d % 2 === 1 : f === 'primos' ? PRIMOS.has(d) : f === 'moldura' ? MOLDURA.has(d) : !MOLDURA.has(d)));
  const qual = pedido.filtros.map((f) => NOME_FILTRO[f]).join(' e ');
  const semTxt = pedido.sem.length ? ` (sem ${pedido.sem.map(p2).join(', ').replace(/, (\d+)$/, ' e $1')})` : '';
  const ultimos = janela === n ? 'em todo o histórico' : janela === 1 ? 'no último concurso' : `nos últimos ${janela} concursos`;

  if (criterio === 'ciclo') {
    let visto = 0, ini = 0;
    for (let i = 0; i < n; i++) { visto |= hist[i]; if (visto === (1 << 25) - 1 && i < n - 1) { visto = 0; ini = i + 1; } }
    const faltam = permitidas.filter((d) => !(visto & B(d)));
    const itens = faltam.map((d) => ({ dezenas: [d], vezes: 0, atraso: atrasoDe(hist, B(d)), texto: '' }));
    itens.forEach((it) => (it.texto = `${it.atraso} ${it.atraso === 1 ? "concurso" : "concursos"} sem sair`));
    const fechou = visto === (1 << 25) - 1;
    return { entendi: fechou ? 'Dezenas que faltam para fechar o ciclo' : `Dezenas que ainda faltam para fechar o ciclo atual (começou há ${n - ini} concursos)`, janela: n - ini, itens, dezenas: faltam, avisos: faltam.length ? avisos : [...avisos, 'O ciclo fechou no último concurso: todas as 25 já saíram. Um novo ciclo começa no próximo sorteio.'] };
  }

  if (criterio === 'ultimo') {
    const u = permitidas.filter((d) => hist[n - 1] & B(d)).slice(0, pedido.quantidade);
    return { entendi: `${pedido.quantidade} dezenas${qual ? ` ${qual}` : ''} do último concurso${semTxt}`, janela: 1, itens: u.map((d) => ({ dezenas: [d], vezes: 1, atraso: 0, texto: 'saiu no último' })), dezenas: u, avisos };
  }

  if (k > 1 && janela > 600 && k > 3) { janela = 600; avisos.push('Para quadras e quinas, analiso no máximo os últimos 600 concursos.'); }
  const lista: Item[] = [];
  const c = permitidas.slice(0, k).map((_, i) => i);
  if (permitidas.length >= k) while (true) {
    const ds = c.map((i) => permitidas[i]), m = toMask(ds);
    let vezes = 0;
    for (let i = n - janela; i < n; i++) if ((hist[i] & m) === m) vezes++;
    lista.push({ dezenas: ds, vezes, atraso: criterio === 'atraso' ? atrasoDe(hist, m) : 0, texto: '' });
    let i = k - 1;
    while (i >= 0 && c[i] === permitidas.length - k + i) i--;
    if (i < 0) break;
    c[i]++;
    for (let j = i + 1; j < k; j++) c[j] = c[j - 1] + 1;
  }
  if (criterio === 'atraso') lista.sort((a, b) => b.atraso - a.atraso || a.vezes - b.vezes);
  else if (criterio === 'menos') lista.sort((a, b) => a.vezes - b.vezes);
  else lista.sort((a, b) => b.vezes - a.vezes);
  const itens = lista.slice(0, pedido.quantidade);
  for (const it of itens) it.texto = criterio === 'atraso' ? (it.atraso >= n ? 'nunca saiu' : it.atraso === 0 ? 'saiu no último' : `${it.atraso} ${it.atraso === 1 ? "concurso" : "concursos"} sem sair`) : `saiu ${it.vezes} de ${janela}`;
  if (itens.length < pedido.quantidade) avisos.push(`Com essas condições só existem ${itens.length} ${k === 1 ? 'dezenas' : GRUPOS[k]}.`);
  const tipo = criterio === 'atraso' ? 'mais atrasad' + (k === 1 || k === 4 || k === 5 ? 'as' : 'os') : criterio === 'menos' ? (k === 1 ? 'mais fracas (que menos saíram)' : 'que menos saíram juntas') : (k === 1 ? 'mais fortes (que mais saíram)' : 'que mais saíram juntas');
  const q = pedido.quantidade;
  return {
    entendi: `${q} ${q === 1 ? GRUPO[k] : GRUPOS[k]}${qual ? ` ${qual}` : ''} ${tipo}${criterio === 'atraso' ? '' : ` ${ultimos}`}${semTxt}`,
    janela, itens, dezenas: [...new Set(itens.flatMap((it) => it.dezenas))].sort((a, b) => a - b), avisos,
  };
}

function atrasoDe(hist: Uint32Array, m: number) { let a = 0; for (let i = hist.length - 1; i >= 0 && (hist[i] & m) !== m; i--) a++; return a; }

export const perguntar = (hist: Uint32Array, frase: string) => responder(hist, interpretar(frase));
