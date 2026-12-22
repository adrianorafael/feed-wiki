import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { entrarPessoa, type Eu } from '@/lib/dados/administracao';
import type { Ator } from '@/lib/dados/conexao';
import { COOKIE_DA_DEMONSTRACAO, pessoaDaDemonstracao } from '@/lib/demonstracao/pessoas';
import { env, instalacao } from '@/lib/env';
import { caminhoSeguro } from './caminho';
import { entrouPorCodigo } from './login';

export type Sessao = { ator: Ator; eu: Eu | null };
const VISITA: Sessao = { ator: { tipo: 'visitante' }, eu: null };

/** Um cliente por requisição, com a chave pública e os cookies da pessoa. */
export async function clienteDaPessoa() {
  const loja = await cookies();
  const i = instalacao();
  return createServerClient(i.NEXT_PUBLIC_SUPABASE_URL, i.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => loja.getAll(),
      setAll(novos) {
        // Página não grava cookie e o Next lança; quem renova é o proxy.
        try { for (const { name, value, options } of novos) loja.set(name, value, options); } catch { /* página */ }
      },
    },
  });
}

/** Quem pede. Token conferido e pessoa ainda ativa, a cada requisição; sem isso, é visita. */
export const lerSessao = cache(async (): Promise<Sessao> => {
  let usuarioId: string | undefined;
  if (env.modo === 'demonstracao') usuarioId = pessoaDaDemonstracao((await cookies()).get(COOKIE_DA_DEMONSTRACAO)?.value)?.usuarioId;
  else { const c = (await (await clienteDaPessoa()).auth.getClaims()).data?.claims; if (entrouPorCodigo(c?.amr)) usuarioId = c?.sub; }
  const eu = usuarioId ? await entrarPessoa(usuarioId) : null;
  return eu && usuarioId ? { ator: { tipo: 'pessoa', usuarioId }, eu } : VISITA;
});

/** Para página de quem tem conta: sem sessão, manda entrar e guarda a volta. */
export async function exigirSessao(): Promise<{ ator: Ator; eu: Eu }> {
  const s = await lerSessao();
  if (s.eu) return { ator: s.ator, eu: s.eu };
  const volta = caminhoSeguro((await headers()).get('x-wiki-caminho'));
  redirect(volta === '/' ? '/entrar' : `/entrar?volta=${encodeURIComponent(volta)}`);
}
