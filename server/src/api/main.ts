// node src/api/main.ts  (variáveis: PORT, HOST, SEGREDO_TOKEN, SEGREDO_WEBHOOK, DADOS, PASTA_APP)
import { carregarContexto, type Contexto } from './contexto.ts';
import { Assinaturas } from '../auth/assinaturas.ts';
import { criarApi } from './server.ts';
import { juntas } from '../studies/juntas.ts';
import { geral } from '../studies/geral.ts';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const exigir = (n: string) => { const v = process.env[n]; if (!v) throw new Error(`defina ${n}`); return v; };
// pathToFileURL lida com caminhos do Windows (C:\...) e do Linux
const dir = process.env.DADOS ? pathToFileURL(join(process.env.DADOS, '/')) : new URL('../../data/', import.meta.url);

let ctx: Contexto = await carregarContexto(dir);
// aquece a contagem de dezenas que saem juntas no histórico todo (leva ~1 s)
setTimeout(() => { juntas(ctx.hist, ctx.hist.length); geral(ctx.resultados, ctx.hist); }, 100);
const assinaturas = new Assinaturas(fileURLToPath(new URL('assinaturas.json', dir)));
await assinaturas.carregar();

// recarrega o histórico a cada 10 minutos (a rotina diária grava em resultados.json)
setInterval(async () => { try { ctx = await carregarContexto(dir); } catch (e) { console.error('recarga falhou', e); } }, 10 * 60 * 1000).unref();

const porta = Number(process.env.PORT ?? 8080);
// só aceita conexões do próprio computador (o link público chega pelo cloudflared, que roda nele).
// Assim ninguém da mesma rede Wi-Fi entra direto pela porta, pulando o Cloudflare e os limites.
const host = process.env.HOST ?? '127.0.0.1';
criarApi(() => ctx, assinaturas, { segredoToken: exigir('SEGREDO_TOKEN'), segredoWebhook: exigir('SEGREDO_WEBHOOK'), usarWorker: true, pastaApp: process.env.PASTA_APP, pastaMatrizes: fileURLToPath(new URL('matrizes/', dir)), arquivoUso: fileURLToPath(new URL('uso.json', dir)), arquivoStatus: fileURLToPath(new URL('atualizacao-status.json', dir)) })
  .listen(porta, host, () => console.log(`API ouvindo em ${host}:${porta}, último concurso ${ctx.resultados.at(-1)!.concurso}`));
