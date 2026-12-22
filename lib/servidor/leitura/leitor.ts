/** Corre numa thread própria, uma por leitura: um texto feito para travar só trava a si mesmo. */
import { parentPort } from 'node:worker_threads';
import { lerTudo } from './ler';

// O `workerData` é do Turbopack: o texto vem por mensagem.
parentPort?.once('message', (corpo: string) => parentPort!.postMessage(lerTudo(corpo)));
