// Armazenamento simples em arquivo JSON. Será trocado por banco (Supabase) quando o backend existir.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { toMask } from '../engine/bits.ts';
import type { Resultado } from './types.ts';

export async function carregar(path: string): Promise<Resultado[]> {
  const lista = JSON.parse(await readFile(path, 'utf8')) as Resultado[];
  lista.forEach((r, i) => { if (r.concurso !== i + 1) throw new Error(`histórico fora de ordem na posição ${i + 1}`); });
  return lista;
}

export async function salvar(path: string, lista: Resultado[]): Promise<void> {
  const tmp = path + '.tmp';
  await writeFile(tmp, '[\n' + lista.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
  await rename(tmp, path);
}

/** Histórico em máscaras até o concurso `ate` (inclusive). */
export const mascaras = (lista: Resultado[], ate = lista.length) => Uint32Array.from(lista.slice(0, ate), (r) => toMask(r.dezenas));
