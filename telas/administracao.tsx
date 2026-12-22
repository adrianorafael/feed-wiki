'use client';
import { useState, useTransition, type ReactNode } from 'react';
import { useRecado } from '@/components/moldura';
import { Area, Botao, BotaoIcone, Cabecalho, Codigo, Dialogo, Etiqueta, Faixa, Marcar, Selecao, Texto, Vazio, type Opcao } from '@/components/ui';
import type { AlcanceDaIntegracao, Espaco, Integracao, Membro, Papel, Pessoa } from '@/lib/dados/administracao';
import { enderecoDe } from '@/lib/dominio/etiquetas';
import { plural } from '@/lib/formatos';
import * as acoes from '@/lib/servidor/acoes';
import { tentar } from './tentar';

const PAPEIS: Opcao[] = [['pessoa', 'Pessoa'], ['auditor', 'Auditor'], ['administrador', 'Administrador']];
const nomeDe = (l: readonly Opcao[], v: string) => l.find(([k]) => k === v)?.[1] ?? v;

/** Formulário em diálogo: envia, mostra o erro no campo certo e fecha. */
function Formulario({ titulo, botao = 'Salvar', campos, enviar, aoFechar, children }: { titulo: string; botao?: string; campos: string[]; enviar: () => Promise<acoes.Resposta>; aoFechar: () => void; children: (erro: (campo: string) => string | undefined) => ReactNode }) {
  const [erro, setErro] = useState<{ erro: string; campo?: string } | null>(null);
  const [fazendo, comecar] = useTransition();
  return (
    <Dialogo titulo={titulo} aoFechar={aoFechar}>
      <form className="pilha" noValidate onSubmit={(e) => { e.preventDefault(); comecar(async () => { const r = await tentar(enviar()); if (!r.ok) setErro(r); }); }}>
        {erro && !campos.includes(erro.campo ?? '') && <Faixa tom="critico" icone="erro"><span role="alert">{erro.erro}</span></Faixa>}
        {children((c) => (erro?.campo === c ? erro.erro : undefined))}
        <div className="botoes acoes"><Botao onClick={aoFechar}>Cancelar</Botao><Botao tipo="primario" type="submit" carregando={fazendo}>{botao}</Botao></div>
      </form>
    </Dialogo>
  );
}

export function Pessoas({ pessoas, eu }: { pessoas: Pessoa[]; eu: string }) {
  const [editando, setEditando] = useState<Pessoa | 'nova' | null>(null);
  return (<>
    <Cabecalho titulo="Pessoas" sub="Quem está aqui e ativo entra com um código por e-mail. Quem edita cada espaço se define em Configurar espaços."><Botao tipo="primario" icone="novo" onClick={() => setEditando('nova')}>Cadastrar pessoa</Botao></Cabecalho>
    <div className="cartao tabela-caixa"><table className="tabela responsiva">
      <thead><tr><th scope="col">Nome</th><th scope="col">E-mail</th><th scope="col">Papel</th><th scope="col">Situação</th><th scope="col"><span className="visualmente-oculto">Ações</span></th></tr></thead>
      <tbody>{pessoas.map((p) => <tr key={p.id}><td data-r="Nome"><strong className="font-medium">{p.nome}</strong>{p.id === eu && <span className="sec">&nbsp;(você)</span>}</td><td data-r="E-mail"><span className="quebra">{p.email}</span></td><td data-r="Papel">{nomeDe(PAPEIS, p.papel)}</td>
        <td data-r="Situação">{p.ativa ? p.entrou ? <Etiqueta tom="sucesso" icone="ok">Ativa</Etiqueta> : <Etiqueta tom="alerta" icone="relogio">Ainda não entrou</Etiqueta> : <Etiqueta tom="neutro" icone="cadeado">Desativada</Etiqueta>}</td>
        <td className="dir"><BotaoIcone icone="editar" rotulo={`Editar ${p.nome}`} onClick={() => setEditando(p)} /></td></tr>)}</tbody>
    </table></div>
    {editando && <EditarPessoa pessoa={editando === 'nova' ? null : editando} aoFechar={() => setEditando(null)} />}
  </>);
}
function EditarPessoa({ pessoa, aoFechar }: { pessoa: Pessoa | null; aoFechar: () => void }) {
  const avisar = useRecado();
  const [v, setV] = useState({ nome: pessoa?.nome ?? '', email: pessoa?.email ?? '', papel: pessoa?.papel ?? ('pessoa' as Papel), ativa: pessoa?.ativa ?? true });
  return (
    <Formulario titulo={pessoa ? `Editar ${pessoa.nome}` : 'Cadastrar pessoa'} campos={['nome', 'email']} aoFechar={aoFechar} enviar={async () => { const r = await acoes.gravarPessoa({ id: pessoa?.id ?? null, ...v }); if (r.ok) { avisar(pessoa ? 'Pessoa salva.' : 'Pessoa cadastrada. Ela já pode entrar.'); aoFechar(); } return r; }}>{(erro) => (<>
      <Texto rotulo="Nome" maxLength={120} autoComplete="off" value={v.nome} onValor={(nome) => setV({ ...v, nome })} erro={erro('nome')} />
      <Texto rotulo="E-mail de trabalho" type="email" maxLength={254} autoComplete="off" value={v.email} onValor={(email) => setV({ ...v, email })} erro={erro('email')} />
      <Selecao rotulo="Papel" opcoes={PAPEIS} value={v.papel} onValor={(p) => setV({ ...v, papel: p as Papel })} ajuda={{ pessoa: 'Lê o que pode e edita os espaços em que for editora.', auditor: 'Lê tudo, inclusive rascunho e trilha. Não muda nada.', administrador: 'Edita todos os espaços e cuida de pessoas e integrações.' }[v.papel]} />
      {pessoa && <Marcar rotulo="Ativa" ajuda="Desativada, perde o acesso na hora. O nome continua no histórico." marcado={v.ativa} onValor={(ativa) => setV({ ...v, ativa })} />}
    </>)}</Formulario>
  );
}

export function Espacos({ espacos, pessoas, membros }: { espacos: Espaco[]; pessoas: Pessoa[]; membros: Record<string, Membro[]> }) {
  const [editando, setEditando] = useState<Espaco | 'novo' | null>(null);
  const [equipe, setEquipe] = useState<string | null>(null);
  const daEquipe = espacos.find((e) => e.id === equipe);
  return (<>
    <Cabecalho titulo="Configurar espaços" sub="Um espaço por equipe ou assunto. Nele você decide quem edita e quem lê o que é interno."><Botao tipo="primario" icone="novo" onClick={() => setEditando('novo')}>Criar espaço</Botao></Cabecalho>
    {espacos.length ? <div className="cartao"><ul className="lista">{espacos.map((e) => { const m = membros[e.id] ?? []; return (
      <li key={e.id} className="linha quebravel"><div className="cresce resultado"><strong className="font-medium">{e.nome}</strong><div className="meta"><span className="mono">/espacos/{e.endereco}</span><span>{plural(m.filter((x) => x.papel === 'editor').length, 'edita', 'editam')}</span><span>{plural(m.filter((x) => x.papel === 'leitor').length, 'só lê', 'só leem')}</span><span>{e.permitePublico ? 'Aceita artigo público' : 'Sem artigo público'}</span></div></div>
        {e.arquivado && <Etiqueta tom="neutro" icone="arquivo">Arquivado</Etiqueta>}<Botao icone="pessoas" onClick={() => setEquipe(e.id)}>Equipe<span className="visualmente-oculto"> de {e.nome}</span></Botao><BotaoIcone icone="editar" rotulo={`Editar ${e.nome}`} onClick={() => setEditando(e)} /></li>); })}</ul></div>
      : <Vazio icone="espacos" titulo="Nenhum espaço ainda"><p className="sec">Crie o primeiro para começar a escrever.</p></Vazio>}
    {editando && <EditarEspaco espaco={editando === 'novo' ? null : editando} aoFechar={() => setEditando(null)} />}
    {daEquipe && <Equipe espaco={daEquipe} membros={membros[daEquipe.id] ?? []} pessoas={pessoas} aoFechar={() => setEquipe(null)} />}
  </>);
}
function EditarEspaco({ espaco, aoFechar }: { espaco: Espaco | null; aoFechar: () => void }) {
  const avisar = useRecado();
  const [v, setV] = useState({ nome: espaco?.nome ?? '', endereco: espaco?.endereco ?? '', descricao: espaco?.descricao ?? '', permitePublico: espaco?.permitePublico ?? false, arquivado: espaco?.arquivado ?? false });
  const [proprio, setProprio] = useState(!!espaco);
  return (
    <Formulario titulo={espaco ? `Editar ${espaco.nome}` : 'Criar espaço'} campos={['nome', 'endereco', 'descricao']} aoFechar={aoFechar} enviar={async () => { const r = await acoes.gravarEspaco({ id: espaco?.id ?? null, ...v }); if (r.ok) { avisar('Espaço salvo.'); aoFechar(); } return r; }}>{(erro) => (<>
      <Texto rotulo="Nome" maxLength={80} value={v.nome} onValor={(nome) => setV({ ...v, nome, ...(proprio ? {} : { endereco: enderecoDe(nome) }) })} erro={erro('nome')} />
      <Texto rotulo="Endereço" maxLength={60} value={v.endereco} onValor={(endereco) => { setProprio(true); setV({ ...v, endereco }); }} erro={erro('endereco')} ajuda={espaco ? 'Mudar quebra links antigos para o espaço. Os dos artigos continuam.' : `Fica em /espacos/${v.endereco || 'nome-do-espaco'}`} />
      <Area rotulo="Descrição" rows={2} maxLength={300} value={v.descricao} onValor={(descricao) => setV({ ...v, descricao })} erro={erro('descricao')} />
      <Marcar rotulo="Aceita artigo público" ajuda="Quem edita pode publicar para qualquer pessoa da internet." marcado={v.permitePublico} onValor={(permitePublico) => setV({ ...v, permitePublico })} />
      {espaco && <Marcar rotulo="Arquivado" ajuda="Não recebe artigo novo. Os que existem continuam no ar." marcado={v.arquivado} onValor={(arquivado) => setV({ ...v, arquivado })} />}
    </>)}</Formulario>
  );
}
function Equipe({ espaco, membros, pessoas, aoFechar }: { espaco: Espaco; membros: Membro[]; pessoas: Pessoa[]; aoFechar: () => void }) {
  const [nova, setNova] = useState('');
  const [papel, setPapel] = useState<'leitor' | 'editor'>('editor');
  const [erro, setErro] = useState('');
  const [fazendo, comecar] = useTransition();
  const mudar = (pessoaId: string, p: 'leitor' | 'editor' | null) => comecar(async () => { const r = await tentar(acoes.definirMembro({ espacoId: espaco.id, pessoaId, papel: p })); setErro(r.ok ? '' : r.erro); if (r.ok) setNova(''); });
  const fora = pessoas.filter((p) => p.ativa && !membros.some((m) => m.id === p.id));
  const PAPEL: Opcao[] = [['editor', 'Edita'], ['leitor', 'Só lê']];
  return (
    <Dialogo titulo={`Equipe de ${espaco.nome}`} aoFechar={aoFechar} largo>
      <p className="sec">Quem edita cria, altera e publica. Quem só lê vê também os artigos restritos à equipe. Administradores já editam tudo.</p>
      {erro && <Faixa tom="critico" icone="erro"><span role="alert">{erro}</span></Faixa>}
      <form className="filtros" onSubmit={(e) => { e.preventDefault(); if (nova) mudar(nova, papel); else setErro('Escolha a pessoa.'); }}>
        <Selecao classe="busca" rotulo="Incluir pessoa" vazio={fora.length ? 'Escolha' : 'Todas já estão'} opcoes={fora.map((p) => [p.id, p.nome])} value={nova} onValor={setNova} />
        <Selecao rotulo="Pode" opcoes={PAPEL} value={papel} onValor={(v) => setPapel(v as 'editor')} />
        <Botao type="submit" icone="novo" carregando={fazendo}>Incluir</Botao>
      </form>
      {membros.length ? <ul className="lista cartao">{membros.map((m) => (
        <li key={m.id} className="linha"><span className="cresce">{m.nome}{!m.ativa && <span className="sec"> (desativada)</span>}</span>
          <select className="controle !w-auto" aria-label={`O que ${m.nome} pode fazer`} disabled={fazendo} value={m.papel} onChange={(e) => mudar(m.id, e.target.value as 'editor')}>{PAPEL.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
          <BotaoIcone icone="lixo" rotulo={`Tirar ${m.nome}`} disabled={fazendo} onClick={() => mudar(m.id, null)} /></li>))}</ul> : <p className="sec">Ninguém ainda. Só administradores editam este espaço.</p>}
      <div className="botoes acoes"><Botao onClick={aoFechar}>Fechar</Botao></div>
    </Dialogo>
  );
}

type IntegracaoNaTela = Omit<Integracao, 'criadaEm' | 'usadaEm'> & { criadaEm: string; usadaEm: string | null };
const ALCANCES: Opcao[] = [['publico', 'Só artigos públicos'], ['contas', 'Públicos e de quem tem conta'], ['tudo', 'Todos os publicados, inclusive os internos']];
export function Integracoes({ integracoes, urlBase }: { integracoes: IntegracaoNaTela[]; urlBase: string }) {
  const avisar = useRecado();
  const [criando, setCriando] = useState(false);
  const [token, setToken] = useState('');
  const [revogar, setRevogar] = useState<IntegracaoNaTela | null>(null);
  const [v, setV] = useState<{ nome: string; alcance: AlcanceDaIntegracao; vincula: boolean }>({ nome: '', alcance: 'publico', vincula: false });
  return (<>
    <Cabecalho titulo="Integrações" sub="Tokens para o FeedSM ou outro sistema buscar e exibir artigos pela API."><Botao tipo="primario" icone="novo" onClick={() => { setV({ nome: '', alcance: 'publico', vincula: false }); setCriando(true); }}>Criar integração</Botao></Cabecalho>
    {integracoes.length ? <div className="cartao tabela-caixa"><table className="tabela responsiva">
      <thead><tr><th scope="col">Nome</th><th scope="col">Lê</th><th scope="col">Liga registros</th><th scope="col">Token</th><th scope="col">Último uso</th><th scope="col"><span className="visualmente-oculto">Ações</span></th></tr></thead>
      <tbody>{integracoes.map((i) => <tr key={i.id}><td data-r="Nome"><strong className="font-medium">{i.nome}</strong></td><td data-r="Lê">{nomeDe(ALCANCES, i.alcance)}</td><td data-r="Liga registros">{i.vincula ? 'Sim' : 'Não'}</td><td data-r="Token"><span className="mono">…{i.final}</span></td><td data-r="Último uso">{i.usadaEm ?? 'Nunca'}</td>
        <td className="dir">{i.ativa ? <Botao tipo="terciario" onClick={() => setRevogar(i)}>Revogar<span className="visualmente-oculto"> {i.nome}</span></Botao> : <Etiqueta tom="neutro" icone="cadeado">Revogada</Etiqueta>}</td></tr>)}</tbody>
    </table></div> : <Vazio icone="plugue" titulo="Nenhuma integração"><p className="sec">Crie uma para mostrar artigos dentro do FeedSM.</p></Vazio>}
    {criando && <Formulario titulo="Criar integração" botao="Criar token" campos={['nome']} aoFechar={() => setCriando(false)} enviar={async () => { const r = await acoes.criarIntegracao(v); if (r.ok) { setCriando(false); setToken(r.token); } return r; }}>{(erro) => (<>
      <Texto rotulo="Nome" placeholder="FeedSM" maxLength={80} autoComplete="off" value={v.nome} onValor={(nome) => setV({ ...v, nome })} erro={erro('nome')} />
      <Selecao rotulo="O que ela lê" opcoes={ALCANCES} value={v.alcance} onValor={(a) => setV({ ...v, alcance: a as AlcanceDaIntegracao })} {...(v.alcance === 'tudo' ? { ajuda: 'O outro sistema passa a decidir quem vê os artigos internos.' } : {})} />
      <Marcar rotulo="Pode ligar artigo a registro" ajuda="Para o FeedSM anotar qual artigo resolveu o chamado." marcado={v.vincula} onValor={(vincula) => setV({ ...v, vincula })} />
    </>)}</Formulario>}
    {token && <Dialogo titulo="Copie o token agora" aoFechar={() => setToken('')} largo>
      <Faixa tom="alerta" icone="atencao">Ele aparece só desta vez. Se perder, revogue e crie outro.</Faixa>
      <Codigo titulo="Token" texto={token} /><Codigo titulo="Teste" texto={`curl -H "Authorization: Bearer SEU_TOKEN" "${urlBase}/api/v1/artigos?termo=vpn"`} />
      <div className="botoes acoes"><Botao tipo="primario" onClick={() => setToken('')}>Já copiei</Botao></div>
    </Dialogo>}
    {revogar && <Formulario titulo={`Revogar ${revogar.nome}?`} botao="Revogar" campos={[]} aoFechar={() => setRevogar(null)} enviar={async () => { const r = await acoes.revogarIntegracao({ id: revogar.id }); if (r.ok) { avisar('Integração revogada.'); setRevogar(null); } return r; }}>{() => <p>O token deixa de valer na hora e não volta.</p>}</Formulario>}
  </>);
}
