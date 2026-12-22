import type { Metadata } from 'next';
import { exigirSessao } from '@/lib/servidor/sessao';

export const metadata: Metadata = { title: 'Pessoas' };
import { redirect } from 'next/navigation';
import { listarPessoas } from '@/lib/dados/administracao';
import { Pessoas } from '@/telas/administracao';

export default async function Pagina() {
  const { ator, eu } = await exigirSessao();
  if (eu.papel !== 'administrador') redirect('/');
  return <Pessoas pessoas={await listarPessoas(ator)} eu={eu.id} />;
}
