// Prêmios do último concurso (acumulou? quantos ganhadores?) e estimativa do próximo, da API da CAIXA.
// Fica num arquivo à parte (premio.json): é informação para o jogador, não entra nas contas do app.
export interface Faixa { acertos: number; ganhadores: number; premio: number }
export interface Premio {
  concurso: number; data: string; acumulou: boolean;
  faixas: Faixa[];
  /** cidades/canais dos ganhadores de 15 pontos */
  locais: string[];
  proximo: { concurso: number; data: string; estimativa: number };
}

const num = (x: unknown) => (typeof x === 'number' ? x : Number(String(x ?? '').replace(/\./g, '').replace(',', '.'))) || 0;

export function premioDe(j: any): Premio {
  const concurso = Number(j.numero);
  if (!Number.isInteger(concurso) || concurso < 1) throw new Error('resposta da CAIXA sem número do concurso');
  const faixas: Faixa[] = (j.listaRateioPremio ?? []).map((f: any) => ({
    acertos: parseInt(String(f.descricaoFaixa ?? ''), 10) || 16 - Number(f.faixa), ganhadores: num(f.numeroDeGanhadores), premio: num(f.valorPremio),
  })).filter((f: Faixa) => f.acertos >= 11 && f.acertos <= 15).sort((a: Faixa, b: Faixa) => b.acertos - a.acertos);
  const g15 = faixas.find((f) => f.acertos === 15)?.ganhadores ?? 0;
  const locais = (j.listaMunicipioUFGanhadores ?? []).map((l: any) => {
    const m = String(l.municipio ?? '').trim(), uf = String(l.uf ?? '').trim();
    const nome = /CANAL ELETR/i.test(m) ? 'Internet (canal eletrônico)' : uf && uf !== '--' ? `${m}/${uf}` : m;
    return Number(l.ganhadores) > 1 ? `${nome} (${l.ganhadores})` : nome;
  }).filter(Boolean);
  return {
    concurso, data: String(j.dataApuracao ?? ''), acumulou: j.acumulado === true || (faixas.length > 0 && g15 === 0),
    faixas, locais,
    proximo: { concurso: Number(j.numeroConcursoProximo) || concurso + 1, data: String(j.dataProximoConcurso ?? ''), estimativa: num(j.valorEstimadoProximoConcurso) },
  };
}
