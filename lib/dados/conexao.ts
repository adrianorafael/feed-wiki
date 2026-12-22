/**
 * Porta única do banco. Cada chamada abre uma transação e assume o papel de
 * quem pede: sem isso, `wiki_app` não lê nada. Na demonstração, o mesmo SQL
 * roda no Postgres embutido (ADR 0001).
 */
import 'server-only';
import postgres from 'postgres';
import { env, instalacao } from '@/lib/env';
import { traduzir } from './erros';

export type Ator = { tipo: 'pessoa'; usuarioId: string } | { tipo: 'visitante' } | { tipo: 'integracao'; id: string } | { tipo: 'sistema' };
export type Valor = string | number | boolean | null;
/** Consulta parametrizada. Lista e objeto vão como JSON em texto: os dois motores tratam vetor de jeito diferente. */
export type Tx = <T = Record<string, unknown>>(partes: TemplateStringsArray, ...valores: Valor[]) => Promise<T[]>;
type Motor = <T>(leitura: boolean, f: (tx: Tx) => Promise<T>) => Promise<T>;

const guarda = globalThis as { feedWikiMotor?: Promise<{ motor: Motor; encerrar: () => Promise<void> }> };

function abrirPostgres(): { motor: Motor; encerrar: () => Promise<void> } {
  const url = new URL(instalacao().FEEDWIKI_BANCO_URL);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const sql = postgres(url.href, {
    max: 5, idle_timeout: 20, connect_timeout: 10,
    // O pooler do Supabase em modo transação não guarda comando preparado.
    prepare: false,
    ...(local || url.searchParams.has('sslmode') ? {} : { ssl: 'require' as const }),
    onnotice: () => {},
  });
  return {
    motor: async <T>(leitura: boolean, f: (tx: Tx) => Promise<T>) => (await sql.begin(leitura ? 'isolation level repeatable read read only' : 'isolation level read committed', (tx) => f((async (p, ...v) => [...(await tx(p, ...v))]) as Tx))) as T,
    encerrar: () => sql.end({ timeout: 5 }),
  };
}

const motor = () => (guarda.feedWikiMotor ??= (env.modo === 'instalacao' ? Promise.resolve().then(abrirPostgres) : import('@/lib/demonstracao/banco').then((m) => m.abrirDemonstracao()))
  .catch((e) => { delete guarda.feedWikiMotor; throw e; }));

/** Assume o papel de quem pede, só nesta transação. */
async function assumir(tx: Tx, ator: Ator): Promise<void> {
  const pedido = ator.tipo === 'pessoa' ? JSON.stringify({ sub: ator.usuarioId }) : ator.tipo === 'integracao' ? JSON.stringify({ integracao: ator.id }) : '';
  await tx`select set_config('statement_timeout', '15s', true), set_config('lock_timeout', '10s', true), set_config('request.jwt.claims', ${pedido}, true)`;
  switch (ator.tipo) {
    case 'pessoa': await tx`set local role wiki_pessoa`; break;
    case 'visitante': await tx`set local role wiki_visitante`; break;
    case 'integracao': await tx`set local role wiki_integracao`; break;
    case 'sistema': await tx`set local role wiki_sistema`; break;
  }
}

export async function comoAtor<T>(ator: Ator, modo: 'leitura' | 'escrita', f: (tx: Tx) => Promise<T>): Promise<T> {
  const { motor: m } = await motor();
  try {
    return await m(modo === 'leitura', async (tx) => { await assumir(tx, ator); return f(tx); });
  } catch (e) { throw traduzir(e); }
}

/** Fecha as conexões. Só para testes e scripts. */
export async function encerrar(): Promise<void> {
  const g = await guarda.feedWikiMotor;
  delete guarda.feedWikiMotor;
  await g?.encerrar();
}
