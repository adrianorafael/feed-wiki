import { lerArtigo } from '@/lib/dados/artigos';
import { enderecoDe } from '@/lib/dominio/etiquetas';
import { numeroCanonico } from '@/lib/dominio/numero';
import { lerSessao } from '@/lib/servidor/sessao';

/** O artigo como ele é guardado, com o título na frente. */
export async function GET(_: Request, { params }: { params: Promise<{ numero: string }> }) {
  const numero = numeroCanonico((await params).numero);
  const a = numero ? await lerArtigo((await lerSessao()).ator, numero) : null;
  if (!a) return new Response('Não encontrado.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return new Response(`# ${a.titulo.replace(/([\\`*_[\]<>#])/g, '\\$1')}\n\n${a.corpo.trimEnd()}\n`, { headers: { 'content-type': 'text/markdown; charset=utf-8', 'content-disposition': `attachment; filename="${a.numero}-${enderecoDe(a.titulo)}.md"`, 'cache-control': 'private, no-store' } });
}
