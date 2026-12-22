/**
 * Markdown na tela. Cada nó vira elemento do React: nada passa por HTML em
 * texto, e o HTML que o autor escrever aparece escrito, sem ser interpretado.
 */
import Link from 'next/link';
import { createElement, Fragment, type ReactNode } from 'react';
import type { Nodes, Parents, Root } from 'mdast';
import { AVISOS, linkSeguro, nivelBase, titulosDe, type TipoDeAviso } from '@/lib/dominio/markdown/arvore';
import { artigoDoLink, NUMEROS_NO_TEXTO } from '@/lib/dominio/numero';
import { Icone, type NomeDoIcone } from './ui';

export const ICONE_DO_AVISO: Record<TipoDeAviso, NomeDoIcone> = { NOTE: 'info', TIP: 'dica', IMPORTANT: 'aviso', WARNING: 'atencao', CAUTION: 'perigo' };
/** `titulos`: os citados que a pessoa pode ler. Nulo quando não se sabe, como na prévia. */
type Contexto = { titulos: Record<string, string> | null; feedsm: string | null; base: number; ids: Map<Nodes, string>; noLink?: boolean };

const ALINHA = { center: 'ao-centro', right: 'a-direita', left: undefined } as const;

function LinkDeArtigo({ numero, para, c, children }: { numero: string; para: string; c: Contexto; children: ReactNode }) {
  const titulo = c.titulos?.[numero];
  const falta = c.titulos !== null && titulo === undefined;
  return <Link href={para} prefetch={false} className={falta ? 'falta' : undefined} title={falta ? `${numero} não existe ou não está disponível para você` : titulo && `${numero} ${titulo}`}>{children}</Link>;
}

function Texto({ valor, c }: { valor: string; c: Contexto }): ReactNode {
  if (c.noLink) return valor;
  return valor.split(NUMEROS_NO_TEXTO).map((t, i) => {
    if (i % 2 === 0) return t;
    if (t.startsWith('KB-')) { const titulo = c.titulos?.[t]; return <LinkDeArtigo key={i} numero={t} para={`/artigos/${t}`} c={c}>{titulo ? `${t} ${titulo}` : t}</LinkDeArtigo>; }
    return c.feedsm ? <a key={i} href={`${c.feedsm}/registros/${t}`} rel="noreferrer">{t}</a> : t;
  });
}

const filhos = (n: Parents, c: Contexto) => (n.children as Nodes[]).map((f, i) => <Fragment key={i}>{no(f, c)}</Fragment>);

function no(n: Nodes, c: Contexto): ReactNode {
  switch (n.type) {
    case 'root': return filhos(n, c);
    case 'text': return <Texto valor={n.value} c={c} />;
    case 'paragraph': return <p>{filhos(n, c)}</p>;
    case 'heading': return createElement(`h${Math.min(6, n.depth + c.base)}`, { id: c.ids.get(n) }, filhos(n, c));
    case 'strong': return <strong>{filhos(n, c)}</strong>;
    case 'emphasis': return <em>{filhos(n, c)}</em>;
    case 'delete': return <del>{filhos(n, c)}</del>;
    case 'inlineCode': return <code>{n.value}</code>;
    case 'break': return <br />;
    case 'thematicBreak': return <hr />;
    case 'code': return <pre tabIndex={0} aria-label={n.lang ? `Código em ${n.lang}` : 'Código'}><code>{n.value}</code></pre>;
    case 'blockquote': return <blockquote>{filhos(n, c)}</blockquote>;
    case 'aviso': return <aside className={`aviso aviso--${n.tipo}`} aria-label={AVISOS[n.tipo]}><p className="aviso-titulo"><Icone nome={ICONE_DO_AVISO[n.tipo]} tamanho={16} />{AVISOS[n.tipo]}</p>{filhos(n, c)}</aside>;
    case 'detalhes': return <details open={n.aberto}><summary>{n.titulo || 'Detalhes'}</summary><div>{filhos(n, c)}</div></details>;
    case 'list': {
      const itens = n.children.map((i, k) => {
        const tarefa = typeof i.checked === 'boolean';
        // Lista sem linha em branco entre itens não ganha parágrafo dentro.
        const dentro = i.children.map((f, j) => <Fragment key={j}>{f.type === 'paragraph' && !i.spread && !n.spread ? <span>{filhos(f, c)}</span> : no(f, c)}</Fragment>);
        return <li key={k}>{tarefa ? <><span className={`caixa ${i.checked ? 'feita' : ''}`}>{i.checked && <Icone nome="certo" tamanho={16} className="-m-0.5" />}<span className="visualmente-oculto">{i.checked ? 'Feito: ' : 'Por fazer: '}</span></span><div className="min-w-0">{dentro}</div></> : dentro}</li>;
      });
      const tarefas = n.children.some((i) => typeof i.checked === 'boolean') ? 'tarefas' : undefined;
      return n.ordered ? <ol start={n.start ?? 1} className={tarefas}>{itens}</ol> : <ul className={tarefas}>{itens}</ul>;
    }
    case 'table': {
      const [cabeca, ...linhas] = n.children;
      const celula = (l: typeof cabeca, T: 'th' | 'td') => l?.children.map((x, i) => createElement(T, { key: i, className: ALINHA[n.align?.[i] ?? 'left'], ...(T === 'th' ? { scope: 'col' } : {}) }, filhos(x, c)));
      return <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela"><table><thead><tr>{celula(cabeca, 'th')}</tr></thead><tbody>{linhas.map((l, i) => <tr key={i}>{celula(l, 'td')}</tr>)}</tbody></table></div>;
    }
    case 'link': {
      const url = linkSeguro(n.url);
      const dentro = filhos(n, { ...c, noLink: true });
      if (!url || c.noLink) return dentro;
      const artigo = artigoDoLink(url);
      if (artigo) return <LinkDeArtigo numero={artigo} para={url} c={c}>{n.children.length ? dentro : c.titulos?.[artigo] ?? artigo}</LinkDeArtigo>;
      if (url.startsWith('#')) return <a href={`#s-${url.slice(1).replace(/^s-/, '')}`} title={n.title ?? undefined}>{dentro}</a>;
      if (url.startsWith('/')) return <Link href={url} prefetch={false} title={n.title ?? undefined}>{dentro}</Link>;
      return <a href={url} title={n.title ?? undefined} rel="noreferrer">{dentro}</a>;
    }
    case 'image': {
      const alt = n.alt ?? '';
      // eslint-disable-next-line @next/next/no-img-element -- next/image injeta style e a CSP barra
      if (/^\/anexos\/[0-9a-f-]{36}$/.test(n.url)) return <img src={n.url} alt={alt} title={n.title ?? undefined} loading="lazy" />;
      const url = linkSeguro(n.url);
      // Imagem de fora entregaria a outro site quem leu o artigo.
      return url && !c.noLink ? <a href={url} rel="noreferrer">{alt || 'Imagem em outro site'}</a> : alt;
    }
    case 'html': return /^<!--[\s\S]*-->$/.test(n.value.trim()) ? null : <span className="cru">{n.value}</span>;
    default: return null;
  }
}

export function Conteudo({ arvore, titulos, feedsm, className = '' }: { arvore: Root; titulos: Record<string, string> | null; feedsm: string | null; className?: string }) {
  return <div className={`conteudo-artigo ${className}`}>{no(arvore, { titulos, feedsm, base: nivelBase(arvore), ids: new Map(titulosDe(arvore).map((t) => [t.no, t.id])) })}</div>;
}
