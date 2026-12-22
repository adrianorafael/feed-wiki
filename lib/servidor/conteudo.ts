import 'server-only';
import { titulosDosArtigos } from '@/lib/dados/artigos';
import type { Ator } from '@/lib/dados/conexao';
import { lerNoPrazo, type Lido } from './leitura-com-tempo';

/** A revisão não muda e o selo a identifica: a árvore pode ficar. Nada aqui depende de quem lê. */
const guardados = new Map<string, Lido>();
const MAXIMO = 200;

export function lerRevisaoEmArvore(selo: string, corpo: string): Lido {
  const ja = guardados.get(selo);
  if (ja) { guardados.delete(selo); guardados.set(selo, ja); return ja; }
  const novo = lerNoPrazo(corpo);
  guardados.set(selo, novo);
  if (guardados.size > MAXIMO) guardados.delete(guardados.keys().next().value!);
  return novo;
}
/** Os títulos dependem de quem lê: vão ao banco a cada vez. */
export const titulosPara = async (ator: Ator, citados: string[]) => Object.fromEntries(await titulosDosArtigos(ator, citados));
