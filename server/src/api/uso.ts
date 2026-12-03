// Contador de uso anônimo: quantas pessoas abriram o app por dia, quantas entraram com código
// e quais telas são mais usadas. Não guarda nome, IP nem código: só resumos (hash curto) por dia.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';

export const ABAS = ['painel', 'pergunte', 'resultado', 'estudos', 'filtros', 'jogos', 'conta'] as const;
const DIAS_GUARDADOS = 120;

interface Dia { v: string[]; c: string[]; abas: Record<string, number> }
export interface ResumoUso {
  hoje: string;
  dias: { dia: string; pessoas: number; comCodigo: number; aberturas: number }[];
  abas: { aba: string; vezes: number }[];
  pessoas7: number; pessoas30: number;
}

const curto = (s: string) => createHash('sha256').update(s).digest('base64url').slice(0, 12);
export const diaBrasil = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

export class ContadorUso {
  private dias: Record<string, Dia> = {};
  private timer: NodeJS.Timeout | null = null;
  private arquivo?: string;
  constructor(arquivo?: string) {
    this.arquivo = arquivo;
    if (arquivo) try { this.dias = JSON.parse(readFileSync(arquivo, 'utf8')); } catch { /* primeiro uso */ }
  }

  registrar(visitante: string, codigo: string | null, aba: string, agora = Date.now()) {
    const dia = diaBrasil(agora);
    const d = (this.dias[dia] ??= { v: [], c: [], abas: {} });
    const v = curto(visitante);
    if (!d.v.includes(v)) d.v.push(v);
    if (codigo) { const c = curto(codigo); if (!d.c.includes(c)) d.c.push(c); }
    d.abas[aba] = (d.abas[aba] ?? 0) + 1;
    this.agendarGravacao();
  }

  resumo(agora = Date.now()): ResumoUso {
    const ordem = Object.keys(this.dias).sort().reverse();
    const ultimos = (n: number) => ordem.filter((d) => d > diaBrasil(agora - n * 86400_000));
    const unicos = (ds: string[]) => new Set(ds.flatMap((d) => this.dias[d].v)).size;
    const abas: Record<string, number> = {};
    for (const d of ultimos(30)) for (const [a, n] of Object.entries(this.dias[d].abas)) abas[a] = (abas[a] ?? 0) + n;
    return {
      hoje: diaBrasil(agora),
      dias: ordem.slice(0, 30).map((d) => ({ dia: d, pessoas: this.dias[d].v.length, comCodigo: this.dias[d].c.length, aberturas: Object.values(this.dias[d].abas).reduce((a, b) => a + b, 0) })),
      abas: Object.entries(abas).map(([aba, vezes]) => ({ aba, vezes })).sort((a, b) => b.vezes - a.vezes),
      pessoas7: unicos(ultimos(7)), pessoas30: unicos(ultimos(30)),
    };
  }

  private agendarGravacao() {
    if (!this.arquivo || this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; void this.gravar(); }, 30_000);
    this.timer.unref();
  }

  async gravar() {
    if (!this.arquivo) return;
    const ordem = Object.keys(this.dias).sort();
    for (const d of ordem.slice(0, Math.max(0, ordem.length - DIAS_GUARDADOS))) delete this.dias[d];
    const tmp = this.arquivo + '.tmp';
    try { await writeFile(tmp, JSON.stringify(this.dias)); await rename(tmp, this.arquivo); } catch (e) { console.error('uso: não gravou', e); }
  }
}
