import type { Metadata } from 'next';
import { Cabecalho, Vazio } from '@/components/ui';
import { listarEspacos } from '@/lib/dados/administracao';
import { um, type Parametros } from '@/lib/servidor/pagina';
import { exigirSessao } from '@/lib/servidor/sessao';
import { ArtigoNovo } from '@/telas/artigo-novo';

export const metadata: Metadata = { title: 'Escrever artigo' };
export default async function Escrever({ searchParams }: { searchParams: Promise<Parametros> }) {
  const { ator, eu } = await exigirSessao();
  const espacos = (await listarEspacos(ator)).filter((e) => e.edita && !e.arquivado);
  if (!espacos.length) return <Vazio pagina icone="cadeado" titulo={eu.papel === 'administrador' ? 'Crie um espaço primeiro' : 'Você ainda não edita nenhum espaço'}><p className="sec">{eu.papel === 'administrador' ? 'Todo artigo mora em um espaço. Vá em Configurar espaços.' : 'Peça a um administrador para incluir você como editor de um espaço.'}</p></Vazio>;
  const endereco = um((await searchParams).espaco);
  const pedido = espacos.find((e) => e.endereco === endereco);
  return <><Cabecalho titulo="Escrever artigo" sub="O artigo ganha um número e começa como rascunho. Só quem edita o espaço vê até você publicar." /><ArtigoNovo espacos={espacos.map((e) => [e.id, e.nome])} inicial={(pedido ?? (espacos.length === 1 ? espacos[0] : undefined))?.id ?? ''} /></>;
}
