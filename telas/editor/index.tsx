'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Conteudo } from '@/components/conteudo';
import { useRecado } from '@/components/moldura';
import { Area, Botao, Dialogo, Faixa, Icone, Segmentos, Selecao, Texto } from '@/components/ui';
import type { Alcance } from '@/lib/dados/artigos';
import { lerEtiquetas } from '@/lib/dominio/etiquetas';
import { aninhaDemais, lerMarkdown, TAMANHO_MAXIMO } from '@/lib/dominio/markdown/arvore';
import * as acoes from '@/lib/servidor/acoes';
import { Comparacao, MudouNaFicha } from '@/components/comparacao';
import { tentar } from '../tentar';
import { useSaida } from './saida';
import { enviarImagem, EditorVisual, type Visual } from './visual';

export type ArtigoEmEdicao = { numero: string; titulo: string; resumo: string; corpo: string; etiquetas: string[]; revisaoAtual: number; revisaoPublicada: number | null; alcance: Alcance; permitePublico: boolean; reverAte: string | null };
type Atual = NonNullable<Awaited<ReturnType<typeof acoes.lerAtual>>>;

export function Editar({ artigo: a, feedsm, hoje, reverPadrao }: { artigo: ArtigoEmEdicao; feedsm: string | null; hoje: string; reverPadrao: string }) {
  const router = useRouter();
  const avisar = useRecado();
  const visual = useRef<Visual>(null);
  const [ficha, setFicha] = useState({ titulo: a.titulo, resumo: a.resumo, etiquetas: a.etiquetas.join(', '), comentario: '' });
  const [modo, setModo] = useState<'visual' | 'markdown'>('visual');
  const [texto, setTexto] = useState(a.corpo);
  const [previa, setPrevia] = useState(false);
  const [base, setBase] = useState(a.revisaoAtual);
  const [publicada, setPublicada] = useState(a.revisaoPublicada);
  const [situacao, setSituacao] = useState<'igual' | 'mudou' | 'gravando'>('igual');
  const [erro, setErro] = useState<{ erro: string; campo?: string } | null>(null);
  const [conflito, setConflito] = useState<Atual | null>(null);
  const [comparando, setComparando] = useState<string | null>(null);
  const [publicando, setPublicando] = useState(false);
  // O visual só reescreve o Markdown se alguém mexeu nele: abrir e gravar não muda nada.
  const visualMudou = useRef(false);
  // Mudança que chega durante a gravação continua por gravar.
  const versao = useRef(0);
  const mudar = useCallback(() => { versao.current++; setSituacao((s) => (s === 'gravando' ? s : 'mudou')); }, []);
  const corpoAtual = () => (modo === 'visual' && visualMudou.current && visual.current ? visual.current.markdown() : texto);
  const sujo = situacao !== 'igual';

  const emCurso = useRef<Promise<number | null> | null>(null);
  const gravar = (sobre?: number): Promise<number | null> => {
    // Quem publica logo depois de gravar espera a gravação que já saiu.
    if (emCurso.current) return emCurso.current;
    const p = gravarAgora(sobre).finally(() => { emCurso.current = null; });
    emCurso.current = p;
    return p;
  };
  const gravarAgora = async (sobre?: number): Promise<number | null> => {
    if (situacao === 'igual' && sobre === undefined) return base;
    const corpo = corpoAtual();
    const v = versao.current;
    setSituacao('gravando'); setErro(null);
    const r = await tentar(acoes.gravar({ numero: a.numero, base: sobre ?? base, titulo: ficha.titulo, resumo: ficha.resumo, corpo, etiquetas: lerEtiquetas(ficha.etiquetas), comentario: ficha.comentario }));
    if (r.ok) { setBase(r.revisao); setConflito(null); setSituacao(versao.current === v ? 'igual' : 'mudou'); if (versao.current === v) setFicha((f) => ({ ...f, comentario: '' })); return r.revisao; }
    setSituacao('mudou');
    if (r.conflito) { const atual = await acoes.lerAtual(a.numero).catch(() => null); if (atual) { setConflito(atual); return null; } }
    setErro(r);
    return null;
  };
  const gravarEContar = async () => { const antes = base; const n = await gravar(); if (n !== null) avisar(n === antes ? 'Nada mudou desde a última gravação.' : publicada ? `Revisão ${n} gravada. Falta publicar.` : 'Rascunho gravado.'); };
  const trocarModo = (m: string) => {
    if (m === modo) return;
    // O editor visual leria só um pedaço, e o resto se perderia.
    if (m === 'visual' && (texto.length > TAMANHO_MAXIMO || aninhaDemais(texto))) { setErro({ erro: texto.length > TAMANHO_MAXIMO ? 'O artigo vai até 200 mil caracteres. Divida em dois para voltar ao Visual.' : 'Há listas ou citações dentro de outras em níveis demais. Diminua para voltar ao Visual.' }); return; }
    setErro(null);
    if (m === 'markdown') setTexto(corpoAtual());
    visualMudou.current = false;
    setModo(m as 'visual');
  };

  const tecla = useRef(gravarEContar);
  useEffect(() => { tecla.current = gravarEContar; });
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); if (!document.querySelector('dialog[open]')) void tecla.current(); } };
    document.addEventListener('keydown', f);
    return () => document.removeEventListener('keydown', f);
  }, []);
  useSaida(sujo);

  const de = (c: string) => (erro?.campo === c ? erro.erro : undefined);
  const campo = (c: keyof typeof ficha) => (v: string) => { setFicha((f) => ({ ...f, [c]: v })); mudar(); };
  const porPublicar = publicada === null || base > publicada;
  return (<>
    <div className="topo">
      <p className="fila sec" role="status"><Icone nome={situacao === 'gravando' ? 'girando' : situacao === 'mudou' ? 'editar' : 'certo'} tamanho={16} className={situacao === 'gravando' ? 'gira' : ''} />
        {situacao === 'gravando' ? 'Gravando' : situacao === 'mudou' ? 'Mudanças por gravar' : `Revisão ${base} gravada${publicada === null ? ', rascunho' : porPublicar ? `, por publicar. No ar: ${publicada}` : ' e no ar'}`}</p>
      <div className="acoes">
        <Botao onClick={() => void gravarEContar()} carregando={situacao === 'gravando'}>Gravar</Botao>
        <Botao tipo="primario" onClick={() => setPublicando(true)}>Publicar</Botao>
      </div>
    </div>
    {conflito && <Faixa tom="alerta" icone="atencao"><span role="alert">{conflito.autor ?? 'Outra pessoa'} gravou a revisão {conflito.revisao} enquanto você editava. Seu texto continua aqui.</span>
      <span className="acoes"><Botao onClick={() => setComparando(corpoAtual())}>Comparar</Botao><Botao onClick={async () => { if (await gravar(conflito.revisao)) avisar('Seu texto foi gravado por cima. O outro está no histórico.'); }}>Gravar o meu por cima</Botao></span></Faixa>}
    {erro && !['titulo', 'resumo', 'etiquetas', 'comentario'].includes(erro.campo ?? '') && <Faixa tom="critico" icone="erro"><span role="alert">{erro.erro}</span></Faixa>}
    <div className="editando">
      <div className="pilha">
        <div><textarea rows={1} className="titulo-do-artigo" aria-label="Título do artigo" maxLength={200} value={ficha.titulo} aria-invalid={!!de('titulo') || undefined} aria-describedby={de('titulo') ? 'erro-do-titulo' : undefined} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); visual.current?.focar(); } }} onChange={(e) => campo('titulo')(e.target.value.replace(/\n/g, ' '))} />
          {de('titulo') && <p id="erro-do-titulo" className="erro-campo"><Icone nome="erro" tamanho={16} />{de('titulo')}</p>}</div>
        <div className="fila flex-wrap justify-between"><Segmentos rotulo="Modo de edição" opcoes={[['visual', 'Visual'], ['markdown', 'Markdown']]} valor={modo} onValor={trocarModo} />
          {modo === 'markdown' && <Botao tipo="terciario" aria-pressed={previa} onClick={() => setPrevia((v) => !v)}>{previa ? 'Esconder prévia' : 'Mostrar prévia'}</Botao>}</div>
        {modo === 'visual' ? <EditorVisual ref={visual} inicial={texto} numero={a.numero} rotulo="Texto do artigo" aoMudar={() => { visualMudou.current = true; mudar(); }} />
          : <EmMarkdown numero={a.numero} texto={texto} previa={previa} feedsm={feedsm} aoMudar={(t) => { setTexto(t); mudar(); }} />}
      </div>
      <aside className="lateral" aria-label="Ficha do artigo">
        <Area rotulo="Resumo" ajuda="Aparece na busca, embaixo do título." rows={3} maxLength={500} value={ficha.resumo} onValor={campo('resumo')} erro={de('resumo')} />
        <Texto rotulo="Etiquetas" ajuda="Separe com vírgula. Ex.: vpn, acesso remoto." maxLength={500} value={ficha.etiquetas} onValor={campo('etiquetas')} erro={de('etiquetas')} />
        <Texto rotulo="O que mudou" ajuda="Vai para o histórico, junto com seu nome." maxLength={300} value={ficha.comentario} onValor={campo('comentario')} erro={de('comentario')} />
      </aside>
    </div>
    {comparando !== null && conflito && <Dialogo titulo={`Da revisão ${conflito.revisao} para o seu texto`} aoFechar={() => setComparando(null)} largo><MudouNaFicha antes={conflito} depois={{ titulo: ficha.titulo.trim(), resumo: ficha.resumo.trim(), etiquetas: lerEtiquetas(ficha.etiquetas) }} /><div className="cartao"><Comparacao antes={conflito.corpo} depois={comparando} /></div>
      <div className="botoes acoes"><Botao onClick={() => navigator.clipboard.writeText(comparando).then(() => avisar('Seu texto foi copiado.'), () => avisar('O navegador não deixou copiar.'))}>Copiar o meu texto</Botao><Botao tipo="primario" onClick={() => setComparando(null)}>Voltar a editar</Botao></div></Dialogo>}
    {publicando && <Publicar artigo={a} hoje={hoje} reverPadrao={reverPadrao} aoFechar={() => setPublicando(false)} publicar={async (alcance, reverAte) => {
      await emCurso.current;
      const n = await gravar();
      if (n === null) return 'Não deu para gravar. Feche esta janela e veja o motivo no alto da página.';
      const r = await tentar(acoes.publicar({ numero: a.numero, base: n, alcance, reverAte }));
      if (!r.ok) return r.conflito ? 'O artigo mudou agora há pouco. Abra de novo e confira antes de publicar.' : r.erro;
      setPublicada(n); avisar('Publicado.'); router.push(`/artigos/${a.numero}`);
      return null;
    }} />}
  </>);
}

const QUEM = { equipe: 'Só a equipe do espaço, auditores e administradores leem.', contas: 'Qualquer pessoa com conta lê.', publico: 'Qualquer pessoa da internet lê, sem entrar.' };
function Publicar({ artigo: a, hoje, reverPadrao, publicar, aoFechar }: { artigo: ArtigoEmEdicao; hoje: string; reverPadrao: string; publicar: (alcance: Alcance, reverAte: string | null) => Promise<string | null>; aoFechar: () => void }) {
  const [alcance, setAlcance] = useState<Alcance>(a.alcance === 'publico' && !a.permitePublico ? 'equipe' : a.alcance);
  const [rever, setRever] = useState(a.reverAte && a.reverAte > hoje ? a.reverAte : reverPadrao);
  const [erro, setErro] = useState('');
  const [fazendo, setFazendo] = useState(false);
  return (
    <Dialogo titulo={`Publicar ${a.numero}`} aoFechar={aoFechar}>
      <form className="pilha" noValidate onSubmit={async (e) => { e.preventDefault(); if (fazendo) return; setFazendo(true); const m = await publicar(alcance, rever || null); if (m) { setErro(m); setFazendo(false); } }}>
        {erro && <Faixa tom="critico" icone="erro"><span role="alert">{erro}</span></Faixa>}
        <Selecao rotulo="Quem lê" opcoes={[['equipe', 'Só a equipe'], ['contas', 'Quem tem conta'], ...(a.permitePublico ? [['publico', 'Público'] as const] : [])]} value={alcance} onValor={(v) => setAlcance(v as Alcance)} ajuda={QUEM[alcance]} />
        {alcance === 'publico' && a.alcance !== 'publico' && <Faixa tom="alerta" icone="mundo"><span role="status">O texto e as imagens vão ficar abertos na internet.</span></Faixa>}
        <Texto rotulo="Rever até" type="date" min={hoje} value={rever} onValor={setRever} ajuda="Perto da data, o artigo aparece em Meu trabalho. Deixe vazio se não vence." />
        <div className="botoes acoes"><Botao onClick={aoFechar}>Cancelar</Botao><Botao tipo="primario" type="submit" carregando={fazendo}>{alcance === 'publico' && a.alcance !== 'publico' ? 'Publicar na internet' : 'Publicar'}</Botao></div>
      </form>
    </Dialogo>
  );
}

function EmMarkdown({ numero, texto, previa, feedsm, aoMudar }: { numero: string; texto: string; previa: boolean; feedsm: string | null; aoMudar: (t: string) => void }) {
  const avisar = useRecado();
  const area = useRef<HTMLTextAreaElement>(null);
  const adiado = useDeferredValue(texto);
  const arvore = useMemo(() => (previa ? lerMarkdown(adiado) : null), [adiado, previa]);
  const receber = async (arquivos: File[]) => {
    for (const f of arquivos.filter((x) => x.type.startsWith('image/'))) {
      const r = await enviarImagem(numero, f);
      if ('erro' in r) { avisar(r.erro); continue; }
      const t = area.current!;
      t.setRangeText(`![Descreva a imagem](${r.url})`, t.selectionStart, t.selectionEnd, 'end');
      aoMudar(t.value);
    }
  };
  return (
    <div className="editor-caixa"><div className={previa ? 'lado-a-lado' : ''}>
      <textarea ref={area} className="editor-markdown" aria-label="Texto do artigo em Markdown" spellCheck value={texto} onChange={(e) => aoMudar(e.target.value)}
        onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void receber([...e.clipboardData.files]); } }} onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); void receber([...e.dataTransfer.files]); } }} />
      {arvore && <Conteudo arvore={arvore} titulos={null} feedsm={feedsm} />}
    </div></div>
  );
}
