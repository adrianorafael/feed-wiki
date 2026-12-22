/** O que o editor visual sabe mostrar. Espelha lib/dominio/markdown/editor.ts: tipo novo aqui precisa existir lá. */
import { Extension, InputRule, Node, type NodeViewRendererProps, type Command } from '@tiptap/core';
import Code from '@tiptap/extension-code';
import CodeBlock from '@tiptap/extension-code-block';
import Image from '@tiptap/extension-image';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import StarterKit from '@tiptap/starter-kit';
import { TextSelection } from '@tiptap/pm/state';
import { AVISOS, linkSeguro, type TipoDeAviso } from '@/lib/dominio/markdown/arvore';

const criar = <K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texto = '') => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
/** Muda um atributo do nó sem perder a seleção. */
const mudar = ({ editor, getPos }: NodeViewRendererProps, attrs: Record<string, unknown>) => editor.commands.command(({ tr }) => {
  const p = getPos();
  const n = p === undefined ? null : tr.doc.nodeAt(p);
  if (p === undefined || !n) return false;
  tr.setNodeMarkup(p, undefined, { ...n.attrs, ...attrs });
  return true;
});
/** Campo dentro do nó: o editor não pode tratar o que se digita nele. */
const noCampo = (e: Event) => (e.target as HTMLElement).closest?.('select, input') !== null;

const Aviso = Node.create({
  name: 'aviso', group: 'block', content: 'block+', defining: true,
  addAttributes: () => ({ tipo: { default: 'NOTE' } }),
  parseHTML: () => [{ tag: 'aside[data-aviso]', getAttrs: (e) => ({ tipo: e.dataset.aviso! in AVISOS ? e.dataset.aviso : 'NOTE' }) }],
  renderHTML: ({ node }) => ['aside', { 'data-aviso': node.attrs.tipo as string }, 0],
  addNodeView: () => (p) => {
    const dom = criar('aside', `aviso aviso--${p.node.attrs.tipo}`);
    const cabeca = criar('div', 'aviso-titulo');
    const escolha = criar('select');
    escolha.setAttribute('aria-label', 'Tipo de aviso');
    for (const [v, t] of Object.entries(AVISOS)) { const o = criar('option', '', t); o.value = v; escolha.append(o); }
    escolha.value = p.node.attrs.tipo as TipoDeAviso;
    escolha.addEventListener('change', () => mudar(p, { tipo: escolha.value }));
    cabeca.contentEditable = 'false';
    cabeca.append(escolha);
    const contentDOM = criar('div', 'dentro');
    dom.append(cabeca, contentDOM);
    return { dom, contentDOM, stopEvent: noCampo, ignoreMutation: (m) => !contentDOM.contains(m.target), update: (n) => { if (n.type.name !== 'aviso') return false; dom.className = `aviso aviso--${n.attrs.tipo}`; escolha.value = n.attrs.tipo as string; return true; } };
  },
});

const Detalhes = Node.create({
  name: 'detalhes', group: 'block', content: 'block+', defining: true,
  addAttributes: () => ({ titulo: { default: '' }, aberto: { default: false } }),
  parseHTML: () => [{ tag: 'details', getAttrs: (e) => ({ titulo: e.querySelector('summary')?.textContent?.trim() ?? '', aberto: e.hasAttribute('open') }), contentElement: (e) => { const c = e.cloneNode(true) as HTMLElement; c.querySelector('summary')?.remove(); return c; } }],
  renderHTML: ({ node }) => ['details', node.attrs.aberto ? { open: '' } : {}, ['summary', {}, String(node.attrs.titulo)], ['div', {}, 0]],
  addNodeView: () => (p) => {
    const dom = criar('div', 'detalhes');
    const cabeca = criar('div', 'cabeca');
    const titulo = criar('input');
    titulo.value = String(p.node.attrs.titulo); titulo.placeholder = 'Título do trecho que abre e fecha'; titulo.maxLength = 200;
    titulo.setAttribute('aria-label', 'Título do trecho que abre e fecha');
    titulo.addEventListener('input', () => mudar(p, { titulo: titulo.value }));
    titulo.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); const q = p.getPos(); if (q !== undefined) p.editor.chain().setTextSelection(q + 2).focus().run(); } });
    const rotulo = criar('label', 'opcao');
    const aberto = criar('input');
    aberto.type = 'checkbox'; aberto.checked = p.node.attrs.aberto === true;
    aberto.addEventListener('change', () => mudar(p, { aberto: aberto.checked }));
    rotulo.append(aberto, 'Começa aberto');
    cabeca.contentEditable = 'false';
    cabeca.append(titulo, rotulo);
    const contentDOM = criar('div', 'dentro');
    dom.append(cabeca, contentDOM);
    return { dom, contentDOM, stopEvent: (e) => cabeca.contains(e.target as globalThis.Node), ignoreMutation: (m) => !contentDOM.contains(m.target), update: (n) => { if (n.type.name !== 'detalhes') return false; if (titulo.value !== n.attrs.titulo) titulo.value = String(n.attrs.titulo); aberto.checked = n.attrs.aberto === true; return true; } };
  },
});

const brutoEm = (name: 'bruto' | 'brutoEmLinha') => Node.create({
  name, atom: true, selectable: true, draggable: false, inline: name === 'brutoEmLinha', group: name === 'bruto' ? 'block' : 'inline',
  addAttributes: () => ({ markdown: { default: '' } }),
  // Não se cola de fora: só nasce do Markdown do artigo.
  renderHTML: ({ node }) => (name === 'bruto' ? ['pre', { class: 'bruto', title: 'O editor visual mostra este trecho como Markdown. Mude no modo Markdown.' }, String(node.attrs.markdown)] : ['span', { class: 'cru', title: 'Mude no modo Markdown.' }, String(node.attrs.markdown)]),
  renderText: ({ node }) => String(node.attrs.markdown),
});

// O TipTap escreve a largura em style, que a CSP barra.
const Tabela = Table.extend({
  renderHTML: () => ['div', { class: 'rolagem' }, ['table', {}, ['tbody', 0]]],
}).configure({ resizable: false, View: null });

/** Troca o bloco de lugar com o vizinho, dentro do mesmo pai. */
export const moverBloco = (d: 1 | -1): Command => ({ state, tr, dispatch }) => {
  const { $from } = state.selection;
  // O item inteiro, quando está em lista; senão, o bloco.
  let nivel = $from.depth;
  while (nivel > 1 && !['doc', 'bulletList', 'orderedList', 'taskList', 'aviso', 'detalhes', 'blockquote'].includes($from.node(nivel - 1).type.name)) nivel--;
  if (nivel < 1) return false;
  const pai = $from.node(nivel - 1), i = $from.index(nivel - 1), j = i + d;
  if (j < 0 || j >= pai.childCount) return false;
  const no = pai.child(i), de = $from.before(nivel), para = d > 0 ? de + pai.child(j).nodeSize : de - pai.child(j).nodeSize;
  if (dispatch) { tr.delete(de, de + no.nodeSize).insert(para, no); tr.setSelection(TextSelection.near(tr.doc.resolve(para + ($from.pos - de)))).scrollIntoView(); }
  return true;
};
const MoverBloco = Extension.create({
  name: 'moverBloco',
  addKeyboardShortcuts() { return { 'Alt-Shift-ArrowUp': () => this.editor.commands.command(moverBloco(-1)), 'Alt-Shift-ArrowDown': () => this.editor.commands.command(moverBloco(1)) }; },
});

/** `- [ ] ` vira tarefa: o `- ` já fez a lista, e o resto a transforma. */
const TarefaNaLista = Extension.create({
  name: 'tarefaNaLista', priority: 1000,
  addInputRules() {
    return [new InputRule({
      find: /^\[([ xX])\]\s$/,
      handler: ({ range, match, chain, state }) => {
        const { $from } = state.selection;
        if ($from.node(-1)?.type.name !== 'listItem' || $from.node(-2)?.type.name !== 'bulletList') return null;
        chain().deleteRange(range).toggleTaskList().updateAttributes('taskItem', { checked: match[1] !== ' ' }).run();
      },
    })];
  },
});

const ALINHA: Record<string, string> = { center: 'ao-centro', right: 'a-direita' };
const atributosDaCelula = () => ({
  colspan: { default: 1 }, rowspan: { default: 1 }, colwidth: { default: null, rendered: false },
  alinha: { default: null, parseHTML: () => null, renderHTML: (a: Record<string, unknown>) => (ALINHA[String(a.alinha)] ? { class: ALINHA[String(a.alinha)] } : {}) },
});

export const extensoes = () => [
  StarterKit.configure({
    code: false, codeBlock: false, underline: false, heading: { levels: [1, 2, 3, 4, 5, 6] }, dropcursor: { color: false, class: 'soltar-aqui' },
    link: { openOnClick: false, linkOnPaste: true, autolink: true, defaultProtocol: 'https', HTMLAttributes: { rel: null, target: null, class: null }, isAllowedUri: (u) => linkSeguro(u) !== null },
  }),
  Code.extend({ excludes: '' }),
  CodeBlock.extend({ addAttributes() { return { ...this.parent?.(), meta: { default: null, rendered: false } }; } }),
  Image.configure({ inline: true }).extend({ parseHTML: () => [{ tag: 'img[src^="/anexos/"]' }],
    // Imagem de fora vira o nome dela, como na leitura: carregá-la avisaria o outro site, e a CSP barra.
    renderHTML: ({ node, HTMLAttributes }) => (String(node.attrs.src).startsWith('/anexos/') ? ['img', HTMLAttributes] : ['span', { class: 'cru', title: 'Imagem de outro site. Envie o arquivo para mostrar aqui.' }, `Imagem: ${String(node.attrs.alt || node.attrs.src)}`]),
  }),
  TaskList.configure({ HTMLAttributes: { class: 'tarefas' } }),
  TarefaNaLista,
  TaskItem.configure({ nested: true, a11y: { checkboxLabel: (n) => `Tarefa: ${n.textContent || 'sem texto'}` } }),
  Tabela, TableRow,
  TableHeader.extend({ content: 'paragraph', addAttributes: atributosDaCelula }),
  TableCell.extend({ content: 'paragraph', addAttributes: atributosDaCelula }),
  Aviso, Detalhes, brutoEm('bruto'), brutoEm('brutoEmLinha'), MoverBloco,
  Placeholder.configure({ showOnlyCurrent: true, placeholder: ({ node }) => (node.type.name === 'heading' ? 'Título' : node.type.name === 'paragraph' ? 'Escreva, ou digite / para ver os blocos' : '') }),
];
