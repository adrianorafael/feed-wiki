/** API de leitura e vínculo. A rota só entrega a requisição: autenticação, limite e forma estão aqui. */
import 'server-only';
import { z } from 'zod';
import { autenticarIntegracao } from '@/lib/dados/administracao';
import { artigosDoRegistro, lerArtigo, listarArtigos, vincular, type Alcance, type Cartao } from '@/lib/dados/artigos';
import type { Ator } from '@/lib/dados/conexao';
import { paraAPessoa } from '@/lib/dados/erros';
import { etiqueta } from '@/lib/dominio/etiquetas';
import { numeroCanonico, registroCanonico } from '@/lib/dominio/numero';
import { env } from '@/lib/env';
import { codigoDoErro, registro } from '@/lib/registro';
import { chaveDoIp, ipDoCliente } from '@/lib/seguranca/ip';
import { bearer, resumo } from '@/lib/seguranca/segredo';
import { lerCorpo } from './corpo';
import { dentroDoLimite } from './limite';

const json = (corpo: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(corpo, { status, headers: { 'cache-control': 'no-store', ...extra } });
const erro = (status: number, mensagem: string, extra?: Record<string, string>) => json({ erro: mensagem }, status, extra);
const ficha = (a: Cartao) => ({ numero: a.numero, titulo: a.titulo, resumo: a.resumo, etiquetas: a.etiquetas, alcance: a.alcance, espaco: { endereco: a.espacoEndereco, nome: a.espaco }, publicado_em: a.em.toISOString(), rever_ate: a.reverAte, url: `${env.urlBase}/artigos/${a.numero}` });

async function atender(req: Request, f: (ator: Ator) => Promise<Response>): Promise<Response> {
  try {
    const ip = ipDoCliente(req.headers);
    const token = bearer(req.headers);
    const forma = token !== null && /^fwk_[A-Za-z0-9_-]{43}$/.test(token);
    // Só a tentativa que falha gasta o limite por endereço: a integração boa tem o dela.
    const id = forma ? await autenticarIntegracao(resumo(token)) : null;
    if (!id) return ip && !(await dentroDoLimite(`api:${chaveDoIp(ip)}`, 60, 60)) ? erro(429, 'Tentativas demais. Espere um minuto.', { 'retry-after': '60' }) : erro(401, 'Token ausente ou inválido.', { 'www-authenticate': 'Bearer' });
    if (!(await dentroDoLimite(`integracao:${id}`, 600, 60))) return erro(429, 'Limite de 600 chamadas por minuto.', { 'retry-after': '60' });
    return await f({ tipo: 'integracao', id });
  } catch (e) {
    if (paraAPessoa(e)) return erro(e.name === 'AcessoNegado' ? 403 : e.name === 'NaoEncontrado' ? 404 : 422, e.name === 'NaoEncontrado' ? 'Não encontrado.' : e.message);
    registro.erro('api.falhou', { codigo: codigoDoErro(e) });
    return erro(500, 'Falha interna.');
  }
}

const Consulta = z.object({ termo: z.string().max(200).optional(), espaco: z.string().max(60).optional(), etiqueta: z.string().max(60).transform(etiqueta).optional(), alcance: z.string().transform((v) => v.split(',')).pipe(z.array(z.enum(['equipe', 'contas', 'publico']))).optional(), pagina: z.coerce.number().int().min(1).max(500).default(1) });
export const listar = (req: Request) => atender(req, async (ator) => {
  const c = Consulta.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!c.success) return erro(400, `Parâmetro inválido: ${String(c.error.issues[0]!.path[0])}.`);
  const { alcance, pagina, ...resto } = c.data;
  const r = await listarArtigos(ator, { ...Object.fromEntries(Object.entries(resto).filter(([, v]) => v)), pagina, ...(alcance ? { alcances: alcance as Alcance[] } : {}) });
  return json({ itens: r.itens.map((a) => ({ ...ficha(a), ...(a.trecho ? { trecho: a.trecho } : {}) })), pagina, tem_mais: r.temMais });
});
export const ler = (req: Request, bruto: string) => atender(req, async (ator) => {
  const n = numeroCanonico(bruto);
  const a = n ? await lerArtigo(ator, n) : null;
  return a ? json({ ...ficha(a), revisao: a.revisao, selo: a.selo, markdown: a.corpo }) : erro(404, 'Não encontrado.');
});
const Vinculo = z.object({ registro: z.string().max(20), usado_na_resolucao: z.boolean().default(false) });
export const ligar = (req: Request, bruto: string) => atender(req, async (ator) => {
  const n = numeroCanonico(bruto);
  const corpo = await lerCorpo(req, 10_000);
  if (!Buffer.isBuffer(corpo)) return erro(corpo === 'grande' ? 413 : 400, 'Não deu para ler o corpo.');
  let v: unknown;
  try { v = JSON.parse(corpo.toString('utf8')); } catch { return erro(400, 'Mande JSON.'); }
  const d = Vinculo.safeParse(v);
  const r = d.success ? registroCanonico(d.data.registro) : null;
  if (!d.success || !r) return erro(422, 'Mande registro, como INC0001234, e usado_na_resolucao, verdadeiro ou falso.');
  if (!n) return erro(404, 'Não encontrado.');
  await vincular(ator, n, r, d.data.usado_na_resolucao);
  return json({ numero: n, registro: r, usado_na_resolucao: d.data.usado_na_resolucao });
});
export const doRegistro = (req: Request, bruto: string) => atender(req, async (ator) => {
  const r = registroCanonico(bruto);
  return r ? json({ registro: r, itens: (await artigosDoRegistro(ator, r)).map((a) => ({ ...ficha(a), usado_na_resolucao: a.usado })) }) : erro(404, 'Não encontrado.');
});
