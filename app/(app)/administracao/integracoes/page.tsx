import type { Metadata } from 'next';
import { exigirSessao } from '@/lib/servidor/sessao';

export const metadata: Metadata = { title: 'Integrações' };
import { redirect } from 'next/navigation';
import { listarIntegracoes } from '@/lib/dados/administracao';
import { env } from '@/lib/env';
import { data, dataHora } from '@/lib/formatos';
import { Integracoes } from '@/telas/administracao';

export default async function Pagina() {
  const { ator, eu } = await exigirSessao();
  if (eu.papel !== 'administrador') redirect('/');
  const l = await listarIntegracoes(ator);
  return <Integracoes urlBase={env.urlBase} integracoes={l.map((i) => ({ ...i, criadaEm: data(i.criadaEm), usadaEm: i.usadaEm ? dataHora(i.usadaEm) : null }))} />;
}
