-- Independent historical SAC Reanálise store. No changes to operational tables or auth.
begin;
create schema if not exists sri_ra_history_private;
revoke all on schema sri_ra_history_private from public, anon, authenticated;
grant usage on schema sri_ra_history_private to authenticated;
create table sri_ra_history_private.imports (
 id bigint generated always as identity primary key,
 filename text not null,
 fingerprint text not null,
 imported_by uuid not null,
 imported_at timestamptz not null default now(),
 submitted_count integer not null check(submitted_count>0),
 inserted_count integer not null default 0 check(inserted_count>=0),
 archived_at timestamptz
);
create unique index sri_rah_import_fingerprint on sri_ra_history_private.imports(fingerprint) where archived_at is null;
create table sri_ra_history_private.versions (
 id bigint generated always as identity primary key,
 import_id bigint not null references sri_ra_history_private.imports(id),
 source_line integer not null check(source_line>0),
 source_values jsonb not null check(jsonb_typeof(source_values)='array' and jsonb_array_length(source_values)=21),
 protocol text generated always as (source_values->>0) stored,
 fingerprint text not null,
 archived_at timestamptz
);
create unique index sri_rah_version_fingerprint on sri_ra_history_private.versions(fingerprint) where archived_at is null;
create index sri_rah_protocol on sri_ra_history_private.versions(protocol) where archived_at is null;
create index sri_rah_versions_import on sri_ra_history_private.versions(import_id);
create table sri_ra_history_private.actions (
 id bigint generated always as identity primary key,
 action text not null check(action in ('IMPORT','ARCHIVE')),
 actor uuid not null,
 at timestamptz not null default now(),
 details jsonb not null default '{}'::jsonb
);
alter table sri_ra_history_private.imports enable row level security;
alter table sri_ra_history_private.versions enable row level security;
alter table sri_ra_history_private.actions enable row level security;
revoke all on all tables in schema sri_ra_history_private from public, anon, authenticated;
revoke all on all sequences in schema sri_ra_history_private from public, anon, authenticated;

create function sri_ra_history_private.check_access(p_archive boolean default false)
returns void language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(
   select 1 from public.profiles p where p.id=auth.uid()
   and p.operational_status is distinct from 'Desligado'
   and (case when p_archive then p.role in ('admin','manager')
        else p.role in ('admin','manager','supervisor','assistant') end)
 ) then raise exception 'Perfil sem permissão para o histórico.' using errcode='42501'; end if;
end $$;
create function sri_ra_history_private.revision()
returns bigint language sql stable set search_path='' as $$
 select coalesce(max(id),0) from sri_ra_history_private.actions
$$;
create function sri_ra_history_private.state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_last jsonb; v_count bigint; v_batches bigint; v_revision bigint; v_archive boolean;
begin
 perform sri_ra_history_private.check_access();
 perform pg_catalog.pg_advisory_xact_lock_shared(746212345678901::bigint);
 select count(*) into v_count from sri_ra_history_private.versions where archived_at is null;
 select count(*) into v_batches from sri_ra_history_private.imports where archived_at is null;
 select jsonb_build_object('name',filename,'at',imported_at,'submitted',submitted_count,'inserted',inserted_count) into v_last
 from sri_ra_history_private.imports where archived_at is null order by id desc limit 1;
 v_revision:=sri_ra_history_private.revision();
 select role in ('admin','manager') into v_archive from public.profiles where id=auth.uid();
 return jsonb_build_object('revision',v_revision,'count',v_count,'batches',v_batches,'last',v_last,'can_archive',v_archive);
end $$;
create function sri_ra_history_private.page(p_revision bigint,p_after bigint default 0,p_limit integer default 1000)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform sri_ra_history_private.check_access();
 perform pg_catalog.pg_advisory_xact_lock_shared(746212345678901::bigint);
 if p_revision is distinct from sri_ra_history_private.revision() then raise exception 'Base histórica alterada. Atualize a consulta.' using errcode='40001'; end if;
 if p_limit is null or p_limit<1 or p_limit>1000 or p_after is null or p_after<0 then raise exception 'Paginação inválida.'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'line',source_line,'v',source_values) order by id),'[]'::jsonb)
 from (select id,source_line,source_values from sri_ra_history_private.versions where archived_at is null and id>p_after order by id limit p_limit) q);
end $$;
create function sri_ra_history_private.ingest(p_filename text,p_rows jsonb,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id bigint; v_hash text; v_submitted integer; v_inserted integer; v_existing bigint;
begin
 perform sri_ra_history_private.check_access();
 if p_filename is null or char_length(p_filename) not between 1 and 255 or lower(p_filename) not like '%.xlsx' then raise exception 'Nome de arquivo inválido.'; end if;
 if p_rows is null or jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Base inválida.'; end if;
 v_submitted:=jsonb_array_length(p_rows);
 if v_submitted not between 1 and 50000 or pg_column_size(p_rows)>25000000 then raise exception 'Base histórica fora dos limites da importação.'; end if;
 if exists(select 1 from jsonb_array_elements(p_rows) r
   where jsonb_typeof(r) is distinct from 'object' or coalesce(r->>'line','') !~ '^[1-9][0-9]{0,6}$'
   or case when jsonb_typeof(r->'v')='array' then jsonb_array_length(r->'v')<>21
     or exists(select 1 from jsonb_array_elements(r->'v') c where jsonb_typeof(c)<>'string' or char_length(c#>>'{}')>32767)
     else true end) then raise exception 'Linhas ou colunas inválidas.'; end if;
 v_hash:=encode(sha256(convert_to(p_rows::text,'UTF8')),'hex');
 perform pg_catalog.pg_advisory_xact_lock(746212345678901::bigint);
 select id into v_existing from sri_ra_history_private.imports where fingerprint=v_hash and archived_at is null;
 if found then return jsonb_build_object('already_imported',true,'inserted',0,'submitted',v_submitted,'revision',sri_ra_history_private.revision()); end if;
 if p_revision is distinct from sri_ra_history_private.revision() then raise exception 'Base histórica alterada. Atualize e confira novamente.' using errcode='40001'; end if;
 insert into sri_ra_history_private.imports(filename,fingerprint,imported_by,submitted_count)
 values(p_filename,v_hash,auth.uid(),v_submitted) returning id into v_id;
 insert into sri_ra_history_private.versions(import_id,source_line,source_values,fingerprint)
 select v_id,(r->>'line')::integer,r->'v',encode(sha256(convert_to((r->'v')::text,'UTF8')),'hex')
 from jsonb_array_elements(p_rows) with ordinality as j(r,ord) order by ord
 on conflict(fingerprint) where archived_at is null do nothing;
 get diagnostics v_inserted=row_count;
 update sri_ra_history_private.imports set inserted_count=v_inserted where id=v_id;
 insert into sri_ra_history_private.actions(action,actor,details) values('IMPORT',auth.uid(),jsonb_build_object('import_id',v_id,'submitted',v_submitted,'inserted',v_inserted));
 return jsonb_build_object('already_imported',false,'inserted',v_inserted,'submitted',v_submitted,'revision',sri_ra_history_private.revision());
end $$;
create function sri_ra_history_private.archive(p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_count bigint; v_now timestamptz:=clock_timestamp();
begin
 perform sri_ra_history_private.check_access(true);
 perform pg_catalog.pg_advisory_xact_lock(746212345678901::bigint);
 if p_revision is distinct from sri_ra_history_private.revision() then raise exception 'Base histórica alterada. Atualize antes de arquivar.' using errcode='40001'; end if;
 update sri_ra_history_private.versions set archived_at=v_now where archived_at is null;
 get diagnostics v_count=row_count;
 update sri_ra_history_private.imports set archived_at=v_now where archived_at is null;
 insert into sri_ra_history_private.actions(action,actor,details) values('ARCHIVE',auth.uid(),jsonb_build_object('versions',v_count,'archived_at',v_now));
 return jsonb_build_object('archived',v_count,'revision',sri_ra_history_private.revision());
end $$;
revoke execute on all functions in schema sri_ra_history_private from public, anon, authenticated;
grant execute on function sri_ra_history_private.state(), sri_ra_history_private.page(bigint,bigint,integer), sri_ra_history_private.ingest(text,jsonb,bigint), sri_ra_history_private.archive(bigint) to authenticated;
create function public.sri_rah_state() returns jsonb language sql security invoker set search_path='' as $$ select sri_ra_history_private.state() $$;
create function public.sri_rah_page(p_revision bigint,p_after bigint default 0,p_limit integer default 1000) returns jsonb language sql security invoker set search_path='' as $$ select sri_ra_history_private.page(p_revision,p_after,p_limit) $$;
create function public.sri_rah_ingest(p_filename text,p_rows jsonb,p_revision bigint) returns jsonb language sql security invoker set search_path='' as $$ select sri_ra_history_private.ingest(p_filename,p_rows,p_revision) $$;
create function public.sri_rah_archive(p_revision bigint) returns jsonb language sql security invoker set search_path='' as $$ select sri_ra_history_private.archive(p_revision) $$;
revoke execute on function public.sri_rah_state(), public.sri_rah_page(bigint,bigint,integer), public.sri_rah_ingest(text,jsonb,bigint), public.sri_rah_archive(bigint) from public, anon, authenticated;
grant execute on function public.sri_rah_state(), public.sri_rah_page(bigint,bigint,integer), public.sri_rah_ingest(text,jsonb,bigint), public.sri_rah_archive(bigint) to authenticated;
notify pgrst,'reload schema';
commit;
