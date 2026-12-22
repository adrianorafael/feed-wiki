/**
 * Ponte entre a árvore de Markdown e o documento do editor (JSON do
 * ProseMirror). Funções puras. O que o editor não sabe mostrar vira um nó
 * `bruto` com o Markdown original dentro: nada se perde ao trocar de modo.
 */
import type { BlockContent, List, ListItem, Nodes, PhrasingContent, Root, RootContent, TableCell } from 'mdast';
import { escreverMarkdown, lerMarkdown, type TipoDeAviso } from './arvore';

export type Marca = { type: 'bold' | 'italic' | 'strike' | 'code' | 'link'; attrs?: Record<string, unknown> };
export type No = { type: string; attrs?: Record<string, unknown>; content?: No[]; marks?: Marca[]; text?: string };

// Markdown para o editor ----------------------------------------------------

const texto = (t: string, marcas: Marca[]): No[] => (t ? [{ type: 'text', text: t, ...(marcas.length ? { marks: marcas } : {}) }] : []);

function emLinha(nos: readonly PhrasingContent[], marcas: Marca[] = []): No[] {
  const com = (m: Marca) => (marcas.some((x) => x.type === m.type) ? marcas : [...marcas, m]);
  return nos.flatMap((n): No[] => {
    switch (n.type) {
      // Quebra de linha simples no fonte é só espaço no texto.
      case 'text': return texto(n.value.replace(/\s*\n\s*/g, ' '), marcas);
      case 'strong': return emLinha(n.children, com({ type: 'bold' }));
      case 'emphasis': return emLinha(n.children, com({ type: 'italic' }));
      case 'delete': return emLinha(n.children, com({ type: 'strike' }));
      case 'inlineCode': return texto(n.value, com({ type: 'code' }));
      case 'link': return emLinha(n.children, com({ type: 'link', attrs: { href: n.url, title: n.title ?? null } }));
      case 'image': return [{ type: 'image', attrs: { src: n.url, alt: n.alt ?? '', title: n.title ?? null }, ...(marcas.length ? { marks: marcas } : {}) }];
      case 'break': return [{ type: 'hardBreak' }];
      default: return [{ type: 'brutoEmLinha', attrs: { markdown: escreverMarkdown({ type: 'paragraph', children: [n] }).trimEnd() }, ...(marcas.length ? { marks: marcas } : {}) }];
    }
  });
}

const paragrafo = (content: No[] = []): No => ({ type: 'paragraph', ...(content.length ? { content } : {}) });
const bruto = (n: Nodes): No => ({ type: 'bruto', attrs: { markdown: escreverMarkdown(n.type === 'root' ? n : { type: 'root', children: [n as RootContent] }).trimEnd() } });
const comBloco = (nos: No[]): No[] => (nos.length ? nos : [paragrafo()]);

function item(n: ListItem, tarefa: boolean): No {
  const blocos = n.children.flatMap(emBloco);
  // O item do editor sempre começa por parágrafo.
  if (blocos[0]?.type !== 'paragraph') blocos.unshift(paragrafo());
  return { type: tarefa ? 'taskItem' : 'listItem', ...(tarefa ? { attrs: { checked: n.checked === true } } : {}), content: blocos };
}

function emBloco(n: RootContent): No[] {
  switch (n.type) {
    case 'paragraph': return [paragrafo(emLinha(n.children))];
    case 'heading': return [{ type: 'heading', attrs: { level: n.depth }, content: emLinha(n.children) }];
    case 'thematicBreak': return [{ type: 'horizontalRule' }];
    case 'code': return [{ type: 'codeBlock', attrs: { language: n.lang ?? null, meta: n.meta ?? null }, ...(n.value ? { content: [{ type: 'text', text: n.value }] } : {}) }];
    case 'blockquote': return [{ type: 'blockquote', content: comBloco(n.children.flatMap(emBloco)) }];
    case 'aviso': return [{ type: 'aviso', attrs: { tipo: n.tipo }, content: comBloco(n.children.flatMap(emBloco)) }];
    case 'detalhes': return [{ type: 'detalhes', attrs: { titulo: n.titulo, aberto: n.aberto }, content: comBloco(n.children.flatMap(emBloco)) }];
    case 'list': {
      const tarefas = n.children.filter((i) => typeof i.checked === 'boolean').length;
      // Lista mista ou tarefa numerada: o editor não tem, e converter mudaria o texto.
      if (tarefas > 0 && (tarefas < n.children.length || n.ordered)) return [bruto(n)];
      const content = n.children.map((i) => item(i, tarefas > 0));
      if (tarefas) return [{ type: 'taskList', content }];
      return [n.ordered ? { type: 'orderedList', attrs: { start: n.start ?? 1 }, content } : { type: 'bulletList', content }];
    }
    case 'table': {
      const colunas = Math.max(...n.children.map((l) => l.children.length));
      return [{
        // O alinhamento anda com a célula: tirar ou mover coluna não troca o das outras.
        type: 'table',
        content: n.children.map((l, i) => ({ type: 'tableRow', content: Array.from({ length: colunas }, (_, c) => ({ type: i === 0 ? 'tableHeader' : 'tableCell', attrs: { alinha: n.align?.[c] ?? null }, content: [paragrafo(emLinha(l.children[c]?.children ?? []))] })) })),
      }];
    }
    default: return [bruto(n)];
  }
}

export function paraEditor(markdown: string): No {
  return { type: 'doc', content: comBloco(lerMarkdown(markdown).children.flatMap(emBloco)) };
}

// Editor para Markdown ------------------------------------------------------

type Folha = { no: PhrasingContent; marcas: Marca[]; espaco: boolean };
const igual = (a: Marca, b: Marca) => a.type === b.type && (a.type !== 'link' || (a.attrs?.href === b.attrs?.href && (a.attrs?.title ?? null) === (b.attrs?.title ?? null)));
const tem = (f: Folha | undefined, m: Marca) => !!f?.marcas.some((x) => igual(x, m));

function folhas(nos: readonly No[]): Folha[] {
  const saida: Folha[] = [];
  for (const n of nos) {
    const marcas = (n.marks ?? []).filter((m) => ['bold', 'italic', 'strike', 'link'].includes(m.type));
    if (n.type === 'text') {
      if (n.marks?.some((m) => m.type === 'code')) { saida.push({ no: { type: 'inlineCode', value: n.text! }, marcas, espaco: false }); continue; }
      for (const parte of n.text!.split(/(^\s+|\s+$)/)) if (parte) saida.push({ no: { type: 'text', value: parte }, marcas, espaco: !parte.trim() });
    } else if (n.type === 'hardBreak') saida.push({ no: { type: 'break' }, marcas, espaco: true });
    else if (n.type === 'image') saida.push({ no: { type: 'image', url: String(n.attrs?.src ?? ''), alt: String(n.attrs?.alt ?? ''), title: (n.attrs?.title as string | null) ?? null }, marcas, espaco: false });
    else if (n.type === 'brutoEmLinha') saida.push({ no: { type: 'html', value: String(n.attrs?.markdown ?? '') }, marcas, espaco: false });
  }
  // `** negrito**` não é negrito em CommonMark: espaço na ponta de uma marca sai dela.
  for (const passo of [1, -1]) {
    for (let i = passo > 0 ? 0 : saida.length - 1; i >= 0 && i < saida.length; i += passo) {
      const f = saida[i]!;
      if (f.espaco) f.marcas = f.marcas.filter((m) => m.type === 'link' || tem(saida[i - passo], m));
    }
  }
  return saida;
}

const ORDEM: Marca['type'][] = ['link', 'bold', 'italic', 'strike'];
function agrupar(fs: readonly Folha[]): PhrasingContent[] {
  const saida: PhrasingContent[] = [];
  for (let i = 0; i < fs.length;) {
    const f = fs[i]!;
    if (!f.marcas.length) {
      const ultimo = saida.at(-1);
      if (f.no.type === 'text' && ultimo?.type === 'text') ultimo.value += f.no.value; else saida.push(f.no.type === 'text' ? { ...f.no } : f.no);
      i++; continue;
    }
    // Por fora fica a marca que vai mais longe; no empate, ordem fixa: o editor reordena as marcas, e o texto não pode mudar por isso.
    const alcance = (m: Marca) => { let j = i; while (tem(fs[j], m)) j++; return j; };
    const [marca, fim] = f.marcas.map((m) => [m, alcance(m)] as const).sort((a, b) => b[1] - a[1] || ORDEM.indexOf(a[0].type) - ORDEM.indexOf(b[0].type))[0]!;
    const dentro = agrupar(fs.slice(i, fim).map((x) => ({ ...x, marcas: x.marcas.filter((y) => !igual(y, marca)) })));
    if (marca.type === 'link') saida.push({ type: 'link', url: String(marca.attrs?.href ?? ''), title: (marca.attrs?.title as string | null) ?? null, children: dentro as never });
    else saida.push({ type: marca.type === 'bold' ? 'strong' : marca.type === 'italic' ? 'emphasis' : 'delete', children: dentro });
    i = fim;
  }
  return saida;
}

function linha(nos: readonly No[] | undefined): PhrasingContent[] {
  const l = agrupar(folhas(nos ?? []));
  // Quebra no fim do parágrafo não existe em Markdown.
  while (l.at(-1)?.type === 'break') l.pop();
  // Nem espaço: sairia como `&#x20;`.
  const fim = l.at(-1);
  if (fim?.type === 'text') { fim.value = fim.value.trimEnd(); if (!fim.value) l.pop(); }
  return l;
}

const vazio = (n: No | undefined) => n?.type === 'paragraph' && !n.content?.length;
function blocos(nos: readonly No[] | undefined): BlockContent[] {
  return (nos ?? []).flatMap((n): BlockContent[] => {
    const c = n.content ?? [];
    switch (n.type) {
      // Parágrafo vazio é só espaço na tela.
      case 'paragraph': { const l = linha(c); return l.length ? [{ type: 'paragraph', children: l }] : []; }
      case 'heading': return [{ type: 'heading', depth: Number(n.attrs?.level ?? 2) as 1, children: linha(c) }];
      case 'horizontalRule': return [{ type: 'thematicBreak' }];
      case 'codeBlock': return [{ type: 'code', lang: (n.attrs?.language as string | null) || null, meta: (n.attrs?.language ? (n.attrs?.meta as string | null) : null) || null, value: c.map((t) => t.text ?? '').join('') }];
      case 'blockquote': return [{ type: 'blockquote', children: blocos(c) }];
      case 'aviso': return [{ type: 'aviso', tipo: String(n.attrs?.tipo) as TipoDeAviso, children: blocos(c) }];
      case 'detalhes': return [{ type: 'detalhes', titulo: String(n.attrs?.titulo ?? ''), aberto: n.attrs?.aberto === true, children: blocos(c) }];
      case 'bulletList': case 'orderedList': case 'taskList': return [{
        type: 'list', ordered: n.type === 'orderedList', start: n.type === 'orderedList' ? Number(n.attrs?.start ?? 1) : null, spread: false,
        children: c.map((i): ListItem => {
          const dentro = blocos(vazio(i.content?.[0]) ? i.content!.slice(1) : i.content);
          // Tarefa sem parágrafo na frente não é tarefa para o GitHub.
          const tarefa = n.type === 'taskList' && dentro[0]?.type === 'paragraph';
          return { type: 'listItem', spread: dentro.filter((d) => d.type === 'paragraph').length > 1, checked: tarefa ? i.attrs?.checked === true : null, children: dentro };
        }),
      } satisfies List];
      case 'table': {
        const alinha = c[0]?.content?.map((x) => (x.attrs?.alinha ?? null) as 'left' | 'right' | 'center' | null);
        const linhas = c.map((l): TableCell[] => (l.content ?? []).map((x) => ({ type: 'tableCell', children: (x.content ?? []).flatMap((p, i) => [...(i ? [{ type: 'text' as const, value: ' ' }] : []), ...linha(p.content)]) })));
        const colunas = Math.max(0, ...linhas.map((l) => l.length));
        return colunas ? [{ type: 'table', align: Array.from({ length: colunas }, (_, i) => alinha?.[i] ?? null), children: linhas.map((l) => ({ type: 'tableRow', children: [...l, ...Array.from({ length: colunas - l.length }, (): TableCell => ({ type: 'tableCell', children: [] }))] })) }] : [];
      }
      case 'bruto': return String(n.attrs?.markdown ?? '').trim() ? [{ type: 'html', value: String(n.attrs!.markdown).trimEnd() }] : [];
      case 'image': return [{ type: 'paragraph', children: linha([n]) }];
      default: return [];
    }
  });
}

export function deEditor(doc: No): string {
  const raiz: Root = { type: 'root', children: blocos(doc.content) };
  return raiz.children.length ? escreverMarkdown(raiz) : '';
}
