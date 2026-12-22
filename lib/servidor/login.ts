/**
 * Entrar com código por e-mail. A resposta é a mesma para qualquer endereço, e
 * o envio acontece depois dela, para o tempo também não contar quem existe.
 */
import 'server-only';
import { z } from 'zod';
import { resumo } from '@/lib/seguranca/segredo';

export type EstadoDoLogin = { passo: 'email' | 'codigo'; email: string; erro: string };
export const Email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const Codigo = z.string().transform((v) => v.replace(/\D/g, '')).pipe(z.string().regex(/^\d{6,10}$/));
const JANELA = 900;
export const MUITAS = 'Muitas tentativas. Espere 15 minutos e tente de novo.';

/** O banco visto pelo login. */
export type BancoDoLogin = { dentroDoLimite: (chave: string, maximo: number, janelaSeg: number) => Promise<boolean>; emailAtivo: (email: string) => Promise<boolean>; entrarPessoa: (usuarioId: string) => Promise<unknown> };
export type DepsDoLogin = { dados: BancoDoLogin; ip: string; enviarCodigo: (email: string) => Promise<void>; depois: (f: () => Promise<void>) => void; conferirCodigo: (email: string, codigo: string) => Promise<string | null>; desfazer: () => Promise<void> };

/** O limite curto é do par e-mail e IP, para um estranho não trancar a porta de alguém; o do e-mail sozinho é mais folgado. */
const porEmail = async (d: DepsDoLogin, passo: string, email: string, maximo: number) =>
  (await d.dados.dentroDoLimite(`${passo}:${resumo(email)}:${d.ip}`, maximo, JANELA)) && (await d.dados.dentroDoLimite(`${passo}:${resumo(email)}`, 30, JANELA));

export async function pedirCodigo(bruto: unknown, d: DepsDoLogin): Promise<EstadoDoLogin> {
  const e = Email.safeParse(bruto);
  if (!e.success) return { passo: 'email', email: typeof bruto === 'string' ? bruto.slice(0, 254) : '', erro: 'Confira o e-mail.' };
  const email = e.data;
  const cabe = (await d.dados.dentroDoLimite(`codigo:ip:${d.ip}`, 20, JANELA)) && (await porEmail(d, 'codigo', email, 5));
  if (!cabe) return { passo: 'email', email, erro: MUITAS };
  d.depois(async () => { if (await d.dados.emailAtivo(email)) await d.enviarCodigo(email); });
  return { passo: 'codigo', email, erro: '' };
}

/** `null` quando entrou. */
export async function entrarComCodigo(brutoEmail: unknown, brutoCodigo: unknown, d: DepsDoLogin): Promise<EstadoDoLogin | null> {
  const e = Email.safeParse(brutoEmail);
  if (!e.success) return { passo: 'email', email: '', erro: 'Confira o e-mail.' };
  const volta = (erro: string): EstadoDoLogin => ({ passo: 'codigo', email: e.data, erro });
  const c = Codigo.safeParse(brutoCodigo);
  if (!c.success) return volta('O código tem só números. Confira no e-mail.');
  const cabe = (await d.dados.dentroDoLimite(`conferir:ip:${d.ip}`, 30, JANELA)) && (await porEmail(d, 'conferir', e.data, 10));
  if (!cabe) return volta(MUITAS);
  const usuarioId = await d.conferirCodigo(e.data, c.data);
  const errado = 'Código errado ou vencido. Peça outro se precisar.';
  if (!usuarioId) return volta(errado);
  if (await d.dados.entrarPessoa(usuarioId)) return null;
  await d.desfazer();
  return volta(errado);
}

/**
 * A sessão nasceu do código por e-mail. O mesmo projeto do Supabase pode aceitar
 * senha ou outro login: quem criasse uma conta com o e-mail de outra pessoa
 * entraria no lugar dela. O código prova que a caixa de e-mail é de quem entra.
 */
export const entrouPorCodigo = (amr: unknown): boolean => Array.isArray(amr) && (() => {
  const m = amr.map((x) => (typeof x === 'string' ? x : (x as { method?: string } | null)?.method ?? ''));
  // Segundo fator depois do código também vale.
  return m.includes('otp') && m.every((x) => ['otp', 'totp', 'token_refresh'].includes(x));
})();
