'use client';
import type { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type Ref } from 'react';
import { useRecado } from '@/components/moldura';
import { Botao, Dialogo, Icone, Texto, type NomeDoIcone } from '@/components/ui';
import { linkSeguro } from '@/lib/dominio/markdown/arvore';
import { deEditor, paraEditor, type No } from '@/lib/dominio/markdown/editor';
import { acharArtigos } from '@/lib/servidor/acoes';
import { acharBlocos, BLOCOS, type Bloco } from './blocos';
import { extensoes, moverBloco } from './extensoes';

export type Visual = { markdown: () => string; focar: () => void };
type Paleta = { tipo: 'bloco' | 'artigo'; busca: string; de: number; ate: number };
type Artigo = { numero: string; titulo: string };

/** Texto colado que é claramente Markdown entra formatado. */
const PARECE_MARKDOWN = /^(#{1,6} |[-*+] |\d+[.)] |> |```|\|.+\||<details)|\*\*[^\s*][^*\n]*\*\*|\[[^\]\n]+\]\((https?:\/\/|\/|mailto:)[^)\s]+\)/m;
export async function enviarImagem(artigo: string, arquivo: File): Promise<{ url: string } | { erro: string }> {
  if (arquivo.size > 3 * 1024 * 1024) return { erro: 'A imagem passa de 3 MB. Diminua e tente de novo.' };
  try {
    const r = await fetch(`/anexos?artigo=${artigo}`, { method: 'POST', body: arquivo, headers: { 'x-wiki-imagem': encodeURIComponent(arquivo.name.slice(0, 200)) } });
    const v = (await r.json()) as { url?: string; erro?: string };
    return v.url ? { url: v.url } : { erro: v.erro ?? 'Não conseguimos enviar a imagem.' };
  } catch { return { erro: 'Não conseguimos enviar a imagem. Confira a conexão.' }; }
}

function acharPaleta(editor: Editor): Paleta | null {
  const { $from, empty } = editor.state.selection;
  if (!empty || !$from.parent.isTextblock || $from.parent.type.name === 'codeBlock' || editor.isActive('code')) return null;
  const antes = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc');
  const bloco = /^\/([^/]{0,24})$/.exec(antes);
  // Numa célula só cabe texto.
  if (bloco && $from.parent.type.name === 'paragraph' && !editor.isActive('table')) return { tipo: 'bloco', busca: bloco[1]!, de: $from.pos - antes.length, ate: $from.pos };
  const artigo = /\[\[([^[\]]{0,80})$/.exec(antes);
  return artigo ? { tipo: 'artigo', busca: artigo[1]!, de: $from.pos - artigo[0].length, ate: $from.pos } : null;
}

export function EditorVisual({ ref, inicial, numero, rotulo, aoMudar }: { ref: Ref<Visual>; inicial: string; numero: string; rotulo: string; aoMudar: () => void }) {
  const avisar = useRecado();
  const lista = useId();
  const arquivo = useRef<HTMLInputElement>(null);
  const [paleta, setPaleta] = useState<Paleta | null>(null);
  const [escolhido, setEscolhido] = useState(0);
  const [artigos, setArtigos] = useState<{ busca: string; itens: Artigo[] } | null>(null);
  const [dialogo, setDialogo] = useState<{ url: string } | null>(null);
  /** Uma de cada vez, na ordem em que chegaram. */
  const [porDescrever, setPorDescrever] = useState<{ src: string; alt: string }[]>([]);
  const [enviando, setEnviando] = useState(0);
  const dispensada = useRef<string | null>(null);
  const tecla = useRef<(e: KeyboardEvent) => boolean>(() => false);
  const receber = useRef<(arquivos: File[], pos?: number) => boolean>(() => false);

  const editorAtual = useRef<Editor | null>(null);
  const editor: Editor | null = useEditor({
    extensions: extensoes(), content: paraEditor(inicial), injectCSS: false, immediatelyRender: false, shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: { class: 'editor-texto conteudo-artigo', role: 'textbox', 'aria-multiline': 'true', 'aria-label': rotulo, spellcheck: 'true' },
      handleKeyDown: (_, e) => tecla.current(e),
      // Estilo de fora não entra, e a CSP reclamaria dele.
      transformPastedHTML: (h) => h.replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/gi, ''),
      handlePaste: (view, e) => {
        const d = e.clipboardData;
        if (!d) return false;
        if (d.files.length && !d.getData('text/html').includes('<table')) return receber.current([...d.files]);
        const t = d.getData('text/plain');
        if (d.getData('text/html') || view.state.selection.$from.parent.type.name === 'codeBlock' || !PARECE_MARKDOWN.test(t)) return false;
        return editorAtual.current?.commands.insertContent((paraEditor(t).content ?? []) as never) ?? false;
      },
      handleDrop: (view, e, _fatia, movido) => { const arquivos = [...(e.dataTransfer?.files ?? [])]; return !movido && arquivos.length > 0 && receber.current(arquivos, view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos); },
    },
    onUpdate: aoMudar,
    onTransaction: ({ editor: e }) => {
      const p = acharPaleta(e);
      // Esc fecha até o texto começar de novo em outro lugar.
      const chave = p && `${p.tipo}:${p.de}`;
      if (!chave) dispensada.current = null;
      setPaleta(chave && chave === dispensada.current ? null : p);
    },
    onBlur: () => setPaleta(null),
  });
  useEffect(() => { editorAtual.current = editor; }, [editor]);
  useImperativeHandle(ref, () => ({ markdown: () => (editor ? deEditor(editor.getJSON() as No) : inicial), focar: () => editor?.commands.focus() }), [editor, inicial]);

  const buscaDeArtigo = paleta?.tipo === 'artigo' ? paleta.busca : null;
  useEffect(() => {
    if (buscaDeArtigo === null) return;
    let vale = true;
    const t = setTimeout(async () => { const itens = await acharArtigos(buscaDeArtigo); if (vale) { setArtigos({ busca: buscaDeArtigo, itens: itens.filter((i) => i.numero !== numero) }); setEscolhido(0); } }, 180);
    return () => { vale = false; clearTimeout(t); };
  }, [buscaDeArtigo, numero]);
  const [buscaAnterior, setBuscaAnterior] = useState<string | undefined>();
  if (paleta?.busca !== buscaAnterior) { setBuscaAnterior(paleta?.busca); setEscolhido(0); }

  const itens: (Bloco | Artigo)[] = paleta?.tipo === 'bloco' ? acharBlocos(paleta.busca) : paleta && artigos?.busca === paleta.busca ? artigos.itens : [];
  const procurando = paleta?.tipo === 'artigo' && artigos?.busca !== paleta.busca;
  const situacao = procurando ? 'Procurando' : paleta?.tipo === 'artigo' && !itens.length ? 'Nenhum artigo publicado com este assunto' : '';
  const mostrar = paleta !== null && (itens.length > 0 || paleta.tipo === 'artigo');
  const escolher = (item: Bloco | Artigo) => {
    if (!editor || !paleta) return;
    const c = editor.chain().focus().deleteRange({ from: paleta.de, to: paleta.ate });
    if ('numero' in item) { c.insertContent([{ type: 'text', text: item.titulo, marks: [{ type: 'link', attrs: { href: `/artigos/${item.numero}` } }] }, { type: 'text', text: ' ' }]).unsetMark('link').run(); return; }
    if (typeof item.fazer === 'function') item.fazer(c).run();
    else if (item.fazer === 'imagem') { c.run(); arquivo.current?.click(); }
    else c.insertContent('[[').run();
  };
  const pedirLink = useCallback(() => { if (editor && !editor.isActive('codeBlock')) setDialogo({ url: String(editor.getAttributes('link').href ?? '') }); }, [editor]);

  const enviar = async (arquivos: File[], pos?: number) => {
    if (!editor) return;
    for (const a of arquivos) {
      setEnviando((n) => n + 1);
      const r = await enviarImagem(numero, a);
      setEnviando((n) => n - 1);
      if ('erro' in r) { avisar(r.erro); continue; }
      const em = Math.min(pos ?? editor.state.selection.from, editor.state.doc.content.size);
      editor.chain().insertContentAt(em, { type: 'image', attrs: { src: r.url, alt: '' } }).run();
      setPorDescrever((l) => [...l, { src: r.url, alt: '' }]);
    }
  };
  useEffect(() => {
    receber.current = (arquivos, pos) => { const imagens = arquivos.filter((a) => a.type.startsWith('image/')); if (!imagens.length) { avisar('Só imagem entra no artigo: PNG, JPEG, GIF ou WebP.'); return true; } void enviar(imagens, pos); return true; };
    tecla.current = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pedirLink(); return true; }
      if (!mostrar || !paleta) return false;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (itens.length) setEscolhido((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length); return true; }
      if (e.key === 'Escape') { dispensada.current = `${paleta.tipo}:${paleta.de}`; setPaleta(null); return true; }
      if (e.key === 'Enter' && procurando) return true;
      if ((e.key === 'Enter' || e.key === 'Tab') && itens[escolhido]) { escolher(itens[escolhido]); return true; }
      return false;
    };
  });
  // O leitor de tela acompanha a paleta pelo campo que tem o foco.
  useEffect(() => {
    const d = editor?.view.dom;
    if (!d) return;
    if (mostrar) { d.setAttribute('aria-controls', lista); if (itens.length) d.setAttribute('aria-activedescendant', `${lista}-${escolhido}`); else d.removeAttribute('aria-activedescendant'); }
    else for (const a of ['aria-controls', 'aria-activedescendant']) d.removeAttribute(a);
  }, [editor, mostrar, lista, escolhido, itens.length]);

  if (!editor) return <div className="editor-caixa"><div className="editor-texto sec" aria-busy="true">Abrindo o editor</div></div>;
  return (
    <div className="editor-caixa">
      <Barra editor={editor} aoPedirLink={pedirLink} aoPedirImagem={() => arquivo.current?.click()} aoDescrever={() => { const { src, alt } = editor.getAttributes('image'); setPorDescrever([{ src: String(src), alt: String(alt ?? '') }]); }} />
      <EditorContent editor={editor} />
      <BubbleMenu editor={editor} className="bolha" role="group" aria-label="Formatar a seleção" shouldShow={({ editor: e, from, to }) => from !== to && !e.isActive('codeBlock') && !e.isActive('image') && !e.isActive('bruto') && e.state.selection instanceof TextSelection && e.isFocused}><MarcasDeTexto editor={editor} aoPedirLink={pedirLink} /></BubbleMenu>
      {mostrar && paleta && <ListaDaPaleta id={lista} editor={editor} pos={paleta.de} rotulo={paleta.tipo === 'bloco' ? 'Blocos' : 'Artigos'} itens={itens} escolhido={escolhido} aoEscolher={escolher} vazio={situacao} />}
      <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden aria-label="Escolher imagem" onChange={(e) => { const a = [...(e.target.files ?? [])]; e.target.value = ''; if (a.length) void enviar(a); }} />
      <span className="visualmente-oculto" role="status">{enviando > 0 ? 'Enviando imagem' : mostrar ? situacao || `${itens.length} na lista. Use as setas.` : ''}</span>
      {enviando > 0 && <p className="fila sec px-6 pb-3"><Icone nome="girando" className="gira" tamanho={16} />Enviando imagem</p>}
      {dialogo && <DialogoDeLink inicial={dialogo.url} aoFechar={() => { setDialogo(null); editor.commands.focus(); }} aoSalvar={(url) => {
        const c = editor.chain().focus().extendMarkRange('link');
        if (!url) c.unsetLink().run();
        else if (editor.state.selection.empty && !editor.isActive('link')) c.insertContent({ type: 'text', text: url.replace(/^mailto:/, ''), marks: [{ type: 'link', attrs: { href: url } }] }).run();
        else c.setLink({ href: url }).run();
      }} />}
      {porDescrever[0] && <DialogoDeImagem key={porDescrever[0].src} inicial={porDescrever[0].alt} aoFechar={() => { setPorDescrever((l) => l.slice(1)); if (porDescrever.length === 1) editor.commands.focus(); }} aoSalvar={(alt) => editor.commands.command(({ tr }) => { tr.doc.descendants((n, p) => { if (n.type.name === 'image' && n.attrs.src === porDescrever[0]!.src) tr.setNodeMarkup(p, undefined, { ...n.attrs, alt }); }); return true; })} />}
    </div>
  );
}

function DialogoDeLink({ inicial, aoFechar, aoSalvar }: { inicial: string; aoFechar: () => void; aoSalvar: (url: string) => void }) {
  const [url, setUrl] = useState(inicial);
  const [erro, setErro] = useState('');
  return (
    <Dialogo titulo={inicial ? 'Mudar o link' : 'Criar link'} aoFechar={aoFechar}>
      <form className="pilha" onSubmit={(e) => {
        e.preventDefault();
        const t = url.trim();
        const u = linkSeguro(/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(t) ? `https://${t}` : /^[^\s@/]+@[^\s@]+\.[^\s@]+$/.test(t) ? `mailto:${t}` : t);
        if (t && !u) { setErro('Use um endereço que comece com https:// ou /artigos/.'); return; }
        aoFechar(); aoSalvar(u ?? '');
      }}>
        <Texto rotulo="Endereço" ajuda="Para citar outro artigo, digite [[ no texto." inputMode="url" autoComplete="off" value={url} onValor={setUrl} erro={erro || undefined} />
        <div className="botoes acoes"><Botao onClick={aoFechar}>Cancelar</Botao>{inicial && <Botao onClick={() => { aoFechar(); aoSalvar(''); }}>Tirar o link</Botao>}<Botao tipo="primario" type="submit">Aplicar</Botao></div>
      </form>
    </Dialogo>
  );
}
function DialogoDeImagem({ inicial, aoFechar, aoSalvar }: { inicial: string; aoFechar: () => void; aoSalvar: (alt: string) => void }) {
  const [alt, setAlt] = useState(inicial);
  return (
    <Dialogo titulo="Descreva a imagem" aoFechar={aoFechar}>
      <form className="pilha" onSubmit={(e) => { e.preventDefault(); aoSalvar(alt.trim()); aoFechar(); }}>
        <Texto rotulo="Descrição" ajuda="O que a imagem mostra, para quem não a vê. Se for só enfeite, deixe vazio." maxLength={300} value={alt} onValor={setAlt} />
        <div className="botoes acoes"><Botao onClick={aoFechar}>Agora não</Botao><Botao tipo="primario" type="submit">Salvar</Botao></div>
      </form>
    </Dialogo>
  );
}

function ListaDaPaleta({ id, editor, pos, rotulo, itens, escolhido, aoEscolher, vazio }: { id: string; editor: Editor; pos: number; rotulo: string; itens: (Bloco | Artigo)[]; escolhido: number; aoEscolher: (i: Bloco | Artigo) => void; vazio: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // Posição por CSSOM, que a CSP permite.
  useLayoutEffect(() => {
    const posicionar = () => {
      const m = ref.current;
      if (!m || pos > editor.state.doc.content.size) return;
      const c = editor.view.coordsAtPos(pos);
      const abaixo = c.bottom + 6;
      m.style.top = `${abaixo + m.offsetHeight > innerHeight - 8 && c.top - 6 - m.offsetHeight > 8 ? c.top - 6 - m.offsetHeight : abaixo}px`;
      m.style.left = `${Math.max(8, Math.min(c.left, innerWidth - m.offsetWidth - 8))}px`;
    };
    posicionar();
    addEventListener('scroll', posicionar, true); addEventListener('resize', posicionar);
    return () => { removeEventListener('scroll', posicionar, true); removeEventListener('resize', posicionar); };
  }, [editor, pos, itens.length]);
  useEffect(() => { ref.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [escolhido]);
  return (
    <div className="paleta" ref={ref} onMouseDown={(e) => e.preventDefault()}>
      {itens.length > 0 && <div id={id} role="listbox" aria-label={rotulo}>{itens.map((i, k) => (
        <div key={'numero' in i ? i.numero : i.nome} id={`${id}-${k}`} role="option" aria-selected={k === escolhido} onClick={() => aoEscolher(i)}>
          <Icone nome={'numero' in i ? 'livro' : i.icone} /><span className="min-w-0"><span className="block font-medium">{'numero' in i ? i.titulo : i.nome}</span><span className={`block t-legenda sec ${'numero' in i ? 'mono' : ''}`}>{'numero' in i ? i.numero : i.ajuda}</span></span>
        </div>))}</div>}
      {itens.length === 0 && <p className="sec p-3">{vazio}</p>}
    </div>
  );
}

function Ferramenta({ icone, rotulo, atalho, ativa, desligada, fazer }: { icone: NomeDoIcone; rotulo: string; atalho?: string; ativa?: boolean; desligada?: boolean; fazer: () => void }) {
  // mousedown sem efeito: o texto continua selecionado.
  return <button type="button" className="ferramenta" aria-label={rotulo} title={atalho ? `${rotulo} (${atalho})` : rotulo} {...(ativa !== undefined ? { 'aria-pressed': ativa } : {})} disabled={desligada} onMouseDown={(e) => e.preventDefault()} onClick={fazer}><Icone nome={icone} /></button>;
}
function MarcasDeTexto({ editor, aoPedirLink }: { editor: Editor; aoPedirLink: () => void }) {
  const s = useEditorState({ editor, selector: ({ editor: e }) => ({ bold: e.isActive('bold'), italic: e.isActive('italic'), strike: e.isActive('strike'), code: e.isActive('code'), link: e.isActive('link'), fixo: e.isActive('codeBlock') }) });
  return (<>
    <Ferramenta icone="negrito" rotulo="Negrito" atalho="Ctrl B" ativa={s.bold} desligada={s.fixo} fazer={() => editor.chain().focus().toggleBold().run()} />
    <Ferramenta icone="italico" rotulo="Itálico" atalho="Ctrl I" ativa={s.italic} desligada={s.fixo} fazer={() => editor.chain().focus().toggleItalic().run()} />
    <Ferramenta icone="riscado" rotulo="Riscado" ativa={s.strike} desligada={s.fixo} fazer={() => editor.chain().focus().toggleStrike().run()} />
    <Ferramenta icone="codigo" rotulo="Código no texto" atalho="Ctrl E" ativa={s.code} desligada={s.fixo} fazer={() => editor.chain().focus().toggleCode().run()} />
    <Ferramenta icone="elo" rotulo="Link" atalho="Ctrl K" ativa={s.link} desligada={s.fixo} fazer={aoPedirLink} />
  </>);
}
const ESTILOS = [['p', 'Texto'], ['2', 'Título'], ['3', 'Subtítulo'], ['4', 'Título menor'], ['5', 'Título, nível 5'], ['6', 'Título, nível 6'], ['1', 'Título, nível 1']] as const;
function Barra({ editor, aoPedirLink, aoPedirImagem, aoDescrever }: { editor: Editor; aoPedirLink: () => void; aoPedirImagem: () => void; aoDescrever: () => void }) {
  const s = useEditorState({ editor, selector: ({ editor: e }) => ({
    estilo: e.isActive('heading') ? String(e.getAttributes('heading').level) : 'p', lista: e.isActive('bulletList'), numerada: e.isActive('orderedList'), tarefas: e.isActive('taskList'), citacao: e.isActive('blockquote'), aviso: e.isActive('aviso'), detalhes: e.isActive('detalhes'), codigo: e.isActive('codeBlock'),
    tabela: e.isActive('table'), imagem: e.isActive('image'), sobe: e.can().command(moverBloco(-1)), desce: e.can().command(moverBloco(1)), desfaz: e.can().undo(), refaz: e.can().redo(), linguagem: String(e.getAttributes('codeBlock').language ?? ''),
  }) });
  const c = () => editor.chain().focus();
  // Uma parada de Tab para a barra toda; dentro dela, setas, Home e End.
  const barra = useRef<HTMLDivElement>(null);
  const itens = () => [...(barra.current?.querySelectorAll<HTMLElement>('button:not(:disabled), select, input') ?? [])];
  const parar = (em: Element) => { for (const i of itens()) i.tabIndex = i === em ? 0 : -1; };
  useEffect(() => { const l = itens(); if (l.filter((i) => i.tabIndex === 0).length !== 1) parar(l[0]!); });
  const andar = (e: ReactKeyboardEvent) => {
    const l = itens(), i = l.indexOf(e.target as HTMLElement);
    const j = { ArrowRight: (i + 1) % l.length, ArrowLeft: (i - 1 + l.length) % l.length, Home: 0, End: l.length - 1 }[e.key];
    if (j === undefined || i < 0 || e.target instanceof HTMLInputElement) return;
    e.preventDefault(); l[j]!.focus();
  };
  const envolver = (tipo: 'aviso' | 'detalhes', ativo: boolean) => () => (ativo ? c().lift(tipo).run() : c().wrapIn(tipo).run());
  const bloco = (nome: string) => { const b = BLOCOS.find((x) => x.nome === nome)!; return () => { if (typeof b.fazer === 'function') b.fazer(c()).run(); }; };
  return (
    <div className="editor-barra" role="toolbar" aria-label="Formatação" ref={barra} onKeyDown={andar} onFocus={(e) => parar(e.target)}><div className="ferramentas">
      <select className="ferramenta" aria-label="Estilo do texto" value={s.estilo} onChange={(e) => { const v = e.target.value; if (v === 'p') c().setParagraph().run(); else c().setHeading({ level: Number(v) as 2 }).run(); }}>{ESTILOS.filter(([v]) => ['p', '2', '3', '4', s.estilo].includes(v)).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      <span className="risco" />
      <MarcasDeTexto editor={editor} aoPedirLink={aoPedirLink} />
      <span className="risco" />
      <Ferramenta icone="lista" rotulo="Lista" ativa={s.lista} fazer={() => c().toggleBulletList().run()} />
      <Ferramenta icone="numerada" rotulo="Passos numerados" ativa={s.numerada} fazer={() => c().toggleOrderedList().run()} />
      <Ferramenta icone="tarefas" rotulo="Tarefas" ativa={s.tarefas} fazer={() => c().toggleTaskList().run()} />
      <span className="risco" />
      <Ferramenta icone="aviso" rotulo="Aviso" ativa={s.aviso} fazer={envolver('aviso', s.aviso)} />
      <Ferramenta icone="recolher" rotulo="Trecho que abre e fecha" ativa={s.detalhes} fazer={envolver('detalhes', s.detalhes)} />
      <Ferramenta icone="citacao" rotulo="Citação" ativa={s.citacao} fazer={() => c().toggleBlockquote().run()} />
      <Ferramenta icone="bloco" rotulo="Bloco de código" ativa={s.codigo} fazer={() => c().toggleCodeBlock().run()} />
      <Ferramenta icone="tabela" rotulo="Inserir tabela" desligada={s.tabela} fazer={bloco('Tabela')} />
      <Ferramenta icone="imagem" rotulo="Inserir imagem" fazer={aoPedirImagem} />
      <Ferramenta icone="livro" rotulo="Citar outro artigo" atalho="[[" fazer={() => c().insertContent('[[').run()} />
      <span className="risco" />
      <Ferramenta icone="sobe" rotulo="Subir bloco" atalho="Alt Shift ↑" desligada={!s.sobe} fazer={() => c().command(moverBloco(-1)).run()} />
      <Ferramenta icone="desce" rotulo="Descer bloco" atalho="Alt Shift ↓" desligada={!s.desce} fazer={() => c().command(moverBloco(1)).run()} />
      <span className="risco" />
      <Ferramenta icone="desfazer" rotulo="Desfazer" atalho="Ctrl Z" desligada={!s.desfaz} fazer={() => c().undo().run()} />
      <Ferramenta icone="refazer" rotulo="Refazer" atalho="Ctrl Shift Z" desligada={!s.refaz} fazer={() => c().redo().run()} />
      </div>
      {(s.imagem || s.codigo || s.tabela) && <div className="ferramentas">
      {s.imagem && <><button type="button" className="ferramenta" onMouseDown={(e) => e.preventDefault()} onClick={aoDescrever}>Descrever imagem</button></>}
      {s.codigo && <><label className="fila t-legenda sec">Linguagem<input className="ferramenta w-28 border border-borda-padrao" maxLength={30} value={s.linguagem} onChange={(e) => editor.commands.updateAttributes('codeBlock', { language: e.target.value.replace(/[\s`]/g, '') || null })} /></label></>}
      {s.tabela && <>{([['Linha abaixo', () => c().addRowAfter().run()], ['Coluna ao lado', () => c().addColumnAfter().run()], ['Tirar linha', () => c().deleteRow().run()], ['Tirar coluna', () => c().deleteColumn().run()], ['Tirar tabela', () => c().deleteTable().run()]] as const).map(([t, f]) => <button key={t} type="button" className="ferramenta" onMouseDown={(e) => e.preventDefault()} onClick={f}>{t}</button>)}</>}
      </div>}
    </div>
  );
}
