-- SAC Reanálise: aplicar somente em homologação antes de publicar a interface.
begin;
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check check(role in ('operator','viewer','supervisor','assistant','manager','admin','operator_reanalise'));

create table public.sri_ra_areas (code text primary key, name text not null);
insert into public.sri_ra_areas(code,name) values
('SACCRED','CREDENCIAMENTO'),('SACCRED1','CRED RP'),('SACRPR','CENTRO CLÍNICO'),('SACDIAG','DIAGNÓSTICO'),('SACTI','TI'),('SACODONT','ODONTOLOGIA'),('SACCAD','CADASTRO/FATURAMENTO'),('SACHOSP','HOSPITAL'),('SACFINA','FINANCEIRO'),('SACVAREJ','RELACIONAMENTO VAREJO'),('SACCORP','RELACIONAMENTO CORPORATE'),('SACMEDP','MEDICINA PREVENTIVA'),('SACVEND','VENDAS'),('SACRETEN','RETENÇÃO'),('SACTEA','TEA'),('SACREMB','REEMBOLSO PROC MÉDICOS'),('SACDIRMD','REGULAÇÃO MÉDICA'),('SACDIG','BIOMETRIA'),('SACTELE','TELEMEDICINA'),('SACPADIG','PRONTO ATENDIMENTO DIGITAL'),('SACGNMED','GNMED'),('SACCOB','COBRANÇA'),('SACGNHAP','GNHAP'),('SACADM','RELACIONAMENTO ADMINISTRADORA'),('SACQVIDA','QUALIVIDA'),('ATDCALL','ATENDIMENTO CALLCENTER'),('SACONCO','ONCOLOGIA'),('SACNB','NASCERBE'),('SACPPO','REEMBOLSO CONTRATUAL'),('SACATEND','AUTORIZAÇÃO'),('SACCSC','ATENDIMENTO AGENDAMENTO'),('SACPGC','PROGRAMAS DE GERENCIAMENTO DE CRÔNICOS'),('SACCASE','CRÔNICOS COMPLEXOS'),('SACFARM','FARMÁCIA'),('CAMINT','REGULAÇÃO TRANSPORTE CREDENCIADA URGÊNCIA'),('SACADES','ADESÃO'),('SACSUP','SUPRIMENTOS'),('SACMKT','MARKETING'),('SACDADOS','PROTEÇÃO DE DADOS'),('SACPE','PRÉ-EXISTÊNCIA'),('SACENGEN','REMOÇÃO'),('SACONG','CONGÊNERE'),('SACNEG','NEGOCIAÇÃO'),('SACCOMER','RELACIONAMENTO COMERCIAL'),('SACLICIT','LICITAÇÃO');
create table public.sri_ra_imports (
 id bigint generated always as identity primary key, imported_at timestamptz not null default now(), actor uuid not null references public.profiles(id), source_name text not null, eligible_count integer not null, new_count integer not null, updated_count integer not null, incomplete boolean not null default false, conflict_count integer not null default 0
);
create table public.sri_ra_protocols (
 protocol text primary key, source jsonb not null, opened_at timestamptz not null, deadline_at timestamptz,
 first_seen timestamptz not null default now(), last_seen timestamptz not null default now(), last_import_id bigint references public.sri_ra_imports(id),
 assigned_to uuid references public.profiles(id), assigned_at timestamptz,
 treated_by uuid references public.profiles(id), treated_at timestamptz, treated_age_seconds bigint check(treated_age_seconds>=0),
 origin_login text, outcome text check(outcome in ('Procedente','Improcedente')), area_code text references public.sri_ra_areas(code), observation text,
 check ((treated_at is null and outcome is null and treated_by is null and origin_login is null and area_code is null and observation is null) or
 (treated_at is not null and treated_by is not null and length(btrim(origin_login)) between 1 and 100 and
 ((outcome='Procedente' and area_code is not null and observation is null) or
 (outcome='Improcedente' and area_code is null and length(btrim(observation)) between 1 and 4000))))
);
create index sri_ra_assigned_idx on public.sri_ra_protocols(assigned_to,treated_at);
create index sri_ra_opened_idx on public.sri_ra_protocols(opened_at);
create table public.sri_ra_events (
 id bigint generated always as identity primary key, protocol text not null references public.sri_ra_protocols(protocol), actor uuid not null references public.profiles(id), at timestamptz not null default now(), action text not null, detail jsonb not null default '{}'
);
alter table public.sri_ra_areas enable row level security;
alter table public.sri_ra_imports enable row level security;
alter table public.sri_ra_protocols enable row level security;
alter table public.sri_ra_events enable row level security;
revoke all on public.sri_ra_areas,public.sri_ra_imports,public.sri_ra_protocols,public.sri_ra_events from public,anon,authenticated;
grant select on public.sri_ra_areas,public.sri_ra_imports,public.sri_ra_protocols,public.sri_ra_events to authenticated;

-- Definer helpers isolated outside the exposed schema; role is read from profiles, never JWT user metadata.
create schema if not exists sri_ra_private;
revoke all on schema sri_ra_private from public,anon,authenticated;
grant usage on schema sri_ra_private to authenticated;
create function sri_ra_private.role_now() returns text language sql stable security definer set search_path='' as $$
 select role from public.profiles where id=auth.uid() and operational_status is distinct from 'Desligado' and (role<>'operator_reanalise' or operational_status in ('Ativo','Promovido'))
$$;
create function sri_ra_private.can_manage(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(sri_ra_private.role_now() in ('admin','manager') or
 (sri_ra_private.role_now() in ('supervisor','assistant') and (p_user is null or exists(
 select 1 from public.team_memberships a join public.team_memberships b on a.team_id=b.team_id join public.teams t on t.id=a.team_id and t.active where a.user_id=auth.uid() and b.user_id=p_user))),false)
$$;
revoke all on function sri_ra_private.role_now(),sri_ra_private.can_manage(uuid) from public,anon;
grant execute on function sri_ra_private.role_now(),sri_ra_private.can_manage(uuid) to authenticated;
create policy sri_ra_areas_read on public.sri_ra_areas for select to authenticated using (sri_ra_private.role_now() in ('admin','manager','supervisor','assistant','operator_reanalise'));
create policy sri_ra_imports_read on public.sri_ra_imports for select to authenticated using (sri_ra_private.can_manage(null));
create policy sri_ra_protocols_read on public.sri_ra_protocols for select to authenticated using (sri_ra_private.can_manage(assigned_to) or (sri_ra_private.role_now()='operator_reanalise' and assigned_to=auth.uid()));
create policy sri_ra_events_read on public.sri_ra_events for select to authenticated using (exists(select 1 from public.sri_ra_protocols p where p.protocol=sri_ra_events.protocol));

create function sri_ra_private.import_rows(p_name text,p_rows jsonb,p_incomplete boolean,p_conflicts integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id bigint; v_total integer; v_new integer; v_now timestamptz:=now();
begin
 if not sri_ra_private.can_manage(null) then raise exception 'Importação não autorizada'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)>10000 or jsonb_array_length(p_rows)=0 then raise exception 'Lote inválido (1 a 10000 protocolos)'; end if;
 if exists(select 1 from jsonb_array_elements(p_rows) x where coalesce(x->>'protocol','') !~ '^[0-9]{1,40}$' or coalesce(x->'source'->>'Motivo','') not in ('REANÁLISE DE SAC','REANÁLISE DE SAC NDI','REANÁLISE DE SAC PPO') or x->>'opened_at' is null or x->'source'->>'Nº do Registro' is distinct from x->>'protocol') then raise exception 'Protocolo ou motivo inválido'; end if;
 if exists(select 1 from jsonb_array_elements(p_rows) x group by x->>'protocol' having count(*)>1) then raise exception 'Duplicidade no lote'; end if;
 -- Serialize imports; reimports update source fields only.
 perform pg_advisory_xact_lock(729110);
 v_total:=jsonb_array_length(p_rows);
 select count(*) into v_new from jsonb_array_elements(p_rows) x where not exists(select 1 from public.sri_ra_protocols r where r.protocol=x->>'protocol');
 insert into public.sri_ra_imports(actor,source_name,eligible_count,new_count,updated_count,incomplete,conflict_count) values(auth.uid(),left(p_name,255),v_total,v_new,v_total-v_new,coalesce(p_incomplete,false),greatest(coalesce(p_conflicts,0),0)) returning id into v_id;
 insert into public.sri_ra_protocols(protocol,source,opened_at,deadline_at,first_seen,last_seen,last_import_id)
 select x->>'protocol',x->'source',(x->>'opened_at')::timestamptz,(x->>'deadline_at')::timestamptz,v_now,v_now,v_id from jsonb_array_elements(p_rows) x
 on conflict(protocol) do update set source=excluded.source,opened_at=excluded.opened_at,deadline_at=excluded.deadline_at,last_seen=excluded.last_seen,last_import_id=excluded.last_import_id;
 return jsonb_build_object('id',v_id,'new',v_new,'updated',v_total-v_new);
end $$;
create function sri_ra_private.candidates() returns table(id uuid,full_name text) language sql stable security definer set search_path='' as $$
 select p.id,p.full_name from public.profiles p where p.role='operator_reanalise' and p.operational_status in ('Ativo','Promovido') and sri_ra_private.can_manage(p.id) order by p.full_name
$$;
create function sri_ra_private.assign_rows(p_protocols text[],p_users uuid[],p_redistribute boolean) returns integer language plpgsql security definer set search_path='' as $$
declare r record; v_idx integer:=0; v_target uuid;
begin
 if not sri_ra_private.can_manage(null) or coalesce(cardinality(p_protocols),0)=0 or cardinality(p_protocols)>10000 or coalesce(cardinality(p_users),0)=0 then raise exception 'Distribuição inválida'; end if;
 if exists(select 1 from unnest(p_users) u where not exists(select 1 from sri_ra_private.candidates() c where c.id=u)) then raise exception 'Operador inelegível ou fora da equipe'; end if;
 if cardinality(p_protocols)<>(select count(distinct x) from unnest(p_protocols) x) or cardinality(p_users)<>(select count(distinct x) from unnest(p_users) x) then raise exception 'Seleção duplicada'; end if;
 for r in select p.* from public.sri_ra_protocols p where p.protocol=any(p_protocols) order by p.opened_at,p.protocol for update loop
  if not sri_ra_private.can_manage(r.assigned_to) or r.treated_at is not null or (r.assigned_to is not null and not coalesce(p_redistribute,false)) then raise exception 'Registro indisponível: %',r.protocol; end if;
  if translate(upper(r.source->>'Status Fechamento'),'Í','I') like 'CONCLUIDO%' or nullif(r.source->>'Data Conclusão','') is not null then raise exception 'Registro concluído na origem: %',r.protocol; end if;
  v_target:=p_users[1+(v_idx%cardinality(p_users))];
  update public.sri_ra_protocols set assigned_to=v_target,assigned_at=now() where protocol=r.protocol;
  insert into public.sri_ra_events(protocol,actor,action,detail) values(r.protocol,auth.uid(),case when r.assigned_to is null then 'assigned' else 'reassigned' end,jsonb_build_object('from',r.assigned_to,'to',v_target));
  v_idx:=v_idx+1;
 end loop;
 if v_idx<>cardinality(p_protocols) then raise exception 'A seleção contém registros inexistentes'; end if;
 return v_idx;
end $$;
create function sri_ra_private.treat(p_protocol text,p_login text,p_outcome text,p_area text,p_observation text) returns void language plpgsql security definer set search_path='' as $$
begin
 if sri_ra_private.role_now() is distinct from 'operator_reanalise' then raise exception 'Perfil não autorizado'; end if;
 if p_login is null or length(btrim(p_login)) not between 1 and 100 or p_outcome is null or p_outcome not in ('Procedente','Improcedente') then raise exception 'Informe login e resultado'; end if;
 if p_outcome='Procedente' and (p_area is null or not exists(select 1 from public.sri_ra_areas where code=p_area)) then raise exception 'Selecione uma área válida'; end if;
 if p_outcome='Improcedente' and (p_observation is null or length(btrim(p_observation)) not between 1 and 4000 or length(p_observation)>4000) then raise exception 'Observação obrigatória (até 4000 caracteres)'; end if;
 update public.sri_ra_protocols set treated_by=auth.uid(),treated_at=now(),treated_age_seconds=greatest(0,floor(extract(epoch from now()-opened_at)))::bigint,origin_login=upper(btrim(p_login)),outcome=p_outcome,area_code=case when p_outcome='Procedente' then p_area end,observation=case when p_outcome='Improcedente' then btrim(p_observation) end
 where protocol=p_protocol and assigned_to=auth.uid() and treated_at is null and coalesce(translate(upper(source->>'Status Fechamento'),'Í','I'),'') not like 'CONCLUIDO%' and nullif(source->>'Data Conclusão','') is null;
 if not found then raise exception 'Registro indisponível ou já tratado'; end if;
 insert into public.sri_ra_events(protocol,actor,action,detail) values(p_protocol,auth.uid(),'treated',jsonb_build_object('outcome',p_outcome,'area',p_area));
end $$;

-- Public RPC wrappers are invoker functions, private implementation checks permissions.
create function public.sri_ra_import(p_name text,p_rows jsonb,p_incomplete boolean,p_conflicts integer) returns jsonb language sql security invoker set search_path='' as $$ select sri_ra_private.import_rows(p_name,p_rows,p_incomplete,p_conflicts) $$;
create function public.sri_ra_candidates() returns table(id uuid,full_name text) language sql security invoker set search_path='' as $$ select * from sri_ra_private.candidates() $$;
create function public.sri_ra_assign(p_protocols text[],p_users uuid[],p_redistribute boolean) returns integer language sql security invoker set search_path='' as $$ select sri_ra_private.assign_rows(p_protocols,p_users,p_redistribute) $$;
create function public.sri_ra_treat(p_protocol text,p_login text,p_outcome text,p_area text,p_observation text) returns void language sql security invoker set search_path='' as $$ select sri_ra_private.treat(p_protocol,p_login,p_outcome,p_area,p_observation) $$;
revoke all on all functions in schema sri_ra_private from public,anon;
grant execute on all functions in schema sri_ra_private to authenticated;
revoke all on function public.sri_ra_import(text,jsonb,boolean,integer),public.sri_ra_candidates(),public.sri_ra_assign(text[],uuid[],boolean),public.sri_ra_treat(text,text,text,text,text) from public,anon;
grant execute on function public.sri_ra_import(text,jsonb,boolean,integer),public.sri_ra_candidates(),public.sri_ra_assign(text[],uuid[],boolean),public.sri_ra_treat(text,text,text,text,text) to authenticated;

-- Keep existing role-change semantics and protect active Reanálise assignments.
create or replace function public.admin_change_user_role(p_user_id uuid,p_new_role text) returns void language plpgsql security definer set search_path='' as $$
declare old_role text;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and role='admin') then raise exception 'Somente administradores podem alterar perfis'; end if;
 if p_new_role not in ('operator','viewer','supervisor','assistant','manager','admin','operator_reanalise') then raise exception 'Perfil inválido'; end if;
 if p_user_id=auth.uid() then raise exception 'Não altere seu próprio perfil'; end if;
 select role into old_role from public.profiles where id=p_user_id for update;
 if not found then raise exception 'Usuário não encontrado'; end if;
 if old_role=p_new_role then return; end if;
 if old_role='operator' and p_new_role not in ('operator','admin','manager') and exists(select 1 from public.daily_operator_tasks where operator_user_id=p_user_id and active) then raise exception 'Redistribua as tarefas ativas antes de alterar o perfil Operador'; end if;
 if old_role='operator_reanalise' and exists(select 1 from public.sri_ra_protocols where assigned_to=p_user_id and treated_at is null) then raise exception 'Redistribua as reanálises pendentes antes de alterar o perfil'; end if;
 update public.profiles set role=p_new_role where id=p_user_id;
 insert into public.audit_events(user_id,action,object_type,object_id,details) values(auth.uid(),'USER_ROLE_CHANGED','profile',p_user_id::text,jsonb_build_object('old_role',old_role,'new_role',p_new_role));
end $$;
CREATE OR REPLACE FUNCTION public.sri_set_user_team(p_user uuid, p_team uuid, p_status text DEFAULT 'Ativo'::text, p_supervisor uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_role text; v_name text; v_sup_role text;
BEGIN
 IF auth.uid() IS NULL OR NOT private.is_manager() THEN
   RAISE EXCEPTION 'Somente gestores e administradores podem configurar equipes';
 END IF;
 IF p_status NOT IN ('Ativo','Promovido','Férias','Afastamento','Desligado') THEN
   RAISE EXCEPTION 'Situação operacional inválida';
 END IF;
 SELECT role, full_name INTO v_role,v_name FROM public.profiles WHERE id=p_user FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Usuário não encontrado'; END IF;
 IF v_role NOT IN ('operator','operator_reanalise','supervisor','assistant') THEN
   RAISE EXCEPTION 'Esta configuração é destinada a operadores e supervisores';
 END IF;
 IF p_team IS NOT NULL AND NOT EXISTS(
   SELECT 1 FROM public.teams WHERE id=p_team AND active
 ) THEN RAISE EXCEPTION 'Selecione uma equipe ativa'; END IF;
 IF p_supervisor IS NOT NULL THEN
   IF v_role NOT IN ('operator','operator_reanalise') THEN RAISE EXCEPTION 'Supervisor responsável se aplica a Operadores'; END IF;
   SELECT role INTO v_sup_role FROM public.profiles WHERE id=p_supervisor;
   IF v_sup_role NOT IN ('supervisor','assistant','manager','admin') THEN
     RAISE EXCEPTION 'Supervisor responsável inválido'; END IF;
   IF p_team IS NULL OR (v_sup_role IN ('supervisor','assistant') AND NOT EXISTS(
     SELECT 1 FROM public.team_memberships WHERE team_id=p_team AND user_id=p_supervisor
   )) THEN RAISE EXCEPTION 'O supervisor precisa estar na equipe selecionada'; END IF;
 END IF;
 -- Reanálises pendentes devem ser redistribuídas antes de trocar equipe ou indisponibilizar a conta.
 IF v_role='operator_reanalise' AND EXISTS (SELECT 1 FROM public.sri_ra_protocols WHERE assigned_to=p_user AND treated_at IS NULL) AND (p_team IS NULL OR NOT EXISTS(SELECT 1 FROM public.team_memberships WHERE user_id=p_user AND team_id=p_team) OR p_status NOT IN ('Ativo','Promovido')) THEN RAISE EXCEPTION 'Redistribua as reanálises pendentes antes de alterar equipe ou disponibilidade'; END IF;
 -- Proteção de atribuições existentes em outras equipes.
 IF EXISTS (SELECT 1 FROM public.daily_operator_tasks t
   WHERE t.operator_user_id=p_user AND t.active AND private.sri_task_blocks_transfer(t.operational_day,t.team_id,t.shift_label)
    AND (p_team IS NULL OR t.team_id IS DISTINCT FROM p_team OR p_status NOT IN ('Ativo','Promovido')))
 THEN RAISE EXCEPTION 'Existem protocolos ativos; redistribua-os antes de mudar equipe ou indisponibilizar o operador';
 END IF;
 UPDATE public.profiles SET operational_status=p_status, supervisor_id=p_supervisor WHERE id=p_user;
 DELETE FROM public.team_memberships WHERE user_id=p_user AND (p_team IS NULL OR team_id<>p_team);
 IF p_team IS NOT NULL THEN
   INSERT INTO public.team_memberships(user_id,team_id) VALUES(p_user,p_team)
   ON CONFLICT DO NOTHING;
   IF v_role='operator' THEN
     -- Identificador técnico único. O nome visível permanece o do perfil.
     INSERT INTO public.operator_links(team_id,user_id,operator_name,linked_by)
     VALUES(p_team,p_user,'USER:'||p_user::text,auth.uid())
     ON CONFLICT (team_id,user_id) DO NOTHING;
   END IF;
 END IF;
 INSERT INTO public.audit_events(user_id,action,object_type,object_id,details)
 VALUES(auth.uid(),'USER_TEAM_CONFIGURED','profile',p_user::text,
   jsonb_build_object('team_id',p_team,'status',p_status,'supervisor_id',p_supervisor));
 RETURN jsonb_build_object('user_id',p_user,'team_id',p_team,'status',p_status);
END;
$function$
;
commit;
