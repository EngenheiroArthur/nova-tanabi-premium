import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atualizar } from '../src/results/atualizar.ts';
import { caixa, segundaFonte } from '../src/results/fontes.ts';
import { validar, type Fonte, type Resultado } from '../src/results/types.ts';

const r = (concurso: number, base = 0): Resultado => ({ concurso, data: '01/12/2026', dezenas: Array.from({ length: 15 }, (_, i) => ((i + concurso + base) % 25) + 1).sort((a, b) => a - b) });
// publicado: último número que já responde pelo endereço direto (o "último" pode estar atrasado)
const fonte = (nome: string, ultimo: number, mudar: (n: number) => Resultado = r, falha?: number, publicado = ultimo): Fonte => ({
  nome,
  latest: async () => mudar(ultimo),
  get: async (n) => { if (n === falha) throw new Error('fora do ar'); if (n > publicado) throw new Error('respondeu 404'); return mudar(n); },
});
const hist = (n: number) => Array.from({ length: n }, (_, i) => r(i + 1));

test('adiciona os concursos que faltam quando as duas fontes batem', async () => {
  const h = hist(10);
  const rel = await atualizar(h, fonte('caixa', 13), fonte('fonte2', 13));
  assert.deepEqual(rel.adicionados, [11, 12, 13]);
  assert.equal(h.length, 13);
  assert.equal(rel.pendentes.length, 0);
});

test('para na divergência e não deixa buraco', async () => {
  const h = hist(10);
  const rel = await atualizar(h, fonte('caixa', 13), fonte('fonte2', 13, (n) => (n === 12 ? r(n, 3) : r(n))));
  assert.deepEqual(rel.adicionados, [11]);
  assert.equal(h.length, 11);
  assert.match(rel.pendentes[0].motivo, /divergência/);
});

test('fonte de conferência fora do ar deixa pendente', async () => {
  const h = hist(10);
  const rel = await atualizar(h, fonte('caixa', 11), fonte('fonte2', 11, r, 11));
  assert.deepEqual(rel.adicionados, []);
  assert.equal(rel.pendentes[0].concurso, 11);
});

test('nada a fazer quando já está em dia', async () => {
  const h = hist(10);
  const rel = await atualizar(h, fonte('caixa', 10), fonte('fonte2', 10));
  assert.deepEqual(rel, { adicionados: [], pendentes: [], ultimoOficial: 10 });
});

test('valida dezenas e data', () => {
  assert.throws(() => validar({ concurso: 1, data: '', dezenas: [1, 2, 3] }));
  assert.throws(() => validar({ concurso: 1, data: '2026-12-01', dezenas: r(1).dezenas }));
  assert.deepEqual(validar({ concurso: 5, data: '', dezenas: [...r(5).dezenas].reverse() }).dezenas, r(5).dezenas);
});

test('lê o formato da API da Caixa e da segunda fonte', async () => {
  const resp = (j: unknown) => (async () => new Response(JSON.stringify(j))) as unknown as typeof fetch;
  const c = await caixa(resp({ numero: 3843, dataApuracao: '01/12/2026', listaDezenas: ['02','03','04','05','06','07','08','09','10','11','13','16','21','24','25'] })).latest();
  const s = await segundaFonte(resp({ concurso: 3843, data: '01/12/2026', dezenas: ['02','03','04','05','06','07','08','09','10','11','13','16','21','24','25'] }), 'http://x').get(3843);
  assert.deepEqual(c, s);
  assert.equal(c.concurso, 3843);
});

test('conferência reserva: se a segunda fonte está atrasada, a terceira confirma', async () => {
  const h = hist(10);
  const rel = await atualizar(h, fonte('caixa', 11), [fonte('fonte2', 10, r, 11), fonte('fonte3', 11)]);
  assert.deepEqual(rel.adicionados, [11]);
  assert.equal(rel.pendentes.length, 0);
});

test('conferência reserva: divergência em qualquer fonte barra o concurso', async () => {
  const h = hist(10);
  const rel = await atualizar(h, fonte('caixa', 11), [fonte('fonte2', 11, (n) => r(n, 3)), fonte('fonte3', 11)]);
  assert.deepEqual(rel.adicionados, []);
  assert.match(rel.pendentes[0].motivo, /divergência/);
});

test('conferência reserva: todas fora do ar deixa pendente', async () => {
  const h = hist(10);
  const rel = await atualizar(h, fonte('caixa', 11), [fonte('fonte2', 11, r, 11), fonte('fonte3', 11, r, 11)]);
  assert.deepEqual(rel.adicionados, []);
  assert.match(rel.pendentes[0].motivo, /conferência indisponível: fonte2.*fonte3/);
});

test('endereço "último" da Caixa atrasado: pega o concurso novo pelo número', async () => {
  const h = hist(10);
  const rel = await atualizar(h, fonte('caixa', 10, r, undefined, 11), fonte('fonte2', 11));
  assert.deepEqual(rel.adicionados, [11]);
  assert.equal(rel.ultimoOficial, 11);
  assert.equal(rel.pendentes.length, 0);
});
