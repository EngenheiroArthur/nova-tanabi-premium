// Situação da atualização de resultados, para a administração.
// A faixa de alerta só acende quando há problema de verdade: o resultado do sorteio não entrou
// até o fim das tentativas da noite (PRAZO, no dia seguinte ao sorteio), a busca deu erro
// (CAIXA fora do ar, dezenas divergentes) ou a rotina parou de rodar.
import type { Premio } from './premio.ts';

export interface Pendente { concurso: number; motivo: string; desde?: string }
export interface StatusAtualizacao { quando: string; noBanco: number; ultimoOficial: number | null; pendentes: Pendente[] }
export interface Situacao {
  /** texto da faixa vermelha; vazio = tudo normal */
  alerta: string;
  /** frase curta para a tela Conta */
  resumo: string;
  ultimaBusca: string | null;
  noApp: number;
  ultimoOficial: number | null;
  pendentes: Pendente[];
}

/** Hora (Brasília) do dia seguinte ao sorteio em que o resultado já deveria estar no app (última tentativa da noite: 1h30). */
export const PRAZO = '02:00';
const BRT = -3; // Brasília, sem horário de verão

/** dd/mm/aaaa do sorteio -> instante do prazo (dia seguinte, PRAZO em Brasília) */
export function prazoDe(data: string): Date | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data); if (!m) return null;
  const [h, mi] = PRAZO.split(':').map(Number);
  return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1] + 1, h - BRT, mi));
}

const motivoSimples = (m: string) => /^diverg/.test(m) ? 'uma fonte mostra dezenas diferentes da CAIXA; por segurança não foi gravado'
  : /^confer/.test(m) ? 'as fontes de conferência ainda não publicaram'
  : /^fonte oficial/.test(m) ? 'o site da CAIXA não respondeu' : m;
const quando = (iso?: string | null) => iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '?';

/** Sorteios que já passaram do PRAZO e não estão no app (o mesmo critério da faixa do administrador). */
export function atrasados(premio: Premio | null, noApp: number, agora = new Date()): { concurso: number; data: string }[] {
  const sorteios = premio ? [{ concurso: premio.concurso, data: premio.data }, { concurso: premio.proximo?.concurso, data: premio.proximo?.data }] : [];
  return sorteios.filter((s): s is { concurso: number; data: string } => {
    const limite = s.data ? prazoDe(s.data) : null;
    return !!s.concurso && s.concurso > noApp && !!limite && agora >= limite;
  });
}

/** Para os clientes: o sorteio atrasado mais antigo, sem detalhe técnico; null = nada a avisar. */
export const aguardandoResultado = (premio: Premio | null, noApp: number, agora = new Date()) => atrasados(premio, noApp, agora)[0] ?? null;

export function situacao(st: StatusAtualizacao | null, premio: Premio | null, noApp: number, agora = new Date()): Situacao {
  const pend = st?.pendentes ?? [];
  const base = { ultimaBusca: st?.quando ?? null, noApp, ultimoOficial: st?.ultimoOficial ?? null, pendentes: pend };
  const alertas: string[] = [];
  // 1) a busca deu problema (não é só atraso das fontes)
  for (const p of pend) if (/^(diverg|fonte oficial)/.test(p.motivo)) alertas.push(`Concurso ${p.concurso}: ${motivoSimples(p.motivo)} (desde ${quando(p.desde)}).`);
  // 2) passou do prazo e o resultado do sorteio não entrou
  for (const s of atrasados(premio, noApp, agora)) {
    if (alertas.some((a) => a.startsWith(`Concurso ${s.concurso}:`))) continue;
    const p = pend.find((x) => x.concurso === s.concurso);
    alertas.push(`Concurso ${s.concurso} (sorteio de ${s.data}) ainda não entrou no app: ${p ? motivoSimples(p.motivo) : 'a CAIXA ainda não publicou o resultado'}${p?.desde ? ` (esperando desde ${quando(p.desde)})` : ''}.`);
  }
  // 3) a rotina parou de rodar
  if (st?.quando && agora.getTime() - new Date(st.quando).getTime() > 26 * 3600e3) alertas.push(`A busca de resultados não roda desde ${quando(st.quando)}. Confira se o PC House está ligado.`);
  const resumo = alertas.length ? 'Precisa de atenção.'
    : pend.length ? `Concurso ${pend[0].concurso} aguardando conferência (${motivoSimples(pend[0].motivo)}). Ainda dentro do horário: entra sozinho.`
    : `Tudo em dia: concurso ${noApp} no app.`;
  return { ...base, alerta: alertas.join(' '), resumo };
}
