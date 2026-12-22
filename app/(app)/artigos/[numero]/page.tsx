import type { Metadata } from 'next';
import Link from 'next/link';
import { ALCANCES, EtiquetaDoAlcance, EtiquetaDoEstado } from '@/components/artigos';
import { Conteudo } from '@/components/conteudo';
import { BotaoLink, Faixa, Icone, Migalhas } from '@/components/ui';
import { listarEspacos } from '@/lib/dados/administracao';
import { citamEste, lerAvaliacoes, listarVinculos } from '@/lib/dados/artigos';
import { env } from '@/lib/env';
import { data, dataHora, dataSimples } from '@/lib/formatos';
import { lerRevisaoEmArvore, titulosPara } from '@/lib/servidor/conteudo';
import { artigoDaPagina, um, type Parametros } from '@/lib/servidor/pagina';
import { AcoesDoArtigo, Avaliar, Vinculos } from '@/telas/artigo';

type Props = { params: Promise<{ numero: string }>; searchParams: Promise<Parametros> };
const abrir = async ({ params, searchParams }: Props) => artigoDaPagina((await params).numero, um((await searchParams).ver) === 'atual');
export async function generateMetadata(p: Props): Promise<Metadata> { const { a } = await abrir(p); return { title: `${a.numero} ${a.titulo}`, description: a.resumo || undefined }; }

export default async function PaginaDoArtigo(p: Props) {
  const { a, s: { ator, eu } } = await abrir(p);
  const bastidor = a.edita || a.audita;
  const { arvore, titulos, citados } = await lerRevisaoEmArvore(a.selo, a.corpo);
  const [deQuem, citam, avaliacoes, vinculos, espacos] = await Promise.all([
    titulosPara(ator, citados), citamEste(ator, a.numero), eu && a.estado === 'publicado' ? lerAvaliacoes(ator, a.numero) : null, eu ? listarVinculos(ator, a.numero) : [], a.edita ? listarEspacos(ator) : [],
  ]);
  const sumario = titulos.filter((t) => t.nivel <= 3);
  const naoPublicada = a.revisao !== a.revisaoPublicada;
  return (<>
    <Migalhas itens={[['/espacos', 'Espaços'], [`/espacos/${a.espacoEndereco}`, a.espaco]]} atual={a.numero} />
    {a.estado === 'arquivado' && <Faixa tom="alerta" icone="arquivo">Este artigo está arquivado. Só quem edita o espaço ainda o vê.</Faixa>}
    {a.estado === 'publicado' && a.pendente && bastidor && (naoPublicada
      ? <Faixa tom="alerta" icone="relogio"><span>Você está vendo a revisão {a.revisao}, que ainda não foi publicada.</span><Link className="link-texto" href={`/artigos/${a.numero}`}>Ver a publicada</Link></Faixa>
      : <Faixa tom="informacao" icone="relogio"><span>A revisão {a.revisaoAtual} está por publicar.</span><Link className="link-texto" href={`/artigos/${a.numero}?ver=atual`}>Ver a revisão {a.revisaoAtual}</Link></Faixa>)}
    {a.vencido && a.estado === 'publicado' && <Faixa tom="alerta" icone="atencao">O prazo para rever este artigo passou em {dataSimples(a.reverAte!)}. Confira se ele ainda vale.</Faixa>}
    <div className="leitura">
      <article className="pilha">
        <header className="pilha">
          <div className="topo">
            <div><p className="mono sec">{a.numero}</p><h1 className="t-titulo-1 quebra" tabIndex={-1}>{a.titulo}</h1>{a.resumo && <p className="sec t-corpo-g">{a.resumo}</p>}</div>
            <div className="acoes">
              {a.edita && a.estado !== 'arquivado' && <BotaoLink icone="editar" tipo={a.estado === 'rascunho' ? 'primario' : 'secundario'} href={`/artigos/${a.numero}/editar`}>Editar</BotaoLink>}
              <AcoesDoArtigo numero={a.numero} titulo={a.titulo} estado={a.estado} edita={a.edita} bastidor={bastidor} espacos={espacos.filter((e) => e.edita && !e.arquivado && e.id !== a.espacoId).map((e) => [e.id, e.nome])} />
            </div>
          </div>
          {(bastidor || a.etiquetas.length > 0) && <div className="flex flex-wrap items-center gap-2">{bastidor && <><EtiquetaDoEstado estado={a.estado} pendente={naoPublicada && a.pendente} /><EtiquetaDoAlcance alcance={a.alcance} /></>}{a.etiquetas.map((t) => <Link key={t} className="chip" href={`/buscar?etiqueta=${encodeURIComponent(t)}`}>{t}</Link>)}</div>}
        </header>
        {arvore.children.length ? <Conteudo arvore={arvore} titulos={deQuem} feedsm={env.feedsm} /> : <p className="sec">Este artigo ainda não tem texto.</p>}
        {avaliacoes && <Avaliar numero={a.numero} avaliacoes={avaliacoes} edita={bastidor} />}
      </article>
      <aside className="lateral" aria-label="Sobre o artigo">
        {sumario.length > 1 && <nav className="pilha-p" aria-labelledby="nesta-pagina"><h2 id="nesta-pagina" className="t-titulo-4">Nesta página</h2><div className="sumario">{sumario.map((t) => <a key={t.id} href={`#${t.id}`} className={t.nivel === 3 ? 'n3' : ''}>{t.texto}</a>)}</div></nav>}
        <section className="pilha-p"><h2 className="t-titulo-4">Ficha</h2>
          <dl className="ficha">
            <dt>Espaço</dt><dd><Link className="titulo-link" href={`/espacos/${a.espacoEndereco}`}>{a.espaco}</Link></dd>
            <dt>{naoPublicada ? 'Gravado em' : 'Atualizado em'}</dt><dd>{eu ? dataHora(a.em) : data(a.em)}</dd>
            {a.autor && <><dt>Por</dt><dd>{a.autor}</dd></>}
            {a.reverAte && eu && <><dt>Rever até</dt><dd>{dataSimples(a.reverAte)}</dd></>}
            {eu && a.estado === 'publicado' && <><dt>Quem lê</dt><dd>{ALCANCES[a.alcance][0]}</dd></>}
            {bastidor && <><dt>Revisão</dt><dd><Link className="titulo-link" href={`/artigos/${a.numero}/historico`}>{a.revisao}, ver histórico</Link></dd></>}
          </dl>
        </section>
        {citam.length > 0 && <section className="pilha-p"><h2 className="t-titulo-4">Citado por</h2><ul className="pilha-p">{citam.map((c) => <li key={c.numero}><Link className="titulo-link" href={`/artigos/${c.numero}`}>{c.titulo}</Link></li>)}</ul></section>}
        {(vinculos.length > 0 || a.edita) && a.estado === 'publicado' && <Vinculos numero={a.numero} vinculos={vinculos.map((v) => ({ registro: v.registro, usado: v.usado, em: data(v.em) }))} edita={a.edita} feedsm={env.feedsm} />}
        {!eu && <p className="fila sec"><Icone nome="info" tamanho={16} /><Link className="link-texto" href={`/entrar?volta=/artigos/${a.numero}`}>Entre para avaliar e ver artigos internos</Link></p>}
      </aside>
    </div>
  </>);
}
