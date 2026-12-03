import type { Premio } from '../results/premio.ts';
// Estado carregado do disco: histórico, filtros, codinomes e plano grátis.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { carregar, mascaras } from '../results/store.ts';
import type { Resultado } from '../results/types.ts';
import { parseClg, autoUpdate, type Filter, type AcertosBase } from '../filters/clg.ts';
import { assignCodenames, publicView, type Codenames, type PublicFilter } from '../filters/public.ts';

export interface Contexto {
  resultados: Resultado[];
  hist: Uint32Array;
  filtros: Filter[];
  codinomes: Codenames;
  /** nomes reais dos filtros liberados no plano grátis */
  gratis: Set<string>;
  /** id público -> nome real (nunca enviado ao app) */
  porId: Map<string, string>;
  publicos: PublicFilter[];
  /** códigos de convite da versão de teste: código -> dados */
  convites: Map<string, Convite>;
  /** prêmios do último concurso e estimativa do próximo (premio.json), quando houver */
  premio: Premio | null;
}

export interface Convite {
  codigo: string; nome: string; premium: boolean;
  /** pode ver o contador de uso do app */
  admin?: boolean;
  /** teste com prazo: data/hora ISO; depois dela o código não entra mais e o Premium vira Grátis */
  validoAte?: string;
}

/** Convite com prazo vencido? */
export const venceu = (c: Convite, agora = Date.now()) => !!c.validoAte && Date.parse(c.validoAte) <= agora;

export async function carregarContexto(dir: URL): Promise<Contexto> {
  const ler = async (f: string) => readFile(new URL(f, dir), 'utf8');
  const resultados = await carregar(fileURLToPath(new URL('resultados.json', dir)));
  const hist = mascaras(resultados);
  const filtros = parseClg(await ler('filtros.clg'));
  const base = JSON.parse(await ler('acertos-base.json')) as AcertosBase;
  autoUpdate(filtros, hist, base);
  let atuais: Codenames = {};
  try { atuais = JSON.parse(await ler('codinomes.json')); } catch { /* primeiro uso */ }
  const codinomes = assignCodenames(filtros, atuais);
  if (JSON.stringify(codinomes) !== JSON.stringify(atuais)) await writeFile(new URL('codinomes.json', dir), JSON.stringify(codinomes, null, 2) + '\n');
  const gratis = new Set<string>(JSON.parse(await ler('plano-gratis.json')));
  const publicos = publicView(filtros, hist, codinomes);
  const porId = new Map<string, string>();
  filtros.filter((f) => f.kind !== 'other').forEach((f, i) => porId.set(publicos[i].id, f.name));
  let lista: Convite[] = [];
  try { lista = JSON.parse(await ler('convites.json')); } catch { /* sem convites */ }
  // ignora entradas mal formadas: um arquivo editado errado não pode derrubar o servidor
  if (!Array.isArray(lista)) lista = [];
  const convites = new Map(lista.filter((c) => c && typeof c.codigo === 'string').map((c) => [c.codigo.trim().toUpperCase(), c]));
  let premio: Premio | null = null;
  try { premio = JSON.parse(await ler('premio.json')); } catch { /* ainda não baixado */ }
  return { resultados, hist, filtros, codinomes, gratis, porId, publicos, convites, premio };
}
