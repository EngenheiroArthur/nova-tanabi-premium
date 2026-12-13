// Atualização diária: node src/jobs/update.ts [caminho-do-historico]
// Agendar depois de cada sorteio (segunda a sábado, por volta das 21h30 de Brasília) e repetir de hora em hora até confirmar.
import { fileURLToPath } from 'node:url';
import { carregar, salvar } from '../results/store.ts';
import { caixa, segundaFonte, terceiraFonte, getJson } from '../results/fontes.ts';
import { premioDe } from '../results/premio.ts';
import { writeFile, rename, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { atualizar } from '../results/atualizar.ts';

const path = process.argv[2] ?? fileURLToPath(new URL('../../data/resultados.json', import.meta.url));
const hist = await carregar(path);
const rel = await atualizar(hist, caixa(), [segundaFonte(), terceiraFonte()]);
if (rel.adicionados.length) await salvar(path, hist);
// prêmios e estimativa do próximo, pelo número do último concurso do histórico (o endereço "último" da Caixa às vezes atrasa): só informativo; se falhar, não atrapalha a atualização dos resultados
let premio: number | string = '-';
try {
  const p = premioDe(await getJson(fetch, `https://servicebus2.caixa.gov.br/portaldeloterias/api/lotofacil/${hist[hist.length - 1].concurso}`));
  const arq = join(dirname(path), 'premio.json');
  await writeFile(arq + '.tmp', JSON.stringify(p, null, 1)); await rename(arq + '.tmp', arq);
  premio = p.concurso;
} catch (e) { premio = 'erro: ' + (e as Error).message; }
console.log(JSON.stringify({ historico: hist.length, ...rel, premio }));
// estado para o aviso da administração no app: desde quando um concurso está esperando conferência
try {
  const arq = join(dirname(path), 'atualizacao-status.json');
  let antes: { pendentes?: Array<{ concurso: number; desde?: string }> } = {};
  try { antes = JSON.parse(await readFile(arq, 'utf8')); } catch { /* primeira vez */ }
  const agora = new Date().toISOString();
  const pendentes = rel.pendentes.map((p) => ({ ...p, desde: antes.pendentes?.find((a) => a.concurso === p.concurso)?.desde ?? agora }));
  await writeFile(arq + '.tmp', JSON.stringify({ quando: agora, noBanco: hist.length, ultimoOficial: rel.ultimoOficial, pendentes }, null, 1));
  await rename(arq + '.tmp', arq);
} catch { /* só informativo */ }
if (rel.pendentes.length) process.exitCode = 2;
