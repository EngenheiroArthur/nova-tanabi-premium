import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toMask, pc } from '../src/engine/bits.ts';
import { resumir } from '../src/studies/resumo.ts';

const hist = JSON.parse(readFileSync(new URL('../data/resultados.json', import.meta.url), 'utf8')) as Array<{ dezenas: number[] }>;
const H = Uint32Array.from(hist, (r) => toMask(r.dezenas));

test('resumo: premiação de 15 dezenas confere com a contagem direta', () => {
  const ds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  const r = resumir(H, [], ds);
  const m = toMask(ds);
  for (const p of r.selecionadas.premios) {
    let v = 0; for (const x of H) if (pc(x & m) === p.pontos) v++;
    assert.equal(p.vezes, v, `${p.pontos} pontos`);
  }
  assert.deepEqual(r.ausentes!.dezenas, [16, 17, 18, 19, 20, 21, 22, 23, 24, 25]);
  assert.equal(r.ausentes!.premios.length, 0);
});

test('resumo: fixas limitam o melhor jogo do fechamento', () => {
  // 25 dezenas sem fixas: o melhor jogo sempre faz 15
  const todas = Array.from({ length: 25 }, (_, i) => i + 1);
  const r = resumir(H, [], todas);
  assert.equal(r.selecionadas.premios.find((p) => p.pontos === 15)!.vezes, H.length);
  assert.equal(r.ausentes!.dezenas.length, 0);
  // com fixas, nunca pode passar do que as fixas acertaram + o resto
  const f = resumir(H, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], todas.slice(14));
  let v15 = 0; const mf = toMask([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  for (const x of H) if (pc(x & mf) === 14) v15++;
  assert.equal(f.selecionadas.premios.find((p) => p.pontos === 15)!.vezes, v15);
});

test('resumo: vazio e poucas dezenas não quebram', () => {
  const r = resumir(H, [], []);
  assert.equal(r.ausentes, null);
  assert.equal(r.selecionadas.itens.length, 0);
  const d = resumir(H, [7], [14]);
  assert.ok(d.selecionadas.itens.some((i) => i.rotulo.startsWith('As 2 saíram todas juntas')));
  assert.equal(d.ausentes!.dezenas.length, 23);
});
