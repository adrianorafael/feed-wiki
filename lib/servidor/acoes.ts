'use server';
/** Server Actions. Cada uma é um endpoint público: confere sessão e entrada sozinha, e a permissão é do banco. */
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { z } from 'zod';
import * as adm from '@/lib/dados/administracao';
import * as art from '@/lib/dados/artigos';
import type { Ator } from '@/lib/dados/conexao';
import { Conflito, paraAPessoa, Recusado } from '@/lib/dados/erros';
import { COOKIE_DA_DEMONSTRACAO, PESSOAS_DA_DEMONSTRACAO, VISITANTE } from '@/lib/demonstracao/pessoas';
import * as E from '@/lib/dominio/entradas';
import { numeroCanonico } from '@/lib/dominio/numero';
import { MODELOS } from '@/lib/dominio/modelos';
import { env } from '@/lib/env';
import { codigoDoErro, registro } from '@/lib/registro';
import { resumo, tokenNovo } from '@/lib/seguranca/segredo';
import { conferirAoGravar } from './leitura';
import { dentroDoLimite } from './limite';
import { clienteDaPessoa, lerSessao } from './sessao';

export type Resposta<T = object> = ({ ok: true } & T) | { ok: false; erro: string; campo?: string; conflito?: boolean };
const MUITAS_GRAVACOES = 'Muitas gravações seguidas. Espere uns minutos e tente de novo.';
const falha = (erro: string): { ok: false; erro: string } => ({ ok: false, erro });

async function agir<S extends z.ZodType, T extends object>(nome: string, forma: S, entrada: unknown, f: (dados: z.output<S>, ator: Ator, pessoaId: string) => Promise<T | void>): Promise<Resposta<T>> {
  try {
    const { ator, eu } = await lerSessao();
    if (!eu) return falha('Sua sessão acabou. Copie o que escreveu, entre de novo e continue.');
    const d = forma.safeParse(entrada);
    if (!d.success) { const i = d.error.issues[0]!; return { ok: false, erro: /^(Invalid|Too|Expected|Unrecognized)/.test(i.message) ? 'Confira os campos.' : i.message, ...(i.path[0] !== undefined ? { campo: String(i.path[0]) } : {}) }; }
    const r = await f(d.data, ator, eu.id);
    revalidatePath('/', 'layout');
    return { ok: true, ...(r ?? {}) } as Resposta<T>;
  } catch (e) {
    if (e instanceof Conflito) return { ok: false, erro: e.message, conflito: true };
    if (paraAPessoa(e)) return falha(e.message);
    registro.erro('acao.falhou', { acao: nome, codigo: codigoDoErro(e) });
    return falha('Não conseguimos concluir. Tente de novo.');
  }
}

export async function criar(v: z.input<typeof E.Criar>) {
  return agir('criar', E.Criar, v, async (d, ator, eu) => {
    if (!(await dentroDoLimite(`criar:${eu}`, 60, 3600))) throw new Recusado('Muitos artigos novos seguidos. Espere um pouco.');
    return { numero: await art.criarArtigo(ator, d.espacoId, d.titulo, MODELOS[d.modelo].corpo) };
  });
}
export async function gravar(v: z.input<typeof E.Gravar>) { return agir('gravar', E.Gravar, v, async (d, ator, eu) => {
  // Ler custa caro: só para quem pode gravar aqui e agora. Aos outros, o banco responde logo abaixo.
  const a = await art.lerArtigo(ator, d.numero, true);
  const pode = a?.edita && a.estado !== 'arquivado' && a.revisaoAtual === d.base;
  if (pode && !(await dentroDoLimite(`gravar:${eu}`, 60, 600))) throw new Recusado(MUITAS_GRAVACOES);
  const leitura = pode ? await conferirAoGravar(eu, d.corpo) : 'cabe';
  if (leitura === 'ocupado') throw new Recusado('O servidor está ocupado com outras gravações. Seu texto continua aqui: tente de novo em instantes.');
  if (leitura === 'caro') throw new Recusado('Este texto demora demais para ser lido. Divida o artigo em dois. Se ele é curto, procure colchetes ou asteriscos sem par, repetidos muitas vezes.');
  return { revisao: await art.gravarRevisao(ator, d.numero, d.base, d) };
}); }
export async function publicar(v: z.input<typeof E.Publicar>) { return agir('publicar', E.Publicar, v, async (d, ator) => { await art.publicar(ator, d.numero, d.base, d.alcance, d.reverAte); }); }
export async function restaurar(v: z.input<typeof E.Restaurar>) { return agir('restaurar', E.Restaurar, v, async (d, ator, eu) => {
  if (!(await dentroDoLimite(`gravar:${eu}`, 60, 600))) throw new Recusado(MUITAS_GRAVACOES);
  return { revisao: await art.restaurar(ator, d.numero, d.base, d.revisao) };
}); }
export async function arquivar(v: z.input<typeof E.Arquivar>) { return agir('arquivar', E.Arquivar, v, async (d, ator) => { await art.arquivar(ator, d.numero, d.arquivar); }); }
export async function mover(v: z.input<typeof E.Mover>) { return agir('mover', E.Mover, v, async (d, ator) => { await art.mover(ator, d.numero, d.espacoId); }); }
export async function avaliar(v: z.input<typeof E.Avaliar>) { return agir('avaliar', E.Avaliar, v, async (d, ator) => { await art.avaliar(ator, d.numero, d.ajudou, d.comentario); }); }
export async function vincular(v: z.input<typeof E.Vincular>) { return agir('vincular', E.Vincular, v, async (d, ator) => { await art.vincular(ator, d.numero, d.registro, d.usado); }); }
export async function desvincular(v: z.input<typeof E.Desvincular>) { return agir('desvincular', E.Desvincular, v, async (d, ator) => { await art.desvincular(ator, d.numero, d.registro); }); }

/** A revisão atual, para comparar quando alguém gravou antes. */
export async function lerAtual(numero: string): Promise<{ revisao: number; titulo: string; resumo: string; etiquetas: string[]; corpo: string; autor: string | null } | null> {
  const n = E.SoNumero.safeParse(numero);
  const { ator, eu } = await lerSessao();
  if (!n.success || !eu) return null;
  const a = await art.lerArtigo(ator, n.data, true).catch(() => null);
  return a && a.edita ? { revisao: a.revisaoAtual, titulo: a.titulo, resumo: a.resumo, etiquetas: a.etiquetas, corpo: a.corpo, autor: a.autor } : null;
}
/** Para citar outro artigo enquanto escreve. */
export async function acharArtigos(termo: string): Promise<{ numero: string; titulo: string }[]> {
  const { ator, eu } = await lerSessao();
  if (!eu || typeof termo !== 'string') return [];
  // `[[kb-2` ou `[[0000002` já é o artigo.
  const numero = numeroCanonico(/^\d+$/.test(termo.trim()) ? `kb-${termo.trim()}` : termo.trim());
  const exato = numero ? await art.lerArtigo(ator, numero).catch(() => null) : null;
  if (exato?.estado === 'publicado') return [{ numero: exato.numero, titulo: exato.titulo }];
  const { itens } = await art.listarArtigos(ator, { termo: termo.slice(0, 100), porPagina: 8 }).catch(() => ({ itens: [] }));
  return itens.map((i) => ({ numero: i.numero, titulo: i.titulo }));
}

export async function gravarPessoa(v: z.input<typeof E.Pessoa>) { return agir('gravarPessoa', E.Pessoa, v, (d, ator) => adm.gravarPessoa(ator, d)); }
export async function gravarEspaco(v: z.input<typeof E.Espaco>) { return agir('gravarEspaco', E.Espaco, v, (d, ator) => adm.gravarEspaco(ator, d)); }
export async function definirMembro(v: z.input<typeof E.Membro>) { return agir('definirMembro', E.Membro, v, (d, ator) => adm.definirMembro(ator, d.espacoId, d.pessoaId, d.papel)); }
/** O token volta uma vez só: guardamos o resumo. */
export async function criarIntegracao(v: z.input<typeof E.Integracao>) {
  return agir('criarIntegracao', E.Integracao, v, async (d, ator) => {
    const token = tokenNovo();
    await adm.criarIntegracao(ator, d.nome, d.alcance, d.vincula, resumo(token), token.slice(-4));
    return { token };
  });
}
export async function revogarIntegracao(v: z.input<typeof E.SoId>) { return agir('revogarIntegracao', E.SoId, v, (d, ator) => adm.revogarIntegracao(ator, d.id)); }

export async function sair(): Promise<void> {
  if (env.modo !== 'instalacao') return;
  try { await (await clienteDaPessoa()).auth.signOut({ scope: 'local' }); } catch (e) { registro.aviso('sessao.sair', { codigo: codigoDoErro(e) }); }
  redirect('/');
}
export async function trocarPessoa(chave: string): Promise<void> {
  if (env.modo !== 'demonstracao' || !(chave === VISITANTE || PESSOAS_DA_DEMONSTRACAO.some((p) => p.chave === chave))) return;
  (await cookies()).set(COOKIE_DA_DEMONSTRACAO, chave, { path: '/', sameSite: 'lax', httpOnly: true });
  revalidatePath('/', 'layout');
}
