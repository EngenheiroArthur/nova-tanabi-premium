// O que o assinante pode ver de cada filtro: só o codinome e a margem de cobertura.
// Dezenas, faixas e regras nunca saem do servidor.
import type { Filter } from './clg.ts';
import { valueOf } from './clg.ts';
import { cicloFaltam, passaCiclo } from './ciclo.ts';

export interface PublicFilter {
  /** identificador estável, sem relação com o nome real */
  id: string;
  /** codinome mostrado ao assinante */
  nome: string;
  /** fração dos últimos `janela` concursos em que o resultado passou no filtro (0 a 1) */
  cobertura: number | null;
  janela: number;
  /** o concurso de referência passou no filtro? */
  ultimoPassou: boolean | null;
}

/** Mapa nome real -> codinome. Guardado só no servidor (data/codinomes.json). */
export type Codenames = Record<string, string>;

export const PEDRAS = [
  'Rubi', 'Safira', 'Esmeralda', 'Topázio', 'Ametista', 'Turmalina', 'Ágata', 'Jade', 'Ônix', 'Opala',
  'Granada', 'Citrino', 'Quartzo', 'Água-marinha', 'Diamante', 'Pérola', 'Coral', 'Âmbar', 'Jaspe', 'Lápis-lazúli',
  'Malaquita', 'Obsidiana', 'Peridoto', 'Rodolita', 'Espinélio', 'Alexandrita', 'Cornalina', 'Hematita', 'Kunzita', 'Morganita',
  'Tanzanita', 'Zircão', 'Turquesa', 'Calcedônia', 'Crisoprásio', 'Fluorita', 'Labradorita', 'Pirita', 'Sodalita', 'Amazonita',
  'Iolita', 'Larimar', 'Olho-de-tigre', 'Pedra-da-lua', 'Pedra-do-sol', 'Rodocrosita', 'Sugilita', 'Berilo', 'Cianita', 'Andaluzita',
  'Heliotrópio', 'Azurita', 'Serafinita', 'Celestita', 'Dioptásio', 'Euclásio', 'Granada Real', 'Jadeíta', 'Prehnita', 'Rubelita', 'Tsavorita',
];

/** Garante um codinome para cada filtro, sem trocar os já atribuídos. Devolve o mapa atualizado. */
export function assignCodenames(filters: Filter[], current: Codenames, pool: readonly string[] = PEDRAS): Codenames {
  const map: Codenames = { ...current };
  const used = new Set(Object.values(map));
  const free = pool.filter((p) => !used.has(p));
  let extra = 1;
  for (const f of filters) {
    if (f.kind === 'other' || map[f.name]) continue;
    map[f.name] = free.shift() ?? `Gema ${extra++}`;
  }
  return map;
}

/** Id estável e opaco a partir do codinome (não revela o nome real). */
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

export function publicView(filters: Filter[], hist: Uint32Array, names: Codenames, janela = 50, seqPairs = true): PublicFilter[] {
  const n = hist.length, L = Math.min(janela, n - 1);
  const out: PublicFilter[] = [];
  for (const f of filters) {
    if (f.kind === 'other') continue;
    const nome = names[f.name];
    if (!nome) throw new Error('filtro sem codinome');
    if (f.kind === 'ac') { out.push({ id: slug(nome), nome, cobertura: null, janela: L, ultimoPassou: null }); continue; }
    if (f.kind === 'ciclo') {
      // o grupo muda a cada concurso: cada resultado é conferido com o grupo da véspera
      const faltam = cicloFaltam(hist);
      let ok = 0;
      for (let j = n - L; j < n; j++) if (passaCiclo(hist[j], faltam[j])) ok++;
      out.push({ id: slug(nome), nome, cobertura: ok / L, janela: L, ultimoPassou: passaCiclo(hist[n - 1], faltam[n - 1]) });
      continue;
    }
    let ok = 0;
    for (let j = n - L; j < n; j++) {
      const v = valueOf(f, hist[j], hist[j - 1] ?? null, seqPairs);
      if (v != null && v >= f.min && v <= f.max) ok++;
    }
    const v = valueOf(f, hist[n - 1], hist[n - 2] ?? null, seqPairs);
    out.push({ id: slug(nome), nome, cobertura: ok / L, janela: L, ultimoPassou: v == null ? null : v >= f.min && v <= f.max });
  }
  return out;
}
