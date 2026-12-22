import { comoAtor } from '@/lib/dados/conexao';
import { codigoDoErro, registro } from '@/lib/registro';

export const dynamic = 'force-dynamic';
/** Para o monitor: diz se o banco responde, e mais nada. */
export async function GET() {
  try { await comoAtor({ tipo: 'sistema' }, 'leitura', (tx) => tx`select 1`); return Response.json({ situacao: 'ok' }, { headers: { 'cache-control': 'no-store' } }); }
  catch (e) { registro.erro('saude.banco', { codigo: codigoDoErro(e) }); return Response.json({ situacao: 'sem banco' }, { status: 503, headers: { 'cache-control': 'no-store' } }); }
}
