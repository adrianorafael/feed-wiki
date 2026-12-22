import type { Metadata } from 'next';
import { exigirSessao } from '@/lib/servidor/sessao';

export const metadata: Metadata = { title: 'Configurar espaços' };
import { redirect } from 'next/navigation';
import { listarEspacos, listarMembros, listarPessoas } from '@/lib/dados/administracao';
import { Espacos } from '@/telas/administracao';

export default async function Pagina() {
  const { ator, eu } = await exigirSessao();
  if (eu.papel !== 'administrador') redirect('/');
  const [espacos, pessoas] = await Promise.all([listarEspacos(ator), listarPessoas(ator)]);
  const membros = Object.fromEntries(await Promise.all(espacos.map(async (e) => [e.id, await listarMembros(ator, e.id)] as const)));
  return <Espacos espacos={espacos} pessoas={pessoas} membros={membros} />;
}
