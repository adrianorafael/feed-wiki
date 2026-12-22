import 'server-only';
import { Worker } from 'node:worker_threads';
import { registro } from '@/lib/registro';
import { lerTudo, type Lido } from './ler';

export type { Lido };
/**
 * Há textos pequenos que custam ao quadrado em qualquer leitor de Markdown.
 * Listar os padrões não fecha o problema: a leitura vai para outra thread, uma
 * por vez, com prazo e memória. Passou, a thread morre e o resto do site segue.
 * Gravar e abrir têm filas separadas: quem insiste em gravar não atrasa quem lê.
 */
class Fila {
  #thread: Worker | null = null;
  #ultima: Promise<unknown> = Promise.resolve();
  constructor(readonly prazo: number) {}

  ler(corpo: string): Promise<Lido | null> {
    const p = this.#ultima.then(() => this.#uma(corpo));
    this.#ultima = p;
    return p;
  }
  #uma(corpo: string): Promise<Lido | null> {
    return new Promise((pronto) => {
      this.#thread ??= new Worker(new URL('./leitor.ts', import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: 512 } });
      const t = this.#thread;
      const acabar = (r: Lido | null, morreu: boolean) => {
        clearTimeout(relogio); t.removeAllListeners();
        // Depois de solta, a thread ainda pode falhar ao morrer.
        if (morreu) { this.#thread = null; t.on('error', () => undefined); void t.terminate(); } else t.unref();
        pronto(r);
      };
      const relogio = setTimeout(() => acabar(null, true), this.prazo);
      t.ref();
      t.once('message', (r: Lido | null) => acabar(r, false));
      t.once('error', (e: Error & { code?: string }) => { registro.erro('leitura.falhou', { codigo: e.code ?? e.name }); acabar(null, true); });
      t.once('exit', () => acabar(null, true));
      t.postMessage(corpo);
    });
  }
}
/** Ao gravar o prazo é menor: o que entrou sempre abre depois, mesmo com a máquina ocupada. */
const gravar = new Fila(10_000);
const abrir = new Fila(20_000);
/** Até aqui, nem o pior texto leva mais que uma fração de segundo. */
const PEQUENO = 4_000;

/** Nulo quando o texto custa demais para ler. */
export const lerCom = async (corpo: string, para: 'gravar' | 'abrir'): Promise<Lido | null> => (corpo.length <= PEQUENO ? lerTudo(corpo) : (para === 'gravar' ? gravar : abrir).ler(corpo));
