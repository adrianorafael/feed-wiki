/** Um banco por arquivo, com a semente da demonstração. Importe antes de lib/dados. */
import postgres from 'postgres';
import type { Ator, Tx } from '@/lib/dados/conexao';
import { PESSOAS_DA_DEMONSTRACAO as P } from '@/lib/demonstracao/pessoas';
import { semear } from '@/lib/demonstracao/semente';

const servidor = process.env.BANCO_DE_TESTE ?? '127.0.0.1:55432';
export function ambiente(caso: string) {
  Object.assign(process.env, {
    FEEDWIKI_MODO: 'instalacao', FEEDWIKI_URL: 'http://localhost:3000', FEEDWIKI_BANCO_URL: `postgres://wiki_app@${servidor}/t_${caso}`,
    NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'ficticia',
  });
  return postgres(`postgres://postgres@${servidor}/t_${caso}`, { max: 4, prepare: false, onnotice: () => {} });
}
export async function preparar(dono: postgres.Sql) {
  for (const p of P) {
    const email = `${p.chave}@exemplo.com.br`;
    await dono`insert into auth.users values (${p.usuarioId}, ${email}, now())`;
    await dono`insert into wiki.pessoas (usuario_id, nome, email, papel) values (${p.usuarioId}, ${p.nome}, ${email}, ${p.papel})`;
  }
  await semear((_, f) => dono.begin((tx) => f(((a: TemplateStringsArray, ...v: never[]) => tx(a, ...v)) as unknown as Tx)) as never);
}
export const quem = (chave: (typeof P)[number]['chave']): Ator => ({ tipo: 'pessoa', usuarioId: P.find((p) => p.chave === chave)!.usuarioId });
export const VISITA: Ator = { tipo: 'visitante' };
/** Código do Postgres ou nome do nosso erro. */
export const recusa = async (p: Promise<unknown>): Promise<string> => { try { await p; return 'passou'; } catch (e) { const c = (e as { code?: string }).code; return c ?? `${(e as Error).name}`; } };
