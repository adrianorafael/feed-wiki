import { lerAnexo } from '@/lib/dados/artigos';
import { lerSessao } from '@/lib/servidor/sessao';

/** A imagem, para quem pode ler o artigo dela. Mesmo aberta sozinha, não executa nada. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ? await lerAnexo((await lerSessao()).ator, id) : null;
  if (!a) return new Response('Não encontrado.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  // O conteúdo não muda, mas a permissão sim: o cache é só do navegador e curto.
  return new Response(new Uint8Array(a.conteudo), { headers: { 'content-type': a.tipo, 'content-disposition': 'inline', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'private, max-age=300' } });
}
