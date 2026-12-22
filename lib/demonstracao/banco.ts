/**
 * Postgres embutido da demonstração: aplica as migrações de verdade e semeia
 * pelas mesmas funções da instalação. Vive na memória do processo.
 */
import 'server-only';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Tx } from '@/lib/dados/conexao';
import { PESSOAS_DA_DEMONSTRACAO } from './pessoas';
import { semear } from './semente';

export async function abrirDemonstracao() {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = await PGlite.create();
  // O mínimo do Supabase que as funções leem.
  await db.exec('create schema auth; create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);');
  const pasta = join(process.cwd(), 'supabase', 'migrations');
  for (const f of (await readdir(pasta)).filter((n) => n.endsWith('.sql')).sort()) await db.exec(await readFile(join(pasta, f), 'utf8'));
  const motor = <T>(leitura: boolean, f: (tx: Tx) => Promise<T>): Promise<T> => db.transaction(async (t) => {
    const tx = (async (p, ...v) => (await t.sql(p, ...v)).rows) as Tx;
    if (leitura) await tx`set transaction isolation level repeatable read read only`;
    return f(tx);
  });
  for (const p of PESSOAS_DA_DEMONSTRACAO) {
    const email = `${p.chave}@exemplo.com.br`;
    await db.sql`insert into auth.users values (${p.usuarioId}, ${email}, now())`;
    await db.sql`insert into wiki.pessoas (usuario_id, nome, email, papel) values (${p.usuarioId}, ${p.nome}, ${email}, ${p.papel})`;
  }
  await semear(motor);
  return { motor, encerrar: () => db.close() };
}
