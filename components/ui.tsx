'use client';
/** Peças de interface. As classes base vêm do FeedSM (app/feedsm.css). */
import Link from 'next/link';
import {
  Archive, ArrowDown, ArrowUp, BadgeCheck, Bold, BookOpen, CalendarClock, Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, CircleHelp, Code, Copy, Download, Ellipsis, ExternalLink, FileText, Globe, Heading, Heading2, Heading3, Heading4, History, House, Image as ImageIcon, Info, Italic, LibraryBig, Lightbulb, Link2, List, ListChecks, ListCollapse, ListOrdered, ListTodo, LoaderCircle, Lock, LogIn, LogOut, Menu as IconeMenu, MessageSquareWarning, Minus, Moon, OctagonAlert, Pencil, Pilcrow, Plug, Plus, Quote, Redo2, RefreshCw, Search, Settings, ShieldCheck, SquareCode, Strikethrough, Table, ThumbsDown, ThumbsUp, Ticket, Trash2, TriangleAlert, Undo2, UserRound, Users, X, type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';

const ICONES = {
  agora: House, desce: ArrowDown, sobe: ArrowUp, livro: BookOpen, certo: Check, 'seta-baixo': ChevronDown, 'seta-direita': ChevronRight, erro: CircleAlert, ok: CircleCheck, ajuda: CircleHelp, copiar: Copy, mais: Ellipsis, fora: ExternalLink, info: Info, elo: Link2, girando: LoaderCircle, sair: LogOut, entrar: LogIn, menu: IconeMenu, lua: Moon, editar: Pencil, plugue: Plug, novo: Plus, recarregar: RefreshCw, busca: Search, ajustes: Settings, ticket: Ticket, lixo: Trash2, atencao: TriangleAlert, pessoa: UserRound, pessoas: Users, fechar: X, espacos: LibraryBig, historico: History, escudo: ShieldCheck, arquivo: Archive, baixar: Download, cadeado: Lock, conta: BadgeCheck, mundo: Globe, rascunho: FileText, trabalho: ListTodo, relogio: CalendarClock, sim: ThumbsUp, nao: ThumbsDown, negrito: Bold, italico: Italic, riscado: Strikethrough, codigo: Code, bloco: SquareCode, lista: List, numerada: ListOrdered, tarefas: ListChecks, citacao: Quote, regua: Minus, tabela: Table, imagem: ImageIcon, aviso: MessageSquareWarning, recolher: ListCollapse, titulo: Heading, h2: Heading2, h3: Heading3, h4: Heading4, paragrafo: Pilcrow, desfazer: Undo2, refazer: Redo2, dica: Lightbulb, perigo: OctagonAlert,
} satisfies Record<string, LucideIcon>;
export type NomeDoIcone = keyof typeof ICONES;

export function Icone({ nome, tamanho = 20, className = '' }: { nome: NomeDoIcone; tamanho?: 16 | 20 | 24; className?: string }) {
  const I = ICONES[nome];
  return <I size={tamanho} strokeWidth={tamanho === 16 ? 1.5 : tamanho === 20 ? 1.75 : 2} aria-hidden="true" focusable="false" className={`flex-none ${className}`} />;
}

type Tipo = 'primario' | 'secundario' | 'terciario' | 'critico';
export function Botao({ tipo = 'secundario', icone, carregando, className = '', children, type = 'button', disabled, onClick, ...resto }: ComponentProps<'button'> & { tipo?: Tipo; icone?: NomeDoIcone; carregando?: boolean }) {
  const inerte = carregando || disabled;
  return (
    <button {...resto} type={type} className={`botao botao--${tipo} ${className}`} aria-busy={carregando || undefined} aria-disabled={inerte || undefined} onClick={(e) => { if (inerte) e.preventDefault(); else onClick?.(e); }}>
      {carregando ? <Icone nome="girando" className="gira" /> : icone ? <Icone nome={icone} /> : null}
      <span>{children}</span>
    </button>
  );
}
export function BotaoLink({ tipo = 'secundario', icone, href, children }: { tipo?: Tipo; icone?: NomeDoIcone; href: string; children: ReactNode }) {
  return <Link href={href} className={`botao botao--${tipo}`}>{icone && <Icone nome={icone} />}<span>{children}</span></Link>;
}
export function BotaoIcone({ icone, rotulo, ...resto }: ComponentProps<'button'> & { icone: NomeDoIcone; rotulo: string }) {
  return <button type="button" {...resto} className="botao-icone" aria-label={rotulo} title={rotulo}><Icone nome={icone} /></button>;
}

export function Etiqueta({ tom, icone, children }: { tom: 'informacao' | 'alerta' | 'sucesso' | 'critico' | 'neutro'; icone: NomeDoIcone; children: ReactNode }) {
  return <span className={`etiqueta tom-${tom}`}><Icone nome={icone} tamanho={16} />{children}</span>;
}
export const iniciais = (nome: string) => { const p = nome.trim().split(/\s+/); return ((p[0]?.[0] ?? '') + (p.length > 1 ? p.at(-1)![0] : '')).toUpperCase(); };
export const Avatar = ({ nome, pequeno }: { nome: string; pequeno?: boolean }) => <span className={`avatar avatar--${pequeno ? 'p' : 'm'}`} aria-hidden="true">{iniciais(nome)}</span>;

export function Campo({ rotulo, erro, ajuda, className = '', children }: { rotulo: string; erro?: string | undefined; ajuda?: string; className?: string; children: (p: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  const desc = erro || ajuda ? `${id}-d` : undefined;
  return (
    <div className={`campo ${className}`}>
      <label className="campo-rotulo" htmlFor={id}>{rotulo}</label>
      {children({ id, ...(erro ? { 'aria-invalid': true as const } : {}), ...(desc ? { 'aria-describedby': desc } : {}) })}
      {erro ? <p id={desc} className="erro-campo"><Icone nome="erro" tamanho={16} />{erro}</p> : ajuda ? <p id={desc} className="ajuda">{ajuda}</p> : null}
    </div>
  );
}
type DeCampo = { rotulo: string; erro?: string | undefined; ajuda?: string; classe?: string };
export function Texto({ rotulo, erro, ajuda, classe, onValor, ...p }: DeCampo & Omit<ComponentProps<'input'>, 'onChange'> & { onValor: (v: string) => void }) {
  return <Campo rotulo={rotulo} erro={erro} {...(ajuda ? { ajuda } : {})} className={classe ?? ''}>{(a) => <input className="controle" {...p} {...a} onChange={(e) => onValor(e.target.value)} />}</Campo>;
}
export function Area({ rotulo, erro, ajuda, classe, onValor, ...p }: DeCampo & Omit<ComponentProps<'textarea'>, 'onChange'> & { onValor: (v: string) => void }) {
  return <Campo rotulo={rotulo} erro={erro} {...(ajuda ? { ajuda } : {})} className={classe ?? ''}>{(a) => <textarea className="controle" {...p} {...a} onChange={(e) => onValor(e.target.value)} />}</Campo>;
}
export type Opcao = readonly [valor: string, texto: string];
export function Selecao({ rotulo, erro, ajuda, classe, opcoes, vazio, onValor, ...p }: DeCampo & Omit<ComponentProps<'select'>, 'onChange'> & { opcoes: readonly Opcao[]; vazio?: string; onValor: (v: string) => void }) {
  return (
    <Campo rotulo={rotulo} erro={erro} {...(ajuda ? { ajuda } : {})} className={classe ?? ''}>{(a) => (
      <span className="controle-com-icone">
        <select className="controle pr-9" {...p} {...a} onChange={(e) => onValor(e.target.value)}>
          {vazio !== undefined && <option value="">{vazio}</option>}
          {opcoes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        <Icone nome="seta-baixo" tamanho={16} />
      </span>)}
    </Campo>
  );
}
export function Marcar({ rotulo, ajuda, marcado, onValor, disabled }: { rotulo: string; ajuda?: string; marcado: boolean; onValor: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div><label className="opcao"><input type="checkbox" checked={marcado} disabled={disabled} aria-describedby={ajuda ? id : undefined} onChange={(e) => onValor(e.target.checked)} />{rotulo}</label>{ajuda && <p id={id} className="ajuda pl-7">{ajuda}</p>}</div>
  );
}
export function Segmentos({ rotulo, opcoes, valor, onValor }: { rotulo: string; opcoes: readonly Opcao[]; valor: string; onValor: (v: string) => void }) {
  return <div className="segmentos" role="group" aria-label={rotulo}>{opcoes.map(([v, t]) => <button key={v} type="button" aria-pressed={v === valor} onClick={() => onValor(v)}>{t}</button>)}</div>;
}

/** Põe o foco no título da página. Só rola até ele para quem está no teclado. */
export function focarTitulo() {
  const h1 = document.querySelector<HTMLElement>('main h1');
  h1?.focus({ preventScroll: true });
  if (h1?.matches(':focus-visible')) h1.scrollIntoView({ block: 'center' });
}
/** Diálogo nativo: o navegador prende o foco e fecha com Esc. O foco começa no primeiro campo e volta a quem abriu. */
export function Dialogo({ titulo, aoFechar, children, largo }: { titulo: string; aoFechar: () => void; children: ReactNode; largo?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    const quemAbriu = document.activeElement as HTMLElement | null;
    d.showModal();
    // Sem campo, vai para o botão principal. Ação destrutiva não recebe o foco: um Enter a mais apagaria.
    const alvo = [...d.querySelectorAll<HTMLElement>('input:not([type=hidden]), select, textarea')].find((c) => !c.matches(':disabled')) ?? d.querySelector<HTMLElement>('.botoes .botao--primario') ?? d.querySelector('h2');
    alvo?.focus();
    return () => {
      d.close();
      if (quemAbriu !== document.body) quemAbriu?.focus();
      if (quemAbriu === document.body || document.activeElement !== quemAbriu) focarTitulo();
    };
  }, []);
  return (
    <dialog ref={ref} className={`dialogo ${largo ? 'largo' : ''}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); aoFechar(); }}>
      <div className="corpo">
        <div className="titulo"><h2 id={id} className="t-titulo-3" tabIndex={-1}>{titulo}</h2><BotaoIcone icone="fechar" rotulo="Fechar" onClick={aoFechar} /></div>
        {children}
      </div>
    </dialog>
  );
}

export function Menu({ rotulo, children }: { rotulo: string; children: (fechar: () => void) => ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  // Fixo na janela, senão a rolagem da tabela corta. A posição vai por CSSOM, que a CSP permite.
  useLayoutEffect(() => {
    if (!aberto) return;
    const posicionar = () => {
      const m = lista.current!;
      const b = ref.current!.getBoundingClientRect();
      const alto = m.offsetHeight;
      const abaixo = b.bottom + 4;
      const topo = abaixo + alto > innerHeight - 8 && b.top - 4 - alto >= 8 ? b.top - 4 - alto : abaixo;
      m.style.top = `${topo}px`;
      m.style.left = `${Math.max(8, b.right - m.offsetWidth)}px`;
    };
    posicionar();
    addEventListener('scroll', posicionar, true); addEventListener('resize', posicionar);
    return () => { removeEventListener('scroll', posicionar, true); removeEventListener('resize', posicionar); };
  }, [aberto]);
  const voltar = () => ref.current?.querySelector('button')?.focus();
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setAberto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); ref.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', fora); document.addEventListener('focusin', fora); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('focusin', fora); document.removeEventListener('keydown', esc); };
  }, [aberto]);
  return (
    <div className="menu" ref={ref}>
      <BotaoIcone icone="mais" rotulo={rotulo} aria-expanded={aberto} onClick={() => setAberto((v) => !v)} />
      {aberto && <div ref={lista} onClick={voltar}>{children(() => setAberto(false))}</div>}
    </div>
  );
}

/** `pagina`: o vazio é a página inteira, então o título é o h1. */
export function Vazio({ icone, titulo, children, pagina }: { icone: NomeDoIcone; titulo: string; children?: ReactNode; pagina?: boolean }) {
  const T = pagina ? 'h1' : 'p';
  return <div className="estado-vazio"><span className="icone-vazio"><Icone nome={icone} tamanho={24} /></span><div className="pilha-p items-center"><T className="t-corpo-g-forte" tabIndex={pagina ? -1 : undefined}>{titulo}</T>{children}</div></div>;
}
export function Faixa({ tom, icone, children }: { tom: 'alerta' | 'critico' | 'informacao' | 'sucesso'; icone: NomeDoIcone; children: ReactNode }) {
  return <div className={`faixa tom-${tom}`}><Icone nome={icone} /><div className="min-w-0 flex-1 fila flex-wrap justify-between">{children}</div></div>;
}
export function Migalhas({ itens, atual }: { itens: [string, string][]; atual: string }) {
  return (
    <nav className="migalhas" aria-label="Você está em"><ol>
      {itens.map(([href, t]) => <li key={href}><Icone nome="seta-direita" tamanho={16} className="volta rotate-180" /><Link href={href}>{t}</Link><Icone nome="seta-direita" tamanho={16} /></li>)}
      <li aria-current="page" className={/^KB-\d/.test(atual) ? 'mono' : ''}>{atual}</li>
    </ol></nav>
  );
}
export function Cabecalho({ titulo, sub, children }: { titulo: string; sub?: ReactNode; children?: ReactNode }) {
  return <div className="topo"><div><h1 className="t-titulo-2" tabIndex={-1}>{titulo}</h1>{sub && <p className="sec">{sub}</p>}</div>{children && <div className="acoes">{children}</div>}</div>;
}
/** `children` é o conteúdo da aba atual. */
export function Abas({ rotulo, abas, atual, onAba, children }: { rotulo: string; abas: readonly (readonly [string, string, number?])[]; atual: string; onAba: (v: string) => void; children: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const andar = (d: number) => { const i = (abas.findIndex(([v]) => v === atual) + d + abas.length) % abas.length; onAba(abas[i]![0]); (ref.current?.children[i] as HTMLElement | undefined)?.focus(); };
  return (<>
    <div className="abas" role="tablist" aria-label={rotulo} ref={ref} onKeyDown={(e) => { if (e.key === 'ArrowRight') andar(1); if (e.key === 'ArrowLeft') andar(-1); }}>
      {abas.map(([v, t, n]) => <button key={v} type="button" role="tab" id={`${id}-${v}`} aria-controls={v === atual ? `${id}-painel` : undefined} aria-selected={v === atual} tabIndex={v === atual ? 0 : -1} className="aba" onClick={() => onAba(v)}>{t}{n !== undefined && <span className="contador">{n}</span>}</button>)}
    </div>
    <div className="painel" role="tabpanel" id={`${id}-painel`} aria-labelledby={`${id}-${atual}`}>{children}</div>
  </>);
}
export function Codigo({ titulo, texto }: { titulo: string; texto: string }) {
  return <figure className="bloco-codigo"><figcaption><span className="t-rotulo-m">{titulo}</span><Copiar texto={texto} /></figcaption><pre tabIndex={0} aria-label={titulo}>{texto}</pre></figure>;
}
export function Copiar({ texto, rotulo = 'Copiar' }: { texto: string; rotulo?: string }) {
  const [feito, setFeito] = useState<string | null>(null);
  return <Botao tipo="terciario" icone={feito === 'Copiado' ? 'certo' : 'copiar'} onClick={() => { navigator.clipboard.writeText(texto).then(() => setFeito('Copiado'), () => setFeito('Selecione e copie')); setTimeout(() => setFeito(null), 2_000); }}>{feito ?? rotulo}</Botao>;
}
