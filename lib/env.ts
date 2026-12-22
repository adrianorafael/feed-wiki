/**
 * Único lugar que lê process.env. Na demonstração nada é obrigatório; na
 * instalação, falta de variável derruba a subida com o nome dela, sem valor.
 */
import { z } from 'zod';

const vazioVira = (v: unknown) => (v === '' ? undefined : v);
const texto = (min = 1) => z.preprocess(vazioVira, z.string().min(min));
const endereco = z.preprocess(vazioVira, z.url({ protocol: /^https?$/ }));
const Instalacao = z.object({
  FEEDWIKI_URL: endereco,
  FEEDWIKI_BANCO_URL: texto(),
  NEXT_PUBLIC_SUPABASE_URL: endereco,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: texto(),
});
export type AmbienteDaInstalacao = z.infer<typeof Instalacao>;

const bruto = process.env;
const semBarra = (v: string) => v.replace(/\/+$/, '');
const modo = bruto.FEEDWIKI_MODO === 'instalacao' ? ('instalacao' as const) : ('demonstracao' as const);
// Na demonstração qualquer um escolhe ser administrador: nunca no endereço de produção.
if (modo === 'demonstracao' && bruto.VERCEL_ENV === 'production') {
  throw new Error('A demonstração não sobe em produção. Defina FEEDWIKI_MODO=instalacao e as variáveis do .env.example no painel da Vercel.');
}
const feedsm = endereco.optional().safeParse(bruto.FEEDWIKI_FEEDSM_URL);
if (!feedsm.success) throw new Error('Configuração inválida: FEEDWIKI_FEEDSM_URL precisa ser um endereço http ou https.');

export const env = {
  modo,
  dev: bruto.NODE_ENV === 'development',
  /** Endereço público, sem barra no fim. */
  urlBase: semBarra(bruto.FEEDWIKI_URL || 'http://localhost:3000'),
  /** Endereço do FeedSM, para ligar INC0001234 ao registro. Nulo: o número fica como texto. */
  feedsm: feedsm.data ? semBarra(feedsm.data) : null,
  /** Cabeçalho com o IP do cliente, escrito pela hospedagem. */
  cabecalhoDoIp: bruto.FEEDWIKI_CABECALHO_IP || (bruto.VERCEL ? 'x-vercel-forwarded-for' : null),
  /** Origem do Supabase para a CSP; nula na demonstração. */
  supabase: modo === 'instalacao' ? bruto.NEXT_PUBLIC_SUPABASE_URL || null : null,
};

let lida: AmbienteDaInstalacao | null = null;
/** Variáveis da instalação, conferidas uma vez. Nunca chame na demonstração. */
export function instalacao(): AmbienteDaInstalacao {
  if (lida) return lida;
  const r = Instalacao.safeParse(bruto);
  if (!r.success) throw new Error(`Configuração incompleta: ${r.error.issues.map((i) => i.path.join('.')).join(', ')}. Veja o .env.example.`);
  return (lida = r.data);
}
