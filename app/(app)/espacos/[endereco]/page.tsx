import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { consulta, Paginas, Resultado } from '@/components/artigos';
import { BotaoLink, Cabecalho, Etiqueta, Migalhas, Vazio } from '@/components/ui';
import { listarEspacos, listarMembros } from '@/lib/dados/administracao';
import { etiquetasEmUso, listarArtigos, type Estado } from '@/lib/dados/artigos';
import { etiqueta as limpar } from '@/lib/dominio/etiquetas';
import { paginaDe, um, type Parametros } from '@/lib/servidor/pagina';
import { exigirSessao, lerSessao } from '@/lib/servidor/sessao';

type Props = { params: Promise<{ endereco: string }>; searchParams: Promise<Parametros> };
const achar = async (endereco: string) => { const { ator } = await lerSessao(); return (await listarEspacos(ator)).find((e) => e.endereco === endereco) ?? null; };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: (await achar((await params).endereco))?.nome ?? 'Espaço' }; }

const ABAS: [Estado, string][] = [['publicado', 'Publicados'], ['rascunho', 'Rascunhos'], ['arquivado', 'Arquivados']];
export default async function Espaco({ params, searchParams }: Props) {
  const [{ endereco }, p, { ator, eu }] = await Promise.all([params, searchParams, lerSessao()]);
  const e = await achar(endereco);
  if (!e) { await exigirSessao(); notFound(); }
  const bastidor = e.edita || eu?.papel === 'auditor';
  const estado = bastidor ? ABAS.find(([v]) => v === um(p.estado))?.[0] ?? 'publicado' : 'publicado';
  const etiqueta = limpar(um(p.etiqueta, 60)), pagina = paginaDe(p.pagina);
  const [r, etiquetas, membros] = await Promise.all([listarArtigos(ator, { espaco: endereco, estado, pagina, ...(etiqueta ? { etiqueta } : {}) }), etiquetasEmUso(ator, endereco), eu ? listarMembros(ator, e.id) : []]);
  const para = (v: Record<string, string | number | undefined>) => `/espacos/${endereco}${consulta({ estado: estado === 'publicado' ? undefined : estado, etiqueta, ...v })}`;
  const grupo = (papel: 'editor' | 'leitor') => membros.filter((m) => m.papel === papel && m.ativa).map((m) => m.nome).join(', ');
  return (<>
    <Migalhas itens={[['/espacos', 'Espaços']]} atual={e.nome} />
    <Cabecalho titulo={e.nome} sub={e.descricao}>{e.arquivado && <Etiqueta tom="neutro" icone="arquivo">Arquivado</Etiqueta>}{e.edita && !e.arquivado && <BotaoLink icone="novo" href={`/escrever-artigo?espaco=${endereco}`}>Escrever aqui</BotaoLink>}</Cabecalho>
    <div className="duas">
      <div className="pilha">
        {bastidor && <nav className="abas" aria-label="Situação">{ABAS.map(([v, t]) => <Link key={v} className="aba" href={`/espacos/${endereco}${consulta({ estado: v === 'publicado' ? undefined : v })}`} aria-current={v === estado ? 'page' : undefined}>{t}</Link>)}</nav>}
        {r.itens.length ? <div className="cartao"><ul className="lista">{r.itens.map((a) => <Resultado key={a.numero} a={a} trecho={a.trecho} />)}</ul></div> : <Vazio icone="livro" titulo="Nenhum artigo nesta lista" />}
        <Paginas pagina={pagina} temMais={r.temMais} endereco={(n) => para({ pagina: n })} />
      </div>
      <aside className="lateral" aria-label="Sobre o espaço">
        {etiquetas.length > 0 && <section className="pilha-p"><h2 className="t-titulo-4">Etiquetas</h2><div className="flex flex-wrap gap-2">{etiquetas.map((t) => <Link key={t.etiqueta} className="chip" aria-current={t.etiqueta === etiqueta || undefined} href={para({ etiqueta: t.etiqueta === etiqueta ? undefined : t.etiqueta, pagina: undefined })}>{t.etiqueta} <span className="num">{t.total}</span></Link>)}</div></section>}
        {eu && <section className="pilha-p"><h2 className="t-titulo-4">Equipe</h2><dl className="ficha"><dt>Editam</dt><dd>{grupo('editor') || 'Só administradores'}</dd><dt>Leem o interno</dt><dd>{grupo('leitor') || 'Quem edita'}</dd></dl></section>}
      </aside>
    </div>
  </>);
}
