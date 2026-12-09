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
  assert.equal(f.length, 52);
  assert.equal(f.filter((x) => x.kind === 'other').length, 0);
  assert.equal(f.filter((x) => x.kind === 'ac').length, 11);
  const soma = f.find((x) => x.kind === 'soma')!;
  assert.deepEqual([soma.min, soma.max], [162, 225]);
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
  assert.deepEqual([ac9.min, ac9.max], [Math.round(1175 / 3850 * 3844), Math.round(1303 / 3850 * 3844)]);
});

test('assinante vê só codinome e cobertura, nunca o nome real ou as dezenas', () => {
  const f = parseClg(clg);
  const names = assignCodenames(f, {});
  const pub = publicView(f, H, names);
  assert.equal(pub.length, 52);
  const json = JSON.stringify(pub);
  for (const x of f) {
    assert.ok(!json.includes(x.name), `vazou ${x.name}`);
  }
  assert.ok(!/"(min|max|nums|dezenas)"/.test(json));
  for (const p of pub) assert.deepEqual(Object.keys(p).sort(), ['cobertura', 'id', 'janela', 'nome', 'ultimoPassou']);
  assert.equal(new Set(pub.map((p) => p.nome)).size, 52);
});

test('codinomes já atribuídos não mudam quando entram filtros novos', () => {
  const f = parseClg(clg);
  const a = assignCodenames(f.slice(0, 10), {});
  const b = assignCodenames(f, a);
  for (const k of Object.keys(a)) assert.equal(b[k], a[k]);
});
