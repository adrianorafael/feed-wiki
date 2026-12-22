import { lerTrilha } from '@/lib/dados/administracao';
import { ACOES, celula, detalhesEmTexto } from '@/lib/dominio/trilha';
import { hoje } from '@/lib/formatos';
import { filtroDaTrilha } from '@/lib/servidor/filtro-da-trilha';
import { lerSessao } from '@/lib/servidor/sessao';

const LOTE = 1_000;
/** A trilha filtrada, em lotes, com o selo da revisão. Ponto e vírgula e BOM: é como o Excel em português abre. */
export async function GET(req: Request) {
  const { ator, eu } = await lerSessao();
  if (!eu || eu.papel === 'pessoa') return new Response('Não encontrado.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const f = filtroDaTrilha(Object.fromEntries(new URL(req.url).searchParams));
  const linha = (c: (string | number | null)[]) => `${c.map(celula).join(';')}\r\n`;
  const texto = new TextEncoder();
  let antesDe = f.antesDe;
  let comeco = true;
  return new Response(new ReadableStream({
    async pull(saida) {
      const l = await lerTrilha(ator, { ...f, ...(antesDe ? { antesDe } : {}), limite: LOTE });
      saida.enqueue(texto.encode((comeco ? '\uFEFF' + linha(['Sequência', 'Quando (UTC)', 'Quem', 'Ação', 'Artigo', 'Espaço', 'Alvo', 'Detalhes', 'Selo da revisão']) : '')
        + l.map((t) => linha([t.id, t.em.toISOString(), t.quem, ACOES[t.acao] ?? t.acao, t.artigo, t.espaco, t.alvo, detalhesEmTexto(t.detalhes), t.selo])).join('')));
      comeco = false;
      if (l.length < LOTE) saida.close(); else antesDe = l.at(-1)!.id;
    },
  }), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="trilha-${hoje()}.csv"`, 'cache-control': 'private, no-store' } });
}
