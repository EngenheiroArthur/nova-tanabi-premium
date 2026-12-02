// node src/api/main.ts  (variáveis: PORT, SEGREDO_TOKEN, SEGREDO_WEBHOOK, DADOS, PASTA_APP)
import { carregarContexto, type Contexto } from './contexto.ts';
import { Assinaturas } from '../auth/assinaturas.ts';
import { criarApi } from './server.ts';

const exigir = (n: string) => { const v = process.env[n]; if (!v) throw new Error(`defina ${n}`); return v; };
const dir = new URL(process.env.DADOS ? `file://${process.env.DADOS.replace(/\/?$/, '/')}` : '../../data/', import.meta.url);

let ctx: Contexto = await carregarContexto(dir);
const assinaturas = new Assinaturas(new URL('assinaturas.json', dir).pathname);
await assinaturas.carregar();

// recarrega o histórico a cada 10 minutos (a rotina diária grava em resultados.json)
setInterval(async () => { try { ctx = await carregarContexto(dir); } catch (e) { console.error('recarga falhou', e); } }, 10 * 60 * 1000).unref();

const porta = Number(process.env.PORT ?? 8080);
criarApi(() => ctx, assinaturas, { segredoToken: exigir('SEGREDO_TOKEN'), segredoWebhook: exigir('SEGREDO_WEBHOOK'), usarWorker: true, pastaApp: process.env.PASTA_APP })
  .listen(porta, () => console.log(`API ouvindo na porta ${porta}, último concurso ${ctx.resultados.at(-1)!.concurso}`));
