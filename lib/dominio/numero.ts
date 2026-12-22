/** Número do artigo (`KB-0000001`) e dos registros do FeedSM. */

export const PADRAO_DO_ARTIGO = /^KB-\d{7}$/;
const ESCRITO = /^kb-?(\d{1,7})$/i;

/** Forma canônica de `kb-1`, `KB0000001` ou `KB-1`. Nulo se não é número de artigo. */
export function numeroCanonico(texto: string): string | null {
  const n = Number(ESCRITO.exec(texto.trim())?.[1]);
  return n >= 1 ? `KB-${String(n).padStart(7, '0')}` : null;
}

/** Prefixos de `lib/dominio/atendimento/numero.ts` do FeedSM. */
const REGISTRO = /^(INC|REQ|RITM|SCTASK|PRB|PTASK|CHG|CTASK)\d{7}$/;
export function registroCanonico(texto: string): string | null {
  const t = texto.trim().toUpperCase();
  return REGISTRO.test(t) ? t : null;
}

/** Números soltos num texto, na ordem: `KB-0000001` e registros do FeedSM. */
export const NUMEROS_NO_TEXTO = /\b(KB-\d{7}|(?:INC|REQ|RITM|SCTASK|PRB|PTASK|CHG|CTASK)\d{7})\b/g;

/** O artigo a que um link interno aponta, ou nulo. */
export const artigoDoLink = (url: string): string | null => {
  const m = /^\/artigos\/(kb-?\d{1,7})(?:[?#].*)?$/i.exec(url);
  return m ? numeroCanonico(m[1]!) : null;
};
