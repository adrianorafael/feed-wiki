import 'server-only';
import { titulosDosArtigos } from '@/lib/dados/artigos';
import type { Ator } from '@/lib/dados/conexao';
import { TAMANHO_MAXIMO } from '@/lib/dominio/markdown/arvore';
import { resumo } from '@/lib/seguranca/segredo';
import { lerCom, type Lido } from './leitura';

type Guardado = { lido: Promise<Lido>; tamanho: number; ate: number };
/** A chave é o resumo do texto: revisões iguais dividem a leitura. Nada aqui depende de quem lê. */
const guardados = new Map<string, Guardado>();
/** Em letras, e não em artigos: a árvore de um texto grande passa de 40 MB. */
const MAXIMO = 1_000_000;
let total = 0;
const largar = (chave: string) => { const g = guardados.get(chave); if (g) { total -= g.tamanho; guardados.delete(chave); } };

export function lerRevisaoEmArvore(corpo: string): Promise<Lido> {
  const chave = resumo(corpo);
  const ja = guardados.get(chave);
  if (ja && ja.ate > Date.now()) { guardados.delete(chave); guardados.set(chave, ja); return ja.lido; }
  largar(chave);
  const novo: Guardado = { tamanho: corpo.length + 500, ate: Infinity, lido: lerCom(corpo, 'abrir').then((l) => {
    if (typeof l !== 'string') return l;
    // Sempre há algo para mostrar: o texto como está. Vale pouco, porque pode ter sido só aperto do servidor.
    novo.ate = Date.now() + (l === 'ocupado' ? 3_000 : 60_000);
    return { arvore: { type: 'root', children: [{ type: 'code', value: corpo.slice(0, TAMANHO_MAXIMO) }] }, titulos: [], citados: [] };
  }) };
  guardados.set(chave, novo); total += novo.tamanho;
  for (const k of guardados.keys()) { if (total <= MAXIMO || k === chave) break; largar(k); }
  return novo.lido;
}
/** Os títulos dependem de quem lê: vão ao banco a cada vez. */
export const titulosPara = async (ator: Ator, citados: string[]) => Object.fromEntries(await titulosDosArtigos(ator, citados));
