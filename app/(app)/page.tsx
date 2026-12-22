import Link from 'next/link';
import { Resultado } from '@/components/artigos';
import { Faixa, Icone, Vazio } from '@/components/ui';
import { listarEspacos } from '@/lib/dados/administracao';
import { listarArtigos, meuTrabalho } from '@/lib/dados/artigos';
import { plural } from '@/lib/formatos';
import { env } from '@/lib/env';
import { lerSessao } from '@/lib/servidor/sessao';

export default async function Inicio({ searchParams }: { searchParams: Promise<{ entrar?: string }> }) {
  const { ator, eu } = await lerSessao();
  const [recentes, todos, falta] = await Promise.all([listarArtigos(ator, { porPagina: 8 }), listarEspacos(ator), eu?.edita ? meuTrabalho(ator) : []]);
  const espacos = todos.filter((e) => !e.arquivado);
  return (<>
    {env.modo === 'demonstracao' && !eu && (await searchParams).entrar && <Faixa tom="informacao" icone="info"><span role="status">Esta página é de quem tem conta, ou não existe. Na demonstração não há senha: escolha uma pessoa em Ver como, no alto.</span></Faixa>}
    <section className="entrada">
      <div className="pilha-p"><h1 className="t-titulo-1" tabIndex={-1}>O que você precisa saber?</h1><p className="sec t-corpo-g">Procedimentos, orientações e soluções, em um só lugar.</p></div>
      <form role="search" action="/buscar">
        <label className="controle fila"><Icone nome="busca" /><input type="search" name="termo" maxLength={200} className="campo-embutido w-full" placeholder="Ex.: VPN não conecta" aria-label="Buscar artigo pelo assunto ou número" /></label>
      </form>
    </section>
    {falta.length > 0 && <Faixa tom="informacao" icone="trabalho"><span>{plural(falta.length, 'artigo pede', 'artigos pedem')} atenção nos espaços que você edita.</span><Link className="link-texto" href="/meu-trabalho">Ver em Meu trabalho</Link></Faixa>}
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
