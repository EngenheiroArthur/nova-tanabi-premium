import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aguardandoResultado, situacao, prazoDe } from '../src/results/situacao.ts';
import type { Premio } from '../src/results/premio.ts';

const premio = (concurso: number, data: string, prox: string): Premio => ({ concurso, data, acumulou: false, faixas: [], locais: [], proximo: { concurso: concurso + 1, data: prox, estimativa: 0 } });
const st = (noBanco: number, pendentes: { concurso: number; motivo: string; desde?: string }[] = [], quando = '2026-12-07T23:00:00Z') => ({ quando, noBanco, ultimoOficial: noBanco, pendentes });

test('prazo: dia seguinte ao sorteio, 2h de Brasília', () => {
  assert.equal(prazoDe('07/12/2026')!.toISOString(), '2026-12-08T05:00:00.000Z');
});

test('noite do sorteio, ainda dentro do horário: sem faixa', () => {
  const s = situacao(st(3847, [{ concurso: 3848, motivo: 'conferência indisponível: x' }]), premio(3848, '07/12/2026', '08/12/2026'), 3847, new Date('2026-12-08T01:00:00Z'));
  assert.equal(s.alerta, '');
  assert.match(s.resumo, /dentro do horário/);
});

test('passou do prazo sem o resultado: faixa acende', () => {
  const s = situacao(st(3847, [{ concurso: 3848, motivo: 'conferência indisponível: x', desde: '2026-12-08T00:30:00Z' }], '2026-12-08T12:00:00Z'), premio(3848, '07/12/2026', '08/12/2026'), 3847, new Date('2026-12-08T12:05:00Z'));
  assert.match(s.alerta, /Concurso 3848 .* ainda não entrou/);
});

test('CAIXA não publicou e passou do prazo: faixa acende', () => {
  const s = situacao(st(3847, [], '2026-12-08T12:00:00Z'), premio(3847, '05/12/2026', '07/12/2026'), 3847, new Date('2026-12-08T12:05:00Z'));
  assert.match(s.alerta, /3848 .* a CAIXA ainda não publicou/);
});

test('dia comum sem sorteio pendente: sem faixa', () => {
  const s = situacao(st(3848, [], '2026-12-08T12:00:00Z'), premio(3848, '07/12/2026', '08/12/2026'), 3848, new Date('2026-12-08T15:00:00Z'));
  assert.equal(s.alerta, '');
  assert.match(s.resumo, /Tudo em dia/);
});

test('divergência acende na hora', () => {
  const s = situacao(st(3847, [{ concurso: 3848, motivo: 'divergência: caixa 1 2 x fonte2 1 3' }]), premio(3848, '07/12/2026', '08/12/2026'), 3847, new Date('2026-12-08T00:35:00Z'));
  assert.match(s.alerta, /dezenas diferentes/);
});

test('rotina parada há mais de 26 h: faixa acende', () => {
  const s = situacao(st(3848, [], '2026-12-06T12:00:00Z'), premio(3848, '07/12/2026', '08/12/2026'), 3848, new Date('2026-12-08T15:00:00Z'));
  assert.match(s.alerta, /não roda desde/);
});

test('cliente: avisa só depois do prazo, sem detalhe técnico', () => {
  const p = premio(3847, '05/12/2026', '07/12/2026');
  assert.equal(aguardandoResultado(p, 3847, new Date('2026-12-08T04:30:00Z')), null); // 01h30 BRT: ainda dentro do horário
  assert.deepEqual(aguardandoResultado(p, 3847, new Date('2026-12-08T05:05:00Z')), { concurso: 3848, data: '07/12/2026' });
  assert.equal(aguardandoResultado(premio(3848, '07/12/2026', '08/12/2026'), 3848, new Date('2026-12-08T15:00:00Z')), null);
});
