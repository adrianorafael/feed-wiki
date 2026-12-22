import type { Metadata } from 'next';
import Link from 'next/link';
import { Cabecalho, Etiqueta, Vazio } from '@/components/ui';
import { listarEspacos } from '@/lib/dados/administracao';
import { plural } from '@/lib/formatos';
import { lerSessao } from '@/lib/servidor/sessao';

export const metadata: Metadata = { title: 'Espaços' };
export default async function Espacos() {
  const { ator } = await lerSessao();
  const espacos = await listarEspacos(ator);
  return (<>
    <Cabecalho titulo="Espaços" sub="Cada espaço reúne os artigos de uma equipe ou assunto." />
    {espacos.length ? <div className="cartao"><ul className="lista">{espacos.map((e) => (
      <li key={e.id} className="linha"><div className="cresce resultado"><Link href={`/espacos/${e.endereco}`} className="titulo-link t-corpo-g">{e.nome}</Link>{e.descricao && <p className="sec">{e.descricao}</p>}
        <div className="meta"><span>{plural(e.artigos, 'artigo', 'artigos')}</span>{e.meuPapel && <span>Você é {e.meuPapel === 'editor' ? 'quem edita' : 'da equipe'}</span>}</div></div>
        {e.arquivado && <Etiqueta tom="neutro" icone="arquivo">Arquivado</Etiqueta>}</li>
    ))}</ul></div> : <Vazio icone="espacos" titulo="Nenhum espaço por aqui" />}
  </>);
}
