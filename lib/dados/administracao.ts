/** Pessoas, espaços, integrações, trilha e entrada. */
import 'server-only';
import { comoAtor, type Ator } from './conexao';

const SISTEMA: Ator = { tipo: 'sistema' };
export type Papel = 'pessoa' | 'auditor' | 'administrador';
export type Eu = { id: string; nome: string; papel: Papel; edita: boolean };
export const entrarPessoa = (usuarioId: string) => comoAtor(SISTEMA, 'escrita', async (tx) => (await tx<Eu>`select id, nome, papel, edita from wiki.entrar_pessoa(${usuarioId}::uuid)`)[0] ?? null);
export const emailAtivo = (email: string) => comoAtor(SISTEMA, 'leitura', async (tx) => (await tx<{ v: boolean }>`select wiki.email_ativo(${email}) as v`)[0]!.v);
export const autenticarIntegracao = (hash: string) => comoAtor(SISTEMA, 'escrita', async (tx) => (await tx<{ v: string | null }>`select wiki.autenticar_integracao(${hash}) as v`)[0]!.v);
/** A chave chega aqui já em resumo: pode ter vindo de IP ou e-mail. */
export const contarNoLimite = (chave: string, maximo: number, janelaSeg: number) => comoAtor(SISTEMA, 'escrita', async (tx) => (await tx<{ v: boolean }>`select wiki.contar_no_limite(${chave}, ${maximo}::int, ${janelaSeg}::int) as v`)[0]!.v);

export type Espaco = { id: string; endereco: string; nome: string; descricao: string; permitePublico: boolean; arquivado: boolean; artigos: number; meuPapel: 'leitor' | 'editor' | null; edita: boolean };
export const listarEspacos = (ator: Ator): Promise<Espaco[]> => comoAtor(ator, 'leitura', async (tx) => {
  const base = await tx<Omit<Espaco, 'meuPapel' | 'edita'>>`select e.id, e.endereco, e.nome, e.descricao, e.permite_publico as "permitePublico", e.arquivado, (select count(*)::int from wiki.artigos a where a.espaco_id = e.id and a.estado = 'publicado') as artigos from wiki.espacos e order by e.arquivado, wiki.sem_acento(e.nome)`;
  const meus = ator.tipo === 'pessoa' ? new Map((await tx<{ id: string; papel: 'leitor' | 'editor' | null; edita: boolean }>`select e.id, m.papel, wiki.edita(e.id) as edita from wiki.espacos e left join wiki.membros m on m.espaco_id = e.id and m.pessoa_id = wiki.eu()`).map((m) => [m.id, m])) : new Map();
  return base.map((e) => ({ ...e, meuPapel: meus.get(e.id)?.papel ?? null, edita: meus.get(e.id)?.edita ?? false }));
});
export type Membro = { id: string; nome: string; papel: 'leitor' | 'editor'; ativa: boolean };
export const listarMembros = (ator: Ator, espacoId: string) => comoAtor(ator, 'leitura', (tx) => tx<Membro>`select p.id, p.nome, m.papel, p.ativa from wiki.membros m join wiki.pessoas p on p.id = m.pessoa_id where m.espaco_id = ${espacoId}::uuid order by m.papel, p.nome`);

export type Pessoa = { id: string; nome: string; email: string; papel: Papel; ativa: boolean; entrou: boolean };
export const listarPessoas = (ator: Ator) => comoAtor(ator, 'leitura', (tx) => tx<Pessoa>`select * from wiki.listar_pessoas()`);
export const gravarPessoa = (ator: Ator, p: Omit<Pessoa, 'id' | 'entrou'> & { id: string | null }) => comoAtor(ator, 'escrita', async (tx) => { await tx`select wiki.gravar_pessoa(${p.id}::uuid, ${p.nome}, ${p.email}, ${p.papel}, ${p.ativa}::boolean)`; });
export const gravarEspaco = (ator: Ator, e: { id: string | null; endereco: string; nome: string; descricao: string; permitePublico: boolean; arquivado: boolean }) => comoAtor(ator, 'escrita', async (tx) => { await tx`select wiki.gravar_espaco(${e.id}::uuid, ${e.endereco}, ${e.nome}, ${e.descricao}, ${e.permitePublico}::boolean, ${e.arquivado}::boolean)`; });
export const definirMembro = (ator: Ator, espacoId: string, pessoaId: string, papel: 'leitor' | 'editor' | null) => comoAtor(ator, 'escrita', async (tx) => { await tx`select wiki.definir_membro(${espacoId}::uuid, ${pessoaId}::uuid, ${papel})`; });

export type AlcanceDaIntegracao = 'publico' | 'contas' | 'tudo';
export type Integracao = { id: string; nome: string; alcance: AlcanceDaIntegracao; vincula: boolean; final: string; ativa: boolean; criadaEm: Date; usadaEm: Date | null };
export const listarIntegracoes = (ator: Ator) => comoAtor(ator, 'leitura', (tx) => tx<Integracao>`select id, nome, alcance, vincula, final, ativa, criada_em as "criadaEm", usada_em as "usadaEm" from wiki.integracoes order by ativa desc, criada_em desc`);
export const criarIntegracao = (ator: Ator, nome: string, alcance: AlcanceDaIntegracao, vincula: boolean, hash: string, final: string) => comoAtor(ator, 'escrita', async (tx) => { await tx`select wiki.criar_integracao(${nome}, ${alcance}, ${vincula}::boolean, ${hash}, ${final})`; });
export const revogarIntegracao = (ator: Ator, id: string) => comoAtor(ator, 'escrita', async (tx) => { await tx`select wiki.revogar_integracao(${id}::uuid)`; });

export type Evento = { id: number; em: Date; quem: string; acao: string; alvo: string; artigo: string | null; espaco: string | null; detalhes: Record<string, string | number | boolean>; selo: string | null };
export type FiltroDaTrilha = { artigo?: string; acao?: string; quem?: string; de?: string; ate?: string; antesDe?: number; limite?: number };
/** Do mais novo para o mais velho. `antesDe` continua de onde a página anterior parou. */
export const lerTrilha = (ator: Ator, f: FiltroDaTrilha = {}) => comoAtor(ator, 'leitura', (tx) => tx<Evento>`
  select t.id::int as id, t.em, t.quem, t.acao, t.alvo, a.numero as artigo, e.nome as espaco, t.detalhes, r.selo
  from wiki.trilha t left join wiki.artigos a on a.id = t.artigo_id left join wiki.espacos e on e.id = t.espaco_id
    left join wiki.revisoes r on r.artigo_id = t.artigo_id and r.numero = (t.detalhes ->> 'revisao')::int and t.acao in ('artigo.gravado', 'artigo.restaurado', 'artigo.publicado')
  where (${f.artigo ?? null}::text is null or a.numero = ${f.artigo ?? null}::text)
    and (${f.acao ?? null}::text is null or t.acao = ${f.acao ?? null}::text)
    and (${f.quem ?? null}::text is null or strpos(wiki.sem_acento(t.quem), wiki.sem_acento(${f.quem ?? null}::text)) > 0)
    and (${f.de ?? null}::text is null or t.em >= (${f.de ?? null}::text::date)::timestamp at time zone 'America/Sao_Paulo')
    and (${f.ate ?? null}::text is null or t.em < (${f.ate ?? null}::text::date + 1)::timestamp at time zone 'America/Sao_Paulo')
    and (${f.antesDe ?? null}::bigint is null or t.id < ${f.antesDe ?? null}::bigint)
  order by t.id desc limit ${f.limite ?? 50}::int`);
export const conferirSelos = (ator: Ator) => comoAtor(ator, 'leitura', async (tx) => {
  const l = await tx<{ conferidas: number; artigo: string | null; revisao: number | null }>`select conferidas::int, artigo, revisao from wiki.conferir_selos()`;
  return { conferidas: l[0]?.conferidas ?? 0, erradas: l.filter((x): x is typeof x & { artigo: string; revisao: number } => x.artigo !== null) };
});
