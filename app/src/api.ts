// Cliente da API do servidor. O app nunca recebe a lógica dos filtros.
// Sem VITE_API_URL: usa o mesmo endereço do app (quando o servidor entrega o app) ou o servidor local.
const BASE = (import.meta.env.VITE_API_URL as string | undefined)
  ?? (location.protocol.startsWith('http') && location.port !== '5173' ? location.origin : 'http://localhost:8080');

export interface Resultado { concurso: number; data: string; dezenas: number[] }
export interface Dezena { dezena: number; total: number; recentes: number; atraso: number; seguidas: number; saiuNoUltimo: boolean; faltaNoCiclo: boolean; faltaNoCicloAusentes: boolean }
export interface Ciclo { numero: number; concursos: number; fechouAgora: boolean; faltam: number[] }
export interface Junta { dezenas: number[]; vezes: number; total: number }
export interface Juntas { janela: number; tamanhos: { k: number; nome: string; top: Junta[]; empatadas: number }[] }
export interface Painel { concurso: number; janela: number; dezenas: Dezena[]; ciclo: Ciclo; cicloAusentes: Ciclo; cicloInverso: { inicio: number; concursos: number; faltam: number[] }; repetidas: number | null; juntas?: Juntas }
export interface Perfil { pares: number; impares: number; soma: number; primos: number; moldura: number; centro: number }
export interface Atrasada { dezenas: number[]; atraso: number; recorde: number; vezes: number }
export interface Premio { concurso: number; data: string; acumulou: boolean; faixas: { acertos: number; ganhadores: number; premio: number }[]; locais: string[]; proximo: { concurso: number; data: string; estimativa: number } }
export interface Geral {
  concurso: number; data: string;
  premio?: Premio | null;
  /** sorteio que passou do horário e ainda não entrou (aviso para o cliente) */
  aguardando?: { concurso: number; data: string } | null;
  ultimo: { dezenas: number[]; perfil: Perfil; repetidas: number | null; voltaram: number[] };
  comum: { pares: number; soma: [number, number]; primos: number; moldura: number; repetidas: number };
  ciclo: { numero: number; concursos: number; fechouAgora: boolean; faltam: { dezena: number; atraso: number }[]; media: number; ultimos: number[] };
  inverso: { inicio: number; concursos: number; faltam: number[] };
  dezenasAtrasadas: Atrasada[]; duplasAtrasadas: Atrasada[]; triosAtrasados: Atrasada[];
  quentes: { dezena: number; vezes: number }[]; frias: { dezena: number; vezes: number }[]; seguidas: { dezena: number; seguidas: number }[];
}
export interface RespostaPergunta { entendi: string; janela: number; itens: { dezenas: number[]; vezes: number; atraso: number; texto: string }[]; dezenas: number[]; avisos: string[]; exemplos: string[] }
export interface ResumoUso { hoje: string; dias: { dia: string; pessoas: number; comCodigo: number; aberturas: number }[]; abas: { aba: string; vezes: number }[]; pessoas7: number; pessoas30: number }
export interface Consulta { dezenas: number[]; concursos: number; vezes: number; esperado: number; ultimos: { janela: number; vezes: number }[]; atraso: number; maiorAtraso: number; intervaloMedio: number | null; ultimoConcurso: number | null }
export interface Filtro { id: string; nome: string; cobertura: number | null; janela: number; ultimoPassou: boolean | null; liberado: boolean }
export interface CorteFiltro { id: string; nome: string; descricao: string; reprovados: number; base: number }
export interface RespostaJogos { matrizPura: number; filtrado: boolean; cortes?: CorteFiltro[]; cortesAmostra?: boolean; total: number; jogos: number[][]; truncado: boolean; matriz: string; premium: boolean; sorteados?: boolean }
export interface PedidoJogos { fixas: number[]; fora: number[]; tolerancia: number; matriz: '15' | '14' | 'colo'; desligados: string[]; quantidade?: number; usarFiltros?: boolean }

const lerToken = () => { try { return localStorage.getItem('ntp-token'); } catch { return null; } };
let token: string | null = (import.meta.env.VITE_DEV_TOKEN as string | undefined) ?? lerToken();
export const definirToken = (t: string | null) => {
  token = t;
  try { if (t) localStorage.setItem('ntp-token', t); else localStorage.removeItem('ntp-token'); } catch { /* navegador sem armazenamento */ }
};
export const temLogin = () => !!token;

async function req<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(BASE + caminho, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro ?? `erro ${r.status}`);
  return j as T;
}

export interface Info { rotulo: string; valor: string; nota?: string; tom?: 'bom' | 'atencao' }
export interface ItemResumo { rotulo: string; valor: string; nota?: string; recorde?: boolean; tom?: 'bom' | 'atencao' }
export interface LadoResumo { titulo: string; dezenas: number[]; premios: { pontos: number; vezes: number; ultimo: number | null }[]; premiacao: string; itens: ItemResumo[] }
export interface Resumo { concurso: number; janela: number; selecionadas: LadoResumo; ausentes: LadoResumo | null }
export interface Analise { concurso: number; dezenas: number; total: number; grupos: { titulo: string; itens: Info[] }[] }

export const api = {
  analise: (fixas: number[], variaveis: number[]) => req<Analise>('POST', '/v1/analise', { fixas, variaveis }),
  resumo: (fixas: number[], variaveis: number[]) => req<Resumo>('POST', '/v1/resumo', { fixas, variaveis }),
  ultimo: () => req<Resultado>('GET', '/v1/resultados/ultimo'),
  painel: () => req<Geral>('GET', '/v1/painel'),
  pergunta: (texto: string) => req<RespostaPergunta>('POST', '/v1/pergunta', { texto }),
  uso: (visitante: string, aba: string) => req<{ ok: boolean }>('POST', '/v1/uso', { visitante, aba }),
  atualizacao: () => req<SituacaoAtualizacao>('GET', '/v1/atualizacao'),
  resumoUso: () => req<ResumoUso>('GET', '/v1/uso'),
  historico: (ultimos: number) => req<{ concurso: number; data: string; dezenas: number[] }[]>('GET', `/v1/historico?ultimos=${ultimos}`),
  consulta: (dezenas: number[]) => req<Consulta>('POST', '/v1/consulta', { dezenas }),
  estudos: (janela: number | 'todos' = 15) => req<Painel>('GET', `/v1/estudos?janela=${janela}`),
  filtros: () => req<Filtro[]>('GET', '/v1/filtros'),
  entrar: (codigo: string) => req<{ token: string; nome: string; premium: boolean }>('POST', '/v1/entrar', { codigo }),
  conta: () => req<{ id: string; premium: boolean; validoAte?: string; expirou?: boolean; admin?: boolean }>('GET', '/v1/conta'),
  jogos: (p: PedidoJogos) => req<RespostaJogos>('POST', '/v1/jogos', p),
  conferir: (jogos: number[][], concurso?: number) => req<{ concurso: number; resultado: number[]; acertos: number[] }>('POST', '/v1/conferir', { jogos, concurso }),
};

export interface SituacaoAtualizacao { alerta: string; resumo: string; ultimaBusca: string | null; noApp: number; ultimoOficial: number | null; pendentes: { concurso: number; motivo: string; desde?: string }[] }
