import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ALCANCES, consulta, Paginas, Resultado } from '@/components/artigos';
import { CampoSimples, SelecaoSimples } from '@/components/campos';
import { Filtros } from '@/components/filtros';
import { Cabecalho, Vazio } from '@/components/ui';
import { listarEspacos } from '@/lib/dados/administracao';
import { listarArtigos, type Alcance } from '@/lib/dados/artigos';
import { etiqueta as limpar } from '@/lib/dominio/etiquetas';
import { numeroCanonico } from '@/lib/dominio/numero';
import { chaveDoIp, ipDoCliente } from '@/lib/seguranca/ip';
import { dentroDoLimite } from '@/lib/servidor/limite';
import { paginaDe, um, type Parametros } from '@/lib/servidor/pagina';
import { lerSessao } from '@/lib/servidor/sessao';

export const metadata: Metadata = { title: 'Artigos' };
export default async function Buscar({ searchParams }: { searchParams: Promise<Parametros> }) {
  const p = await searchParams;
  const termo = um(p.termo);
  // Quem digita o número quer o artigo, e não uma lista de um item.
  const numero = /^kb/i.test(termo) ? numeroCanonico(termo) : null;
  if (numero) redirect(`/artigos/${numero}`);
  const { ator, eu } = await lerSessao();
  const ip = ipDoCliente(await headers());
  if (!eu && termo && ip && !(await dentroDoLimite(`busca:${chaveDoIp(ip)}`, 60, 60))) return <><Cabecalho titulo="Artigos" /><Vazio icone="relogio" titulo="Muitas buscas seguidas">Espere um minuto e tente de novo.</Vazio></>;
  const espaco = um(p.espaco, 60), etiqueta = limpar(um(p.etiqueta, 60)), pagina = paginaDe(p.pagina);
  const alcance = Object.hasOwn(ALCANCES, um(p.alcance)) ? (um(p.alcance) as Alcance) : '';
  const [r, espacos] = await Promise.all([listarArtigos(ator, { termo, pagina, ...(espaco ? { espaco } : {}), ...(etiqueta ? { etiqueta } : {}), ...(alcance ? { alcances: [alcance] } : {}) }), listarEspacos(ator)]);
  const filtro = { termo, espaco, etiqueta, alcance };
  return (<>
    <Cabecalho titulo={termo ? `Busca por ${termo}` : 'Artigos'} />
    <Filtros acao="/buscar" key={JSON.stringify(filtro)}>
      <CampoSimples rotulo="Assunto ou número" classe="busca" type="search" name="termo" maxLength={200} defaultValue={termo} />
      <SelecaoSimples rotulo="Espaço" name="espaco" vazio="Todos" defaultValue={espaco} opcoes={espacos.map((e) => [e.endereco, e.nome])} />
      {eu && <SelecaoSimples rotulo="Quem lê" name="alcance" vazio="Todos" defaultValue={alcance} opcoes={Object.entries(ALCANCES).map(([v, [n]]) => [v, n])} />}
      {etiqueta && <input type="hidden" name="etiqueta" value={etiqueta} />}
    </Filtros>
    {etiqueta && <p className="fila">Com a etiqueta <span className="chip" aria-current="true">{etiqueta}</span><Link className="link-texto" href={`/buscar${consulta({ ...filtro, etiqueta: undefined })}`}>Tirar</Link></p>}
    {r.itens.length ? <div className="cartao"><ul className="lista">{r.itens.map((a) => <Resultado key={a.numero} a={a} trecho={a.trecho}>{a.etiquetas.map((t) => <Link key={t} className="chip" href={`/buscar${consulta({ etiqueta: t })}`}>{t}</Link>)}</Resultado>)}</ul></div>
      : <Vazio icone="busca" titulo="Nenhum artigo encontrado"><p className="sec">Tente menos palavras ou outro nome para o assunto.</p>{!eu && <Link className="link-texto" href="/entrar?volta=/buscar">Entrar para buscar também nos artigos internos</Link>}</Vazio>}
    <Paginas pagina={pagina} temMais={r.temMais} endereco={(n) => `/buscar${consulta({ ...filtro, pagina: n })}`} />
  </>);
}
