import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toMask } from '../src/engine/bits.ts';
import { parseClg, toClg, autoUpdate } from '../src/filters/clg.ts';
import { assignCodenames, publicView } from '../src/filters/public.ts';

const clg = readFileSync(new URL('../data/filtros.clg', import.meta.url), 'utf8');
const hist = JSON.parse(readFileSync(new URL('../data/resultados.json', import.meta.url), 'utf8')) as Array<{ dezenas: number[] }>;
const H = Uint32Array.from(hist, (r) => toMask(r.dezenas));
const base = JSON.parse(readFileSync(new URL('../data/acertos-base.json', import.meta.url), 'utf8'));

test('lê todos os filtros do .clg padrão', () => {
  const f = parseClg(clg);
  assert.equal(f.length, 48);
  assert.equal(f.filter((x) => x.kind === 'other').length, 0);
  assert.equal(f.filter((x) => x.kind === 'ac').length, 11);
  const soma = f.find((x) => x.kind === 'soma')!;
  assert.deepEqual([soma.min, soma.max], [159, 231]);
});

test('regrava o .clg sem perder nada', () => {
  const a = parseClg(clg);
  const b = parseClg(toClg(a));
  assert.deepEqual(b.map((x) => [x.name, x.kind, x.min, x.max, x.nums, x.k]), a.map((x) => [x.name, x.kind, x.min, x.max, x.nums, x.k]));
});

test('ajuste automático para o alvo 3844 (como a planilha de acertos)', () => {
  const f = parseClg(clg);
  autoUpdate(f, H, base);
  const ult = f.find((x) => x.kind === 'ult')!;
  assert.deepEqual(ult.nums, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 16, 21, 24, 25]);
  const ac9 = f.find((x) => x.kind === 'ac' && x.k === 9)!;
  assert.deepEqual([ac9.min, ac9.max], [Math.round(1148 / 3850 * 3844), Math.round(1329 / 3850 * 3844)]);
});

test('assinante vê só codinome e cobertura, nunca o nome real ou as dezenas', () => {
  const f = parseClg(clg);
  const names = assignCodenames(f, {});
  const pub = publicView(f, H, names);
  assert.equal(pub.length, 48);
  const json = JSON.stringify(pub);
  for (const x of f) {
    assert.ok(!json.includes(x.name), `vazou ${x.name}`);
  }
  assert.ok(!/"(min|max|nums|dezenas)"/.test(json));
  for (const p of pub) assert.deepEqual(Object.keys(p).sort(), ['cobertura', 'id', 'janela', 'nome', 'ultimoPassou']);
  assert.equal(new Set(pub.map((p) => p.nome)).size, 48);
});

test('codinomes já atribuídos não mudam quando entram filtros novos', () => {
  const f = parseClg(clg);
  const a = assignCodenames(f.slice(0, 10), {});
  const b = assignCodenames(f, a);
  for (const k of Object.keys(a)) assert.equal(b[k], a[k]);
});

test('CICLO: grupo = dezenas que faltam sair no ciclo, faixa automática pelo tamanho do grupo', async () => {
  const { cicloFaltam, faixaCiclo } = await import('../src/filters/ciclo.ts');
  // ciclo fecha quando as 25 saem; logo depois o grupo volta a ser as 25
  const a = toMask([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  const b = toMask([11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25]);
  const c = toMask([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16]);
  const fal = cicloFaltam([a, c, b]);
  assert.equal(fal[0], (1 << 25) - 1);
  assert.equal(fal[1], toMask([16, 17, 18, 19, 20, 21, 22, 23, 24, 25]));
  assert.equal(fal[2], toMask([17, 18, 19, 20, 21, 22, 23, 24, 25]));
  assert.equal(fal[3], (1 << 25) - 1); // fechou no 3º
  assert.deepEqual(faixaCiclo(25), [15, 15]);
  assert.deepEqual(faixaCiclo(2), [0, 2]);
  const f = parseClg(clg);
  autoUpdate(f, H, base);
  const ciclo = f.find((x) => x.kind === 'ciclo')!;
  const falt = cicloFaltam(H)[H.length];
  assert.deepEqual(toMask(ciclo.nums!), falt);
  assert.deepEqual([ciclo.min, ciclo.max], faixaCiclo(ciclo.nums!.length));
});
