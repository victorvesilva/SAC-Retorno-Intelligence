-- Quadro Funcional: fotografias mensais imutáveis, inclusive correções.
-- Não contém dados de colaboradores. Aplicar antes da publicação do frontend.
begin;
create or replace function public.sri_qf_valid_rows(p_rows jsonb)
returns boolean language sql immutable strict security invoker set search_path='' as $$
 select case when jsonb_typeof(p_rows) <> 'array' then false
 when jsonb_array_length(p_rows) not between 1 and 20000 then false
 else (
   select count(*)=count(distinct r->>'login_sigo')
   and bool_and(jsonb_typeof(r)='object'
     and r ?& array['login_sigo','colaborador','responsavel_direto','coordenador_operacoes','gerente']
     and r - array['login_sigo','colaborador','responsavel_direto','coordenador_operacoes','gerente']='{}'::jsonb
     and jsonb_typeof(r->'login_sigo')='string'
     and r->>'login_sigo'=upper(btrim(r->>'login_sigo'))
     and length(r->>'login_sigo') between 1 and 200
     and jsonb_typeof(r->'colaborador')='string'
     and length(btrim(r->>'colaborador')) between 1 and 500
     and jsonb_typeof(r->'responsavel_direto') in ('string','null')
     and jsonb_typeof(r->'coordenador_operacoes') in ('string','null')
     and jsonb_typeof(r->'gerente') in ('string','null')
     and coalesce(length(r->>'responsavel_direto'),0)<=500
     and coalesce(length(r->>'coordenador_operacoes'),0)<=500
     and coalesce(length(r->>'gerente'),0)<=500)
   from jsonb_array_elements(p_rows) r
 ) end
$$;
revoke all on function public.sri_qf_valid_rows(jsonb) from public,anon;
grant execute on function public.sri_qf_valid_rows(jsonb) to authenticated;
create table public.sri_qf_imports (
 id uuid primary key default gen_random_uuid(),
 competencia date not null check (extract(day from competencia)=1),
 revisao integer not null check(revisao>0),
 importado_em timestamptz not null default now(),
 importado_por uuid not null default auth.uid() references public.profiles(id),
 registros jsonb not null check(public.sri_qf_valid_rows(registros)),
 total integer generated always as (jsonb_array_length(registros)) stored,
 unique(competencia,revisao)
);
alter table public.sri_qf_imports enable row level security;
revoke all on public.sri_qf_imports from public,anon,authenticated;
grant select on public.sri_qf_imports to authenticated;
grant insert(competencia,revisao,registros) on public.sri_qf_imports to authenticated;
create policy sri_qf_read on public.sri_qf_imports for select to authenticated using (
 exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('admin','manager','supervisor','assistant'))
);
create policy sri_qf_insert on public.sri_qf_imports for insert to authenticated with check (
 importado_por=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('admin','manager','supervisor','assistant'))
);
create or replace function public.sri_qf_guard_insert()
returns trigger language plpgsql security invoker set search_path='' as $$
declare v_rev integer;
begin
 if new.competencia is null or extract(day from new.competencia)<>1 or new.competencia>date_trunc('month',now() at time zone 'America/Sao_Paulo')::date then raise exception 'Competência inválida'; end if;
 perform pg_advisory_xact_lock(hashtext('sri_qf'),(new.competencia-date '2000-01-01'));
 select coalesce(max(revisao),0) into v_rev from public.sri_qf_imports where competencia=new.competencia;
 if new.revisao is distinct from v_rev+1 then raise exception 'Revisão inválida ou desatualizada'; end if;
 return new;
end $$;
revoke all on function public.sri_qf_guard_insert() from public,anon,authenticated;
create trigger sri_qf_guard_insert before insert on public.sri_qf_imports
for each row execute function public.sri_qf_guard_insert();
create or replace function public.sri_qf_import(p_competencia date,p_registros jsonb,p_revisao_anterior integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_rev integer; v_id uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('admin','manager','supervisor','assistant')) then
   raise exception 'Perfil sem autorização' using errcode='42501';
 end if;
 if p_competencia is null or extract(day from p_competencia)<>1 or p_competencia>date_trunc('month',now() at time zone 'America/Sao_Paulo')::date then raise exception 'Competência inválida'; end if;
 if not coalesce(public.sri_qf_valid_rows(p_registros),false) then raise exception 'Registros inválidos ou duplicados'; end if;
 perform pg_advisory_xact_lock(hashtext('sri_qf'),(p_competencia-date '2000-01-01'));
 select coalesce(max(revisao),0) into v_rev from public.sri_qf_imports where competencia=p_competencia;
 if v_rev is distinct from p_revisao_anterior then raise exception 'A competência foi atualizada. Consulte novamente antes de confirmar.'; end if;
 insert into public.sri_qf_imports(competencia,revisao,registros) values(p_competencia,v_rev+1,p_registros) returning id into v_id;
 return v_id;
end $$;
revoke all on function public.sri_qf_import(date,jsonb,integer) from public,anon;
grant execute on function public.sri_qf_import(date,jsonb,integer) to authenticated;
create view public.sri_quadro_funcional with (security_invoker=true) as
select i.competencia,i.revisao,i.id as import_id,i.importado_em,i.importado_por,
 r.login_sigo,r.colaborador,r.responsavel_direto,r.coordenador_operacoes,r.gerente
from (select distinct on (competencia) * from public.sri_qf_imports order by competencia,revisao desc) i
cross join lateral jsonb_to_recordset(i.registros) as r(login_sigo text,colaborador text,responsavel_direto text,coordenador_operacoes text,gerente text);
revoke all on public.sri_quadro_funcional from public,anon,authenticated;
grant select on public.sri_quadro_funcional to authenticated;
commit;
-- Verificação: select competencia,revisao,count(*) from public.sri_quadro_funcional group by 1,2;
