import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EtiquetaDoEstado, Resultado } from '@/components/artigos';
import { BotaoLink, Cabecalho, Etiqueta, Vazio } from '@/components/ui';
import { meuTrabalho } from '@/lib/dados/artigos';
import { dataSimples, hoje } from '@/lib/formatos';
import { exigirSessao } from '@/lib/servidor/sessao';

export const metadata: Metadata = { title: 'Meu trabalho' };
const GRUPOS = [['rever', 'Prazo de rever'], ['pendente', 'Revisões por publicar'], ['rascunho', 'Rascunhos']] as const;
export default async function MeuTrabalho() {
  const { ator, eu } = await exigirSessao();
  if (!eu.edita) redirect('/');
  const itens = await meuTrabalho(ator);
  return (<>
    <Cabecalho titulo="Meu trabalho" sub="O que falta nos espaços que você edita." />
    {itens.length ? GRUPOS.map(([motivo, nome]) => { const l = itens.filter((i) => i.motivo === motivo); return l.length > 0 && (
      <section key={motivo} className="cartao" aria-labelledby={motivo}><header><h2 id={motivo} className="t-titulo-4">{nome}</h2></header>
        <ul className="lista">{l.map((a) => <Resultado key={a.numero} a={a}>{motivo === 'rever' ? <Etiqueta tom={a.reverAte! < hoje() ? 'critico' : 'alerta'} icone="relogio">{a.reverAte! < hoje() ? 'Venceu em' : 'Rever até'} {dataSimples(a.reverAte!)}</Etiqueta> : <EtiquetaDoEstado estado={a.estado} pendente={a.pendente} />}</Resultado>)}</ul></section>); })
      : <Vazio icone="certo" titulo="Tudo em dia"><p className="sec">Nenhum rascunho, revisão parada ou prazo vencendo.</p><BotaoLink icone="novo" href="/escrever-artigo">Escrever artigo</BotaoLink></Vazio>}
  </>);
}
