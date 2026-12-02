// Estudos das dezenas (mesmas definições da Planilha Nova Tanabi).
import { B, pc, type Mask } from '../engine/bits.ts';

export interface Dezena {
  dezena: number;
  /** vezes que saiu no histórico */
  total: number;
  /** saiu nos últimos `janela` concursos */
  recentes: number;
  /** concursos seguidos sem sair */
  atraso: number;
  /** concursos seguidos saindo */
  seguidas: number;
  saiuNoUltimo: boolean;
  faltaNoCiclo: boolean;
  faltaNoCicloAusentes: boolean;
}

export interface Painel {
  concurso: number;
  janela: number;
  dezenas: Dezena[];
  ciclo: { numero: number; concursos: number; fechouAgora: boolean; faltam: number[] };
  cicloAusentes: { numero: number; concursos: number; fechouAgora: boolean; faltam: number[] };
  /** Ciclo inverso: do último concurso para trás, a maior sequência que ainda não tem as 25 dezenas */
  cicloInverso: { inicio: number; concursos: number; faltam: number[] };
  /** quantas dezenas do último concurso repetiram do anterior */
  repetidas: number | null;
}

const ALL = (1 << 25) - 1;

/** Ciclo: começa vazio; quando as 25 dezenas aparecem, fecha e o próximo começa no concurso seguinte. */
function ciclo(hist: Uint32Array, inverter: boolean) {
  let visto = 0, numero = 1, inicio = 0, fechouAgora = false;
  for (let i = 0; i < hist.length; i++) {
    if (fechouAgora) { visto = 0; numero++; inicio = i; }
    visto |= inverter ? ~hist[i] & ALL : hist[i];
    fechouAgora = visto === ALL;
  }
  const faltam: number[] = [];
  if (!fechouAgora) for (let n = 1; n <= 25; n++) if (!(visto & B(n))) faltam.push(n);
  return { numero, concursos: hist.length - inicio, fechouAgora, faltam };
}

/** Ciclo inverso: soma os concursos do último para trás até faltar o mínimo antes de completar as 25. */
export function cicloInverso(hist: Uint32Array) {
  let u = 0, antes = 0, k = 0;
  for (let i = hist.length - 1; i >= 0; i--) { antes = u; u |= hist[i]; k++; if (u === ALL) break; }
  const concursos = u === ALL ? k - 1 : k, vistas = u === ALL ? antes : u;
  const faltam: number[] = [];
  for (let n = 1; n <= 25; n++) if (!(vistas & B(n))) faltam.push(n);
  return { inicio: hist.length - concursos + 1, concursos, faltam };
}

export function painel(hist: Uint32Array, janela = 15): Painel {
  const n = hist.length;
  if (!n) throw new Error('histórico vazio');
  const c = ciclo(hist, false), a = ciclo(hist, true);
  const dezenas: Dezena[] = [];
  for (let d = 1; d <= 25; d++) {
    const b = B(d);
    let total = 0, recentes = 0, atraso = 0, seguidas = 0;
    for (let i = 0; i < n; i++) if (hist[i] & b) { total++; if (i >= n - janela) recentes++; }
    for (let i = n - 1; i >= 0 && !(hist[i] & b); i--) atraso++;
    for (let i = n - 1; i >= 0 && hist[i] & b; i--) seguidas++;
    dezenas.push({
      dezena: d, total, recentes, atraso, seguidas,
      saiuNoUltimo: !!(hist[n - 1] & b),
      faltaNoCiclo: c.fechouAgora || c.faltam.includes(d),
      faltaNoCicloAusentes: a.fechouAgora || a.faltam.includes(d),
    });
  }
  return { concurso: n, janela, dezenas, ciclo: c, cicloAusentes: a, cicloInverso: cicloInverso(hist), repetidas: n > 1 ? pc(hist[n - 1] & hist[n - 2]) : null };
}

/** Acertos de cada jogo contra um resultado. */
export const conferir = (jogos: Mask[], resultado: Mask) => jogos.map((j) => pc(j & resultado));
