import 'server-only';
import { headers } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import { cache } from 'react';
import { lerArtigo, type Artigo } from '@/lib/dados/artigos';
import { numeroCanonico } from '@/lib/dominio/numero';
import { exigirSessao, lerSessao } from './sessao';

export type Parametros = Record<string, string | string[] | undefined>;
/** O primeiro valor, aparado e com tamanho limitado. */
export const um = (v: string | string[] | undefined, maximo = 200): string => (Array.isArray(v) ? v[0] ?? '' : v ?? '').trim().slice(0, maximo);
export const paginaDe = (v: string | string[] | undefined): number => { const n = Number(um(v)); return Number.isInteger(n) && n >= 1 && n <= 500 ? n : 1; };

/**
 * O artigo do endereço. `kb-1` vai para `KB-0000001`. Quem não pode ler recebe
 * a mesma resposta de artigo que não existe; sem conta, é convidado a entrar.
 */
export const artigoDaPagina = cache(async (bruto: string, atual = false): Promise<{ a: Artigo; s: Awaited<ReturnType<typeof lerSessao>> }> => {
  let numero: string | null = null;
  try { numero = numeroCanonico(decodeURIComponent(bruto)); } catch { /* % solto no endereço: não existe */ }
  if (!numero) notFound();
  if (numero !== bruto) {
    const c = (await headers()).get('x-wiki-caminho') ?? `/artigos/${bruto}`;
    permanentRedirect(c.replace(/^\/artigos\/[^/?]+/, `/artigos/${numero}`));
  }
  const s = await lerSessao();
  const a = await lerArtigo(s.ator, numero, atual);
  if (!a) { await exigirSessao(); notFound(); }
  return { a, s };
});
