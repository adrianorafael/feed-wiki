/** Corre numa thread própria: um texto feito para travar só trava a si mesmo. */
import { parentPort } from 'node:worker_threads';
import { lerTudo } from './ler';

parentPort?.on('message', (corpo: string) => parentPort!.postMessage(lerTudo(corpo)));
