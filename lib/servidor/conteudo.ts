import 'server-only';
import { titulosDosArtigos } from '@/lib/dados/artigos';
import type { Ator } from '@/lib/dados/conexao';
import { TAMANHO_MAXIMO } from '@/lib/dominio/markdown/arvore';
import { lerCom, type Lido } from './leitura';

type Guardado = { lido: Promise<Lido>; tamanho: number; ate: number };
/** A revisão não muda e o selo a identifica: a árvore pode ficar. Nada aqui depende de quem lê. */
const guardados = new Map<string, Guardado>();
/** Em letras, e não em artigos: a árvore de um texto grande passa de 40 MB. */
const MAXIMO = 1_000_000;
let total = 0;
const largar = (selo: string) => { const g = guardados.get(selo); if (g) { total -= g.tamanho; guardados.delete(selo); } };

export function lerRevisaoEmArvore(selo: string, corpo: string): Promise<Lido> {
  const ja = guardados.get(selo);
  if (ja && ja.ate > Date.now()) { guardados.delete(selo); guardados.set(selo, ja); return ja.lido; }
  largar(selo);
  const novo: Guardado = { tamanho: corpo.length + 500, ate: Infinity, lido: lerCom(corpo, 'abrir').then((l) => {
    if (typeof l !== 'string') return l;
    // Sempre há algo para mostrar: o texto como está. Vale um minuto, porque pode ter sido só aperto do servidor.
    novo.ate = Date.now() + 60_000;
    return { arvore: { type: 'root', children: [{ type: 'code', value: corpo.slice(0, TAMANHO_MAXIMO) }] }, titulos: [], citados: [] };
  }) };
  guardados.set(selo, novo); total += novo.tamanho;
  for (const k of guardados.keys()) { if (total <= MAXIMO || k === selo) break; largar(k); }
  return novo.lido;
}
/** Os títulos dependem de quem lê: vão ao banco a cada vez. */
export const titulosPara = async (ator: Ator, citados: string[]) => Object.fromEntries(await titulosDosArtigos(ator, citados));
