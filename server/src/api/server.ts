// API do app. Sem dependências: node:http.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Worker } from 'node:worker_threads';
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { toMask, pc, Cnk } from '../engine/bits.ts';
import { matrizPronta, LIMITE_NA_HORA } from '../engine/matrizes.ts';
import { painel, conferir } from '../studies/painel.ts';
import { analisar } from '../studies/analise.ts';
import { juntas } from '../studies/juntas.ts';
import { verificarToken, assinarToken, type Usuario } from '../auth/token.ts';
import { Assinaturas } from '../auth/assinaturas.ts';
import { preparar, gerar, ErroPedido, type PedidoJogos, type RespostaJogos, type Plano } from './jogos.ts';
import { perguntar, EXEMPLOS } from '../studies/pergunta.ts';
import { consultar, geral } from '../studies/geral.ts';
import { venceu, type Contexto } from './contexto.ts';

export interface Config {
  /** segredo HS256 dos tokens de login (JWT secret do Supabase) */
  segredoToken: string;
  /** valor esperado no cabeçalho Authorization do webhook do RevenueCat */
  segredoWebhook: string;
  /** gerar jogos numa thread separada (desligado nos testes) */
  usarWorker?: boolean;
  /** pasta com o app compilado (app/dist) para servir no mesmo endereço */
  pastaApp?: string;
  /** onde guardar as matrizes reduzidas já calculadas */
  pastaMatrizes?: string;
}

/** O que cada tipo de filtro olha, em linguagem simples. Não revela faixas nem quais dezenas. */
const DESCRICAO: Record<string, string> = {
  grp: 'Quantas dezenas de um grupo exclusivo o jogo tem',
  ult: 'Quantas dezenas repetem do último concurso',
  soma: 'Soma das dezenas do jogo',
  seq: 'Dezenas em sequência (vizinhas)',
  amp: 'Distância entre a menor e a maior dezena',
  csn: 'Posição do jogo na lista de todas as combinações',
  ac: 'Parecença com os resultados já sorteados',
};

class ErroHttp extends Error { status: number; constructor(status: number, msg: string) { super(msg); this.status = status; } }

const LIMITE_CORPO = 64 * 1024;

async function lerJson(req: IncomingMessage): Promise<any> {
  let tam = 0; const partes: Buffer[] = [];
  for await (const p of req) { tam += p.length; if (tam > LIMITE_CORPO) throw new ErroHttp(413, 'corpo grande demais'); partes.push(p); }
  try { return JSON.parse(Buffer.concat(partes).toString('utf8') || '{}'); } catch { throw new ErroHttp(400, 'JSON inválido'); }
}

function responder(res: ServerResponse, status: number, corpo: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(corpo));
}

const igualSeguro = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export function criarApi(ctx: () => Contexto, assinaturas: Assinaturas, cfg: Config) {
  const usuario = (req: IncomingMessage, obrigatorio: boolean): Usuario | null => {
    const h = req.headers.authorization ?? '';
    if (!h.startsWith('Bearer ')) { if (obrigatorio) throw new ErroHttp(401, 'faça login'); return null; }
    try { return verificarToken(h.slice(7), cfg.segredoToken); } catch { throw new ErroHttp(401, 'login inválido ou expirado'); }
  };
  const plano = (u: Usuario | null): Plano => {
    if (!u) return { premium: false };
    const conv = u.id.startsWith('convite:') ? ctx().convites.get(u.id.slice(8)) : undefined;
    if (u.id.startsWith('convite:') && !conv) throw new ErroHttp(401, 'convite cancelado');
    return { premium: conv ? conv.premium && !venceu(conv) : assinaturas.ehPremium(u.id) };
  };

  const gerarAsync = (args: Parameters<typeof gerar>): Promise<RespostaJogos> => {
    if (!cfg.usarWorker) return Promise.resolve(gerar(args[0], args[1], args[2], args[3], Math.random, cfg.pastaMatrizes));
    const [pr, filtros, hist, pl] = args;
    return new Promise((ok, falha) => {
      const w = new Worker(new URL('./worker.ts', import.meta.url), { workerData: { pr, filtros, hist, plano: pl, pastaMatrizes: cfg.pastaMatrizes } });
      w.once('message', ok); w.once('error', falha);
    });
  };

  async function rota(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://local');
    const c = ctx();
    const ultimo = c.resultados[c.resultados.length - 1];
    const chave = `${req.method} ${url.pathname}`;
    switch (chave) {
      case 'OPTIONS ' + url.pathname:
        res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST' });
        return res.end();
      case 'GET /v1/saude':
        return responder(res, 200, { ok: true, ultimoConcurso: ultimo.concurso });
      case 'GET /v1/resultados/ultimo':
        return responder(res, 200, ultimo);
      case 'GET /v1/resultados': {
        const desde = Math.max(1, Number(url.searchParams.get('desde') ?? ultimo.concurso - 99) || 1);
        return responder(res, 200, c.resultados.slice(desde - 1, desde - 1 + 500));
      }
      case 'GET /v1/painel':
        return responder(res, 200, geral(c.resultados, c.hist));
      case 'POST /v1/consulta': {
        const { dezenas } = await lerJson(req);
        if (!Array.isArray(dezenas) || dezenas.length < 1 || dezenas.length > 15 || new Set(dezenas).size !== dezenas.length || !dezenas.every((d) => Number.isInteger(d) && d >= 1 && d <= 25))
          throw new ErroHttp(400, 'escolha de 1 a 15 dezenas diferentes, de 1 a 25');
        return responder(res, 200, consultar(c.hist, dezenas));
      }
      case 'POST /v1/pergunta': {
        const { texto } = await lerJson(req);
        if (typeof texto !== 'string' || !texto.trim() || texto.length > 300) throw new ErroHttp(400, 'escreva o que você quer saber (até 300 letras)');
        return responder(res, 200, { ...perguntar(c.hist, texto), exemplos: EXEMPLOS });
      }
      case 'GET /v1/estudos': {
        const jp = url.searchParams.get('janela');
        const janela = jp === 'todos' ? c.hist.length : Math.min(c.hist.length, Math.max(5, Number(jp ?? 15) || 15));
        return responder(res, 200, { ...painel(c.hist, janela), juntas: juntas(c.hist, janela) });
      }
      case 'GET /v1/filtros': {
        const pl = plano(usuario(req, false));
        const nomes = [...c.porId.entries()];
        return responder(res, 200, c.publicos.map((p, i) => ({ ...p, liberado: pl.premium || c.gratis.has(nomes[i][1]) })));
      }
      case 'POST /v1/entrar': {
        const { codigo } = await lerJson(req);
        const conv = typeof codigo === 'string' ? c.convites.get(codigo.trim().toUpperCase()) : undefined;
        if (!conv) throw new ErroHttp(401, 'código de convite inválido');
        if (venceu(conv)) throw new ErroHttp(401, 'este código de teste já expirou');
        const token = assinarToken({ sub: `convite:${conv.codigo.trim().toUpperCase()}`, nome: conv.nome, exp: Math.floor(Date.now() / 1000) + 30 * 86400 }, cfg.segredoToken);
        return responder(res, 200, { token, nome: conv.nome, premium: conv.premium, validoAte: conv.validoAte });
      }
      case 'GET /v1/conta': {
        const u = usuario(req, true)!;
        const conv = u.id.startsWith('convite:') ? c.convites.get(u.id.slice(8)) : undefined;
        return responder(res, 200, { id: u.id, premium: plano(u).premium, validoAte: conv?.premium ? conv.validoAte : undefined, expirou: conv ? venceu(conv) : false });
      }
      case 'POST /v1/jogos': {
        const u = usuario(req, true)!;
        const pl = plano(u);
        const pedido = (await lerJson(req)) as PedidoJogos;
        const pr = preparar(pedido, pl, c.filtros, c.gratis, c.porId);
        const nv = pr.vb.length, k = 15 - pc(pr.fx);
        if (pr.matriz === 'colo' && Cnk(nv, k) > LIMITE_NA_HORA && !matrizPronta(nv, k, cfg.pastaMatrizes))
          throw new ErroHttp(409, 'Esta matriz de 14 pontos ainda está sendo preparada no servidor. Tente com menos dezenas variáveis ou daqui a pouco.');
        const r = await gerarAsync([pr, c.filtros, c.hist, pl]);
        // troca o nome real pelo codinome e uma descrição curta do que o filtro olha (sem limites nem grupos)
        const pub = new Map([...c.porId.entries()].map(([id, nome]) => [nome, { id, nome: c.publicos.find((p) => p.id === id)!.nome }]));
        const cortes = r.cortes?.map((x) => ({ ...pub.get(x.nome)!, descricao: DESCRICAO[x.kind] ?? 'Filtro exclusivo', reprovados: x.reprovados, base: x.base }));
        return responder(res, 200, { ...r, cortes });
      }
      case 'POST /v1/analise': {
        const corpo = await lerJson(req);
        const ok = (v: unknown) => Array.isArray(v) && v.every((d) => Number.isInteger(d) && d >= 1 && d <= 25);
        if (!ok(corpo.fixas ?? []) || !ok(corpo.variaveis ?? [])) throw new ErroHttp(400, 'use dezenas de 1 a 25');
        const fixas = [...new Set(corpo.fixas as number[] ?? [])], variaveis = [...new Set(corpo.variaveis as number[] ?? [])].filter((d) => !fixas.includes(d));
        if (fixas.length > 15 || fixas.length + variaveis.length < 15) throw new ErroHttp(400, 'escolha de 15 a 25 dezenas, com no máximo 15 fixas');
        return responder(res, 200, analisar(c.hist, fixas, variaveis));
      }
      case 'POST /v1/conferir': {
        const pl = plano(usuario(req, false));
        const corpo = await lerJson(req);
        const jogos: number[][] = corpo.jogos;
        const n = Number(corpo.concurso ?? ultimo.concurso);
        if (!Array.isArray(jogos) || !jogos.length) throw new ErroHttp(400, 'envie a lista de jogos');
        if (!pl.premium && jogos.length > 10) throw new ErroHttp(403, 'no plano grátis, confira até 10 jogos por vez');
        if (jogos.length > 5000) throw new ErroHttp(400, 'no máximo 5000 jogos');
        if (jogos.some((j) => !Array.isArray(j) || j.length < 15 || j.length > 20 || j.some((d) => !Number.isInteger(d) || d < 1 || d > 25))) throw new ErroHttp(400, 'cada jogo deve ter de 15 a 20 dezenas de 1 a 25');
        const r = c.resultados[n - 1];
        if (!r) throw new ErroHttp(404, `concurso ${n} ainda não está no histórico`);
        return responder(res, 200, { concurso: n, resultado: r.dezenas, acertos: conferir(jogos.map(toMask), toMask(r.dezenas)) });
      }
      case 'POST /v1/webhooks/revenuecat': {
        if (!igualSeguro(req.headers.authorization ?? '', cfg.segredoWebhook)) throw new ErroHttp(401, 'não autorizado');
        const corpo = await lerJson(req);
        if (!corpo.event?.app_user_id || !corpo.event?.type) throw new ErroHttp(400, 'evento inválido');
        await assinaturas.aplicarEvento(corpo.event);
        return responder(res, 200, { ok: true });
      }
      default:
        if ((req.method === 'GET' || req.method === 'HEAD') && cfg.pastaApp && !url.pathname.startsWith('/v1/')) return servirApp(url.pathname, res);
        throw new ErroHttp(404, 'rota não encontrada');
    }
  }

  const TIPOS: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.ico': 'image/x-icon', '.pdf': 'application/pdf' };
  async function servirApp(caminho: string, res: ServerResponse) {
    const raiz = resolve(cfg.pastaApp!);
    let alvo = resolve(raiz, '.' + decodeURIComponent(caminho));
    if (alvo !== raiz && !alvo.startsWith(raiz + sep)) throw new ErroHttp(404, 'não encontrado');
    let dados: Buffer;
    try { dados = await readFile(alvo); } catch { alvo = resolve(raiz, 'index.html'); dados = await readFile(alvo); }
    const ext = extname(alvo);
    res.writeHead(200, { 'content-type': TIPOS[ext] ?? 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
    res.end(dados);
  }

  return createServer((req, res) => {
    rota(req, res).catch((e) => {
      if (e instanceof ErroHttp) return responder(res, e.status, { erro: e.message });
      if (e instanceof ErroPedido) return responder(res, 400, { erro: e.message });
      console.error(e);
      responder(res, 500, { erro: 'erro interno' });
    });
  });
}
