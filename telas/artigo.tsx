'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useRecado } from '@/components/moldura';
import { Botao, BotaoIcone, Dialogo, Faixa, Icone, Marcar, Menu, Selecao, Texto, type Opcao } from '@/components/ui';
import type { Avaliacoes, Estado, Vinculo } from '@/lib/dados/artigos';
import { data, plural } from '@/lib/formatos';
import * as acoes from '@/lib/servidor/acoes';
import { tentar } from './tentar';

export function AcoesDoArtigo({ numero, titulo, estado, edita, bastidor, espacos }: { numero: string; titulo: string; estado: Estado; edita: boolean; bastidor: boolean; espacos: Opcao[] }) {
  const router = useRouter();
  const avisar = useRecado();
  const [aberto, setAberto] = useState<'mover' | 'arquivar' | null>(null);
  const [destino, setDestino] = useState('');
  const [erro, setErro] = useState('');
  const [fazendo, comecar] = useTransition();
  const fazer = (f: () => Promise<acoes.Resposta>, feito: string) => comecar(async () => { const r = await tentar(f()); if (r.ok) { setAberto(null); avisar(feito); } else if (aberto) setErro(r.erro); else avisar(r.erro); });
  const abrir = (q: 'mover' | 'arquivar') => { setErro(''); setAberto(q); };
  return (<>
    <Menu rotulo="Mais ações do artigo">{(fechar) => (<>
      <button type="button" onClick={() => { fechar(); const link = `${location.origin}/artigos/${numero}`; navigator.clipboard.writeText(link).then(() => avisar('Endereço copiado.'), () => avisar(link)); }}><Icone nome="elo" />Copiar endereço</button>
      <button type="button" onClick={() => { fechar(); navigator.clipboard.writeText(`[${titulo.replace(/([[\]\\])/g, '\\$1')}](/artigos/${numero})`).then(() => avisar('Citação copiada em Markdown.'), () => avisar('O navegador não deixou copiar.')); }}><Icone nome="citacao" />Copiar citação para outro artigo</button>
      <a href={`/artigos/${numero}/markdown`} download onClick={fechar}><Icone nome="baixar" />Baixar em Markdown</a>
      {bastidor && <button type="button" onClick={() => { fechar(); router.push(`/artigos/${numero}/historico`); }}><Icone nome="historico" />Ver histórico</button>}
      {edita && espacos.length > 0 && <button type="button" onClick={() => { fechar(); abrir('mover'); }}><Icone nome="espacos" />Mover de espaço</button>}
      {edita && (estado === 'arquivado'
        ? <button type="button" onClick={() => { fechar(); fazer(() => acoes.arquivar({ numero, arquivar: false }), 'Artigo reaberto como rascunho. Publique para voltar a aparecer.'); }}><Icone nome="recarregar" />Reabrir</button>
        : <button type="button" onClick={() => { fechar(); abrir('arquivar'); }}><Icone nome="arquivo" />Arquivar</button>)}
    </>)}</Menu>
    {aberto === 'arquivar' && <Dialogo titulo={`Arquivar ${numero}?`} aoFechar={() => setAberto(null)}>
      <p>O artigo some da busca e das listas. O número, o texto e o histórico ficam guardados, e dá para reabrir depois.</p>
      {erro && <Faixa tom="critico" icone="erro"><span role="alert">{erro}</span></Faixa>}
      <div className="botoes acoes"><Botao onClick={() => setAberto(null)}>Cancelar</Botao><Botao tipo="critico" carregando={fazendo} onClick={() => fazer(() => acoes.arquivar({ numero, arquivar: true }), 'Artigo arquivado.')}>Arquivar</Botao></div>
    </Dialogo>}
    {aberto === 'mover' && <Dialogo titulo={`Mover ${numero}`} aoFechar={() => setAberto(null)}>
      <p>O número e os links continuam os mesmos. Se só a equipe lê o artigo, passa a ser a equipe do espaço novo.</p>
      <Selecao rotulo="Espaço novo" vazio="Escolha" opcoes={espacos} value={destino} onValor={setDestino} erro={erro || undefined} />
      <div className="botoes acoes"><Botao onClick={() => setAberto(null)}>Cancelar</Botao><Botao tipo="primario" carregando={fazendo} onClick={() => (destino ? fazer(() => acoes.mover({ numero, espacoId: destino }), 'Artigo movido.') : setErro('Escolha um espaço.'))}>Mover</Botao></div>
    </Dialogo>}
  </>);
}

export function Avaliar({ numero, avaliacoes: v, edita }: { numero: string; avaliacoes: Avaliacoes; edita: boolean }) {
  const avisar = useRecado();
  const [comentando, setComentando] = useState(false);
  const [comentario, setComentario] = useState('');
  const [erro, setErro] = useState('');
  const [fazendo, comecar] = useTransition();
  const mandar = (ajudou: boolean, texto: string) => comecar(async () => {
    const r = await tentar(acoes.avaliar({ numero, ajudou, comentario: texto }));
    if (!r.ok) { setErro(r.erro); return; }
    setErro(''); setComentando(!ajudou && !texto); if (texto) setComentario('');
    if (ajudou || texto) avisar('Obrigado. Quem edita o artigo vê sua resposta.');
  });
  return (
    <section className="avaliar pilha-p pt-4 border-t border-borda-sutil" aria-labelledby="ajudou">
      <div className="fila flex-wrap"><h2 id="ajudou" className="t-corpo-m-forte mr-2">Este artigo ajudou?</h2>
        <Botao icone="sim" aria-pressed={v.minha === true} disabled={fazendo} onClick={() => mandar(true, '')}>{v.minha === true ? 'Sim, ajudou' : 'Sim'}</Botao>
        <Botao icone="nao" aria-pressed={v.minha === false} disabled={fazendo} onClick={() => mandar(false, '')}>{v.minha === false ? 'Não ajudou' : 'Não'}</Botao></div>
      {comentando && <form className="fila items-end flex-wrap" onSubmit={(e) => { e.preventDefault(); if (comentario.trim()) mandar(false, comentario); else setComentando(false); }}>
        <Texto rotulo="O que faltou ou está errado?" classe="flex-1 min-w-60" maxLength={500} autoFocus value={comentario} onValor={setComentario} /><Botao type="submit" carregando={fazendo}>Enviar</Botao></form>}
      {erro && <p className="erro-campo" role="alert"><Icone nome="erro" tamanho={16} />{erro}</p>}
      {edita && v.sim + v.nao > 0 && <p className="sec">{plural(v.sim, 'pessoa disse', 'pessoas disseram')} que sim e {plural(v.nao, 'disse', 'disseram')} que não.</p>}
      {edita && v.comentarios.length > 0 && <ul className="pilha-p">{v.comentarios.map((c, i) => <li key={i} className="cartao corpo pilha-p"><p>{c.comentario}</p><p className="t-legenda sec">{c.quem}, {data(c.em)}, sobre a revisão {c.revisao}</p></li>)}</ul>}
    </section>
  );
}

export function Vinculos({ numero, vinculos, edita, feedsm }: { numero: string; vinculos: (Omit<Vinculo, 'em'> & { em: string })[]; edita: boolean; feedsm: string | null }) {
  const avisar = useRecado();
  const [aberto, setAberto] = useState(false);
  const [registro, setRegistro] = useState('');
  const [usado, setUsado] = useState(true);
  const [erro, setErro] = useState('');
  const [fazendo, comecar] = useTransition();
  return (
    <section className="pilha-p">
      <div className="fila justify-between"><h2 className="t-titulo-4">Registros do FeedSM</h2>{edita && <BotaoIcone icone="novo" rotulo="Ligar a um registro" onClick={() => { setErro(''); setRegistro(''); setAberto(true); }} />}</div>
      {vinculos.length ? <ul className="pilha-p">{vinculos.map((v) => (
        <li key={v.registro} className="fila"><span className="min-w-0 flex-1"><span className="mono">{feedsm ? <a className="titulo-link" href={`${feedsm}/registros/${v.registro}`} rel="noreferrer">{v.registro}</a> : v.registro}</span> <span className="sec">{v.usado ? 'Resolveu com ele' : 'Consultado'}, {v.em}</span></span>
          {edita && <BotaoIcone icone="fechar" rotulo={`Desligar de ${v.registro}`} disabled={fazendo} onClick={() => comecar(async () => { const r = await tentar(acoes.desvincular({ numero, registro: v.registro })); avisar(r.ok ? `Desligado de ${v.registro}.` : r.erro); })} />}</li>
      ))}</ul> : <p className="sec">Nenhum chamado ligado a este artigo.</p>}
      {aberto && <Dialogo titulo="Ligar a um registro" aoFechar={() => setAberto(false)}>
        <form className="pilha" onSubmit={(e) => { e.preventDefault(); comecar(async () => { const r = await tentar(acoes.vincular({ numero, registro, usado })); if (r.ok) { setAberto(false); avisar('Registro ligado.'); } else setErro(r.erro); }); }}>
          <Texto rotulo="Número do registro" placeholder="INC0001234" autoComplete="off" maxLength={20} value={registro} onValor={setRegistro} erro={erro || undefined} />
          <Marcar rotulo="O artigo foi usado na resolução" marcado={usado} onValor={setUsado} />
          <div className="botoes acoes"><Botao onClick={() => setAberto(false)}>Cancelar</Botao><Botao tipo="primario" type="submit" carregando={fazendo}>Ligar</Botao></div>
        </form>
      </Dialogo>}
    </section>
  );
}
