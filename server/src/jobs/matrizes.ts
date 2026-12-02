// Pré-calcula as matrizes reduzidas de 14 pontos grandes (demoram minutos) e guarda em DADOS/matrizes.
// Uso: node src/jobs/matrizes.ts <pasta-matrizes>
import { Cnk } from '../engine/bits.ts';
import { matrizReduzidaIdx, matrizPronta, LIMITE_NA_HORA } from '../engine/matrizes.ts';

const pasta = process.argv[2];
if (!pasta) { console.error('informe a pasta das matrizes'); process.exit(1); }
const lista: Array<[number, number, number]> = [];
for (let nv = 2; nv <= 25; nv++) for (let k = 1; k < nv && k <= 15; k++) {
  if (nv - k > 10) continue; // fixas + variáveis cabem em 25: 15 - k fixas, nv variáveis
  const n = Cnk(nv, k);
  if (n > LIMITE_NA_HORA) lista.push([n, nv, k]);
}
lista.sort((a, b) => a[0] - b[0]);
for (const [n, nv, k] of lista) {
  if (matrizPronta(nv, k, pasta)) continue;
  const t = Date.now();
  const r = matrizReduzidaIdx(nv, k, pasta);
  console.log(`${nv} variáveis, ${k} por jogo: ${n} combinações -> ${r.length} jogos (${Math.round((Date.now() - t) / 1000)} s)`);
}
console.log('pronto');
