// Análise da escolha de dezenas (fixas + variáveis) para o fechamento: até 50 informações,
// todas com dados públicos (histórico de resultados). Nada dos filtros Pedras Preciosas entra aqui.
import { B, pc, toMask, Cnk, TOTAL } from '../engine/bits.ts';
import { painel } from './painel.ts';

export interface Info { rotulo: string; valor: string; nota?: string; tom?: 'bom' | 'atencao' }
export interface GrupoInfo { titulo: string; itens: Info[] }
export interface Analise { concurso: number; dezenas: number; grupos: GrupoInfo[]; total: number }

export const MAX_INFOS = 50;
const PRIMOS = [2, 3, 5, 7, 11, 13, 17, 19, 23];
const MOLDURA = [1, 2, 3, 4, 5, 6, 10, 11, 15, 16, 20, 21, 22, 23, 24, 25];
const FIBONACCI = [1, 2, 3, 5, 8, 13, 21];
const MULT3 = [3, 6, 9, 12, 15, 18, 21, 24];
const p2 = (n: number) => String(n).padStart(2, '0');
const lista = (ns: number[]) => (ns.length ? ns.map(p2).join(' ') : 'nenhuma');
const pct = (x: number) => `${(100 * x).toLocaleString('pt-BR', { maximumFractionDigits: x < 0.01 ? 3 : 1 })}%`;
const umEm = (p: number) => (p > 0 ? `1 em ${Math.round(1 / p).toLocaleString('pt-BR')}` : 'impossível');
const num = (x: number, d = 1) => x.toLocaleString('pt-BR', { maximumFractionDigits: d });

export function analisar(hist: Uint32Array, fixas: number[], variaveis: number[]): Analise {
  const n = fixas.length + variaveis.length, H = hist.length;
  const esc = [...fixas, ...variaveis].sort((a, b) => a - b), fora = Array.from({ length: 25 }, (_, i) => i + 1).filter((d) => !esc.includes(d));
  const mE = toMask(esc), mF = toMask(fixas), k = 15 - fixas.length;
  const dentro = (i: number) => pc(hist[i] & mE);
  const g: GrupoInfo[] = [];

  // 1. a escolha em números
  const p15 = Cnk(n, 15) / TOTAL, p14 = (Cnk(n, 15) + Cnk(n, 14) * (25 - n)) / TOTAL;
  const pFix = fixas.length ? Cnk(25 - fixas.length, 15 - fixas.length) / TOTAL : 0;
  g.push({ titulo: 'Sua escolha', itens: [
    { rotulo: 'Dezenas', valor: `${fixas.length} fixas + ${variaveis.length} variáveis = ${n}` },
    { rotulo: 'Jogos no fechamento completo', valor: Cnk(variaveis.length, k).toLocaleString('pt-BR') },
    { rotulo: 'Chance de as 15 sorteadas estarem todas na escolha', valor: `${pct(p15)} (${umEm(p15)})`, nota: 'É quando o fechamento completo faz 15 pontos.' },
    { rotulo: 'Chance de pelo menos 14 sorteadas na escolha', valor: `${pct(p14)} (${umEm(p14)})` },
    { rotulo: 'Sorteadas esperadas dentro da escolha', valor: `${num((15 * n) / 25)} de 15 em média` },
    ...(fixas.length ? [{ rotulo: 'Chance de todas as fixas saírem juntas', valor: `${pct(pFix)} (${umEm(pFix)})` }] : []),
  ] });

  // 2. como a escolha teria ido no histórico
  const faixa = (de: number, ate: number) => {
    const c = new Int32Array(16); let soma = 0, melhor = 0, fixasJuntas = 0;
    for (let i = de; i < ate; i++) { const x = dentro(i); c[x]++; soma += x; if (x > melhor) melhor = x; if (mF && (hist[i] & mF) === mF) fixasJuntas++; }
    const peloMenos = (t: number) => { let s = 0; for (let x = t; x <= 15; x++) s += c[x]; return s; };
    return { c, media: soma / (ate - de), melhor, fixasJuntas, peloMenos, qtd: ate - de };
  };
  const todo = faixa(0, H), ult100 = faixa(Math.max(0, H - 100), H);
  const ultimaVez = (t: number) => { for (let i = H - 1; i >= 0; i--) if (dentro(i) >= t) return i + 1; return 0; };
  const vezes = (f: ReturnType<typeof faixa>, t: number) => `${f.peloMenos(t).toLocaleString('pt-BR')} (${pct(f.peloMenos(t) / f.qtd)})`;
  const u15 = ultimaVez(15), u14 = ultimaVez(14);
  g.push({ titulo: `Se você tivesse jogado esta escolha em todos os ${H.toLocaleString('pt-BR')} concursos`, itens: [
    { rotulo: 'Vezes com as 15 sorteadas dentro', valor: vezes(todo, 15), tom: todo.peloMenos(15) ? 'bom' : undefined },
    { rotulo: 'Vezes com 14 ou mais dentro', valor: vezes(todo, 14) },
    { rotulo: 'Vezes com 13 ou mais dentro', valor: vezes(todo, 13) },
    { rotulo: 'Vezes com 12 ou mais dentro', valor: vezes(todo, 12) },
    { rotulo: 'Sorteadas dentro da escolha, em média', valor: `${num(todo.media, 2)} de 15`, nota: `O esperado pelo acaso é ${num((15 * n) / 25, 2)}.`, tom: todo.media - (15 * n) / 25 > 0.05 ? 'bom' : todo.media - (15 * n) / 25 < -0.05 ? 'atencao' : undefined },
    { rotulo: 'Última vez com as 15 dentro', valor: u15 ? `concurso ${u15}` : 'nunca aconteceu' },
    { rotulo: 'Última vez com 14 ou mais dentro', valor: u14 ? `concurso ${u14}` : 'nunca aconteceu' },
    ...(fixas.length ? [{ rotulo: 'Vezes que todas as fixas saíram juntas', valor: `${todo.fixasJuntas.toLocaleString('pt-BR')} (${pct(todo.fixasJuntas / H)})`, nota: `Pelo acaso seria ${pct(pFix)}.`, tom: (todo.fixasJuntas / H >= pFix ? 'bom' : 'atencao') as Info['tom'] }] : []),
  ] });

  // 3. fase recente
  const ult10: number[] = [];
  for (let i = Math.max(0, H - 10); i < H; i++) ult10.push(dentro(i));
  g.push({ titulo: 'Fase recente', itens: [
    { rotulo: 'Últimos 100: vezes com 14 ou mais dentro', valor: vezes(ult100, 14) },
    { rotulo: 'Últimos 100: vezes com 13 ou mais dentro', valor: vezes(ult100, 13) },
    { rotulo: 'Últimos 100: média dentro da escolha', valor: `${num(ult100.media, 2)} de 15`, tom: ult100.media - todo.media > 0.1 ? 'bom' : ult100.media - todo.media < -0.1 ? 'atencao' : undefined },
    { rotulo: 'Últimos 100: melhor concurso', valor: `${ult100.melhor} de 15 dentro` },
    ...(fixas.length ? [{ rotulo: 'Últimos 100: fixas saíram juntas', valor: `${ult100.fixasJuntas} vezes` }] : []),
    { rotulo: 'Últimos 10: sorteadas dentro, concurso a concurso', valor: ult10.join(' · ') },
    { rotulo: `Último concurso (${H}): sorteadas dentro da escolha`, valor: `${dentro(H - 1)} de 15` },
  ] });

  // 4. perfil
  const conta = (grupo: number[]) => esc.filter((d) => grupo.includes(d)).length;
  const prop = (grupo: number[]) => `${conta(grupo)} de ${n} (no volante: ${grupo.length} de 25)`;
  const linhas = [0, 1, 2, 3, 4].map((l) => esc.filter((d) => Math.floor((d - 1) / 5) === l).length);
  const colunas = [0, 1, 2, 3, 4].map((c) => esc.filter((d) => (d - 1) % 5 === c).length);
  g.push({ titulo: 'Perfil das dezenas escolhidas', itens: [
    { rotulo: 'Pares', valor: prop(Array.from({ length: 12 }, (_, i) => (i + 1) * 2)) },
    { rotulo: 'Ímpares', valor: prop(Array.from({ length: 13 }, (_, i) => i * 2 + 1)) },
    { rotulo: 'Primos', valor: prop(PRIMOS) },
    { rotulo: 'Moldura (borda do volante)', valor: prop(MOLDURA) },
    { rotulo: 'Miolo (centro do volante)', valor: prop([7, 8, 9, 12, 13, 14, 17, 18, 19]) },
    { rotulo: 'Fibonacci', valor: prop(FIBONACCI) },
    { rotulo: 'Múltiplos de 3', valor: prop(MULT3) },
    { rotulo: 'Por linha do volante (1ª a 5ª)', valor: linhas.join(' · '), tom: linhas.some((x) => x === 0) ? 'atencao' : undefined, nota: linhas.some((x) => x === 0) ? 'Há linha sem nenhuma dezena.' : undefined },
    { rotulo: 'Por coluna do volante (1ª a 5ª)', valor: colunas.join(' · '), tom: colunas.some((x) => x === 0) ? 'atencao' : undefined, nota: colunas.some((x) => x === 0) ? 'Há coluna sem nenhuma dezena.' : undefined },
    { rotulo: 'Soma de todas as escolhidas', valor: String(esc.reduce((s, d) => s + d, 0)) },
  ] });

  // 5. quentes e frias
  const P = painel(hist, 15);
  const dz = (d: number) => P.dezenas[d - 1];
  const quentes = [...P.dezenas].sort((a, b) => b.recentes - a.recentes || a.dezena - b.dezena).slice(0, 10).map((x) => x.dezena);
  const atrasadas = [...P.dezenas].sort((a, b) => b.atraso - a.atraso || a.dezena - b.dezena).slice(0, 5).map((x) => x.dezena);
  const ultimo: number[] = []; for (let d = 1; d <= 25; d++) if (hist[H - 1] & B(d)) ultimo.push(d);
  const media = (ds: number[], f: (d: number) => number) => (ds.length ? ds.reduce((s, d) => s + f(d), 0) / ds.length : 0);
  const foraQuentes = fora.filter((d) => quentes.includes(d));
  const escFrias = [...esc].sort((a, b) => dz(a).recentes - dz(b).recentes || a - b).slice(0, 3);
  const cicloFaltam = P.ciclo.fechouAgora ? [] : P.ciclo.faltam;
  g.push({ titulo: 'Quentes e frias (últimos 15 concursos)', itens: [
    { rotulo: 'Das 10 que mais saíram, estão na escolha', valor: `${quentes.filter((d) => esc.includes(d)).length} de 10`, nota: lista(quentes.filter((d) => esc.includes(d))) },
    { rotulo: 'Quentes que ficaram de fora', valor: lista(foraQuentes), tom: foraQuentes.length ? 'atencao' : 'bom', nota: foraQuentes.length ? foraQuentes.map((d) => `${p2(d)} saiu ${dz(d).recentes} de 15`).join(' · ') : undefined },
    { rotulo: 'Das 5 mais atrasadas, estão na escolha', valor: `${atrasadas.filter((d) => esc.includes(d)).length} de 5`, nota: atrasadas.map((d) => `${p2(d)} (${dz(d).atraso})`).join(' · ') },
    { rotulo: `Das 15 do último concurso, estão na escolha`, valor: `${ultimo.filter((d) => esc.includes(d)).length} de 15`, nota: 'Costumam repetir de 8 a 10 do concurso anterior.' },
    { rotulo: 'Presença média nas suas dezenas', valor: `${num(media(esc, (d) => dz(d).recentes))} de 15`, nota: fora.length ? `Nas que ficaram fora: ${num(media(fora, (d) => dz(d).recentes))} de 15.` : undefined },
    { rotulo: 'Atraso médio nas suas dezenas', valor: `${num(media(esc, (d) => dz(d).atraso))} concursos`, nota: fora.length ? `Nas que ficaram fora: ${num(media(fora, (d) => dz(d).atraso))}.` : undefined },
    { rotulo: 'Suas dezenas mais frias', valor: escFrias.map((d) => `${p2(d)} (${dz(d).recentes})`).join(' · ') },
    { rotulo: `Faltam no ciclo ${P.ciclo.numero}`, valor: P.ciclo.fechouAgora ? 'o ciclo acabou de fechar' : `${cicloFaltam.filter((d) => esc.includes(d)).length} de ${cicloFaltam.length} estão na escolha`, nota: cicloFaltam.length ? lista(cicloFaltam) : undefined },
    { rotulo: `Faltam no ciclo das ausentes ${P.cicloAusentes.numero}`, valor: P.cicloAusentes.fechouAgora ? 'o ciclo acabou de fechar' : lista(P.cicloAusentes.faltam), nota: P.cicloAusentes.fechouAgora ? undefined : `${P.cicloAusentes.faltam.filter((d) => esc.includes(d)).length} delas estão na escolha.` },
  ] });

  // corta em 50, preservando a ordem de importância
  let resto = MAX_INFOS;
  for (const gr of g) { gr.itens = gr.itens.slice(0, Math.max(0, resto)); resto -= gr.itens.length; }
  const grupos = g.filter((gr) => gr.itens.length);
  return { concurso: H, dezenas: n, grupos, total: grupos.reduce((s, gr) => s + gr.itens.length, 0) };
}
