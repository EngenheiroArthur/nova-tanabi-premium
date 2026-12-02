// Proteções contra abuso: limite de pedidos por aparelho (IP) e de gerações ao mesmo tempo.
// Tudo em memória: zera quando o servidor reinicia, o que basta para a versão de teste.
import type { IncomingMessage } from 'node:http';

/**
 * IP de quem fez o pedido. Pelo link público, o pedido chega do cloudflared rodando no próprio
 * computador (127.0.0.1) e o IP real vem no cabeçalho cf-connecting-ip. Só confiamos nesse
 * cabeçalho quando o pedido veio do próprio computador; de fora, ele poderia ser inventado.
 */
export function ipDe(req: IncomingMessage): string {
  const direto = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
  const local = direto === '127.0.0.1' || direto === '::1';
  const cf = req.headers['cf-connecting-ip'];
  return local && typeof cf === 'string' && cf.length < 64 ? cf : direto;
}

/** Janela deslizante simples: no máximo `max` eventos por `janelaMs` para cada chave. */
export class Limitador {
  private marcas = new Map<string, number[]>();
  private max: number; private janelaMs: number;
  constructor(max: number, janelaMs: number) { this.max = max; this.janelaMs = janelaMs; }

  private recentes(chave: string, agora: number) {
    const l = (this.marcas.get(chave) ?? []).filter((t) => t > agora - this.janelaMs);
    if (l.length) this.marcas.set(chave, l); else this.marcas.delete(chave);
    return l;
  }

  /** Já passou do limite? (não conta este pedido) */
  estourou(chave: string, agora = Date.now()) { return this.recentes(chave, agora).length >= this.max; }

  /** Conta um evento. Devolve true se ainda está dentro do limite. */
  contar(chave: string, agora = Date.now()) {
    const l = this.recentes(chave, agora);
    if (l.length >= this.max) return false;
    l.push(agora); this.marcas.set(chave, l);
    return true;
  }

  /** Limpa chaves antigas para a memória não crescer. */
  faxina(agora = Date.now()) { for (const k of [...this.marcas.keys()]) this.recentes(k, agora); }
}

export interface Limites {
  /** pedidos por minuto, por IP, em qualquer rota da API */
  porMinuto: number;
  /** pedidos por minuto, por IP, nas rotas que fazem muita conta */
  pesadosPorMinuto: number;
  /** tentativas de código erradas por IP a cada 15 minutos */
  errosLogin: number;
  /** tentativas de código erradas somando todos os IPs a cada 15 minutos (freia ataques espalhados) */
  errosLoginGeral: number;
  /** gerações de jogos rodando ao mesmo tempo no servidor */
  geracoesSimultaneas: number;
  /** tempo máximo de uma geração (ms) */
  tempoMaxGeracao: number;
}

export const LIMITES_PADRAO: Limites = {
  porMinuto: 240,
  pesadosPorMinuto: 30,
  errosLogin: 10,
  errosLoginGeral: 200,
  geracoesSimultaneas: 2,
  tempoMaxGeracao: 120_000,
};
