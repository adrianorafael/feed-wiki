import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { consulta } from '@/components/artigos';
import { CampoSimples, SelecaoSimples } from '@/components/campos';
import { Filtros } from '@/components/filtros';
import { Cabecalho, Faixa, Vazio } from '@/components/ui';
import { conferirSelos, lerTrilha } from '@/lib/dados/administracao';
import { ACOES, detalhesEmTexto } from '@/lib/dominio/trilha';
import { dataHora, plural } from '@/lib/formatos';
import { filtroDaTrilha } from '@/lib/servidor/filtro-da-trilha';
import { um, type Parametros } from '@/lib/servidor/pagina';
import { exigirSessao } from '@/lib/servidor/sessao';

export const metadata: Metadata = { title: 'Auditoria' };
const POR = 50;
export default async function Auditoria({ searchParams }: { searchParams: Promise<Parametros> }) {
  const { ator, eu } = await exigirSessao();
  if (eu.papel === 'pessoa') redirect('/');
  const p = await searchParams;
  const f = filtroDaTrilha(p);
  const conferir = um(p.selos) === 'conferir';
  const [linhas, selos] = await Promise.all([lerTrilha(ator, { ...f, limite: POR + 1 }), conferir ? conferirSelos(ator) : null]);
  const eventos = linhas.slice(0, POR);
  const { antesDe, ...filtro } = f;
  return (<>
    <Cabecalho titulo="Auditoria" sub="Quem fez o quê, e quando. Nada aqui pode ser mudado ou apagado."><a className="botao botao--secundario" href={`/auditoria/exportar${consulta(filtro)}`} download><span>Exportar CSV</span></a><Link className="botao botao--secundario" prefetch={false} href={`/auditoria${consulta({ ...filtro, selos: 'conferir' })}`}><span>Conferir selos</span></Link></Cabecalho>
    {selos && (selos.erradas.length === 0
      ? <Faixa tom="sucesso" icone="escudo"><span role="status">{plural(selos.conferidas, 'revisão conferida', 'revisões conferidas')}. Nenhuma foi alterada depois de gravada.</span></Faixa>
      : <Faixa tom="critico" icone="perigo"><span role="alert">O texto não bate com o selo em {selos.erradas.slice(0, 20).map((e) => `${e.artigo}, revisão ${e.revisao}`).join('; ')}{selos.erradas.length > 20 && ` e mais ${selos.erradas.length - 20}`}. Alguém mexeu direto no banco: compare com uma cópia de segurança.</span></Faixa>)}
    <Filtros acao="/auditoria" rotulo="Filtrar" key={JSON.stringify(filtro)}>
      <CampoSimples rotulo="Artigo" name="artigo" placeholder="KB-0000001" maxLength={20} defaultValue={filtro.artigo} />
      <SelecaoSimples rotulo="Ação" name="acao" vazio="Todas" defaultValue={filtro.acao ?? ''} opcoes={Object.entries(ACOES)} />
      <CampoSimples rotulo="Quem" name="quem" maxLength={120} defaultValue={filtro.quem} />
      <CampoSimples rotulo="De" name="de" type="date" defaultValue={filtro.de} />
      <CampoSimples rotulo="Até" name="ate" type="date" defaultValue={filtro.ate} />
    </Filtros>
    {eventos.length ? (
      <div className="cartao tabela-caixa"><table className="tabela responsiva">
        <caption className="visualmente-oculto">Trilha, do mais novo para o mais antigo</caption>
        <thead><tr><th scope="col">Quando</th><th scope="col">Quem</th><th scope="col">Ação</th><th scope="col">Onde</th><th scope="col">Detalhes</th></tr></thead>
        <tbody>{eventos.map((t) => (
          <tr key={t.id}><td data-r="Quando"><time className="num whitespace-nowrap" dateTime={t.em.toISOString()}>{dataHora(t.em, true)}</time></td><td data-r="Quem">{t.quem}</td><td data-r="Ação">{ACOES[t.acao] ?? t.acao}</td>
            <td data-r="Onde"><span className="quebra">{t.artigo ? <Link className="titulo-link mono" href={`/artigos/${t.artigo}/historico${t.detalhes.revisao ? `/${t.detalhes.revisao}` : ''}`}>{t.artigo}</Link> : t.alvo}</span></td>
            <td data-r="Detalhes"><span className="quebra sec">{detalhesEmTexto(t.detalhes)}</span></td></tr>))}</tbody>
      </table></div>
    ) : <Vazio icone="escudo" titulo="Nada encontrado com este filtro" />}
    <nav className="acoes" aria-label="Páginas">{antesDe && <Link className="botao botao--secundario" href={`/auditoria${consulta(filtro)}`}><span>Voltar ao mais novo</span></Link>}{linhas.length > POR && <Link className="botao botao--secundario" href={`/auditoria${consulta({ ...filtro, antes: eventos.at(-1)!.id })}`}><span>Mais antigos</span></Link>}</nav>
  </>);
}
