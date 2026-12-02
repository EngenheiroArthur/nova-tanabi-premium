import { iguais, type Fonte, type Resultado } from './types.ts';

export interface Relatorio {
  adicionados: number[];
  /** concursos que não puderam ser confirmados (fonte fora do ar ou divergência) */
  pendentes: Array<{ concurso: number; motivo: string }>;
  ultimoOficial: number | null;
}

/**
 * Busca na fonte oficial os concursos que faltam e só aceita cada um se a conferência
 * bater. Para no primeiro concurso não confirmado, para nunca deixar buracos no histórico.
 */
export async function atualizar(hist: Resultado[], oficial: Fonte, conferencia: Fonte): Promise<Relatorio> {
  const rel: Relatorio = { adicionados: [], pendentes: [], ultimoOficial: null };
  let ultimo: Resultado;
  try { ultimo = await oficial.latest(); } catch (e) {
    rel.pendentes.push({ concurso: hist.length + 1, motivo: `fonte oficial indisponível: ${(e as Error).message}` });
    return rel;
  }
  rel.ultimoOficial = ultimo.concurso;
  for (let n = hist.length + 1; n <= ultimo.concurso; n++) {
    let a: Resultado, b: Resultado;
    try { a = n === ultimo.concurso ? ultimo : await oficial.get(n); } catch (e) {
      rel.pendentes.push({ concurso: n, motivo: `fonte oficial: ${(e as Error).message}` }); break;
    }
    try { b = await conferencia.get(n); } catch (e) {
      rel.pendentes.push({ concurso: n, motivo: `conferência indisponível: ${(e as Error).message}` }); break;
    }
    if (!iguais(a, b)) {
      rel.pendentes.push({ concurso: n, motivo: `divergência: ${oficial.nome} ${a.dezenas.join(' ')} x ${conferencia.nome} ${b.dezenas.join(' ')}` }); break;
    }
    hist.push(a); rel.adicionados.push(n);
  }
  return rel;
}
