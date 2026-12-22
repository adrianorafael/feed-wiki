import { Script } from 'node:vm';
import type { Root } from 'mdast';
import { artigosCitados, lerMarkdown, TAMANHO_MAXIMO, titulosDe, type Titulo } from '@/lib/dominio/markdown/arvore';

export type Lido = { arvore: Root; titulos: Titulo[]; citados: string[] };
/** Ao gravar o prazo é menor: o que entrou sempre abre depois, mesmo com a máquina ocupada. */
export const PRAZO = { gravar: 5_000, abrir: 10_000 };

/**
 * Há textos pequenos que custam ao quadrado para ler em qualquer leitor de
 * Markdown. Listar os padrões não fecha o problema; um relógio fecha. O `vm`
 * aqui não isola nada: é só o jeito de o V8 interromper código que não devolve a vez.
 */
const VAGA = '__feedWikiLeitura';
const chamada = new Script(`globalThis.${VAGA}()`);
export function noPrazo<T>(f: () => T, prazo: number): T | null {
  const g = globalThis as unknown as Record<string, unknown>;
  g[VAGA] = f;
  try { return chamada.runInThisContext({ timeout: prazo }) as T; }
  catch (e) { if ((e as { code?: string }).code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return null; throw e; }
  finally { delete g[VAGA]; }
}

const lerTudo = (corpo: string): Lido => { const arvore = lerMarkdown(corpo); return { arvore, titulos: titulosDe(arvore), citados: artigosCitados(arvore) }; };
export const cabeNoPrazo = (corpo: string): boolean => noPrazo(() => lerTudo(corpo), PRAZO.gravar) !== null;
/** Sempre devolve algo para mostrar: se o prazo passar, o texto como está. */
export const lerNoPrazo = (corpo: string): Lido => noPrazo(() => lerTudo(corpo), PRAZO.abrir) ?? { arvore: { type: 'root', children: [{ type: 'code', value: corpo.slice(0, TAMANHO_MAXIMO) }] }, titulos: [], citados: [] };
