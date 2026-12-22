import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Migalhas, Vazio } from '@/components/ui';
import { env } from '@/lib/env';
import { hoje } from '@/lib/formatos';
import { artigoDaPagina } from '@/lib/servidor/pagina';
import { exigirSessao } from '@/lib/servidor/sessao';
import { Editar } from '@/telas/editor';

type Props = { params: Promise<{ numero: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: `Editar ${(await params).numero}` }; }
const SEIS_MESES = 182 * 86_400_000;
export default async function EditarArtigo({ params }: Props) {
  await exigirSessao();
  const { a } = await artigoDaPagina((await params).numero, true);
  if (!a.edita) redirect(`/artigos/${a.numero}`);
  if (a.estado === 'arquivado') return <Vazio pagina icone="arquivo" titulo="Este artigo está arquivado"><p className="sec">Reabra pelo menu da página do artigo para editar.</p></Vazio>;
  const dia = hoje();
  return (<>
    <h1 className="visualmente-oculto" tabIndex={-1}>Editar {a.numero}</h1>
    <Migalhas itens={[[`/espacos/${a.espacoEndereco}`, a.espaco], [`/artigos/${a.numero}`, a.numero]]} atual="Editar" />
    <Editar key={a.numero} hoje={dia} reverPadrao={new Date(Date.parse(dia) + SEIS_MESES).toISOString().slice(0, 10)} feedsm={env.feedsm}
      artigo={{ numero: a.numero, titulo: a.titulo, resumo: a.resumo, corpo: a.corpo, etiquetas: a.etiquetas, revisaoAtual: a.revisaoAtual, revisaoPublicada: a.revisaoPublicada, alcance: a.alcance, permitePublico: a.permitePublico, reverAte: a.reverAte }} />
  </>);
}
