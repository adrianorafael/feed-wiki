import type { Root } from 'mdast';
import { artigosCitados, contarNos, lerMarkdown, titulosDe, type Titulo } from '@/lib/dominio/markdown/arvore';

export type Lido = { arvore: Root; titulos: Titulo[]; citados: string[] };
/** Um artigo denso no tamanho máximo tem uns 40 mil nós. Muito mais que isso trava quem desenha a página. */
const NOS_MAXIMO = 80_000;
export function lerTudo(corpo: string): Lido | null {
  const arvore = lerMarkdown(corpo);
  return contarNos(arvore) > NOS_MAXIMO ? null : { arvore, titulos: titulosDe(arvore), citados: artigosCitados(arvore) };
}
