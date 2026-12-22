import type { Metadata } from 'next';
import Link from 'next/link';
import { Cabecalho, Etiqueta, Migalhas } from '@/components/ui';
import { listarRevisoes } from '@/lib/dados/artigos';
import { dataHora } from '@/lib/formatos';
import { artigoDaPagina } from '@/lib/servidor/pagina';
import { exigirSessao } from '@/lib/servidor/sessao';
import { Restaurar } from '@/telas/historico';

type Props = { params: Promise<{ numero: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: `Histórico de ${(await artigoDaPagina((await params).numero)).a.numero}` }; }
export default async function Historico({ params }: Props) {
  await exigirSessao();
  const { a, s } = await artigoDaPagina((await params).numero);
  const revisoes = await listarRevisoes(s.ator, a.numero);
  const bastidor = a.edita || a.audita;
  return (<>
    <Migalhas itens={[[`/espacos/${a.espacoEndereco}`, a.espaco], [`/artigos/${a.numero}`, a.numero]]} atual="Histórico" />
    <Cabecalho titulo="Histórico" sub={a.titulo}>{a.audita && <Link className="botao botao--secundario" href={`/auditoria?artigo=${a.numero}`}><span>Ver a trilha completa</span></Link>}</Cabecalho>
    {!bastidor && <p className="sec">Você vê a revisão publicada. As outras são de quem edita o espaço ou audita.</p>}
    <div className="cartao tabela-caixa">
      <table className="tabela responsiva">
        <caption className="visualmente-oculto">Revisões do artigo, da mais nova para a mais antiga</caption>
        <thead><tr><th scope="col">Revisão</th><th scope="col">Quando</th><th scope="col">Quem</th><th scope="col">O que mudou</th><th scope="col">Publicada</th><th scope="col">Selo</th><th scope="col"><span className="visualmente-oculto">Ações</span></th></tr></thead>
        <tbody>{revisoes.map((r) => (
          <tr key={r.numero}>
            <td data-r="Revisão"><span className="fila"><Link className="titulo-link" href={`/artigos/${a.numero}/historico/${r.numero}`}>{r.numero}<span className="visualmente-oculto">: ver o que mudou</span></Link>{r.numero === a.revisaoPublicada && <Etiqueta tom="sucesso" icone="ok">No ar</Etiqueta>}</span></td>
            <td data-r="Quando"><time className="whitespace-nowrap" dateTime={r.em.toISOString()}>{dataHora(r.em)}</time></td>
            <td data-r="Quem">{r.autor}</td>
            <td data-r="O que mudou"><span className="quebra">{r.restauradaDe ? `Voltou ao texto da revisão ${r.restauradaDe}` : r.comentario || <span className="sec">Sem comentário</span>}</span></td>
            <td data-r="Publicada">{r.publicadaEm ? <time className="whitespace-nowrap" dateTime={r.publicadaEm.toISOString()}>{dataHora(r.publicadaEm)}</time> : <span className="sec">{bastidor ? 'Não foi' : 'Sim'}</span>}</td>
            <td data-r="Selo"><span className="selo whitespace-nowrap" title={r.selo}>{r.selo.slice(0, 12)}</span></td>
            <td className="dir">{a.edita && a.estado !== 'arquivado' && r.numero !== a.revisaoAtual && <Restaurar numero={a.numero} base={a.revisaoAtual} revisao={r.numero} />}</td>
          </tr>))}</tbody>
      </table>
    </div>
  </>);
}
