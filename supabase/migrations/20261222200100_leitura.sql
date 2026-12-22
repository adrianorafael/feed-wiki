-- Feed Wiki: papéis do banco e leitura (RLS).
--
-- wiki_app         entra no banco (FEEDWIKI_BANCO_URL) e sozinho não lê nada.
-- wiki_pessoa      o servidor assume em nome de alguém com conta. RLS por request.jwt.claims.
-- wiki_visitante   o servidor assume para quem não entrou. Só artigo público.
-- wiki_integracao  o servidor assume para a API. RLS pelo alcance da integração.
-- wiki_sistema     autentica e conta tentativas. Não lê artigo.
--
-- anon e authenticated não recebem nada: com o próprio token, ninguém chega
-- aqui pela API do Supabase.

do $$ declare p text; begin
  foreach p in array array['wiki_pessoa', 'wiki_visitante', 'wiki_integracao', 'wiki_sistema'] loop
    if not exists (select from pg_roles where rolname = p) then execute format('create role %I nologin', p); end if;
  end loop;
  -- Sem senha não entra: defina com ALTER ROLE na instalação.
  if not exists (select from pg_roles where rolname = 'wiki_app') then create role wiki_app login noinherit; end if;
end $$;
grant wiki_pessoa, wiki_visitante, wiki_integracao, wiki_sistema to wiki_app;
revoke all on schema wiki from public;
grant usage on schema wiki to wiki_pessoa, wiki_visitante, wiki_integracao, wiki_sistema;

-- Quem pede ----------------------------------------------------------------

create function wiki.pedido(chave text) returns uuid language sql stable set search_path = '' as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> chave)::uuid
$$;
create function wiki.eu() returns uuid language sql stable security definer set search_path = '' as $$
  select id from wiki.pessoas where ativa and usuario_id = wiki.pedido('sub')
$$;
create function wiki.administra() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from wiki.pessoas where id = wiki.eu() and papel = 'administrador')
$$;
-- Lê tudo: administrador e auditor.
create function wiki.audita() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from wiki.pessoas where id = wiki.eu() and papel in ('administrador', 'auditor'))
$$;
create function wiki.membro(espaco uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from wiki.membros where espaco_id = espaco and pessoa_id = wiki.eu())
$$;
create function wiki.edita(espaco uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select wiki.administra() or exists (select from wiki.membros where espaco_id = espaco and pessoa_id = wiki.eu() and papel = 'editor')
$$;
-- Alcance da integração que chama, ou nulo.
create function wiki.alcance_da_integracao() returns text language sql stable security definer set search_path = '' as $$
  select alcance from wiki.integracoes where ativa and id = wiki.pedido('integracao')
$$;

-- RLS ----------------------------------------------------------------------

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'wiki' loop
    execute format('alter table wiki.%I enable row level security', t);
  end loop;
end $$;

grant select on wiki.espacos, wiki.artigos, wiki.revisoes, wiki.referencias, wiki.anexos to wiki_pessoa, wiki_visitante, wiki_integracao;
grant select on wiki.membros, wiki.vinculos, wiki.avaliacoes, wiki.trilha to wiki_pessoa;
grant select on wiki.vinculos to wiki_integracao;
-- E-mail só sai por wiki.listar_pessoas, que é do administrador. Token, nunca.
grant select (id, nome, papel, ativa) on wiki.pessoas to wiki_pessoa;
grant select (id, nome, alcance, vincula, final, ativa, criada_em, usada_em) on wiki.integracoes to wiki_pessoa;

create policy ler on wiki.pessoas for select to wiki_pessoa using ((select wiki.eu()) is not null);
create policy ler on wiki.espacos for select to wiki_pessoa using ((select wiki.eu()) is not null);
create policy ler on wiki.membros for select to wiki_pessoa using ((select wiki.eu()) is not null);

create policy ler on wiki.artigos for select to wiki_pessoa using (
  (select wiki.audita()) or wiki.edita(espaco_id)
  or (estado = 'publicado' and (select wiki.eu()) is not null and (alcance in ('contas', 'publico') or wiki.membro(espaco_id))));
create policy visitar on wiki.artigos for select to wiki_visitante using (estado = 'publicado' and alcance = 'publico');
create policy integrar on wiki.artigos for select to wiki_integracao using (estado = 'publicado' and case (select wiki.alcance_da_integracao())
  when 'tudo' then true when 'contas' then alcance in ('contas', 'publico') when 'publico' then alcance = 'publico' else false end);

-- O visitante e a integração só conhecem o espaço que tem artigo para eles.
create policy visitar on wiki.espacos for select to wiki_visitante, wiki_integracao using (exists (select from wiki.artigos a where a.espaco_id = espacos.id));

-- A subconsulta em artigos já passa pela RLS de quem pergunta.
create policy ler on wiki.revisoes for select to wiki_pessoa using (exists (select from wiki.artigos a where a.id = artigo_id
  and (a.revisao_publicada = revisoes.numero or (select wiki.audita()) or wiki.edita(a.espaco_id))));
create policy visitar on wiki.revisoes for select to wiki_visitante, wiki_integracao using (exists (select from wiki.artigos a where a.id = artigo_id and a.revisao_publicada = revisoes.numero));

create policy ler on wiki.referencias for select to wiki_pessoa, wiki_visitante, wiki_integracao using (exists (select from wiki.artigos a where a.id = origem_id));

-- Quem só lê o artigo vê a imagem que está no texto publicado, e não a de um rascunho.
create policy ler on wiki.anexos for select to wiki_pessoa using (exists (select from wiki.artigos a where a.id = artigo_id and ((select wiki.audita()) or wiki.edita(a.espaco_id)))
  or exists (select from wiki.artigos a join wiki.revisoes r on r.artigo_id = a.id and r.numero = a.revisao_publicada where a.id = anexos.artigo_id and strpos(r.corpo, anexos.id::text) > 0));
create policy visitar on wiki.anexos for select to wiki_visitante, wiki_integracao using (
  exists (select from wiki.artigos a join wiki.revisoes r on r.artigo_id = a.id and r.numero = a.revisao_publicada where a.id = anexos.artigo_id and strpos(r.corpo, anexos.id::text) > 0));

create policy ler on wiki.vinculos for select to wiki_pessoa using (exists (select from wiki.artigos a where a.id = artigo_id and ((select wiki.audita()) or wiki.edita(a.espaco_id) or wiki.membro(a.espaco_id))));
create policy integrar on wiki.vinculos for select to wiki_integracao using (exists (select from wiki.artigos a where a.id = artigo_id));
create policy ler on wiki.avaliacoes for select to wiki_pessoa using (pessoa_id = (select wiki.eu())
  or exists (select from wiki.artigos a where a.id = artigo_id and ((select wiki.audita()) or wiki.edita(a.espaco_id))));
create policy ler on wiki.trilha for select to wiki_pessoa using ((select wiki.audita()) or (artigo_id is not null and exists (select from wiki.artigos a where a.id = artigo_id and wiki.edita(a.espaco_id))));
create policy ler on wiki.integracoes for select to wiki_pessoa using ((select wiki.administra()));

-- Busca --------------------------------------------------------------------

create function wiki.sem_acento(t text) returns text language sql immutable parallel safe set search_path = '' as $$
  select translate(lower(t), 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn')
$$;
create function wiki.vetor(titulo text, etiquetas text[], resumo text, corpo text) returns tsvector language sql immutable set search_path = '' as $$
  select setweight(to_tsvector('pg_catalog.portuguese', wiki.sem_acento(titulo)), 'A')
      || setweight(to_tsvector('pg_catalog.portuguese', wiki.sem_acento(array_to_string(etiquetas, ' '))), 'B')
      || setweight(to_tsvector('pg_catalog.portuguese', wiki.sem_acento(resumo)), 'C')
      || setweight(to_tsvector('pg_catalog.portuguese', wiki.sem_acento(left(corpo, 200000))), 'D')
$$;
-- Só letras e números chegam ao to_tsquery, até 12 palavras, cada uma como começo de palavra.
create function wiki.consulta(termo text) returns tsquery language sql stable set search_path = '' as $$
  select to_tsquery('pg_catalog.portuguese', coalesce((select string_agg(p || ':*', ' & ') from (
    select p from regexp_split_to_table(wiki.sem_acento(left(termo, 200)), '[^a-z0-9]+') with ordinality as x(p, n) where p <> '' order by n limit 12) y), ''))
$$;

revoke execute on all functions in schema wiki from public;
grant execute on function wiki.pedido(text), wiki.sem_acento(text), wiki.consulta(text) to wiki_pessoa, wiki_visitante, wiki_integracao;
grant execute on function wiki.eu(), wiki.administra(), wiki.audita(), wiki.membro(uuid), wiki.edita(uuid) to wiki_pessoa;
grant execute on function wiki.alcance_da_integracao() to wiki_integracao;
