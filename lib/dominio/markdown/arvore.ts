/**
 * Markdown em árvore e de volta. CommonMark com quatro extensões do GitHub:
 * tabela, riscado, tarefa e link automático. Aviso (`> [!NOTE]`) e recolhível
 * (`<details>`) são CommonMark comum que esta casa reconhece e nomeia.
 *
 * É o único leitor de Markdown: a página, a prévia e o editor usam o mesmo.
 */
import type { BlockContent, Blockquote, Definition, DefinitionContent, Html, Nodes, Paragraph, Parents, Root, RootContent } from 'mdast';
import { artigoDoLink, NUMEROS_NO_TEXTO } from '../numero';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmAutolinkLiteralFromMarkdown, gfmAutolinkLiteralToMarkdown } from 'mdast-util-gfm-autolink-literal';
import { gfmStrikethroughFromMarkdown, gfmStrikethroughToMarkdown } from 'mdast-util-gfm-strikethrough';
import { gfmTableFromMarkdown, gfmTableToMarkdown } from 'mdast-util-gfm-table';
import { gfmTaskListItemFromMarkdown, gfmTaskListItemToMarkdown } from 'mdast-util-gfm-task-list-item';
import { toMarkdown } from 'mdast-util-to-markdown';
import { gfmAutolinkLiteral } from 'micromark-extension-gfm-autolink-literal';
import { gfmStrikethrough } from 'micromark-extension-gfm-strikethrough';
import { gfmTable } from 'micromark-extension-gfm-table';
import { gfmTaskListItem } from 'micromark-extension-gfm-task-list-item';

export const AVISOS = { NOTE: 'Nota', TIP: 'Dica', IMPORTANT: 'Importante', WARNING: 'Atenção', CAUTION: 'Cuidado' } as const;
export type TipoDeAviso = keyof typeof AVISOS;

export interface Aviso { type: 'aviso'; tipo: TipoDeAviso; children: (BlockContent | DefinitionContent)[] }
export interface Detalhes { type: 'detalhes'; titulo: string; aberto: boolean; children: (BlockContent | DefinitionContent)[] }
declare module 'mdast' {
  interface BlockContentMap { aviso: Aviso; detalhes: Detalhes }
  interface RootContentMap { aviso: Aviso; detalhes: Detalhes }
}

export const TAMANHO_MAXIMO = 200_000;
/** Citação e lista dentro de lista custam ao quadrado: aninhar mais que isto não é texto, é ataque. */
const PROFUNDIDADE_MAXIMA = 60;
const NIVEIS_POR_LINHA = 20;
const RECUO_MAXIMO = 80;
const MARCADORES = /^(?:[ \t]*(?:[-*+>]|\d{1,9}[.)])(?=[ \t>]|$))+/;

/** Verdade se alguma linha abre níveis demais, na própria linha ou pelo recuo de item de lista. */
export function aninhaDemais(texto: string): boolean {
  return texto.split('\n').some((l) => {
    const m = MARCADORES.exec(l)?.[0];
    if (!m) return /^>{21}/.test(l);
    return m.length - m.trimStart().length > RECUO_MAXIMO || (m.match(/[-*+>]|\d+[.)]/g)?.length ?? 0) > NIVEIS_POR_LINHA;
  });
}

const ehPai = (n: Nodes): n is Parents => 'children' in n;

const ABRE = /^<details(\s+open(?:="")?)?>\s*<summary>([^<]*)<\/summary>\s*$/i;
const FECHA = /^<\/details>\s*$/i;
const ENTIDADES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' };
const semEntidade = (t: string) => t.replace(/&(?:amp|lt|gt|quot);/g, (e) => ENTIDADES[e]!);
const comEntidade = (t: string) => t.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));

/** Junta `<details>`, o conteúdo e `</details>`, que o CommonMark entrega como irmãos. Sem par, fica HTML comum. */
function juntarDetalhes(filhos: RootContent[]): RootContent[] {
  const saida: RootContent[] = [];
  for (let i = 0; i < filhos.length; i++) {
    const n = filhos[i]!;
    const abre = n.type === 'html' ? ABRE.exec(n.value.trim()) : null;
    if (!abre) { saida.push(n); continue; }
    let nivel = 1;
    let j = i + 1;
    for (; j < filhos.length; j++) {
      const f = filhos[j]!;
      if (f.type !== 'html') continue;
      if (ABRE.test(f.value.trim())) nivel++;
      else if (FECHA.test(f.value.trim()) && --nivel === 0) break;
    }
    if (j >= filhos.length) { saida.push(n); continue; }
    saida.push({ type: 'detalhes', titulo: semEntidade(abre[2]!.trim()), aberto: !!abre[1], children: juntarDetalhes(filhos.slice(i + 1, j)) as BlockContent[] });
    i = j;
  }
  return saida;
}

const MARCA = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\n|$)/;
function comoAviso(q: Blockquote): Aviso | null {
  const p = q.children[0];
  const t = p?.type === 'paragraph' ? p.children[0] : undefined;
  if (p?.type !== 'paragraph' || t?.type !== 'text') return null;
  const m = MARCA.exec(t.value);
  // `[!NOTE] texto` na mesma linha não é aviso no GitHub, nem aqui.
  if (!m || (m[0].length === t.value.length && p.children.length > 1 && p.children[1]!.type !== 'break')) return null;
  const resto = t.value.slice(m[0].length);
  const linha = p.children.slice(p.children[1]?.type === 'break' && !resto ? 2 : 1);
  const primeiro: Paragraph | null = resto || linha.length ? { type: 'paragraph', children: [...(resto ? [{ type: 'text' as const, value: resto }] : []), ...linha] } : null;
  return { type: 'aviso', tipo: m[1] as TipoDeAviso, children: [...(primeiro ? [primeiro] : []), ...q.children.slice(1)] };
}

/** Cada referência copia o endereço da definição. Sem teto, muitas vezes um endereço longo vira gigabytes. */
type Definicoes = { mapa: Map<string, Definition>; resta: number };
const ENDERECO_MAXIMO = 2_000;
function resolver(d: Definicoes, id: string): Definition | null {
  const x = d.mapa.get(id);
  const custo = x ? x.url.length + (x.title?.length ?? 0) : 0;
  if (!x || custo > ENDERECO_MAXIMO || custo > d.resta) return null;
  d.resta -= custo;
  return x;
}

function organizar(n: Nodes, definicoes: Definicoes, nivel = 0): void {
  if (!ehPai(n)) return;
  if (nivel > PROFUNDIDADE_MAXIMA) { n.children = []; return; }
  if (n.type === 'root' || n.type === 'blockquote' || n.type === 'listItem') n.children = juntarDetalhes(n.children as RootContent[]) as never;
  n.children = (n.children as Nodes[]).flatMap((f): Nodes[] => {
    if (f.type === 'blockquote') return [comoAviso(f) ?? f];
    if (f.type === 'html' && /^<br\s*\/?>$/i.test(f.value)) return n.type === 'root' || n.type === 'blockquote' || n.type === 'listItem' ? [f] : [{ type: 'break' }];
    // Referência vira link comum: o editor não tem onde guardar a definição separada.
    if (f.type === 'linkReference') { const d = resolver(definicoes, f.identifier); return d ? [{ type: 'link', url: d.url, title: d.title ?? null, children: f.children as never }] : f.children; }
    if (f.type === 'imageReference') { const d = resolver(definicoes, f.identifier); return d ? [{ type: 'image', url: d.url, title: d.title ?? null, alt: f.alt ?? '' }] : []; }
    if (f.type === 'definition') return [];
    return [f];
  }) as never;
  for (const f of n.children as Nodes[]) organizar(f, definicoes, nivel + 1);
}

function colher(n: Nodes, mapa: Map<string, Definition>, nivel = 0): void {
  if (n.type === 'definition' && !mapa.has(n.identifier)) mapa.set(n.identifier, n);
  if (ehPai(n) && nivel <= PROFUNDIDADE_MAXIMA) for (const f of n.children) colher(f, mapa, nivel + 1);
}

/** Lê Markdown. Nunca lança: todo texto é Markdown válido. Texto que aninha demais volta como um bloco de código. */
export function lerMarkdown(texto: string): Root {
  if (aninhaDemais(texto)) return { type: 'root', children: [{ type: 'code', value: texto.slice(0, TAMANHO_MAXIMO) }] };
  const arvore = fromMarkdown(texto.slice(0, TAMANHO_MAXIMO), {
    extensions: [gfmTable(), gfmStrikethrough(), gfmTaskListItem(), gfmAutolinkLiteral()],
    mdastExtensions: [gfmTableFromMarkdown(), gfmStrikethroughFromMarkdown(), gfmTaskListItemFromMarkdown(), gfmAutolinkLiteralFromMarkdown()],
  });
  const definicoes = new Map<string, Definition>();
  colher(arvore, definicoes);
  organizar(arvore, { mapa: definicoes, resta: Math.max(100_000, texto.length) });
  return arvore;
}

const cru = (value: string): Html => ({ type: 'html', value });
/** Desfaz os nós desta casa em CommonMark comum. */
function desorganizar<T extends Nodes>(n: T, naCelula = false): T {
  if (!ehPai(n)) return n;
  const filhos = (n.children as RootContent[]).flatMap((f): RootContent[] => {
    // Numa célula, a quebra de linha só existe como `<br>`.
    if (f.type === 'break' && naCelula) return [cru('<br>')];
    const d = desorganizar(f, naCelula || f.type === 'tableCell');
    if (d.type === 'aviso') return [{ type: 'blockquote', children: [{ type: 'paragraph', children: [cru(`[!${d.tipo}]`)] }, ...d.children] } as Blockquote];
    if (d.type === 'detalhes') return [cru(`<details${d.aberto ? ' open' : ''}>\n<summary>${comEntidade(d.titulo.replace(/\s+/g, ' '))}</summary>`), ...(d.children as RootContent[]), cru('</details>')];
    return [d];
  });
  return { ...n, children: filhos };
}

/** Escreve Markdown. Texto comum sai escapado; só nó `html` sai como está. */
export function escreverMarkdown(arvore: Nodes): string {
  return toMarkdown(desorganizar(arvore), {
    bullet: '-', bulletOther: '*', rule: '-', emphasis: '*', strong: '*', fence: '`', fences: true, listItemIndent: 'one', resourceLink: true,
    extensions: [gfmTableToMarkdown({ tablePipeAlign: false }), gfmStrikethroughToMarkdown(), gfmTaskListItemToMarkdown(), gfmAutolinkLiteralToMarkdown()],
    // Aviso: a marca e o primeiro parágrafo ficam em linhas seguidas, como o GitHub escreve.
    join: [(esq, _dir, pai) => (pai.type === 'blockquote' && esq === pai.children[0] && esq.type === 'paragraph' && esq.children[0]?.type === 'html' && /^\[!\w+\]$/.test(esq.children[0].value) && _dir.type === 'paragraph' ? 0 : undefined)],
  });
}

/** Texto puro de um nó. */
export function textoDe(n: Nodes): string {
  if ('value' in n) return n.type === 'html' ? '' : n.value;
  if (n.type === 'image') return n.alt ?? '';
  if (n.type === 'break') return ' ';
  return ehPai(n) ? n.children.map(textoDe).join(n.type === 'paragraph' || n.type === 'heading' || !('children' in n) ? '' : ehBloco(n) ? ' ' : '') : '';
}
const BLOCOS = new Set(['root', 'blockquote', 'aviso', 'detalhes', 'list', 'listItem', 'table', 'tableRow']);
const ehBloco = (n: Nodes) => BLOCOS.has(n.type);

export const endereco = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
export type Titulo = { no: Nodes; id: string; nivel: number; texto: string };
/** Títulos em ordem, com âncora única. O nível já é o da página, em que o h1 é o título do artigo. */
export function titulosDe(arvore: Root): Titulo[] {
  const usados = new Map<string, number>();
  const base = nivelBase(arvore);
  return arvore.children.flatMap((n) => {
    if (n.type !== 'heading') return [];
    const texto = textoDe(n).trim();
    const raiz = endereco(texto) || 'secao';
    const vez = usados.get(raiz) ?? 0;
    usados.set(raiz, vez + 1);
    return [{ no: n, id: `s-${raiz}${vez ? `-${vez + 1}` : ''}`, nivel: Math.min(6, n.depth + base), texto }];
  });
}
/** Quanto descer os títulos do corpo: um, se o autor usou `#`. */
export const nivelBase = (arvore: Root): number => (arvore.children.some((n) => n.type === 'heading' && n.depth === 1) ? 1 : 0);


/** Endereço que pode virar link: site, e-mail, caminho deste site ou âncora. O resto fica como texto. */
export function linkSeguro(url: string): string | null {
  const u = url.trim();
  // O navegador tira tabulação e quebra de linha antes de ler o esquema.
  if ([...u].some((c) => c.charCodeAt(0) < 33 || c === '\\')) return null;
  if (/^#./.test(u) || /^\/(?!\/)/.test(u)) return u;
  return /^(https?:\/\/|mailto:)/i.test(u) && URL.canParse(u) ? u : null;
}

/** Artigos citados, por link ou pelo número solto. */
export function artigosCitados(arvore: Nodes): string[] {
  const achados = new Set<string>();
  const andar = (n: Nodes) => {
    if (n.type === 'link') { const a = artigoDoLink(n.url); if (a) achados.add(a); }
    if (n.type === 'text') for (const m of n.value.matchAll(NUMEROS_NO_TEXTO)) if (m[0].startsWith('KB-')) achados.add(m[0]);
    if (ehPai(n)) n.children.forEach((f) => andar(f as Nodes));
  };
  andar(arvore);
  return [...achados];
}

export function contarNos(n: Nodes): number { let t = 1; if (ehPai(n)) for (const f of n.children) t += contarNos(f); return t; }
