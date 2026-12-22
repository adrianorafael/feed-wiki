import 'server-only';
import { Worker } from 'node:worker_threads';
import { registro } from '@/lib/registro';
import { lerTudo, type Lido } from './ler';

export type { Lido };
/** `caro`: passou do prazo, da memória ou do tamanho. `ocupado`: há leituras demais na frente. */
export type Leitura = Lido | 'caro' | 'ocupado';

/**
 * Há textos pequenos que custam ao quadrado em qualquer leitor de Markdown.
 * Listar os padrões não fecha o problema: cada leitura vai para uma thread nova,
 * com prazo e memória, e a thread morre no fim. Reusar pouparia uns milésimos e
 * traria estado de uma leitura para a outra.
 * Gravar e abrir têm vagas separadas: quem insiste em gravar não atrasa quem lê.
 */
class Vagas {
  #correndo = 0;
  readonly #espera: (() => void)[] = [];
  constructor(readonly vagas: number, readonly fila: number, readonly prazo: number) {}

  async ler(corpo: string): Promise<Leitura> {
    if (this.#correndo >= this.vagas) {
      if (this.#espera.length >= this.fila) return 'ocupado';
      // Quem termina passa a vaga adiante, sem soltá-la.
      await new Promise<void>((r) => this.#espera.push(r));
    } else this.#correndo++;
    try { return await this.#uma(corpo); }
    catch (e) {
      const codigo = (e as { code?: string }).code ?? 'erro';
      registro.erro('leitura.falhou', { codigo });
      // Só a falta de memória é culpa do texto.
      return codigo === 'ERR_WORKER_OUT_OF_MEMORY' ? 'caro' : 'ocupado';
    }
    finally { const proximo = this.#espera.shift(); if (proximo) proximo(); else this.#correndo--; }
  }
  #uma(corpo: string): Promise<Leitura> {
    return new Promise((pronto, falhou) => {
      const t = new Worker(new URL('./leitor.ts', import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: 512 } });
      const relogio = setTimeout(() => { pronto('caro'); void t.terminate(); }, this.prazo);
      t.on('message', (r: Lido | null) => { clearTimeout(relogio); pronto(r ?? 'caro'); void t.terminate(); });
      t.on('error', (e) => { clearTimeout(relogio); falhou(e); });
      t.on('exit', () => { clearTimeout(relogio); pronto('caro'); });
      t.postMessage(corpo);
    });
  }
}
/** Ao gravar o prazo é menor: o que entrou sempre abre depois, mesmo com a máquina ocupada. */
const vagas = { gravar: new Vagas(2, 8, 10_000), abrir: new Vagas(3, 30, 20_000) };
/** Até aqui, nem o pior texto leva mais que uma fração de segundo. */
const PEQUENO = 4_000;
export const lerCom = async (corpo: string, para: 'gravar' | 'abrir'): Promise<Leitura> => (corpo.length <= PEQUENO ? lerTudo(corpo) ?? 'caro' : vagas[para].ler(corpo));

const gravando = new Set<string>();
/** Uma leitura por pessoa de cada vez: ninguém enche a fila sozinho. */
export async function conferirAoGravar(pessoa: string, corpo: string): Promise<'cabe' | 'caro' | 'ocupado'> {
  if (gravando.has(pessoa)) return 'ocupado';
  gravando.add(pessoa);
  try { const r = await lerCom(corpo, 'gravar'); return typeof r === 'string' ? r : 'cabe'; }
  finally { gravando.delete(pessoa); }
}
