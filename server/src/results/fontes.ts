// Fontes de resultados. A API oficial da Caixa só responde a acessos do Brasil:
// o atualizador precisa rodar num servidor hospedado no Brasil.
import { validar, type Fonte, type Resultado } from './types.ts';

type Fetch = typeof fetch;

export async function getJson(f: Fetch, url: string, timeoutMs = 20000): Promise<any> {
  const res = await f(url, {
    headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; NovaTanabiPremium/1.0)' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${url} respondeu ${res.status}`);
  return res.json();
}

/** API oficial do portal de loterias da Caixa. */
export function caixa(f: Fetch = fetch): Fonte {
  const base = 'https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil';
  const conv = (j: any): Resultado => validar({
    concurso: Number(j.numero),
    data: String(j.dataApuracao ?? ''),
    dezenas: (j.listaDezenas ?? j.dezenasSorteadasOrdemSorteio ?? []).map(Number),
  });
  return { nome: 'caixa', latest: async () => conv(await getJson(f, base)), get: async (n) => conv(await getJson(f, `${base}/${n}`)) };
}

/**
 * Segunda fonte, independente da Caixa, usada só para conferir.
 * Endereço configurável por LOTOFACIL_FONTE2_URL (padrão: projeto público loteriascaixa-api).
 */
export function segundaFonte(f: Fetch = fetch, base = process.env.LOTOFACIL_FONTE2_URL ?? 'https://loteriascaixa-api.herokuapp.com/api/lotofacil'): Fonte {
  const conv = (j: any): Resultado => validar({
    concurso: Number(j.concurso),
    data: String(j.data ?? ''),
    dezenas: (j.dezenas ?? []).map(Number),
  });
  return { nome: 'fonte2', latest: async () => conv(await getJson(f, `${base}/latest`)), get: async (n) => conv(await getJson(f, `${base}/${n}`)) };
}

/**
 * Terceira fonte (conferência reserva), independente das outras duas: API pública api.guidi.dev.br,
 * no mesmo formato da CAIXA. Endereço configurável por LOTOFACIL_FONTE3_URL.
 */
export function terceiraFonte(f: Fetch = fetch, base = process.env.LOTOFACIL_FONTE3_URL ?? 'https://api.guidi.dev.br/loteria/lotofacil'): Fonte {
  const conv = (j: any): Resultado => validar({
    concurso: Number(j.numero),
    data: String(j.dataApuracao ?? ''),
    dezenas: (j.listaDezenas ?? j.dezenasSorteadasOrdemSorteio ?? []).map(Number),
  });
  return { nome: 'fonte3', latest: async () => conv(await getJson(f, `${base}/ultimo`)), get: async (n) => conv(await getJson(f, `${base}/${n}`)) };
}
