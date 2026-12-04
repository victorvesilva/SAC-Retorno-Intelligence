
-- Controle compartilhado de importações. Inicialmente desativado até validação da interface.
create table private.sri_hour_config(singleton boolean primary key default true check(singleton), enabled boolean not null default false, activated_at timestamptz);
insert into private.sri_hour_config(singleton,enabled) values(true,false);
create table private.sri_hour_leases(
 operation text primary key check(operation in ('retorno','reanalise')),
 token uuid not null unique, actor uuid not null references public.profiles(id),
 expires_at timestamptz not null
);
create table private.sri_hour_requests(
 id uuid primary key default gen_random_uuid(),
 operation text not null check(operation in ('retorno','reanalise')),
 slot timestamptz not null, requester uuid not null references public.profiles(id),
 reason text not null check(length(btrim(reason)) between 10 and 1200),
 status text not null default 'pending' check(status in ('pending','approved','denied','used')),
 requested_at timestamptz not null default clock_timestamp(),
 decided_by uuid references public.profiles(id), decided_at timestamptz, used_at timestamptz,
 check(decided_by is null or decided_by<>requester)
);
create unique index sri_hour_requests_open on private.sri_hour_requests(operation,slot,requester) where status in ('pending','approved');
create table private.sri_hour_success(
 operation text not null check(operation in ('retorno','reanalise')),
 source_key text not null, completed_at timestamptz not null default clock_timestamp(),
 actor uuid not null references public.profiles(id), approval uuid references private.sri_hour_requests(id),
 primary key(operation,source_key)
);
create index sri_hour_success_time on private.sri_hour_success(operation,completed_at desc);
alter table private.sri_hour_config enable row level security;
alter table private.sri_hour_leases enable row level security;
alter table private.sri_hour_requests enable row level security;
alter table private.sri_hour_success enable row level security;
revoke all on private.sri_hour_config,private.sri_hour_leases,private.sri_hour_requests,private.sri_hour_success from public,anon,authenticated;
create function private.sri_hour_enabled() returns boolean language sql stable security definer set search_path='' as $$ select coalesce((select enabled from private.sri_hour_config where singleton),false) $$;
revoke all on function private.sri_hour_enabled() from public,anon;
grant execute on function private.sri_hour_enabled() to authenticated;
create function private.sri_hour_slot(p_at timestamptz) returns timestamptz language sql immutable set search_path='' as $$ select date_trunc('hour',p_at at time zone 'America/Fortaleza') at time zone 'America/Fortaleza' $$;
create function private.sri_hour_lock(p_operation text) returns void language plpgsql set search_path='' as $$
begin
 if p_operation is null or p_operation not in ('retorno','reanalise') then raise exception 'Operação inválida'; end if;
 if not pg_try_advisory_xact_lock(case when p_operation='reanalise' then 729110 else 729111 end::bigint) then raise exception 'Outra importação desta operação está em andamento. Tente novamente.'; end if;
end $$;
create function private.sri_hour_last(p_operation text) returns timestamptz language sql stable set search_path='' as $$
 select max(x.at) from (
 select completed_at at from private.sri_hour_success where operation=p_operation
 union all
 select i.imported_at from public.sri_ra_imports i where p_operation='reanalise' and i.imported_at<coalesce((select activated_at from private.sri_hour_config where singleton),'infinity'::timestamptz)
 union all
 select s.created_at from public.daily_result_snapshots s join public.daily_result_distributions d on d.snapshot_id=s.id where p_operation='retorno' and s.team_id is null and s.created_at<coalesce((select activated_at from private.sri_hour_config where singleton),'infinity'::timestamptz)
 ) x
$$;
create function private.sri_hour_action(p_action text,p_operation text,p_token uuid,p_request uuid,p_reason text,p_approve boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor_id uuid:=auth.uid(); actor_role text:=sri_ra_private.role_now();
 t timestamptz; slot_start timestamptz; last_at timestamptz; used boolean; is_approver boolean;
 lease private.sri_hour_leases%rowtype; req private.sri_hour_requests%rowtype;
 request_list jsonb; token_new uuid;
begin
 if actor_id is null or coalesce(actor_role,'') not in ('admin','manager','supervisor','assistant') then raise exception 'Perfil sem autorização de importação' using errcode='42501'; end if;
 if p_operation is null or p_operation not in ('retorno','reanalise') then raise exception 'Operação inválida'; end if;
 is_approver:=actor_role in ('admin','manager');
 if p_action<>'status' then perform private.sri_hour_lock(p_operation); end if;
 t:=clock_timestamp(); slot_start:=private.sri_hour_slot(t); last_at:=private.sri_hour_last(p_operation);
 used:=coalesce(last_at>=slot_start and last_at<slot_start+interval '1 hour',false);
 select * into lease from private.sri_hour_leases l where l.operation=p_operation;
 select * into req from private.sri_hour_requests r where r.operation=p_operation and r.slot=slot_start and r.requester=actor_id and r.status='approved' order by r.requested_at limit 1;
 if p_action='status' then
   select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'requester',r.requester,'name',p.full_name,'reason',r.reason,'status',r.status,'slot',r.slot,'requestedAt',r.requested_at,'decidedAt',r.decided_at,'decidedBy',d.full_name,'usedAt',r.used_at) order by r.requested_at desc),'[]'::jsonb)
   into request_list from (select * from private.sri_hour_requests h where h.operation=p_operation and (is_approver or h.requester=actor_id) order by h.requested_at desc limit 50) r
   join public.profiles p on p.id=r.requester left join public.profiles d on d.id=r.decided_by;
   return jsonb_build_object('enabled',private.sri_hour_enabled(),'actor',actor_id,'role',actor_role,'now',t,'slot',slot_start,'nextAt',slot_start+interval '1 hour','lastAt',last_at,'used',used,'busy',coalesce(lease.expires_at>t,false),'available',not coalesce(lease.expires_at>t,false) and (not used or req.id is not null),'requests',request_list);
 end if;
 if not private.sri_hour_enabled() then raise exception 'Controle por hora ainda não ativado'; end if;
 case p_action
 when 'request' then
   if not used or req.id is not null then raise exception 'Solicitação desnecessária nesta faixa'; end if;
   if length(btrim(coalesce(p_reason,''))) not between 10 and 1200 then raise exception 'Informe justificativa de 10 a 1200 caracteres'; end if;
   if exists(select 1 from private.sri_hour_requests r where r.operation=p_operation and r.slot=slot_start and r.requester=actor_id and r.status in ('pending','approved')) then raise exception 'Já existe solicitação nesta faixa'; end if;
   insert into private.sri_hour_requests(operation,slot,requester,reason) values(p_operation,slot_start,actor_id,btrim(p_reason));
   return jsonb_build_object('ok',true);
 when 'decide' then
   if not is_approver then raise exception 'Aprovação exclusiva de Gestor ou Administrador' using errcode='42501'; end if;
   if p_approve is null then raise exception 'Informe a decisão'; end if;
   select * into req from private.sri_hour_requests r where r.id=p_request and r.operation=p_operation and r.slot=slot_start and r.status='pending';
   if req.id is null or req.requester=actor_id then raise exception 'Solicitação inexistente, expirada ou do próprio usuário'; end if;
   update private.sri_hour_requests set status=case when p_approve then 'approved' else 'denied' end,decided_by=actor_id,decided_at=t where id=req.id;
   return jsonb_build_object('ok',true);
 when 'reserve' then
   if coalesce(lease.expires_at>t,false) then raise exception 'Outra importação desta operação está em andamento'; end if;
   if used and req.id is null then raise exception 'Limite desta hora atingido. Solicite autorização ao Gestor/Administrador ou aguarde a próxima hora cheia'; end if;
   token_new:=gen_random_uuid();
   insert into private.sri_hour_leases(operation,token,actor,expires_at) values(p_operation,token_new,actor_id,t+interval '15 minutes')
   on conflict(operation) do update set token=excluded.token,actor=excluded.actor,expires_at=excluded.expires_at;
   return jsonb_build_object('token',token_new,'expiresAt',t+interval '15 minutes');
 when 'renew' then
   if lease.token is distinct from p_token or lease.actor is distinct from actor_id or not coalesce(lease.expires_at>t,false) then raise exception 'Reserva expirada ou inválida'; end if;
   update private.sri_hour_leases set expires_at=t+interval '15 minutes' where operation=p_operation;
   return jsonb_build_object('ok',true);
 when 'release' then
   delete from private.sri_hour_leases where operation=p_operation and token=p_token and actor=actor_id;
   return jsonb_build_object('ok',true);
 else raise exception 'Ação inválida';
 end case;
end $$;
revoke all on function private.sri_hour_action(text,text,uuid,uuid,text,boolean) from public,anon;
grant execute on function private.sri_hour_action(text,text,uuid,uuid,text,boolean) to authenticated;
create function public.sri_hourly_action(p_action text,p_operation text,p_token uuid default null,p_request uuid default null,p_reason text default null,p_approve boolean default null)
returns jsonb language sql security invoker set search_path='' as $$ select private.sri_hour_action(p_action,p_operation,p_token,p_request,p_reason,p_approve) $$;
revoke all on function public.sri_hourly_action(text,text,uuid,uuid,text,boolean) from public,anon;
grant execute on function public.sri_hourly_action(text,text,uuid,uuid,text,boolean) to authenticated;
-- Validação atômica no banco. O consumo da aprovação e o sucesso são revertidos se a gravação falhar.
create function private.sri_hour_enforce(p_operation text,p_token uuid,p_actor uuid,p_complete boolean,p_source text)
returns void language plpgsql set search_path='' as $$
declare t timestamptz; slot_start timestamptz; last_at timestamptz; approval_id uuid; lease private.sri_hour_leases%rowtype;
begin
 if not private.sri_hour_enabled() then return; end if;
 if auth.uid() is null or p_actor is distinct from auth.uid() or coalesce(sri_ra_private.role_now(),'') not in ('admin','manager','supervisor','assistant') then raise exception 'Importação não autorizada' using errcode='42501'; end if;
 perform private.sri_hour_lock(p_operation);
 t:=clock_timestamp(); slot_start:=private.sri_hour_slot(t);
 select * into lease from private.sri_hour_leases where operation=p_operation;
 if p_token is null or lease.token is distinct from p_token or lease.actor is distinct from p_actor or not coalesce(lease.expires_at>t,false) then raise exception 'Reserva de importação inválida ou expirada. Atualize a página e tente novamente'; end if;
 last_at:=private.sri_hour_last(p_operation);
 if coalesce(last_at>=slot_start and last_at<slot_start+interval '1 hour',false) then
   select r.id into approval_id from private.sri_hour_requests r where r.operation=p_operation and r.slot=slot_start and r.requester=p_actor and r.status='approved' order by r.requested_at limit 1;
   if approval_id is null then raise exception 'Limite da hora atingido. Autorização adicional necessária'; end if;
 end if;
 if p_complete then
   insert into private.sri_hour_success(operation,source_key,actor,completed_at,approval) values(p_operation,p_source,p_actor,t,approval_id);
   if approval_id is not null then update private.sri_hour_requests set status='used',used_at=t where id=approval_id; end if;
   delete from private.sri_hour_leases where operation=p_operation and token=p_token;
 end if;
end $$;
alter table public.daily_result_snapshots add column sri_hourly_token uuid;
alter table public.daily_result_distributions add column sri_hourly_token uuid;
create function private.sri_hour_snapshot_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.team_id is null then perform private.sri_hour_enforce('retorno',new.sri_hourly_token,new.imported_by,false,new.id::text); end if;
 new.sri_hourly_token:=null;
 return new;
end $$;
create function private.sri_hour_distribution_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare s public.daily_result_snapshots%rowtype;
begin
 if private.sri_hour_enabled() then
   select * into s from public.daily_result_snapshots where id=new.snapshot_id;
   if found and s.team_id is null then
     if exists(select 1 from public.daily_result_snapshots later join public.daily_result_distributions d on d.snapshot_id=later.id where later.team_id is null and later.created_at>s.created_at) then raise exception 'Existe uma apuração mais recente publicada. Não é possível concluir esta extração antiga'; end if;
     perform private.sri_hour_enforce('retorno',new.sri_hourly_token,new.updated_by,true,new.snapshot_id::text);
   end if;
 end if;
 new.sri_hourly_token:=null;
 return new;
end $$;
create function private.sri_hour_ra_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if private.sri_hour_enabled() then
   perform private.sri_hour_enforce('reanalise',nullif(current_setting('sri.hourly_token',true),'')::uuid,new.actor,true,new.id::text);
 end if;
 return new;
end $$;
create trigger zz_sri_hour_snapshot before insert on public.daily_result_snapshots for each row execute function private.sri_hour_snapshot_guard();
create trigger zz_sri_hour_distribution before insert on public.daily_result_distributions for each row execute function private.sri_hour_distribution_guard();
create trigger zz_sri_hour_reanalise before insert on public.sri_ra_imports for each row execute function private.sri_hour_ra_guard();
create function public.sri_ra_import_hourly(p_name text,p_rows jsonb,p_incomplete boolean,p_conflicts integer,p_token uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform set_config('sri.hourly_token',coalesce(p_token::text,''),true);
 return sri_ra_private.import_rows(p_name,p_rows,p_incomplete,p_conflicts);
end $$;
revoke all on function public.sri_ra_import_hourly(text,jsonb,boolean,integer,uuid) from public,anon;
grant execute on function public.sri_ra_import_hourly(text,jsonb,boolean,integer,uuid) to authenticated;
-- Os turnos históricos e o fechamento explícito continuam; a noite abrange a madrugada quando ativado.
create or replace function private.sri_current_general_cycle()
returns table(operational_day date,shift_label text) language sql stable set search_path='' as $$
 select (now() at time zone 'America/Fortaleza')::date,
 case when (now() at time zone 'America/Fortaleza')::time>=time '07:00' and (now() at time zone 'America/Fortaleza')::time<time '13:00' then 'Manhã'
 when (now() at time zone 'America/Fortaleza')::time>=time '13:00' and (now() at time zone 'America/Fortaleza')::time<time '18:00' then 'Tarde'
 when ((now() at time zone 'America/Fortaleza')::time>=time '18:00' and (now() at time zone 'America/Fortaleza')::time<time '20:00') or private.sri_hour_enabled() then 'Noite'
 else null end
$$;
revoke all on function private.sri_hour_slot(timestamptz),private.sri_hour_lock(text),private.sri_hour_last(text),private.sri_hour_enforce(text,uuid,uuid,boolean,text),private.sri_hour_snapshot_guard(),private.sri_hour_distribution_guard(),private.sri_hour_ra_guard() from public,anon,authenticated;

-- Arquivamento também respeita uma reserva de importação da Reanálise.
create or replace function sri_ra_private.archive_history(p_id bigint) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(sri_ra_private.role_now(),'') not in ('admin','manager') then raise exception 'Exclusão de histórico exclusiva de Gestor ou Administrador' using errcode='42501'; end if;
 if not pg_try_advisory_xact_lock(729110) then raise exception 'Importação de Reanálise em andamento. Tente novamente.'; end if;
 if private.sri_hour_enabled() and exists(select 1 from private.sri_hour_leases where operation='reanalise' and expires_at>clock_timestamp()) then raise exception 'Importação de Reanálise em andamento. Tente novamente.'; end if;
 if not exists(select 1 from public.sri_ra_imports where id=p_id and archived_at is null) then raise exception 'Extração histórica indisponível'; end if;
 if p_id=(select id from public.sri_ra_imports where archived_at is null order by imported_at desc,id desc limit 1) then raise exception 'A extração mais recente deve ser preservada'; end if;
 update public.sri_ra_imports set archived_at=clock_timestamp(),archived_by=auth.uid() where id=p_id and archived_at is null;
 return true;
end $$;

notify pgrst,'reload schema';
