// Roda a geração fora da thread principal para o servidor continuar respondendo.
import { parentPort, workerData } from 'node:worker_threads';
import { gerar } from './jogos.ts';

const { pr, filtros, hist, plano, pastaMatrizes } = workerData;
parentPort!.postMessage(gerar(pr, filtros, hist, plano, Math.random, pastaMatrizes));
