/** Leitura e gravação de artigos. Quem pode ler é decidido pela RLS, não aqui. */
import 'server-only';
import { comoAtor, type Ator, type Tx } from './conexao';

export type Estado = 'rascunho' | 'publicado' | 'arquivado';
export type Alcance = 'equipe' | 'contas' | 'publico';
export type Cartao = { numero: string; titulo: string; resumo: string; etiquetas: string[]; estado: Estado; alcance: Alcance; espaco: string; espacoEndereco: string; em: Date; reverAte: string | null; pendente: boolean };
export type Artigo = Cartao & {
  espacoId: string; revisaoAtual: number; revisaoPublicada: number | null; corpo: string; revisao: number; autor: string | null; selo: string; publicadoEm: Date | null;
  edita: boolean; audita: boolean; permitePublico: boolean; vencido: boolean;
};
export type Revisao = { numero: number; titulo: string; resumo: string; corpo: string; etiquetas: string[]; comentario: string; restauradaDe: number | null; autor: string; em: Date; selo: string; seloAnterior: string };
export type Pagina<T> = { itens: T[]; temMais: boolean };
export type Filtro = { termo?: string; espaco?: string; etiqueta?: string; estado?: Estado; alcances?: Alcance[]; pagina?: number; porPagina?: number };

/** Lista ou busca. Com termo, por relevância; sem, os mais recentes. */
export function listarArtigos(ator: Ator, f: Filtro = {}): Promise<Pagina<Cartao & { trecho: string }>> {
  const por = f.porPagina ?? 20;
  const pular = ((f.pagina ?? 1) - 1) * por;
  const termo = f.termo?.trim() ?? '';
  return comoAtor(ator, 'leitura', async (tx) => {
    const itens = await tx<Cartao & { trecho: string }>`
      with q as (select wiki.consulta(${termo}::text) as q)
      select a.numero, a.titulo, a.resumo, a.etiquetas, a.estado, a.alcance, e.nome as espaco, e.endereco as "espacoEndereco", coalesce(a.publicado_em, a.alterado_em) as em, a.rever_ate::text as "reverAte",
        a.revisao_publicada is not null and a.revisao_atual > a.revisao_publicada as pendente,
        case when ${termo}::text <> '' and a.resumo = '' then ts_headline('pg_catalog.portuguese', left(regexp_replace(r.corpo, '[#*_>|\`\\[\\]]+|\\(/[^)]*\\)', ' ', 'g'), 20000), q.q, 'StartSel="", StopSel="", MaxWords=30, MinWords=12') else '' end as trecho
      from wiki.artigos a cross join q join wiki.espacos e on e.id = a.espaco_id left join wiki.revisoes r on r.artigo_id = a.id and r.numero = a.revisao_publicada
      where a.estado = ${f.estado ?? 'publicado'}::text
        and (${termo}::text = '' or a.busca @@ q.q)
        and (${f.espaco ?? null}::text is null or e.endereco = ${f.espaco ?? null}::text)
        and (${f.etiqueta ?? null}::text is null or exists (select 1 from unnest(a.etiquetas) as t(nome) where wiki.sem_acento(t.nome) = wiki.sem_acento(${f.etiqueta ?? null}::text)))
        and (${f.alcances ? JSON.stringify(f.alcances) : null}::text is null or ${f.alcances ? JSON.stringify(f.alcances) : null}::text::jsonb ? a.alcance)
      order by case when ${termo}::text = '' then 0 else ts_rank_cd(a.busca, q.q) end desc, coalesce(a.publicado_em, a.alterado_em) desc, a.id desc
      limit ${por + 1}::int offset ${pular}::int`;
    return { itens: itens.slice(0, por), temMais: itens.length > por };
  });
}

/** O artigo com uma revisão: a publicada, ou a atual quando `rascunho`. Nulo se não existe ou não pode ler. */
export async function lerArtigo(ator: Ator, numero: string, rascunho = false): Promise<Artigo | null> {
  return comoAtor(ator, 'leitura', async (tx) => {
    // `wiki.edita` só existe para quem tem conta.
    const [p] = ator.tipo === 'pessoa'
      ? await tx<{ edita: boolean; audita: boolean }>`select wiki.edita(espaco_id) as edita, wiki.audita() as audita from wiki.artigos where numero = ${numero}`
      : [{ edita: false, audita: false }];
    if (!p) return null;
    const [a] = await tx<Omit<Artigo, 'edita' | 'audita'>>`
      select a.numero, r.titulo, r.resumo, r.etiquetas, a.estado, a.alcance, e.id as "espacoId", e.nome as espaco, e.endereco as "espacoEndereco", e.permite_publico as "permitePublico", r.criada_em as em, a.publicado_em as "publicadoEm",
        a.rever_ate::text as "reverAte", coalesce(a.rever_ate < current_date, false) as vencido, a.revisao_atual as "revisaoAtual", a.revisao_publicada as "revisaoPublicada",
        a.revisao_publicada is not null and a.revisao_atual > a.revisao_publicada as pendente, r.corpo, r.numero as revisao, r.selo, null::text as autor
      from wiki.artigos a join wiki.espacos e on e.id = a.espaco_id
        join wiki.revisoes r on r.artigo_id = a.id and r.numero = case when ${rascunho && (p.edita || p.audita)}::boolean then a.revisao_atual else coalesce(a.revisao_publicada, a.revisao_atual) end
      where a.numero = ${numero}`;
    if (!a) return null;
    // Nome de quem escreveu aparece só para quem tem conta.
    const [q] = ator.tipo === 'pessoa' ? await tx<{ nome: string }>`select p.nome from wiki.revisoes r join wiki.artigos a on a.id = r.artigo_id join wiki.pessoas p on p.id = r.autor_id where a.numero = ${numero} and r.numero = ${a.revisao}::int` : [];
    return { ...a, ...p, autor: q?.nome ?? null };
  });
}

/** Títulos dos artigos citados que quem pede pode ler. O que falta não existe, para essa pessoa. */
export async function titulosDosArtigos(ator: Ator, numeros: string[]): Promise<Map<string, string>> {
  if (!numeros.length) return new Map();
  return comoAtor(ator, 'leitura', async (tx) => new Map((await tx<{ numero: string; titulo: string }>`select numero, titulo from wiki.artigos where numero in (select jsonb_array_elements_text(${JSON.stringify(numeros)}::text::jsonb))`).map((l) => [l.numero, l.titulo])));
}
export const citamEste = (ator: Ator, numero: string) => comoAtor(ator, 'leitura', (tx) => tx<{ numero: string; titulo: string }>`
  select o.numero, o.titulo from wiki.referencias r join wiki.artigos d on d.id = r.destino_id join wiki.artigos o on o.id = r.origem_id where d.numero = ${numero} and o.estado = 'publicado' order by o.titulo limit 50`);

export const listarRevisoes = (ator: Ator, numero: string) => comoAtor(ator, 'leitura', (tx) => tx<Omit<Revisao, 'corpo' | 'resumo' | 'etiquetas'> & { publicadaEm: Date | null }>`
  select r.numero, r.titulo, r.comentario, r.restaurada_de as "restauradaDe", p.nome as autor, r.criada_em as em, r.selo, r.selo_anterior as "seloAnterior",
    (select max(t.em) from wiki.trilha t where t.artigo_id = a.id and t.acao = 'artigo.publicado' and (t.detalhes ->> 'revisao')::int = r.numero) as "publicadaEm"
  from wiki.revisoes r join wiki.artigos a on a.id = r.artigo_id join wiki.pessoas p on p.id = r.autor_id where a.numero = ${numero} order by r.numero desc limit 500`);
export const lerRevisao = (ator: Ator, numero: string, revisao: number) => comoAtor(ator, 'leitura', async (tx) => (await tx<Revisao>`
  select r.numero, r.titulo, r.resumo, r.corpo, r.etiquetas, r.comentario, r.restaurada_de as "restauradaDe", p.nome as autor, r.criada_em as em, r.selo, r.selo_anterior as "seloAnterior"
  from wiki.revisoes r join wiki.artigos a on a.id = r.artigo_id join wiki.pessoas p on p.id = r.autor_id where a.numero = ${numero} and r.numero = ${revisao}::int`)[0] ?? null);

export const etiquetasEmUso = (ator: Ator, espaco: string | null = null) => comoAtor(ator, 'leitura', (tx) => tx<{ etiqueta: string; total: number }>`
  select t as etiqueta, count(*)::int as total from wiki.artigos a join wiki.espacos e on e.id = a.espaco_id cross join unnest(a.etiquetas) t
  where a.estado = 'publicado' and (${espaco}::text is null or e.endereco = ${espaco}::text) group by t order by count(*) desc, t limit 40`);

/** O que pede atenção de quem edita: rascunho, revisão por publicar e prazo vencido ou perto. */
export const meuTrabalho = (ator: Ator) => comoAtor(ator, 'leitura', (tx) => tx<Cartao & { motivo: 'rascunho' | 'pendente' | 'rever' }>`
  select x.* from (
    select a.numero, coalesce(r.titulo, a.titulo) as titulo, a.resumo, a.etiquetas, a.estado, a.alcance, e.nome as espaco, e.endereco as "espacoEndereco", a.alterado_em as em, a.rever_ate::text as "reverAte", a.estado = 'publicado' and a.revisao_atual > a.revisao_publicada as pendente,
      case when a.estado = 'rascunho' then 'rascunho' when a.rever_ate < current_date then 'rever' when a.revisao_atual > a.revisao_publicada then 'pendente' when a.rever_ate <= current_date + 14 then 'rever' end as motivo
    from wiki.artigos a join wiki.espacos e on e.id = a.espaco_id left join wiki.revisoes r on r.artigo_id = a.id and r.numero = a.revisao_atual
    where a.estado <> 'arquivado' and wiki.edita(a.espaco_id)) x
  where x.motivo is not null order by x.em desc limit 200`);

// Escrita: cada função do banco confere a permissão e anota a trilha. --------

const um = async <T>(p: Promise<{ v: T }[]>) => (await p)[0]!.v;
const escrever = <T>(ator: Ator, f: (tx: Tx) => Promise<{ v: T }[]>) => comoAtor(ator, 'escrita', (tx) => um(f(tx)));

export type Conteudo = { titulo: string; resumo: string; corpo: string; etiquetas: string[]; comentario: string };
export const criarArtigo = (ator: Ator, espacoId: string, titulo: string, corpo: string) => escrever<string>(ator, (tx) => tx`select wiki.criar_artigo(${espacoId}::uuid, ${titulo}, ${corpo}) as v`);
export const gravarRevisao = (ator: Ator, numero: string, base: number, c: Conteudo) => escrever<number>(ator, (tx) => tx`select wiki.gravar_revisao(${numero}, ${base}::int, ${c.titulo}, ${c.resumo}, ${c.corpo}, ${JSON.stringify(c.etiquetas)}::text::jsonb, ${c.comentario}) as v`);
export const publicar = (ator: Ator, numero: string, base: number, alcance: Alcance, reverAte: string | null) => escrever(ator, (tx) => tx`select wiki.publicar(${numero}, ${base}::int, ${alcance}, ${reverAte}::text::date) as v`);
export const restaurar = (ator: Ator, numero: string, base: number, revisao: number) => escrever<number>(ator, (tx) => tx`select wiki.restaurar(${numero}, ${base}::int, ${revisao}::int) as v`);
export const arquivar = (ator: Ator, numero: string, sim: boolean) => escrever(ator, (tx) => tx`select wiki.arquivar(${numero}, ${sim}::boolean) as v`);
export const mover = (ator: Ator, numero: string, espacoId: string) => escrever(ator, (tx) => tx`select wiki.mover(${numero}, ${espacoId}::uuid) as v`);

// Imagens ---------------------------------------------------------------------

export const anexar = (ator: Ator, numero: string, nome: string, tipo: string, bytes: Uint8Array) => escrever<string>(ator, (tx) => tx`select wiki.anexar(${numero}, ${nome}, ${tipo}, ${Buffer.from(bytes).toString('base64')}) as v`);
export const lerAnexo = (ator: Ator, id: string) => comoAtor(ator, 'leitura', async (tx) => (await tx<{ tipo: string; conteudo: Uint8Array }>`select tipo, conteudo from wiki.anexos where id = ${id}::uuid`)[0] ?? null);

// Avaliação e vínculo -----------------------------------------------------------

export const avaliar = (ator: Ator, numero: string, ajudou: boolean, comentario: string) => escrever(ator, (tx) => tx`select wiki.gravar_avaliacao(${numero}, ${ajudou}::boolean, ${comentario}) as v`);
export type Avaliacoes = { minha: boolean | null; sim: number; nao: number; comentarios: { quem: string; comentario: string; em: Date; revisao: number }[] };
export const lerAvaliacoes = (ator: Ator, numero: string): Promise<Avaliacoes> => comoAtor(ator, 'leitura', async (tx) => {
  const [t] = await tx<{ minha: boolean | null; sim: number; nao: number }>`select (select ajudou from wiki.avaliacoes v join wiki.artigos a on a.id = v.artigo_id where a.numero = ${numero} and v.pessoa_id = wiki.eu()) as minha,
    count(*) filter (where v.ajudou)::int as sim, count(*) filter (where not v.ajudou)::int as nao from wiki.avaliacoes v join wiki.artigos a on a.id = v.artigo_id where a.numero = ${numero}`;
  const comentarios = await tx<Avaliacoes['comentarios'][number]>`select p.nome as quem, v.comentario, v.em, v.revisao from wiki.avaliacoes v join wiki.artigos a on a.id = v.artigo_id join wiki.pessoas p on p.id = v.pessoa_id where a.numero = ${numero} and v.comentario <> '' order by v.em desc limit 50`;
  return { ...t!, comentarios };
});
export type Vinculo = { registro: string; usado: boolean; em: Date };
export const listarVinculos = (ator: Ator, numero: string) => comoAtor(ator, 'leitura', (tx) => tx<Vinculo>`select v.registro, v.usado_na_resolucao as usado, v.criado_em as em from wiki.vinculos v join wiki.artigos a on a.id = v.artigo_id where a.numero = ${numero} order by v.criado_em desc limit 200`);
export const vincular = (ator: Ator, numero: string, registro: string, usado: boolean) => escrever(ator, (tx) => tx`select wiki.vincular(${numero}, ${registro}, ${usado}::boolean) as v`);
export const desvincular = (ator: Ator, numero: string, registro: string) => escrever(ator, (tx) => tx`select wiki.desvincular(${numero}, ${registro}) as v`);
export const artigosDoRegistro = (ator: Ator, registro: string) => comoAtor(ator, 'leitura', (tx) => tx<Cartao & { usado: boolean }>`
  select a.numero, a.titulo, a.resumo, a.etiquetas, a.estado, a.alcance, e.nome as espaco, e.endereco as "espacoEndereco", a.publicado_em as em, a.rever_ate::text as "reverAte", false as pendente, v.usado_na_resolucao as usado
  from wiki.vinculos v join wiki.artigos a on a.id = v.artigo_id join wiki.espacos e on e.id = a.espaco_id where v.registro = ${registro} order by v.criado_em desc limit 50`);
