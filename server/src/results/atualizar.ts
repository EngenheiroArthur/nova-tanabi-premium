import { iguais, type Fonte, type Resultado } from './types.ts';

export interface Relatorio {
  adicionados: number[];
  /** concursos que não puderam ser confirmados (fonte fora do ar ou divergência) */
  pendentes: Array<{ concurso: number; motivo: string }>;
  ultimoOficial: number | null;
}

/**
 * Busca na fonte oficial os concursos que faltam e só aceita cada um se uma das fontes de conferência
 * mostrar as mesmas dezenas (dupla conferência sempre). Se uma fonte de conferência estiver fora do ar
 * ou atrasada, tenta a próxima. Qualquer divergência barra o concurso, mesmo que outra fonte concorde.
 * Para no primeiro concurso não confirmado, para nunca deixar buracos no histórico.
 */
export async function atualizar(hist: Resultado[], oficial: Fonte, conferencia: Fonte | Fonte[]): Promise<Relatorio> {
  const confs = Array.isArray(conferencia) ? conferencia : [conferencia];
  const rel: Relatorio = { adicionados: [], pendentes: [], ultimoOficial: null };
  let ultimo: Resultado;
  try { ultimo = await oficial.latest(); } catch (e) {
    rel.pendentes.push({ concurso: hist.length + 1, motivo: `fonte oficial indisponível: ${(e as Error).message}` });
    return rel;
  }
  // o endereço "último" da Caixa às vezes fica horas atrasado (13/12/2026: mostrava o 3852 com o 3853 já publicado
  // pelo número). Tenta os números seguintes direto antes de desistir.
  for (let tentativas = 0; tentativas < 5; tentativas++) {
    let prox: Resultado;
    try { prox = await oficial.get(ultimo.concurso + 1); } catch { break; }
    if (prox.concurso !== ultimo.concurso + 1) break;
    ultimo = prox;
  }
  rel.ultimoOficial = ultimo.concurso;
  for (let n = hist.length + 1; n <= ultimo.concurso; n++) {
    let a: Resultado;
    try { a = n === ultimo.concurso ? ultimo : await oficial.get(n); } catch (e) {
      rel.pendentes.push({ concurso: n, motivo: `fonte oficial: ${(e as Error).message}` }); break;
    }
    const falhas: string[] = [];
    let confirmou = false, divergiu = '';
    for (const c of confs) {
      let b: Resultado;
      try { b = await c.get(n); } catch (e) { falhas.push(`${c.nome}: ${(e as Error).message}`); continue; }
      if (!iguais(a, b)) { divergiu = `divergência: ${oficial.nome} ${a.dezenas.join(' ')} x ${c.nome} ${b.dezenas.join(' ')}`; break; }
      confirmou = true;
    }
    if (divergiu) { rel.pendentes.push({ concurso: n, motivo: divergiu }); break; }
    if (!confirmou) { rel.pendentes.push({ concurso: n, motivo: `conferência indisponível: ${falhas.join(' | ')}` }); break; }
    hist.push(a); rel.adicionados.push(n);
  }
  return rel;
}
