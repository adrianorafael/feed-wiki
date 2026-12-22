import { anexar } from '@/lib/dados/artigos';
import { paraAPessoa } from '@/lib/dados/erros';
import { IMAGEM_MAXIMA, tipoDaImagem } from '@/lib/dominio/imagem';
import { numeroCanonico } from '@/lib/dominio/numero';
import { codigoDoErro, registro } from '@/lib/registro';
import { lerCorpo } from '@/lib/servidor/corpo';
import { dentroDoLimite } from '@/lib/servidor/limite';
import { lerSessao } from '@/lib/servidor/sessao';

const erro = (status: number, mensagem: string) => Response.json({ erro: mensagem }, { status, headers: { 'cache-control': 'no-store' } });
/** Recebe a imagem crua. Só pedido deste site: o cabeçalho próprio não sai de outro sem CORS, que não damos. */
export async function POST(req: Request) {
  const nome = req.headers.get('x-wiki-imagem');
  const site = req.headers.get('sec-fetch-site');
  if (nome === null || (site !== null && site !== 'same-origin')) return erro(403, 'Pedido recusado.');
  try {
    const { ator, eu } = await lerSessao();
    if (!eu) return erro(401, 'Sua sessão acabou. Entre de novo.');
    const numero = numeroCanonico(new URL(req.url).searchParams.get('artigo') ?? '');
    if (!numero) return erro(400, 'Artigo inválido.');
    if (!(await dentroDoLimite(`imagem:${eu.id}`, 60, 600))) return erro(429, 'Muitas imagens seguidas. Espere alguns minutos.');
    const corpo = await lerCorpo(req, IMAGEM_MAXIMA);
    if (corpo === 'grande') return erro(413, 'A imagem passa de 3 MB. Diminua e tente de novo.');
    if (corpo === 'ilegivel') return erro(400, 'O envio foi interrompido. Tente de novo.');
    const tipo = tipoDaImagem(corpo);
    if (!tipo) return erro(415, 'Use PNG, JPEG, GIF ou WebP.');
    let limpo = 'imagem';
    try { limpo = decodeURIComponent(nome).replace(/[\p{C}/\\]/gu, '').trim().slice(0, 200) || 'imagem'; } catch { /* nome ilegível: fica o padrão */ }
    return Response.json({ url: `/anexos/${await anexar(ator, numero, limpo, tipo, corpo)}` }, { status: 201 });
  } catch (e) {
    if (paraAPessoa(e)) return erro(e.name === 'AcessoNegado' ? 403 : e.name === 'NaoEncontrado' ? 404 : 422, e.message);
    registro.erro('imagem.falhou', { codigo: codigoDoErro(e) });
    return erro(500, 'Não conseguimos guardar a imagem. Tente de novo.');
  }
}
