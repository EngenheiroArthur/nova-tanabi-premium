import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import * as E from '../src/engine/bits.ts';
import { run, reduce14, coloStyle, type Compiled } from '../src/engine/generate.ts';
import { parseClg, compile, autoUpdate } from '../src/filters/clg.ts';

// Motor original do artefato v1.5, para comparar resultado a resultado.
const O = createRequire(import.meta.url)('../../engine/engine.js');
const hist = JSON.parse(readFileSync(new URL('../data/resultados.json', import.meta.url), 'utf8')) as Array<{ dezenas: number[] }>;
const H = Uint32Array.from(hist, (r) => E.toMask(r.dezenas));

function rng(seed: number) { return () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x6d2b79f5) >>> 0) / 2 ** 32; }

test('funções básicas iguais ao motor original', () => {
  for (const m of H.subarray(0, 500)) {
    assert.equal(E.csnOf(m), O.csnOf(m));
    assert.deepEqual(E.stats(m), O.stats(m));
    assert.equal(E.pc(m), 15);
  }
  assert.equal(E.csnOf(E.toMask([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15])), 1);
  assert.equal(E.csnOf(E.toMask([11,12,13,14,15,16,17,18,19,20,21,22,23,24,25])), E.TOTAL);
});

test('geração com os filtros padrão igual ao motor original', () => {
  const filters = parseClg(readFileSync(new URL('../data/filtros.clg', import.meta.url), 'utf8'));
  const base = JSON.parse(readFileSync(new URL('../data/acertos-base.json', import.meta.url), 'utf8'));
  const r = rng(7);
  let encontrados = 0;
  for (let caso = 0; caso < 4; caso++) {
    const ref = 3000 + Math.floor(r() * 843);
    const Hv = H.subarray(0, ref);
    autoUpdate(filters, Hv, base);
    const relaxed = filters.filter((x) => x.kind === 'ac' || /LINHA|COLUNA/.test(x.name)).map((x) => x.name);
    const configs: Compiled[] = [compile(filters, Hv), compile(filters, Hv, { off: relaxed })];
    // 4 fixas + 16 variáveis (as 5 dezenas restantes ficam fora)
    const nums = Array.from({ length: 25 }, (_, i) => i + 1).sort(() => r() - 0.5);
    const fx = E.toMask(nums.slice(0, 4)), vb = nums.slice(4, 20).sort((a, b) => a - b).map(E.B);
    for (const C of configs) for (const tol of [0, 1, 2, 3]) {
      const a = run(C, tol, 0, 1, fx, vb);
      const b = O.run(C, tol, 0, 1, fx, vb);
      assert.deepEqual(a, b, `caso ${caso} tol ${tol}`);
      encontrados += a.length / 2;
    }
  }
  assert.ok(encontrados > 100, `poucos jogos comparados: ${encontrados}`);
});

test('divisão em processos (w/W) cobre exatamente o mesmo conjunto', () => {
  const fx = E.toMask([1, 2, 3, 4, 5]), vb = [6,7,8,9,10,11,12,13,14,15,16,17,18,19].map(E.B);
  const C: Compiled = { grp: [[E.toMask([2,4,6,8,10,12,14,16,18]), 3, 6]], ac: [], hist: new Uint32Array(0) };
  const all = run(C, 0, 0, 1, fx, vb).filter((_, i) => i % 2 === 0).sort();
  const parts = [0, 1, 2].flatMap((w) => run(C, 0, w, 3, fx, vb).filter((_, i) => i % 2 === 0)).sort();
  assert.deepEqual(parts, all);
});

test('fechamento 14 pontos cobre todos os jogos e bate com o original', () => {
  const fx = E.toMask([1, 2, 3, 4, 5]), vb = [6,7,8,9,10,11,12,13,14,15,16,17,18].map(E.B);
  const out = run({ grp: [], ac: [], hist: new Uint32Array(0) }, 0, 0, 1, fx, vb);
  const A = Uint32Array.from(out.filter((_, i) => i % 2 === 0));
  assert.equal(A.length, E.Cnk(13, 10));
  const R = reduce14(A, vb);
  assert.deepEqual([...R], [...O.reduce14(A, vb)]);
  for (const a of A) assert.ok([...R].some((i) => E.pc(a & A[i]) >= 14));
  const c = coloStyle({ grp: [], ac: [], hist: new Uint32Array(0) }, 0, fx, vb);
  assert.equal(c.cover, R.length);
});
