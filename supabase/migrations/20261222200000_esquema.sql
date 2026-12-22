-- Feed Wiki: tabelas, imutabilidade e selo.
-- Esquema próprio: convive com o `public` do FeedSM no mesmo projeto do Supabase.

create schema wiki;

create table wiki.pessoas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid unique,
  nome text not null check (length(trim(nome)) between 2 and 120),
  email text not null check (length(email) <= 254 and email ~ '^[^\s@]+@[^\s@]+$'),
  papel text not null default 'pessoa' check (papel in ('pessoa', 'auditor', 'administrador')),
  ativa boolean not null default true,
  criada_em timestamptz not null default now()
);
create unique index pessoas_email on wiki.pessoas (lower(email));

create table wiki.espacos (
  id uuid primary key default gen_random_uuid(),
  endereco text not null constraint espacos_endereco unique check (endereco ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(endereco) between 2 and 60),
  nome text not null check (length(trim(nome)) between 2 and 80),
  descricao text not null default '' check (length(descricao) <= 300),
  permite_publico boolean not null default false,
  arquivado boolean not null default false,
  criado_em timestamptz not null default now()
);

create table wiki.membros (
  espaco_id uuid not null references wiki.espacos,
  pessoa_id uuid not null references wiki.pessoas,
  papel text not null check (papel in ('leitor', 'editor')),
  primary key (espaco_id, pessoa_id)
);
create index membros_pessoa on wiki.membros (pessoa_id);

-- `titulo`, `resumo` e `etiquetas` são os da revisão publicada; sem publicada, os da atual.
create table wiki.artigos (
  id bigint generated always as identity primary key check (id between 1 and 9999999),
  numero text not null generated always as ('KB-' || lpad(id::text, 7, '0')) stored constraint artigos_numero unique,
  espaco_id uuid not null references wiki.espacos,
  estado text not null default 'rascunho' check (estado in ('rascunho', 'publicado', 'arquivado')),
  alcance text not null default 'equipe' check (alcance in ('equipe', 'contas', 'publico')),
  revisao_atual integer not null default 1,
  revisao_publicada integer,
  titulo text not null,
  resumo text not null default '',
  etiquetas text[] not null default '{}',
  rever_ate date,
  criado_por uuid not null references wiki.pessoas,
  criado_em timestamptz not null default now(),
  alterado_em timestamptz not null default now(),
  publicado_em timestamptz,
  busca tsvector not null default '',
  check ((estado = 'publicado') = (revisao_publicada is not null))
);
create index artigos_espaco on wiki.artigos (espaco_id, estado);
create index artigos_busca on wiki.artigos using gin (busca);
create index artigos_etiquetas on wiki.artigos using gin (etiquetas);
create index artigos_recentes on wiki.artigos (publicado_em desc) where estado = 'publicado';

create table wiki.revisoes (
  artigo_id bigint not null references wiki.artigos,
  numero integer not null check (numero > 0),
  titulo text not null check (length(trim(titulo)) between 3 and 200),
  resumo text not null check (length(resumo) <= 500),
  corpo text not null check (length(corpo) <= 200000),
  etiquetas text[] not null check (cardinality(etiquetas) <= 12),
  comentario text not null check (length(comentario) <= 300),
  restaurada_de integer,
  autor_id uuid not null references wiki.pessoas,
  criada_em timestamptz not null default clock_timestamp(),
  selo_anterior text not null,
  selo text not null,
  primary key (artigo_id, numero)
);

create table wiki.referencias (
  origem_id bigint not null references wiki.artigos,
  destino_id bigint not null references wiki.artigos,
  primary key (origem_id, destino_id)
);
create index referencias_destino on wiki.referencias (destino_id);

create table wiki.integracoes (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 80),
  alcance text not null check (alcance in ('publico', 'contas', 'tudo')),
  vincula boolean not null default false,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  final text not null check (length(final) = 4),
  ativa boolean not null default true,
  criada_em timestamptz not null default now(),
  usada_em timestamptz
);

create table wiki.vinculos (
  artigo_id bigint not null references wiki.artigos,
  registro text not null check (registro ~ '^(INC|REQ|RITM|SCTASK|PRB|PTASK|CHG|CTASK)[0-9]{7}$'),
  usado_na_resolucao boolean not null default false,
  pessoa_id uuid references wiki.pessoas,
  integracao_id uuid references wiki.integracoes,
  criado_em timestamptz not null default now(),
  primary key (artigo_id, registro),
  check (num_nonnulls(pessoa_id, integracao_id) = 1)
);
create index vinculos_registro on wiki.vinculos (registro);

create table wiki.avaliacoes (
  artigo_id bigint not null references wiki.artigos,
  pessoa_id uuid not null references wiki.pessoas,
  ajudou boolean not null,
  comentario text not null default '' check (length(comentario) <= 500),
  revisao integer not null,
  em timestamptz not null default now(),
  primary key (artigo_id, pessoa_id)
);

create table wiki.anexos (
  id uuid primary key default gen_random_uuid(),
  artigo_id bigint not null references wiki.artigos,
  nome text not null check (length(nome) between 1 and 200),
  tipo text not null check (tipo in ('image/png', 'image/jpeg', 'image/gif', 'image/webp')),
  conteudo bytea not null check (octet_length(conteudo) between 1 and 3145728),
  pessoa_id uuid not null references wiki.pessoas,
  em timestamptz not null default now()
);
create index anexos_artigo on wiki.anexos (artigo_id);

-- O nome de quem agiu fica escrito: a trilha se explica sozinha anos depois.
create table wiki.trilha (
  id bigint generated always as identity primary key,
  em timestamptz not null default clock_timestamp(),
  pessoa_id uuid references wiki.pessoas,
  quem text not null,
  acao text not null,
  artigo_id bigint references wiki.artigos,
  espaco_id uuid references wiki.espacos,
  alvo text not null,
  detalhes jsonb not null default '{}'
);
create index trilha_artigo on wiki.trilha (artigo_id, id desc);
create index trilha_pessoa on wiki.trilha (pessoa_id, id desc);
create index trilha_acao on wiki.trilha (acao, id desc);

create table wiki.limites (chave text not null, janela bigint not null, total integer not null default 1, expira_em timestamptz not null, primary key (chave, janela));

-- Imutabilidade: vale para todos, inclusive o dono das tabelas. ------------

create function wiki.recusar_mudanca() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'O histórico não muda.' using errcode = '55000'; end $$;
create trigger imutavel before update or delete on wiki.revisoes for each row execute function wiki.recusar_mudanca();
create trigger imutavel_inteira before truncate on wiki.revisoes for each statement execute function wiki.recusar_mudanca();
create trigger imutavel before update or delete on wiki.trilha for each row execute function wiki.recusar_mudanca();
create trigger imutavel_inteira before truncate on wiki.trilha for each statement execute function wiki.recusar_mudanca();

-- O número é o nome do artigo para sempre.
create function wiki.recusar_exclusao() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'Artigo não é apagado. Arquive.' using errcode = '55000'; end $$;
create trigger sem_exclusao before delete on wiki.artigos for each row execute function wiki.recusar_exclusao();

-- Selo: SHA-256 de tudo o que a revisão diz e do selo anterior. ------------

-- jsonb_build_array separa os campos sem ambiguidade; a hora vai em UTC para não depender da sessão.
create function wiki.selar(r wiki.revisoes) returns text language sql stable set search_path = '' as $$
  select encode(sha256(convert_to(jsonb_build_array(r.selo_anterior, r.artigo_id, r.numero, r.titulo, r.resumo, r.corpo, to_jsonb(r.etiquetas), r.comentario,
    r.restaurada_de, r.autor_id, to_char(r.criada_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'))::text, 'UTF8')), 'hex')
$$;
create function wiki.por_selo() returns trigger language plpgsql set search_path = '' as $$
begin
  new.selo_anterior := coalesce((select selo from wiki.revisoes where artigo_id = new.artigo_id and numero = new.numero - 1), '');
  new.selo := wiki.selar(new);
  return new;
end $$;
create trigger selar before insert on wiki.revisoes for each row execute function wiki.por_selo();
