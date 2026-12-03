import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { carregarContexto } from '../src/api/contexto.ts';
import { Assinaturas } from '../src/auth/assinaturas.ts';
import { criarApi } from '../src/api/server.ts';
import { assinarToken, verificarToken } from '../src/auth/token.ts';
import { painel } from '../src/studies/painel.ts';

const SEG = 'segredo-de-teste', HOOK = 'Bearer webhook-teste';
let srv: Server, base = '', ctx: Awaited<ReturnType<typeof carregarContexto>>;
const tok = (sub: string, exp = Date.now() / 1000 + 3600) => assinarToken({ sub, exp }, SEG);
const call = async (method: string, path: string, body?: unknown, auth?: string) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json() as any };
};

before(async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ntp-'));
  await cp(new URL('../data/', import.meta.url), dir, { recursive: true });
  const url = pathToFileURL(dir + '/');
  ctx = await carregarContexto(url);
  const a = new Assinaturas(join(dir, 'assinaturas.json'));
  srv = criarApi(() => ctx, a, { segredoToken: SEG, segredoWebhook: HOOK, limites: { porMinuto: 1e6, pesadosPorMinuto: 1e6, errosLogin: 1e6, errosLoginGeral: 1e6 } });
  await new Promise<void>((ok) => srv.listen(0, ok));
  base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
});
after(() => srv.close());

test('painel bate com a Planilha Nova Tanabi no concurso 3843', () => {
  const p = painel(ctx.hist, 15);
  assert.equal(p.concurso, 3843);
  assert.deepEqual(
    p.dezenas.slice(0, 5).map((d) => [d.total, d.recentes, d.atraso, d.seguidas]),
    [[2327, 6, 3, 0], [2294, 9, 0, 1], [2320, 11, 0, 3], [2323, 11, 0, 3], [2318, 10, 0, 1]],
  );
  assert.equal(p.ciclo.numero, 813);
  assert.equal(p.ciclo.fechouAgora, true);
  assert.deepEqual(p.cicloAusentes.faltam, [8, 13]);
});

test('token: aceita válido, recusa expirado e adulterado', () => {
  assert.equal(verificarToken(tok('u1'), SEG).id, 'u1');
  assert.throws(() => verificarToken(tok('u1', 1), SEG), /expirado/);
  const t = tok('u1'); const [h, , s] = t.split('.');
  const falso = Buffer.from(JSON.stringify({ sub: 'outro' })).toString('base64url');
  assert.throws(() => verificarToken(`${h}.${falso}.${s}`, SEG), /assinatura/);
});

test('rotas públicas', async () => {
  assert.equal((await call('GET', '/v1/estudos?janela=todos')).json.janela, 3843);
  assert.equal((await call('GET', '/v1/estudos?janela=60')).json.janela, 60);
  // dezenas que mais saíram juntas (conferido à parte em Python: 11-20 saiu 1463 vezes; 10-20-25, 866)
  const jt = (await call('GET', '/v1/estudos?janela=todos')).json.juntas.tamanhos;
  assert.deepEqual(jt.map((x: any) => x.k), [2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(jt[0].top[0], { dezenas: [11, 20], vezes: 1463, total: 1463 });
  assert.deepEqual(jt[1].top[0].dezenas, [10, 20, 25]);
  assert.equal(jt[1].top[0].vezes, 866);
  assert.equal((await call('GET', '/v1/saude')).json.ultimoConcurso, 3843);
  assert.equal((await call('GET', '/v1/resultados/ultimo')).json.concurso, 3843);
  const est = await call('GET', '/v1/estudos?janela=15');
  assert.equal(est.json.dezenas.length, 25);
  assert.equal((await call('GET', '/v1/rota-que-nao-existe')).status, 404);
});

test('filtros: só codinome e cobertura; grátis libera 16', async () => {
  const r = await call('GET', '/v1/filtros');
  const txt = JSON.stringify(r.json);
  for (const f of ctx.filtros) assert.ok(!txt.includes(f.name), `vazou ${f.name}`);
  assert.equal(r.json.length, 52);
  assert.equal(r.json.filter((f: any) => f.liberado).length, 16);
});

test('gerar jogos exige login', async () => {
  assert.equal((await call('POST', '/v1/jogos', { fixas: [1, 2, 3, 4, 5] })).status, 401);
  assert.equal((await call('POST', '/v1/jogos', { fixas: [1, 2, 3, 4, 5] }, 'Bearer lixo')).status, 401);
});

test('plano grátis: até 15 jogos, sem fechamento', async () => {
  const t = 'Bearer ' + tok('gratis');
  const r = await call('POST', '/v1/jogos', { fixas: [1, 2, 3, 4], fora: [21, 22, 23, 24, 25], tolerancia: 1 }, t);
  assert.equal(r.status, 200);
  assert.ok(r.json.jogos.length <= 15);
  assert.equal(r.json.premium, false);
  for (const j of r.json.jogos) { assert.equal(j.length, 15); for (const d of [1, 2, 3, 4]) assert.ok(j.includes(d)); for (const d of [21, 22, 23, 24, 25]) assert.ok(!j.includes(d)); }
  assert.equal((await call('POST', '/v1/jogos', { fixas: [1, 2, 3, 4], matriz: '14' }, t)).status, 400);
  assert.equal((await call('POST', '/v1/jogos', { fixas: [1, 2, 3, 4], quantidade: 5 }, t)).status, 400);
});

test('webhook do RevenueCat ativa e desativa o Premium', async () => {
  const t = 'Bearer ' + tok('assinante');
  assert.equal((await call('GET', '/v1/conta', undefined, t)).json.premium, false);
  assert.equal((await call('POST', '/v1/webhooks/revenuecat', { event: { type: 'INITIAL_PURCHASE', app_user_id: 'assinante' } }, 'Bearer errado')).status, 401);
  const fim = Date.now() + 30 * 864e5;
  assert.equal((await call('POST', '/v1/webhooks/revenuecat', { event: { type: 'INITIAL_PURCHASE', app_user_id: 'assinante', expiration_at_ms: fim, product_id: 'premium_mensal' } }, HOOK)).status, 200);
  assert.equal((await call('GET', '/v1/conta', undefined, t)).json.premium, true);

  // Premium: fechamento 14 e filtros completos; desligar um filtro pelo id público
  const pedido = { fixas: [1, 2, 3, 4, 5], fora: [21, 22, 23, 24, 25], tolerancia: 3, matriz: '14' };
  const r = await call('POST', '/v1/jogos', pedido, t);
  assert.equal(r.status, 200);
  assert.equal(r.json.premium, true);
  const ids = (await call('GET', '/v1/filtros', undefined, t)).json.map((f: any) => f.id);
  const r2 = await call('POST', '/v1/jogos', { ...pedido, matriz: '15', desligados: ids }, t);
  assert.equal(r2.json.total, 3003); // sem nenhum filtro: C(15,10)
  assert.equal((await call('POST', '/v1/jogos', { ...pedido, desligados: ['nao-existe'] }, t)).status, 400);

  // sortear só parte dos jogos aprovados (ex.: 350 de 425)
  const todos = await call('POST', '/v1/jogos', { ...pedido, matriz: '15', desligados: ids }, t);
  const s = await call('POST', '/v1/jogos', { ...pedido, matriz: '15', desligados: ids, quantidade: 350 }, t);
  assert.equal(s.json.total, 3003);
  assert.equal(s.json.jogos.length, 350);
  assert.equal(s.json.sorteados, true);
  const chave = (j: number[]) => j.join(',');
  const conjunto = new Set(todos.json.jogos.map(chave));
  assert.equal(new Set(s.json.jogos.map(chave)).size, 350);
  for (const j of s.json.jogos) assert.ok(conjunto.has(chave(j)));
  const ordem = s.json.jogos.map((j: number[]) => todos.json.jogos.findIndex((x: number[]) => chave(x) === chave(j)));
  assert.deepEqual(ordem, [...ordem].sort((a: number, b: number) => a - b));
  assert.equal((await call('POST', '/v1/jogos', { ...pedido, quantidade: 0 }, t)).status, 400);

  // fechamento puro com 18 dezenas e nenhuma fixa: matriz reduzida, depois filtros
  const dezoito = { fixas: [], fora: [19, 20, 21, 22, 23, 24, 25], tolerancia: 1, matriz: 'colo' };
  const pura = await call('POST', '/v1/jogos', { ...dezoito, usarFiltros: false }, t);
  assert.equal(pura.status, 200);
  assert.equal(pura.json.filtrado, false);
  assert.equal(pura.json.total, pura.json.matrizPura);
  assert.ok(pura.json.matrizPura > 0 && pura.json.matrizPura < 816);
  // garantia: qualquer resultado de 15 dentro das 18 tem um jogo com 14+ acertos
  const jogos = pura.json.jogos.map((j: number[]) => new Set(j));
  const d18 = Array.from({ length: 18 }, (_, i) => i + 1);
  for (let a = 0; a < 18; a++) for (let b = a + 1; b < 18; b++) for (let c = b + 1; c < 18; c++) {
    const r = d18.filter((_, i) => i !== a && i !== b && i !== c);
    assert.ok(jogos.some((g: Set<number>) => r.filter((d) => g.has(d)).length >= 14));
  }
  const filtrada = await call('POST', '/v1/jogos', dezoito, t);
  // relatório por filtro: codinome + descrição, sem nome real; base = fechamento inteiro (24 jogos)
  assert.equal(filtrada.json.cortesAmostra, false);
  assert.equal(filtrada.json.cortes.length, 52);
  for (const x of filtrada.json.cortes) { assert.equal(x.base, pura.json.matrizPura); assert.ok(x.reprovados >= 0 && x.reprovados <= x.base); assert.ok(x.id && x.nome && x.descricao); }
  const texto = JSON.stringify(filtrada.json);
  for (const real of ['PRIMOS', 'MOLDURA', 'IMPAR', 'SOMA GERAL']) assert.ok(!texto.includes(real), real);
  // sem filtros: sem relatório
  assert.equal(pura.json.cortes, undefined);
  assert.equal(filtrada.json.matrizPura, pura.json.matrizPura);
  assert.ok(filtrada.json.total <= pura.json.total);
  const doPuro = new Set(pura.json.jogos.map((j: number[]) => j.join(',')));
  for (const j of filtrada.json.jogos) assert.ok(doPuro.has(j.join(',')));
  // com fixas: 5 fixas + 12 variáveis, cada jogo leva as 5 e mais 10 (garantia 14 vale para as variáveis)
  const cf = await call('POST', '/v1/jogos', { fixas: [1, 2, 3, 4, 5], fora: [18, 19, 20, 21, 22, 23, 24, 25], matriz: 'colo', usarFiltros: false }, t);
  assert.ok(cf.json.matrizPura > 1 && cf.json.matrizPura < 66);
  for (const j of cf.json.jogos) { assert.equal(j.length, 15); for (const d of [1, 2, 3, 4, 5]) assert.ok(j.includes(d)); }
  const v12 = Array.from({ length: 12 }, (_, i) => i + 6), cfj = cf.json.jogos.map((j: number[]) => new Set(j));
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) {
    const r = v12.filter((_, i) => i !== a && i !== b);
    assert.ok(cfj.some((g: Set<number>) => r.filter((d) => g.has(d)).length >= 9));
  }
  // aposta simples: 15 fixas, ou 15 variáveis sem fixas, nos dois fechamentos
  const quinze = Array.from({ length: 15 }, (_, i) => i + 1), resto = Array.from({ length: 10 }, (_, i) => i + 16);
  for (const ped of [{ fixas: quinze, fora: resto }, { fixas: [], fora: resto }]) for (const matriz of ['15', 'colo']) {
    const r = await call('POST', '/v1/jogos', { ...ped, matriz, usarFiltros: false }, t);
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.deepEqual(r.json.jogos, [quinze]);
  }
  // 25 variáveis, garantia 14 sem matriz pré-calculada: avisa em vez de travar
  assert.equal((await call('POST', '/v1/jogos', { fixas: [], fora: [], matriz: 'colo' }, t)).status, 409);
  // completa sem filtros: C(18,15) = 816
  assert.equal((await call('POST', '/v1/jogos', { ...dezoito, matriz: '15', usarFiltros: false }, t)).json.total, 816);

  await call('POST', '/v1/webhooks/revenuecat', { event: { type: 'EXPIRATION', app_user_id: 'assinante' } }, HOOK);
  assert.equal((await call('GET', '/v1/conta', undefined, t)).json.premium, false);
});

test('análise da escolha: até 50 informações e contas certas', async () => {
  const r = await call('POST', '/v1/analise', { fixas: [1, 2, 3, 4, 5], variaveis: Array.from({ length: 15 }, (_, i) => i + 6) });
  assert.equal(r.status, 200);
  assert.ok(r.json.total <= 50 && r.json.total > 20);
  const itens = r.json.grupos.flatMap((g: any) => g.itens);
  const v = (rotulo: string) => itens.find((i: any) => i.rotulo === rotulo)?.valor;
  assert.equal(v('Jogos no fechamento completo'), '3.003');
  assert.match(v('Chance de as 15 sorteadas estarem todas na escolha'), /1 em 211/);
  // conferido à parte no histórico 1-3843: 17 concursos com as 15 dentro de 01..20
  assert.match(v('Vezes com as 15 sorteadas dentro'), /^17 /);
  assert.equal((await call('POST', '/v1/analise', { fixas: [], variaveis: [1, 2, 3] })).status, 400);
  assert.equal((await call('POST', '/v1/analise', { fixas: [30], variaveis: [] })).status, 400);
});

test('conferir jogos', async () => {
  const r = await call('POST', '/v1/conferir', { jogos: [[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 16, 21, 24, 25], [1, 12, 14, 15, 17, 18, 19, 20, 22, 23, 2, 3, 4, 5, 6]] });
  assert.deepEqual(r.json.acertos, [15, 5]);
  const muitos = Array.from({ length: 11 }, () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  assert.equal((await call('POST', '/v1/conferir', { jogos: muitos })).status, 403);
  assert.equal((await call('POST', '/v1/conferir', { jogos: [[1, 2, 3]] })).status, 400);
});

test('pedidos inválidos', async () => {
  const t = 'Bearer ' + tok('x');
  assert.equal((await call('POST', '/v1/jogos', { fixas: [1, 1, 30] }, t)).status, 400);
  assert.equal((await call('POST', '/v1/jogos', { fixas: [1], fora: [1] }, t)).status, 400);
  assert.equal((await call('POST', '/v1/jogos', { fixas: [], fora: Array.from({ length: 11 }, (_, i) => i + 1) }, t)).status, 400);
  assert.equal((await call('POST', '/v1/jogos', { fixas: [1], tolerancia: 9 }, t)).status, 400);
});

test('versão de teste: entrar com código de convite', async () => {
  ctx.convites.set('TESTE-PREMIUM', { codigo: 'TESTE-PREMIUM', nome: 'Antonio', premium: true });
  ctx.convites.set('TESTE-GRATIS', { codigo: 'TESTE-GRATIS', nome: 'Visitante', premium: false });
  assert.equal((await call('POST', '/v1/entrar', { codigo: 'errado' })).status, 401);
  const p = await call('POST', '/v1/entrar', { codigo: ' teste-premium ' });
  assert.equal(p.status, 200);
  assert.equal((await call('GET', '/v1/conta', undefined, 'Bearer ' + p.json.token)).json.premium, true);
  const g = await call('POST', '/v1/entrar', { codigo: 'TESTE-GRATIS' });
  assert.equal((await call('GET', '/v1/conta', undefined, 'Bearer ' + g.json.token)).json.premium, false);
  ctx.convites.delete('TESTE-PREMIUM');
  assert.equal((await call('GET', '/v1/conta', undefined, 'Bearer ' + p.json.token)).status, 401);
});

test('versão de teste: convite premium com prazo vira grátis quando vence', async () => {
  const conv = { codigo: 'TESTE-5DIAS', nome: 'Jogador', premium: true, validoAte: new Date(Date.now() + 5 * 86400e3).toISOString() };
  ctx.convites.set('TESTE-5DIAS', conv);
  const e = await call('POST', '/v1/entrar', { codigo: 'teste-5dias' });
  assert.equal(e.status, 200);
  const t = 'Bearer ' + e.json.token;
  const ok = (await call('GET', '/v1/conta', undefined, t)).json;
  assert.equal(ok.premium, true);
  assert.equal(ok.validoAte, conv.validoAte);
  conv.validoAte = new Date(Date.now() - 1000).toISOString();
  const fim = (await call('GET', '/v1/conta', undefined, t)).json;
  assert.equal(fim.premium, false);
  assert.equal(fim.expirou, true);
  assert.equal((await call('POST', '/v1/entrar', { codigo: 'TESTE-5DIAS' })).status, 401);
  ctx.convites.delete('TESTE-5DIAS');
});

test('painel estatístico e consulta de combinação', async () => {
  const g = (await call('GET', '/v1/painel')).json;
  assert.equal(g.concurso, ctx.resultados.length);
  assert.equal(g.ultimo.dezenas.length, 15);
  assert.equal(g.duplasAtrasadas.length, 5);
  assert.ok(g.duplasAtrasadas.every((a: { atraso: number; recorde: number }) => a.recorde >= a.atraso));
  const c = (await call('POST', '/v1/consulta', { dezenas: [20, 11] })).json;
  assert.deepEqual(c.dezenas, [11, 20]);
  assert.equal(c.vezes, 1463);
  assert.equal((await call('POST', '/v1/consulta', { dezenas: [1, 1] })).status, 400);
  assert.equal((await call('POST', '/v1/consulta', { dezenas: [] })).status, 400);
});

test('ciclo inverso confere com o exemplo do NumeroMania (até o concurso 3842)', async () => {
  const { cicloInverso } = await import('../src/studies/painel.ts');
  const r = cicloInverso(ctx.hist.slice(0, 3842));
  assert.equal(r.inicio, 3839);
  assert.deepEqual(r.faltam, [11]);
});

test('pergunta: interpreta frases e responde só com contas', async () => {
  const { interpretar, responder } = await import('../src/studies/pergunta.ts');
  const p = interpretar('quero 2 dezenas fracas dos últimos 25 concursos');
  assert.deepEqual([p.quantidade, p.tamanho, p.criterio, p.janela], [2, 1, 'menos', 25]);
  const q = interpretar('cinco duplas atrasadas sem o 13 e 25');
  assert.deepEqual([q.quantidade, q.tamanho, q.criterio, q.sem], [5, 2, 'atraso', [13, 25]]);
  const r = responder(ctx.hist, interpretar('4 dezenas ímpares fortes'));
  assert.equal(r.itens.length, 4);
  assert.ok(r.dezenas.every((d) => d % 2 === 1));
  for (let i = 1; i < r.itens.length; i++) assert.ok(r.itens[i - 1].vezes >= r.itens[i].vezes);
});

test('proteção: limites por aparelho, tentativas de código e cabeçalhos', async () => {
  const a = new Assinaturas();
  const s2 = criarApi(() => ctx, a, { segredoToken: SEG, segredoWebhook: HOOK, limites: { porMinuto: 5, pesadosPorMinuto: 2, errosLogin: 3, errosLoginGeral: 5 } });
  await new Promise<void>((ok) => s2.listen(0, '127.0.0.1', ok));
  const b2 = `http://127.0.0.1:${(s2.address() as AddressInfo).port}`;
  const ir = (method: string, path: string, ip: string, body?: unknown) =>
    fetch(b2 + path, { method, headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: body ? JSON.stringify(body) : undefined });
  try {
    // cabeçalhos de proteção
    const h = await ir('GET', '/v1/saude', '1.1.1.1');
    assert.equal(h.headers.get('x-frame-options'), 'DENY');
    assert.equal(h.headers.get('x-content-type-options'), 'nosniff');
    // rotas pesadas: 2 por minuto
    assert.equal((await ir('GET', '/v1/estudos', '1.1.1.1')).status, 200);
    assert.equal((await ir('GET', '/v1/estudos', '1.1.1.1')).status, 200);
    const r = await ir('GET', '/v1/estudos', '1.1.1.1');
    assert.equal(r.status, 429);
    assert.equal(r.headers.get('retry-after'), '60');
    // outro aparelho não é afetado
    assert.equal((await ir('GET', '/v1/estudos', '2.2.2.2')).status, 200);
    // limite geral por aparelho: 5 por minuto (1.1.1.1 já fez 4)
    assert.equal((await ir('GET', '/v1/saude', '1.1.1.1')).status, 200);
    assert.equal((await ir('GET', '/v1/saude', '1.1.1.1')).status, 429);
    // códigos errados: 3 por aparelho; depois bloqueia até o código certo
    ctx.convites.set('TESTE-LIMITE', { codigo: 'TESTE-LIMITE', nome: 'X', premium: false });
    for (let i = 0; i < 3; i++) assert.equal((await ir('POST', '/v1/entrar', '3.3.3.3', { codigo: 'chute' + i })).status, 401);
    assert.equal((await ir('POST', '/v1/entrar', '3.3.3.3', { codigo: 'TESTE-LIMITE' })).status, 429);
    assert.equal((await ir('POST', '/v1/entrar', '4.4.4.4', { codigo: 'TESTE-LIMITE' })).status, 200);
    // total de erros somando todos os aparelhos: 5
    for (let i = 0; i < 2; i++) assert.equal((await ir('POST', '/v1/entrar', `5.5.5.${i}`, { codigo: 'chute' })).status, 401);
    assert.equal((await ir('POST', '/v1/entrar', '6.6.6.6', { codigo: 'TESTE-LIMITE' })).status, 429);
    // caminho mal formado no app não derruba o servidor
    assert.notEqual((await ir('GET', '/%E0%A4%A', '7.7.7.7')).status, 500);
  } finally { ctx.convites.delete('TESTE-LIMITE'); s2.close(); }
});

test('contador de uso: anônimo, por dia, e resumo só para admin', async () => {
  const { ContadorUso } = await import('../src/api/uso.ts');
  const u = new ContadorUso();
  const t = Date.parse('2026-12-03T15:00:00Z');
  u.registrar('aparelho-aaaa1', null, 'painel', t);
  u.registrar('aparelho-aaaa1', 'convite:NT-X', 'jogos', t);
  u.registrar('aparelho-bbbb2', null, 'painel', t);
  const r = u.resumo(t);
  assert.deepEqual(r.dias[0], { dia: '2026-12-03', pessoas: 2, comCodigo: 1, aberturas: 3 });
  assert.deepEqual(r.abas[0], { aba: 'painel', vezes: 2 });
  assert.ok(!JSON.stringify((u as any).dias).includes('NT-X'));
  assert.equal((await call('POST', '/v1/uso', { visitante: 'aparelho-cccc3', aba: 'painel' })).status, 200);
  assert.equal((await call('POST', '/v1/uso', { visitante: 'x', aba: 'painel' })).status, 400);
  assert.equal((await call('GET', '/v1/uso', undefined, `Bearer ${tok('usuario-comum')}`)).status, 403);
});

test('premio: lê ganhadores, acumulado e estimativa da resposta da CAIXA', async () => {
  const { premioDe } = await import('../src/results/premio.ts');
  const j = { numero: 3844, dataApuracao: '02/12/2026', acumulado: false, numeroConcursoProximo: 3845, dataProximoConcurso: '03/12/2026', valorEstimadoProximoConcurso: 2000000.0,
    listaRateioPremio: [{ descricaoFaixa: '15 acertos', faixa: 1, numeroDeGanhadores: 1, valorPremio: 1503378.54 }, { descricaoFaixa: '14 acertos', faixa: 2, numeroDeGanhadores: 195, valorPremio: 2309.33 }],
    listaMunicipioUFGanhadores: [{ ganhadores: 1, municipio: 'CANAL ELETRONICO', uf: '--' }] };
  const p = premioDe(j);
  assert.equal(p.acumulou, false);
  assert.deepEqual(p.faixas[0], { acertos: 15, ganhadores: 1, premio: 1503378.54 });
  assert.deepEqual(p.proximo, { concurso: 3845, data: '03/12/2026', estimativa: 2000000 });
  assert.deepEqual(p.locais, ['Internet (canal eletrônico)']);
  assert.equal(premioDe({ ...j, acumulado: true, listaRateioPremio: [{ descricaoFaixa: '15 acertos', faixa: 1, numeroDeGanhadores: 0, valorPremio: 0 }] }).acumulou, true);
});

test('historico: últimos N concursos, no máximo 500', async () => {
  const r = await call('GET', '/v1/historico?ultimos=3');
  assert.equal(r.status, 200);
  assert.equal(r.json.length, 3);
  assert.equal(r.json[2].concurso, ctx.resultados.at(-1)!.concurso);
  assert.equal((await call('GET', '/v1/historico?ultimos=99999')).json.length, 500);
});
