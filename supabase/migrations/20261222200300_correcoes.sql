-- Correções da revisão de segurança e do QA da 0.1.0.

-- Busca: sem acento, o radical de "instalações" não é o de "instalação". O
-- plural que o dicionário não trata vira singular dos dois lados, no texto e no que se procura.
create function wiki.para_busca(t text) returns text language sql immutable parallel safe set search_path = '' as $$
  select regexp_replace(regexp_replace(regexp_replace(regexp_replace(wiki.sem_acento(t), '([a-z0-9])(?:oes|aes)\M', '\1ao', 'g'), '([a-z0-9]{2}[aeou])is\M', '\1l', 'g'), '([a-z0-9][aeiou])ns\M', '\1m', 'g'), '([a-z0-9][bcdfgjkpqtvwxy])s\M', '\1', 'g')
$$;
create or replace function wiki.vetor(titulo text, etiquetas text[], resumo text, corpo text) returns tsvector language sql immutable set search_path = '' as $$
  select setweight(to_tsvector('pg_catalog.portuguese', wiki.para_busca(titulo)), 'A')
      || setweight(to_tsvector('pg_catalog.portuguese', wiki.para_busca(array_to_string(etiquetas, ' '))), 'B')
      || setweight(to_tsvector('pg_catalog.portuguese', wiki.para_busca(resumo)), 'C')
      || setweight(to_tsvector('pg_catalog.portuguese', wiki.para_busca(left(corpo, 200000))), 'D')
$$;
create or replace function wiki.consulta(termo text) returns tsquery language sql stable set search_path = '' as $$
  select to_tsquery('pg_catalog.portuguese', coalesce((select string_agg(p || ':*', ' & ') from (
    select p from regexp_split_to_table(wiki.para_busca(left(termo, 200)), '[^a-z0-9]+') with ordinality as x(p, n) where p <> '' order by n limit 12) y), ''))
$$;
update wiki.artigos a set busca = wiki.vetor(r.titulo, r.etiquetas, r.resumo, r.corpo) from wiki.revisoes r where r.artigo_id = a.id and r.numero = a.revisao_publicada;

-- Publicar ou mover enquanto o administrador fecha o espaço deixava artigo público onde não pode.
create or replace function wiki.exigir_espaco(qual uuid) returns wiki.espacos language plpgsql set search_path = '' as $$
declare e wiki.espacos;
begin
  -- Trancado até o fim: fechar o espaço para o público espera, ou é visto aqui.
  select * into e from wiki.espacos where id = qual for share;
  if e.id is null then raise exception 'Escolha um espaço.' using errcode = 'WK422'; end if;
  if not wiki.edita(qual) then raise exception 'negado' using errcode = '42501'; end if;
  if e.arquivado then raise exception 'Este espaço está arquivado. Escolha outro.' using errcode = 'WK422'; end if;
  return e;
end $$;
create or replace function wiki.publicar(p_numero text, p_base integer, p_alcance text, p_rever_ate date) returns void language plpgsql security definer set search_path = '' as $$
declare e wiki.espacos; a wiki.artigos; r wiki.revisoes; nova boolean;
begin
  a := wiki.trancar(p_numero);
  if a.estado = 'arquivado' then raise exception 'O artigo está arquivado. Reabra para publicar.' using errcode = 'WK422'; end if;
  if p_base <> a.revisao_atual then raise exception 'conflito' using errcode = 'WK409'; end if;
  e := wiki.exigir_espaco(a.espaco_id);
  if p_alcance = 'publico' and not e.permite_publico then
    raise exception 'Este espaço não aceita artigo público. Peça a um administrador para liberar.' using errcode = 'WK422';
  end if;
  if p_rever_ate < current_date then raise exception 'A data de rever precisa ser de hoje em diante.' using errcode = 'WK422'; end if;
  select * into r from wiki.revisoes where artigo_id = a.id and numero = a.revisao_atual;
  if trim(r.corpo) = '' then raise exception 'Escreva o artigo antes de publicar.' using errcode = 'WK422'; end if;
  nova := a.revisao_publicada is distinct from a.revisao_atual;
  update wiki.artigos set estado = 'publicado', revisao_publicada = revisao_atual, alcance = p_alcance, rever_ate = p_rever_ate,
    titulo = r.titulo, resumo = r.resumo, etiquetas = r.etiquetas, busca = wiki.vetor(r.titulo, r.etiquetas, r.resumo, r.corpo),
    publicado_em = case when nova then now() else publicado_em end where id = a.id;
  if nova then
    delete from wiki.referencias where origem_id = a.id;
    insert into wiki.referencias (origem_id, destino_id)
    select distinct a.id, d.id from regexp_matches(r.corpo, '\mKB-([0-9]{7})\M', 'g') m join wiki.artigos d on d.id = m[1]::bigint where d.id <> a.id;
    perform wiki.anotar('artigo.publicado', a.id, a.espaco_id, a.numero, jsonb_build_object('revisao', r.numero, 'alcance', p_alcance, 'rever_ate', p_rever_ate));
  end if;
  if a.estado = 'publicado' and a.alcance <> p_alcance then
    perform wiki.anotar('artigo.alcance', a.id, a.espaco_id, a.numero, jsonb_build_object('de', a.alcance, 'para', p_alcance));
  end if;
  if not nova and a.rever_ate is distinct from p_rever_ate then
    perform wiki.anotar('artigo.conferido', a.id, a.espaco_id, a.numero, jsonb_build_object('revisao', r.numero, 'rever_ate', p_rever_ate));
  end if;
end $$;

revoke execute on function wiki.para_busca(text) from public;
grant execute on function wiki.para_busca(text) to wiki_pessoa, wiki_visitante, wiki_integracao;
