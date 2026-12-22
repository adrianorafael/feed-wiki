-- Feed Wiki: escrita. Ninguém tem insert, update ou delete nas tabelas: só estas
-- funções gravam, e cada uma confere a permissão e escreve a trilha.
--
-- Erros que o servidor traduz (lib/dados/erros.ts):
--   42501 sem permissão    WK404 não existe para quem pede
--   WK409 outra gravação   WK422 regra; a mensagem é para a pessoa ler

create function wiki.anotar(o_que text, qual_artigo bigint, qual_espaco uuid, o_alvo text, mais jsonb default '{}') returns void language sql set search_path = '' as $$
  insert into wiki.trilha (pessoa_id, quem, acao, artigo_id, espaco_id, alvo, detalhes)
  select wiki.eu(), coalesce((select nome from wiki.pessoas where id = wiki.eu()), (select 'Integração ' || nome from wiki.integracoes where id = wiki.pedido('integracao')), 'Sistema'),
    o_que, qual_artigo, qual_espaco, o_alvo, jsonb_strip_nulls(mais)
$$;
create function wiki.exigir_administrador() returns void language plpgsql set search_path = '' as $$
begin if not wiki.administra() then raise exception 'negado' using errcode = '42501'; end if; end $$;

-- Tranca o artigo para quem pode editar. Quem não pode nem ler recebe o mesmo que "não existe".
create function wiki.trancar(qual text) returns wiki.artigos language plpgsql set search_path = '' as $$
declare a wiki.artigos;
begin
  select * into a from wiki.artigos where numero = qual for update;
  if a.id is null or wiki.eu() is null then raise exception 'inexistente' using errcode = 'WK404'; end if;
  if not wiki.edita(a.espaco_id) then
    if wiki.audita() or (a.estado = 'publicado' and (a.alcance <> 'equipe' or wiki.membro(a.espaco_id))) then raise exception 'negado' using errcode = '42501'; end if;
    raise exception 'inexistente' using errcode = 'WK404';
  end if;
  return a;
end $$;

create function wiki.exigir_espaco(qual uuid) returns wiki.espacos language plpgsql set search_path = '' as $$
declare e wiki.espacos;
begin
  select * into e from wiki.espacos where id = qual;
  if e.id is null then raise exception 'Escolha um espaço.' using errcode = 'WK422'; end if;
  if not wiki.edita(qual) then raise exception 'negado' using errcode = '42501'; end if;
  if e.arquivado then raise exception 'Este espaço está arquivado. Escolha outro.' using errcode = 'WK422'; end if;
  return e;
end $$;

-- Artigo -------------------------------------------------------------------

create function wiki.criar_artigo(p_espaco uuid, p_titulo text, p_corpo text) returns text language plpgsql security definer set search_path = '' as $$
declare a wiki.artigos;
begin
  perform wiki.exigir_espaco(p_espaco);
  insert into wiki.artigos (espaco_id, titulo, criado_por) values (p_espaco, trim(p_titulo), wiki.eu()) returning * into a;
  insert into wiki.revisoes (artigo_id, numero, titulo, resumo, corpo, etiquetas, comentario, autor_id, selo_anterior, selo)
  values (a.id, 1, trim(p_titulo), '', p_corpo, '{}', 'Artigo criado', wiki.eu(), '', '');
  perform wiki.anotar('artigo.criado', a.id, a.espaco_id, a.numero, jsonb_build_object('titulo', a.titulo));
  return a.numero;
end $$;

-- Grava uma revisão. Devolve o número dela, ou o da atual se nada mudou.
create function wiki.gravar_revisao(p_numero text, p_base integer, p_titulo text, p_resumo text, p_corpo text, p_etiquetas jsonb, p_comentario text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a wiki.artigos; r wiki.revisoes; e text[]; n integer;
begin
  a := wiki.trancar(p_numero);
  if a.estado = 'arquivado' then raise exception 'O artigo está arquivado. Reabra para editar.' using errcode = 'WK422'; end if;
  if p_base <> a.revisao_atual then raise exception 'conflito' using errcode = 'WK409'; end if;
  if exists (select from jsonb_array_elements_text(p_etiquetas) t(x) where x !~ '^[[:alnum:]]+(-[[:alnum:]]+)*$' or length(x) > 40) then
    raise exception 'Etiqueta usa letras, números e hífen, com até 40 caracteres.' using errcode = 'WK422';
  end if;
  select coalesce(array_agg(x order by o), '{}') into e from (
    select x, min(o) as o from jsonb_array_elements_text(p_etiquetas) with ordinality as t(x, o) group by x) u;
  select * into r from wiki.revisoes where artigo_id = a.id and numero = a.revisao_atual;
  if (r.titulo, r.resumo, r.corpo, r.etiquetas) is not distinct from (trim(p_titulo), trim(p_resumo), p_corpo, e) then return a.revisao_atual; end if;
  n := a.revisao_atual + 1;
  insert into wiki.revisoes (artigo_id, numero, titulo, resumo, corpo, etiquetas, comentario, autor_id, selo_anterior, selo)
  values (a.id, n, trim(p_titulo), trim(p_resumo), p_corpo, e, trim(p_comentario), wiki.eu(), '', '');
  update wiki.artigos set revisao_atual = n, alterado_em = now(),
    titulo = case when revisao_publicada is null then trim(p_titulo) else titulo end,
    resumo = case when revisao_publicada is null then trim(p_resumo) else resumo end,
    etiquetas = case when revisao_publicada is null then e else etiquetas end where id = a.id;
  perform wiki.anotar('artigo.gravado', a.id, a.espaco_id, a.numero, jsonb_build_object('revisao', n, 'comentario', nullif(trim(p_comentario), '')));
  return n;
end $$;

-- Publica a revisão atual. Na mesma revisão, só muda alcance e prazo.
create function wiki.publicar(p_numero text, p_base integer, p_alcance text, p_rever_ate date) returns void language plpgsql security definer set search_path = '' as $$
declare a wiki.artigos; r wiki.revisoes; nova boolean;
begin
  a := wiki.trancar(p_numero);
  if a.estado = 'arquivado' then raise exception 'O artigo está arquivado. Reabra para publicar.' using errcode = 'WK422'; end if;
  if p_base <> a.revisao_atual then raise exception 'conflito' using errcode = 'WK409'; end if;
  perform wiki.exigir_espaco(a.espaco_id);
  if p_alcance = 'publico' and not (select permite_publico from wiki.espacos where id = a.espaco_id) then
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

create function wiki.restaurar(p_numero text, p_base integer, p_revisao integer) returns integer language plpgsql security definer set search_path = '' as $$
declare a wiki.artigos; r wiki.revisoes; n integer;
begin
  a := wiki.trancar(p_numero);
  if a.estado = 'arquivado' then raise exception 'O artigo está arquivado. Reabra para restaurar.' using errcode = 'WK422'; end if;
  if p_base <> a.revisao_atual then raise exception 'conflito' using errcode = 'WK409'; end if;
  select * into r from wiki.revisoes where artigo_id = a.id and numero = p_revisao;
  if r.artigo_id is null then raise exception 'inexistente' using errcode = 'WK404'; end if;
  n := a.revisao_atual + 1;
  insert into wiki.revisoes (artigo_id, numero, titulo, resumo, corpo, etiquetas, comentario, restaurada_de, autor_id, selo_anterior, selo)
  values (a.id, n, r.titulo, r.resumo, r.corpo, r.etiquetas, 'Restaurada da revisão ' || r.numero, r.numero, wiki.eu(), '', '');
  update wiki.artigos set revisao_atual = n, alterado_em = now(),
    titulo = case when revisao_publicada is null then r.titulo else titulo end,
    resumo = case when revisao_publicada is null then r.resumo else resumo end,
    etiquetas = case when revisao_publicada is null then r.etiquetas else etiquetas end where id = a.id;
  perform wiki.anotar('artigo.restaurado', a.id, a.espaco_id, a.numero, jsonb_build_object('revisao', n, 'restaurada_de', r.numero));
  return n;
end $$;

create function wiki.arquivar(p_numero text, p_arquivar boolean) returns void language plpgsql security definer set search_path = '' as $$
declare a wiki.artigos;
begin
  a := wiki.trancar(p_numero);
  if (a.estado = 'arquivado') = p_arquivar then return; end if;
  if p_arquivar then
    delete from wiki.referencias where origem_id = a.id;
    update wiki.artigos set estado = 'arquivado', revisao_publicada = null, busca = '', rever_ate = null, alterado_em = now() where id = a.id;
  else
    update wiki.artigos set estado = 'rascunho', alcance = 'equipe', alterado_em = now(), (titulo, resumo, etiquetas) =
      (select r.titulo, r.resumo, r.etiquetas from wiki.revisoes r where r.artigo_id = a.id and r.numero = a.revisao_atual) where id = a.id;
  end if;
  perform wiki.anotar(case when p_arquivar then 'artigo.arquivado' else 'artigo.reaberto' end, a.id, a.espaco_id, a.numero);
end $$;

-- Mudar de espaço muda quem edita e quem lê: precisa ser editor dos dois.
create function wiki.mover(p_numero text, p_espaco uuid) returns void language plpgsql security definer set search_path = '' as $$
declare a wiki.artigos; e wiki.espacos;
begin
  a := wiki.trancar(p_numero);
  e := wiki.exigir_espaco(p_espaco);
  if a.espaco_id = p_espaco then return; end if;
  if a.estado = 'publicado' and a.alcance = 'publico' and not e.permite_publico then
    raise exception 'O espaço de destino não aceita artigo público. Mude o alcance antes.' using errcode = 'WK422';
  end if;
  update wiki.artigos set espaco_id = p_espaco, alterado_em = now() where id = a.id;
  perform wiki.anotar('artigo.movido', a.id, p_espaco, a.numero, jsonb_build_object('de', (select nome from wiki.espacos where id = a.espaco_id), 'para', e.nome));
end $$;

create function wiki.anexar(p_numero text, p_nome text, p_tipo text, p_base64 text) returns uuid language plpgsql security definer set search_path = '' as $$
declare a wiki.artigos; novo uuid;
begin
  a := wiki.trancar(p_numero);
  if (select count(*) from wiki.anexos where artigo_id = a.id) >= 100 then raise exception 'O artigo chegou a 100 imagens.' using errcode = 'WK422'; end if;
  insert into wiki.anexos (artigo_id, nome, tipo, conteudo, pessoa_id) values (a.id, p_nome, p_tipo, decode(p_base64, 'base64'), wiki.eu()) returning id into novo;
  perform wiki.anotar('artigo.imagem', a.id, a.espaco_id, a.numero, jsonb_build_object('nome', p_nome));
  return novo;
end $$;

-- Só avalia o que a pessoa pode ler: a mesma regra da política de leitura.
create function wiki.gravar_avaliacao(p_numero text, p_ajudou boolean, p_comentario text) returns void language plpgsql security definer set search_path = '' as $$
declare a wiki.artigos;
begin
  select * into a from wiki.artigos where numero = p_numero and estado = 'publicado';
  if a.id is null or wiki.eu() is null or not (a.alcance <> 'equipe' or wiki.membro(a.espaco_id) or wiki.audita()) then raise exception 'inexistente' using errcode = 'WK404'; end if;
  insert into wiki.avaliacoes as v (artigo_id, pessoa_id, ajudou, comentario, revisao) values (a.id, wiki.eu(), p_ajudou, trim(p_comentario), a.revisao_publicada)
  on conflict (artigo_id, pessoa_id) do update set ajudou = excluded.ajudou, comentario = excluded.comentario, revisao = excluded.revisao, em = now();
end $$;

-- Vínculo: editor na tela, ou integração com permissão. ---------------------

create function wiki.vincular(p_numero text, p_registro text, p_usado boolean) returns void language plpgsql security definer set search_path = '' as $$
declare a wiki.artigos; i wiki.integracoes; antes wiki.vinculos;
begin
  if wiki.pedido('integracao') is null then a := wiki.trancar(p_numero);
  else
    select * into i from wiki.integracoes where ativa and id = wiki.pedido('integracao');
    select * into a from wiki.artigos where numero = p_numero and estado = 'publicado'
      and case i.alcance when 'tudo' then true when 'contas' then alcance in ('contas', 'publico') when 'publico' then alcance = 'publico' else false end;
    if a.id is null then raise exception 'inexistente' using errcode = 'WK404'; end if;
    if not i.vincula then raise exception 'negado' using errcode = '42501'; end if;
  end if;
  select * into antes from wiki.vinculos where artigo_id = a.id and registro = p_registro;
  if antes.artigo_id is not null and antes.usado_na_resolucao = p_usado then return; end if;
  insert into wiki.vinculos (artigo_id, registro, usado_na_resolucao, pessoa_id, integracao_id) values (a.id, p_registro, p_usado, case when i.id is null then wiki.eu() end, i.id)
  on conflict (artigo_id, registro) do update set usado_na_resolucao = excluded.usado_na_resolucao;
  perform wiki.anotar('artigo.vinculado', a.id, a.espaco_id, a.numero, jsonb_build_object('registro', p_registro, 'usado_na_resolucao', p_usado));
end $$;
create function wiki.desvincular(p_numero text, p_registro text) returns void language plpgsql security definer set search_path = '' as $$
declare a wiki.artigos;
begin
  a := wiki.trancar(p_numero);
  delete from wiki.vinculos where artigo_id = a.id and registro = p_registro;
  if found then perform wiki.anotar('artigo.desvinculado', a.id, a.espaco_id, a.numero, jsonb_build_object('registro', p_registro)); end if;
end $$;

-- Auditoria ----------------------------------------------------------------

-- Recalcula os selos. Devolve quantas revisões olhou e a primeira errada de cada artigo.
create function wiki.conferir_selos() returns table (conferidas bigint, artigo text, revisao integer) language plpgsql stable security definer set search_path = '' as $$
begin
  if not wiki.audita() then raise exception 'negado' using errcode = '42501'; end if;
  return query
    with c as (
      select r.artigo_id, r.numero, r.selo = wiki.selar(r) and r.selo_anterior = coalesce(lag(r.selo) over w, '') and r.numero = row_number() over w as certo
        from wiki.revisoes r window w as (partition by r.artigo_id order by r.numero)),
    -- Apagar as últimas revisões não quebra a corrente, mas o artigo ainda aponta para elas.
    e as (select c.artigo_id, min(c.numero) as numero from c where not c.certo group by 1
      union all select a.id, a.revisao_atual from wiki.artigos a where not exists (select from wiki.revisoes r where r.artigo_id = a.id and r.numero = a.revisao_atual))
    select (select count(*) from c), a.numero, min(e.numero)::integer from (select 1) z left join e on true left join wiki.artigos a on a.id = e.artigo_id group by a.numero;
end $$;

-- Administração ------------------------------------------------------------

create function wiki.listar_pessoas() returns table (id uuid, nome text, email text, papel text, ativa boolean, entrou boolean) language plpgsql stable security definer set search_path = '' as $$
begin
  perform wiki.exigir_administrador();
  return query select p.id, p.nome, p.email, p.papel, p.ativa, p.usuario_id is not null from wiki.pessoas p order by p.ativa desc, wiki.sem_acento(p.nome);
end $$;

create function wiki.gravar_pessoa(p_id uuid, p_nome text, p_email text, p_papel text, p_ativa boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare antes wiki.pessoas; novo uuid;
begin
  perform wiki.exigir_administrador();
  -- Uma mudança de administrador por vez, para dois não se rebaixarem juntos.
  perform pg_advisory_xact_lock(7302615);
  if p_id is null then
    insert into wiki.pessoas (nome, email, papel) values (trim(p_nome), lower(trim(p_email)), p_papel) returning id into novo;
    perform wiki.anotar('pessoa.cadastrada', null, null, trim(p_nome), jsonb_build_object('papel', p_papel));
    return novo;
  end if;
  select * into antes from wiki.pessoas where id = p_id for update;
  if antes.id is null then raise exception 'inexistente' using errcode = 'WK404'; end if;
  -- E-mail novo, vínculo novo: quem tinha a conta antiga não entra mais por ela.
  update wiki.pessoas set nome = trim(p_nome), email = lower(trim(p_email)), papel = p_papel, ativa = p_ativa,
    usuario_id = case when lower(email) = lower(trim(p_email)) then usuario_id end where id = p_id;
  if not exists (select from wiki.pessoas where ativa and papel = 'administrador') then
    raise exception 'A instalação precisa de um administrador ativo.' using errcode = 'WK422';
  end if;
  perform wiki.anotar('pessoa.alterada', null, null, trim(p_nome), jsonb_build_object(
    'papel', case when antes.papel <> p_papel then antes.papel || ' > ' || p_papel end, 'ativa', case when antes.ativa <> p_ativa then p_ativa end,
    'email_trocado', case when lower(antes.email) <> lower(trim(p_email)) then true end, 'nome_anterior', case when antes.nome <> trim(p_nome) then antes.nome end));
  return p_id;
end $$;

create function wiki.gravar_espaco(p_id uuid, p_endereco text, p_nome text, p_descricao text, p_publico boolean, p_arquivado boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare antes wiki.espacos; novo uuid;
begin
  perform wiki.exigir_administrador();
  if p_id is null then
    insert into wiki.espacos (endereco, nome, descricao, permite_publico) values (p_endereco, trim(p_nome), trim(p_descricao), p_publico) returning id into novo;
    perform wiki.anotar('espaco.criado', null, novo, trim(p_nome), jsonb_build_object('permite_publico', p_publico));
    return novo;
  end if;
  select * into antes from wiki.espacos where id = p_id for update;
  if antes.id is null then raise exception 'inexistente' using errcode = 'WK404'; end if;
  if not p_publico and exists (select from wiki.artigos where espaco_id = p_id and estado = 'publicado' and alcance = 'publico') then
    raise exception 'Há artigo público neste espaço. Mude o alcance deles antes.' using errcode = 'WK422';
  end if;
  -- O endereço não muda: links antigos continuam valendo.
  update wiki.espacos set nome = trim(p_nome), descricao = trim(p_descricao), permite_publico = p_publico, arquivado = p_arquivado where id = p_id;
  perform wiki.anotar('espaco.alterado', null, p_id, trim(p_nome), jsonb_build_object('nome_anterior', case when antes.nome <> trim(p_nome) then antes.nome end,
    'permite_publico', case when antes.permite_publico <> p_publico then p_publico end, 'arquivado', case when antes.arquivado <> p_arquivado then p_arquivado end));
  return p_id;
end $$;

-- Papel nulo tira a pessoa do espaço.
create function wiki.definir_membro(p_espaco uuid, p_pessoa uuid, p_papel text) returns void language plpgsql security definer set search_path = '' as $$
declare antes text; e text; p text;
begin
  perform wiki.exigir_administrador();
  select nome into e from wiki.espacos where id = p_espaco;
  select nome into p from wiki.pessoas where id = p_pessoa;
  if e is null or p is null then raise exception 'inexistente' using errcode = 'WK404'; end if;
  select papel into antes from wiki.membros where espaco_id = p_espaco and pessoa_id = p_pessoa;
  if antes is not distinct from p_papel then return; end if;
  if p_papel is null then delete from wiki.membros where espaco_id = p_espaco and pessoa_id = p_pessoa;
  else insert into wiki.membros values (p_espaco, p_pessoa, p_papel) on conflict (espaco_id, pessoa_id) do update set papel = excluded.papel; end if;
  perform wiki.anotar('espaco.permissao', null, p_espaco, e, jsonb_build_object('pessoa', p, 'de', coalesce(antes, 'fora'), 'para', coalesce(p_papel, 'fora')));
end $$;

create function wiki.criar_integracao(p_nome text, p_alcance text, p_vincula boolean, p_hash text, p_final text) returns uuid language plpgsql security definer set search_path = '' as $$
declare novo uuid;
begin
  perform wiki.exigir_administrador();
  insert into wiki.integracoes (nome, alcance, vincula, token_hash, final) values (trim(p_nome), p_alcance, p_vincula, p_hash, p_final) returning id into novo;
  perform wiki.anotar('integracao.criada', null, null, trim(p_nome), jsonb_build_object('alcance', p_alcance, 'vincula', p_vincula));
  return novo;
end $$;
create function wiki.revogar_integracao(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare n text;
begin
  perform wiki.exigir_administrador();
  update wiki.integracoes set ativa = false where id = p_id and ativa returning nome into n;
  if n is not null then perform wiki.anotar('integracao.revogada', null, null, n); end if;
end $$;

-- Sistema: entrar, API e limite ---------------------------------------------

-- Só liga conta de e-mail confirmado a pessoa cadastrada.
create function wiki.entrar_pessoa(usuario uuid) returns table (id uuid, nome text, papel text, edita boolean) language plpgsql security definer set search_path = '' as $$
declare endereco text; achada uuid; ligada uuid;
begin
  select lower(u.email) into endereco from auth.users u where u.id = usuario and u.email_confirmed_at is not null;
  select p.id, p.usuario_id into achada, ligada from wiki.pessoas p where lower(p.email) = endereco and p.ativa;
  if achada is null or ligada is distinct from usuario then
    update wiki.pessoas p set usuario_id = null where p.usuario_id = usuario;
    update wiki.pessoas p set usuario_id = usuario where p.id = achada;
  end if;
  return query select p.id, p.nome, p.papel, p.papel = 'administrador' or exists (select from wiki.membros m where m.pessoa_id = p.id and m.papel = 'editor') from wiki.pessoas p where p.id = achada;
end $$;
create function wiki.email_ativo(p_email text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from wiki.pessoas where ativa and lower(email) = lower(trim(p_email)))
$$;
create function wiki.autenticar_integracao(p_hash text) returns uuid language plpgsql security definer set search_path = '' as $$
declare achada uuid;
begin
  select i.id into achada from wiki.integracoes i where i.ativa and i.token_hash = p_hash;
  update wiki.integracoes set usada_em = now() where id = achada and (usada_em is null or usada_em < now() - interval '1 minute');
  return achada;
end $$;
create function wiki.criar_primeiro_administrador(p_nome text, p_email text) returns uuid language plpgsql security definer set search_path = '' as $$
declare novo uuid;
begin
  perform pg_advisory_xact_lock(7302615);
  if exists (select from wiki.pessoas where ativa and papel = 'administrador') then raise exception 'Já existe um administrador ativo.' using errcode = '23505'; end if;
  insert into wiki.pessoas (nome, email, papel) values (trim(p_nome), lower(trim(p_email)), 'administrador') returning id into novo;
  perform wiki.anotar('pessoa.cadastrada', null, null, trim(p_nome), '{"papel": "administrador"}');
  return novo;
end $$;
-- Janela fixa. Cada chamada também apaga até 50 linhas vencidas.
create function wiki.contar_no_limite(qual text, maximo integer, janela_seg integer) returns boolean language plpgsql security definer set search_path = '' as $$
declare n integer; j bigint := floor(extract(epoch from clock_timestamp()) / janela_seg);
begin
  delete from wiki.limites where ctid = any (array(select ctid from wiki.limites where expira_em < now() limit 50 for update skip locked));
  insert into wiki.limites as l (chave, janela, expira_em) values (qual, j, to_timestamp((j + 1) * janela_seg))
  on conflict (chave, janela) do update set total = l.total + 1 returning total into n;
  return n <= maximo;
end $$;

-- Quem chama o quê. O padrão do Postgres é todos: tira tudo e devolve por nome.
revoke execute on all functions in schema wiki from public;
grant execute on function wiki.criar_artigo(uuid, text, text), wiki.gravar_revisao(text, integer, text, text, text, jsonb, text), wiki.publicar(text, integer, text, date),
  wiki.restaurar(text, integer, integer), wiki.arquivar(text, boolean), wiki.mover(text, uuid), wiki.anexar(text, text, text, text), wiki.gravar_avaliacao(text, boolean, text),
  wiki.vincular(text, text, boolean), wiki.desvincular(text, text), wiki.conferir_selos(), wiki.listar_pessoas(), wiki.gravar_pessoa(uuid, text, text, text, boolean),
  wiki.gravar_espaco(uuid, text, text, text, boolean, boolean), wiki.definir_membro(uuid, uuid, text), wiki.criar_integracao(text, text, boolean, text, text), wiki.revogar_integracao(uuid) to wiki_pessoa;
grant execute on function wiki.vincular(text, text, boolean) to wiki_integracao;
grant execute on function wiki.entrar_pessoa(uuid), wiki.email_ativo(text), wiki.autenticar_integracao(text), wiki.criar_primeiro_administrador(text, text), wiki.contar_no_limite(text, integer, integer) to wiki_sistema;
