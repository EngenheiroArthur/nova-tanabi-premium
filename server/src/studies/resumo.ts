// Quadro de resumo do "Faça seu jogo": enquanto a pessoa marca as dezenas, mostra as principais
// estatísticas do grupo escolhido e do grupo espelho (as ausentes), com destaque para os recordes
// e para a premiação que o grupo teria tido no histórico. Só dados públicos (resultados oficiais).
import { B, pc, toMask, toNums } from '../engine/bits.ts';
import { painel } from './painel.ts';

export interface ItemResumo { rotulo: string; valor: string; nota?: string; recorde?: boolean; tom?: 'bom' | 'atencao' }
export interface PremioResumo { pontos: number; vezes: number; ultimo: number | null }
export interface LadoResumo {
  titulo: string;
  dezenas: number[];
  /** faixas 11 a 15 que o grupo teria acertado (vazio quando o grupo tem menos de 15 dezenas) */
  premios: PremioResumo[];
  /** texto curto sobre a premiação (ou por que não há) */
  premiacao: string;
  itens: ItemResumo[];
}
export interface Resumo { concurso: number; janela: number; selecionadas: LadoResumo; ausentes: LadoResumo | null }

const JANELA = 15;
const PRIMOS = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23]);
const MOLDURA = new Set([1, 2, 3, 4, 5, 6, 10, 11, 15, 16, 20, 21, 22, 23, 24, 25]);
const p2 = (n: number) => String(n).padStart(2, '0');
const lista = (ds: number[]) => ds.map(p2).join(' ');
const fmt = (n: number) => n.toLocaleString('pt-BR');
const num = (x: number, d = 1) => x.toLocaleString('pt-BR', { maximumFractionDigits: d });
const pct = (x: number) => `${(100 * x).toLocaleString('pt-BR', { maximumFractionDigits: x < 0.01 ? 2 : 1 })}%`;
const vez = (n: number) => `${fmt(n)} ${n === 1 ? 'vez' : 'vezes'}`;
/** aviso quando o atraso atual está a 1 ou 2 concursos do recorde */
const perto = (atraso: number, recorde: number) => {
  const f = recorde - atraso;
  return atraso > 0 && f > 0 && f <= 2 && recorde >= 5 ? ` Falta${f > 1 ? 'm' : ''} ${f} para igualar o recorde.` : '';
};
const conc = (n: number) => `${fmt(n)} ${n === 1 ? 'concurso' : 'concursos'}`;

interface Comb { m: number; vezes: number; atraso: number; recorde: number; rank: number }

/** Atraso atual, recorde de atraso e vezes de cada combinação de tamanho k (todas), com a posição em "mais vezes". */
function todas(hist: Uint32Array, k: number): Map<number, Comb> {
  const n = hist.length, r: Comb[] = [];
  const c = Array.from({ length: k }, (_, i) => i + 1);
  while (true) {
    const m = toMask(c);
    let ultimo = -1, maior = 0, vezes = 0;
    for (let i = 0; i < n; i++) if ((hist[i] & m) === m) { if (i - ultimo - 1 > maior) maior = i - ultimo - 1; ultimo = i; vezes++; }
    const atraso = n - 1 - ultimo;
    r.push({ m, vezes, atraso, recorde: Math.max(maior, atraso), rank: 0 });
    let i = k - 1;
    while (i >= 0 && c[i] === 25 - k + i + 1) i--;
    if (i < 0) break;
    c[i]++;
    for (let j = i + 1; j < k; j++) c[j] = c[j - 1] + 1;
  }
  r.slice().sort((a, b) => b.vezes - a.vezes).forEach((x, i) => { x.rank = i + 1; });
  return new Map(r.map((x) => [x.m, x]));
}

interface Base { n: number; dz: Comb[]; seguidas: number[]; recSeguidas: number[]; duplas: Map<number, Comb>; trios: Map<number, Comb> }
let cache: Base | null = null;
function base(hist: Uint32Array): Base {
  if (cache && cache.n === hist.length) return cache;
  const n = hist.length, um = todas(hist, 1);
  const dz = Array.from({ length: 25 }, (_, i) => um.get(B(i + 1))!);
  const seguidas: number[] = [], recSeguidas: number[] = [];
  for (let d = 1; d <= 25; d++) {
    let s = 0, rec = 0;
    for (let i = 0; i < n; i++) { if (hist[i] & B(d)) { s++; if (s > rec) rec = s; } else s = 0; }
    seguidas.push(s); recSeguidas.push(rec);
  }
  cache = { n, dz, seguidas, recSeguidas, duplas: todas(hist, 2), trios: todas(hist, 3) };
  return cache;
}

/** todas as combinações de tamanho k dentro de um grupo de dezenas */
function combs(ds: number[], k: number): number[] {
  const out: number[] = [];
  const rec = (ini: number, m: number, falta: number) => {
    if (!falta) { out.push(m); return; }
    for (let i = ini; i <= ds.length - falta; i++) rec(i + 1, m | B(ds[i]), falta - 1);
  };
  rec(0, 0, k);
  return out;
}

function lado(hist: Uint32Array, titulo: string, fixas: number[], variaveis: number[], ehEspelho: boolean): LadoResumo {
  const H = hist.length, b = base(hist), P = painel(hist, JANELA);
  const ds = [...fixas, ...variaveis].sort((x, y) => x - y), n = ds.length;
  const mG = toMask(ds), mF = toMask(fixas), F = fixas.length;
  const itens: ItemResumo[] = [];

  // --- premiação: o melhor jogo do fechamento completo deste grupo, concurso a concurso ---
  const premios: PremioResumo[] = [];
  let premiacao = '';
  if (n >= 15) {
    const melhor = (i: number) => pc(hist[i] & mF) + Math.min(15 - F, pc(hist[i] & mG & ~mF));
    const vezes = new Int32Array(16), ultimo = new Int32Array(16).fill(-1);
    let premiados = 0, ultPremio = -1, jejumRec = 0;
    for (let i = 0; i < H; i++) {
      const x = melhor(i);
      vezes[x]++; ultimo[x] = i;
      if (x >= 11) { jejumRec = Math.max(jejumRec, i - ultPremio - 1); ultPremio = i; premiados++; }
    }
    const jejum = H - 1 - ultPremio;
    jejumRec = Math.max(jejumRec, jejum);
    for (let p = 15; p >= 11; p--) premios.push({ pontos: p, vezes: vezes[p], ultimo: ultimo[p] >= 0 ? ultimo[p] + 1 : null });
    premiacao = n === 15
      ? `Se você tivesse jogado estas 15 dezenas em todos os ${fmt(H)} concursos:`
      : `Se você tivesse jogado o fechamento completo destas ${n} dezenas${F ? ` (${F} fixas)` : ''} em todos os ${fmt(H)} concursos, o melhor jogo teria feito:`;
    itens.push({ rotulo: 'Concursos com prêmio (11 ou mais)', valor: `${fmt(premiados)} de ${fmt(H)} (${pct(premiados / H)})`, tom: premiados ? 'bom' : undefined });
    if (premiados) {
      const ult = ultPremio + 1;
      itens.push({
        rotulo: 'Concursos seguidos sem prêmio, agora', valor: jejum ? conc(jejum) : `premiou no último (${ult})`,
        nota: `O maior jejum de prêmio deste grupo foi de ${conc(jejumRec)}.`,
        recorde: jejum > 0 && jejum >= jejumRec, tom: jejum > 0 && jejum >= jejumRec ? 'atencao' : undefined,
      });
    }
    if (vezes[15]) itens.push({ rotulo: 'Já fez 15 pontos', valor: vez(vezes[15]), nota: `Última vez: concurso ${ultimo[15] + 1}.`, recorde: true, tom: 'bom' });
    else if (vezes[14]) itens.push({ rotulo: 'Maior prêmio no histórico', valor: '14 pontos', nota: `${vez(vezes[14])}, a última no concurso ${ultimo[14] + 1}.`, tom: 'bom' });
  } else if (n > 0) {
    premiacao = ehEspelho
      ? `As ${n} ausentes não formam um jogo (precisa de 15). Veja como elas se comportam.`
      : `Escolha pelo menos 15 dezenas para ver a premiação que este grupo teria tido no histórico.`;
  }

  if (!n) return { titulo, dezenas: [], premios, premiacao: ehEspelho ? 'Nenhuma dezena ausente: as 25 estão marcadas.' : 'Marque dezenas no volante para ver o resumo.', itens };

  // --- o grupo nos sorteios ---
  const dentro = (i: number) => pc(hist[i] & mG);
  let soma = 0, maxD = 0, minD = 15;
  for (let i = 0; i < H; i++) { const x = dentro(i); soma += x; if (x > maxD) maxD = x; if (x < minD) minD = x; }
  const media = soma / H, esperado = (15 * n) / 25, agora = dentro(H - 1);
  let desde = -1; // último concurso anterior com resultado tão extremo quanto o de agora
  const alto = agora >= media;
  for (let i = H - 2; i >= 0; i--) if (alto ? dentro(i) >= agora : dentro(i) <= agora) { desde = i + 1; break; }
  const extremo = n < 25 && (agora === maxD || agora === minD) && minD !== maxD;
  itens.push({
    rotulo: `Saíram no último concurso (${H})`, valor: `${agora} de ${Math.min(15, n)}`,
    nota: extremo ? `${alto ? 'Maior' : 'Menor'} quantidade de todo o histórico${desde > 0 ? ` (igual ao concurso ${desde})` : ''}.`
      : desde > 0 && H - desde > 20 ? `${alto ? 'Tantas' : 'Tão poucas'} assim não saíam desde o concurso ${desde}.` : undefined,
    recorde: extremo || (desde > 0 && H - desde > 50),
  });
  const ult10: number[] = []; for (let i = Math.max(0, H - 10); i < H; i++) ult10.push(dentro(i));
  itens.push({
    rotulo: 'Sorteadas do grupo por concurso', valor: `${num(media, 2)} em média`,
    nota: `Pelo acaso seria ${num(esperado, 2)}. Últimos 10: ${ult10.join(' · ')}.`,
    tom: media - esperado > 0.05 ? 'bom' : media - esperado < -0.05 ? 'atencao' : undefined,
  });

  // todas juntas (grupos pequenos)
  if (n <= 15 && n >= 2) {
    const c = n === 2 ? b.duplas.get(mG) : n === 3 ? b.trios.get(mG) : undefined;
    let vezes = 0, ultimo = -1, maior = 0;
    if (c) { vezes = c.vezes; ultimo = H - 1 - c.atraso; maior = c.recorde; }
    else { for (let i = 0; i < H; i++) if ((hist[i] & mG) === mG) { maior = Math.max(maior, i - ultimo - 1); ultimo = i; vezes++; } maior = Math.max(maior, H - 1 - ultimo); }
    const atraso = H - 1 - ultimo;
    if (vezes) itens.push({
      rotulo: `As ${n} saíram todas juntas`, valor: vez(vezes),
      nota: `Atraso agora: ${conc(atraso)} (recorde ${fmt(maior)}).`, recorde: atraso > 0 && atraso >= maior, tom: atraso > 0 && atraso >= maior ? 'atencao' : undefined,
    });
    else if (n <= 10) itens.push({ rotulo: `As ${n} saíram todas juntas`, valor: 'nunca aconteceu' });
  }

  // --- dezenas ---
  const dz = (d: number) => b.dz[d - 1];
  const porAtraso = [...ds].sort((x, y) => dz(y).atraso - dz(x).atraso || x - y);
  const top = porAtraso[0];
  const noRecorde = ds.filter((d) => dz(d).atraso > 0 && dz(d).atraso >= dz(d).recorde);
  itens.push({
    rotulo: 'Mais atrasada', valor: dz(top).atraso ? `${p2(top)} · ${conc(dz(top).atraso)}` : 'todas saíram no último',
    nota: dz(top).atraso ? `O recorde de atraso da ${p2(top)} é ${fmt(dz(top).recorde)}.${perto(dz(top).atraso, dz(top).recorde)}` : undefined,
    tom: dz(top).atraso < dz(top).recorde && perto(dz(top).atraso, dz(top).recorde) ? 'atencao' : undefined,
    recorde: dz(top).atraso > 0 && dz(top).atraso >= dz(top).recorde,
  });
  if (noRecorde.length && !(noRecorde.length === 1 && noRecorde[0] === top))
    itens.push({ rotulo: 'No recorde de atraso', valor: lista(noRecorde), nota: noRecorde.map((d) => `${p2(d)}: ${dz(d).atraso}`).join(' · '), recorde: true });
  const rec = (d: number) => P.dezenas[d - 1].recentes;
  const quentes = [...ds].sort((x, y) => rec(y) - rec(x) || x - y), frias = [...ds].sort((x, y) => rec(x) - rec(y) || x - y);
  if (n >= 2) {
    itens.push({ rotulo: `Mais quente (últimos ${JANELA})`, valor: `${p2(quentes[0])} · saiu ${rec(quentes[0])} de ${JANELA}`, recorde: rec(quentes[0]) === JANELA, nota: rec(quentes[0]) === JANELA ? 'Saiu em todos os últimos concursos.' : undefined });
    itens.push({ rotulo: `Mais fria (últimos ${JANELA})`, valor: `${p2(frias[0])} · saiu ${rec(frias[0])} de ${JANELA}` });
  }
  const seg = [...ds].sort((x, y) => b.seguidas[y - 1] - b.seguidas[x - 1] || x - y)[0];
  if (b.seguidas[seg - 1] >= 3) {
    const s = b.seguidas[seg - 1], r = b.recSeguidas[seg - 1];
    itens.push({ rotulo: 'Saindo seguida', valor: `${p2(seg)} · ${conc(s)}`, nota: `O recorde dela é ${fmt(r)} seguidos.`, recorde: s >= r });
  }
  if (n >= 2) {
    const mais = [...ds].sort((x, y) => dz(y).vezes - dz(x).vezes || x - y)[0], menos = [...ds].sort((x, y) => dz(x).vezes - dz(y).vezes || x - y)[0];
    itens.push({ rotulo: 'Mais e menos sorteada na história', valor: `${p2(mais)} (${fmt(dz(mais).vezes)}) · ${p2(menos)} (${fmt(dz(menos).vezes)})`, recorde: dz(mais).rank === 1 || dz(menos).rank === 25, nota: dz(mais).rank === 1 ? `A ${p2(mais)} é a dezena que mais saiu entre as 25.` : dz(menos).rank === 25 ? `A ${p2(menos)} é a dezena que menos saiu entre as 25.` : undefined });
  }

  // --- duplas e trios dentro do grupo ---
  const juntas = (k: 2 | 3, nome: string, totalTodas: number) => {
    const mapa = k === 2 ? b.duplas : b.trios;
    const cs = combs(ds, k).map((m) => mapa.get(m)!);
    if (!cs.length) return;
    const mv = cs.reduce((a, x) => (x.vezes > a.vezes ? x : a));
    itens.push({
      rotulo: `${nome} que mais saiu junto`, valor: `${lista(toNums(mv.m))} · ${vez(mv.vezes)}`,
      nota: mv.rank === 1 ? `É ${k === 2 ? 'a dupla' : 'o trio'} que mais saiu em toda a história (entre ${k === 2 ? 'as' : 'os'} ${fmt(totalTodas)}).`
        : `${mv.rank}${k === 2 ? 'ª dupla' : 'º trio'} que mais saiu, entre ${k === 2 ? 'as' : 'os'} ${fmt(totalTodas)} possíveis.`, recorde: mv.rank === 1,
    });
    const at = cs.reduce((a, x) => (x.atraso > a.atraso ? x : a));
    if (at.atraso > 0) itens.push({
      rotulo: `${nome} mais atrasad${k === 2 ? 'a' : 'o'}`, valor: `${lista(toNums(at.m))} · ${conc(at.atraso)}`,
      nota: `Recorde de atraso ${k === 2 ? 'desta dupla' : 'deste trio'}: ${fmt(at.recorde)}.${perto(at.atraso, at.recorde)}`, recorde: at.atraso >= at.recorde,
      tom: at.atraso < at.recorde && perto(at.atraso, at.recorde) ? 'atencao' : undefined,
    });
    const quebrando = cs.filter((x) => x.atraso > 0 && x.atraso >= x.recorde && x !== at).sort((a, b) => b.atraso - a.atraso);
    if (quebrando.length) itens.push({
      rotulo: `Outr${k === 2 ? 'as duplas' : 'os trios'} no recorde de atraso`, valor: String(quebrando.length), recorde: true,
      nota: quebrando.slice(0, 4).map((x) => `${lista(toNums(x.m))} (${x.atraso})`).join(' · ') + (quebrando.length > 4 ? ' …' : ''),
    });
  };
  if (n >= 2 && n <= 24) juntas(2, 'Dupla', 300);
  if (n >= 3 && n <= 24) juntas(3, 'Trio', 2300);

  // --- ciclo ---
  if (!P.ciclo.fechouAgora && P.ciclo.faltam.length) {
    const no = P.ciclo.faltam.filter((d) => ds.includes(d));
    itens.push({ rotulo: `Faltam sair no ciclo ${P.ciclo.numero}`, valor: `${no.length} de ${P.ciclo.faltam.length} estão no grupo`, nota: no.length ? lista(no) : undefined, tom: no.length ? 'bom' : undefined });
  }

  // --- perfil ---
  const pares = ds.filter((d) => d % 2 === 0).length;
  itens.push({
    rotulo: 'Perfil', valor: `${pares} pares · ${n - pares} ímpares · ${ds.filter((d) => PRIMOS.has(d)).length} primos`,
    nota: `Moldura ${ds.filter((d) => MOLDURA.has(d)).length} · miolo ${ds.filter((d) => !MOLDURA.has(d)).length} · soma ${ds.reduce((s, d) => s + d, 0)}`,
  });

  // recordes primeiro, mantendo a ordem de importância
  const ordenados = [...itens.filter((i) => i.recorde), ...itens.filter((i) => !i.recorde)];
  return { titulo, dezenas: ds, premios, premiacao, itens: ordenados };
}

export function resumir(hist: Uint32Array, fixas: number[], variaveis: number[]): Resumo {
  const esc = new Set([...fixas, ...variaveis]);
  const fora = Array.from({ length: 25 }, (_, i) => i + 1).filter((d) => !esc.has(d));
  return {
    concurso: hist.length, janela: JANELA,
    selecionadas: lado(hist, 'Dezenas escolhidas', fixas, variaveis, false),
    ausentes: esc.size ? lado(hist, 'Espelho: as ausentes', [], fora, true) : null,
  };
}
