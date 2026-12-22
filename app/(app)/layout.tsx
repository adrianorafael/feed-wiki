import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { Moldura } from '@/components/moldura';
import { COOKIE_DA_DEMONSTRACAO, pessoaDaDemonstracao, VISITANTE } from '@/lib/demonstracao/pessoas';
import { env } from '@/lib/env';
import { sair, trocarPessoa } from '@/lib/servidor/acoes';
import { lerSessao } from '@/lib/servidor/sessao';

export default async function Layout({ children }: { children: ReactNode }) {
  const { eu } = await lerSessao();
  const demo = env.modo === 'demonstracao' ? pessoaDaDemonstracao((await cookies()).get(COOKIE_DA_DEMONSTRACAO)?.value)?.chave ?? VISITANTE : null;
  return <Moldura eu={eu} demo={demo} sair={sair} trocarPessoa={trocarPessoa}>{children}</Moldura>;
}
