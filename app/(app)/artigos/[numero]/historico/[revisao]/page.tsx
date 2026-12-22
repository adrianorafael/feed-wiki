import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Comparacao } from '@/components/comparacao';
import { SelecaoSimples } from '@/components/campos';
import { Conteudo } from '@/components/conteudo';
import { Filtros } from '@/components/filtros';
import { Cabecalho, Migalhas } from '@/components/ui';
import { lerRevisao, listarRevisoes } from '@/lib/dados/artigos';
import { env } from '@/lib/env';
import { dataHora } from '@/lib/formatos';
import { lerRevisaoEmArvore, titulosPara } from '@/lib/servidor/conteudo';
import { artigoDaPagina, um, type Parametros } from '@/lib/servidor/pagina';
import { exigirSessao } from '@/lib/servidor/sessao';
import { Restaurar } from '@/telas/historico';

type Props = { params: Promise<{ numero: string; revisao: string }>; searchParams: Promise<Parametros> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const p = await params; return { title: `Revisão ${p.revisao} de ${p.numero}` }; }
export default async function Revisao({ params, searchParams }: Props) {
  await exigirSessao();
  const [p, q] = await Promise.all([params, searchParams]);
  const { a, s } = await artigoDaPagina(p.numero);
  const n = /^[1-9]\d{0,8}$/.test(p.revisao) ? Number(p.revisao) : 0;
  const r = n ? await lerRevisao(s.ator, a.numero, n) : null;
  if (!r) notFound();
  const lista = await listarRevisoes(s.ator, a.numero);
  const pedida = um(q.com, 9);
  const com = pedida && /^\d+$/.test(pedida) ? Number(pedida) : n - 1;
  const outra = com > 0 && com !== n ? await lerRevisao(s.ator, a.numero, com) : null;
  const ver = um(q.ver) === 'texto' || !outra ? 'texto' : 'mudancas';
  const { arvore, citados } = lerRevisaoEmArvore(r.selo, r.corpo);
  const ficha = (['titulo', 'resumo', 'etiquetas'] as const).flatMap((k) => { const x = String(outra?.[k] ?? ''), y = String(r[k]); return outra && x !== y ? [[k, x, y] as const] : []; });
  const NOME = { titulo: 'Título', resumo: 'Resumo', etiquetas: 'Etiquetas' };
  const base = `/artigos/${a.numero}/historico/${n}`;
  return (<>
    <Migalhas itens={[[`/artigos/${a.numero}`, a.numero], [`/artigos/${a.numero}/historico`, 'Histórico']]} atual={`Revisão ${n}`} />
    <Cabecalho titulo={`Revisão ${n}`} sub={<>{r.autor}, {dataHora(r.em)}. {r.restauradaDe ? `Voltou ao texto da revisão ${r.restauradaDe}.` : r.comentario}</>}>{a.edita && a.estado !== 'arquivado' && n !== a.revisaoAtual && <Restaurar numero={a.numero} base={a.revisaoAtual} revisao={n} />}</Cabecalho>
    <nav className="abas" aria-label="Como ver">
      {outra && <Link className="aba" href={`${base}?com=${com}`} aria-current={ver === 'mudancas' ? 'page' : undefined}>O que mudou</Link>}
      <Link className="aba" href={`${base}?ver=texto&com=${com}`} aria-current={ver === 'texto' ? 'page' : undefined}>O texto</Link>
    </nav>
    {ver === 'mudancas' ? (<>
      <Filtros acao={base} rotulo="Comparar" key={com}><SelecaoSimples rotulo="Comparar com" classe="!basis-80" name="com" vazio="A anterior" defaultValue={String(com)} opcoes={lista.filter((x) => x.numero !== n).map((x) => [String(x.numero), `Revisão ${x.numero}, ${dataHora(x.em)}`])} /></Filtros>
      {ficha.length > 0 && <div className="cartao"><header><h2 className="t-titulo-4">Ficha</h2></header><dl className="ficha p-4">{ficha.map(([k, x, y]) => <div key={k} className="contents"><dt>{NOME[k]}</dt><dd>De <del>{x || 'vazio'}</del> para <ins>{y || 'vazio'}</ins></dd></div>)}</dl></div>}
      <div className="cartao"><header><h2 className="t-titulo-4">Texto, da revisão {com} para a {n}</h2></header><Comparacao antes={outra!.corpo} depois={r.corpo} /></div>
    </>) : <div className="texto-corrido"><Conteudo arvore={arvore} titulos={await titulosPara(s.ator, citados)} feedsm={env.feedsm} /></div>}
    <section className="cartao corpo pilha-p"><h2 className="t-titulo-4">Selo</h2><p className="sec texto-corrido">O selo resume tudo o que esta revisão diz e o selo da anterior. Mudar qualquer letra depois de gravada muda o selo, e a conferência da auditoria aponta.</p>
      <dl className="ficha"><dt>Desta</dt><dd className="selo">{r.selo}</dd><dt>Da anterior</dt><dd className="selo">{r.seloAnterior || 'É a primeira'}</dd></dl></section>
  </>);
}
