import Link from 'next/link';
import { Resultado } from '@/components/artigos';
import { Icone, Vazio } from '@/components/ui';
import { listarEspacos } from '@/lib/dados/administracao';
import { listarArtigos } from '@/lib/dados/artigos';
import { plural } from '@/lib/formatos';
import { lerSessao } from '@/lib/servidor/sessao';

export default async function Inicio() {
  const { ator, eu } = await lerSessao();
  const [recentes, todos] = await Promise.all([listarArtigos(ator, { porPagina: 8 }), listarEspacos(ator)]);
  const espacos = todos.filter((e) => !e.arquivado);
  return (<>
    <section className="entrada">
      <div className="pilha-p"><h1 className="t-titulo-1" tabIndex={-1}>O que você precisa saber?</h1><p className="sec t-corpo-g">Procedimentos, orientações e soluções, em um só lugar.</p></div>
      <form role="search" action="/buscar">
        <label className="controle fila"><Icone nome="busca" /><input type="search" name="termo" maxLength={200} className="campo-embutido w-full" placeholder="Ex.: VPN não conecta" aria-label="Buscar artigo pelo assunto ou número" /></label>
      </form>
    </section>
    {recentes.itens.length === 0 && espacos.length === 0 ? (
      <Vazio icone="livro" titulo={eu ? 'A base ainda está vazia' : 'Nenhum artigo público por enquanto'}>
        {eu?.papel === 'administrador' ? <Link className="link-texto" href="/administracao/espacos">Criar o primeiro espaço</Link> : !eu && <Link className="link-texto" href="/entrar">Entrar para ver os artigos da sua organização</Link>}
      </Vazio>
    ) : (
      <div className="duas">
        <section className="cartao" aria-labelledby="recentes"><header><h2 id="recentes" className="t-titulo-4">Publicados há pouco</h2><Link className="link-texto" href="/buscar">Ver todos</Link></header>
          {recentes.itens.length ? <ul className="lista">{recentes.itens.map((a) => <Resultado key={a.numero} a={a} trecho={a.trecho} />)}</ul> : <p className="sec p-4">Nada publicado ainda.</p>}
        </section>
        <section className="cartao" aria-labelledby="espacos"><header><h2 id="espacos" className="t-titulo-4">Espaços</h2></header>
          <ul className="lista">{espacos.map((e) => (
            <li key={e.id} className="resultado"><Link href={`/espacos/${e.endereco}`} className="titulo-link">{e.nome}</Link>{e.descricao && <p className="sec">{e.descricao}</p>}<div className="meta">{plural(e.artigos, 'artigo', 'artigos')}</div></li>
          ))}</ul>
        </section>
      </div>
    )}
  </>);
}
