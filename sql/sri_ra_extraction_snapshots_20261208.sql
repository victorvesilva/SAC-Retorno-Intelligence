-- SAC Reanálise: fotografias imutáveis por extração.
-- Executar somente após aprovação de produção e revisão em ambiente isolado.
-- Não preenche fotografias antigas: a ausência do marcador indica histórico apenas agregado.
begin;
alter table public.sri_ra_imports add column if not exists snapshot_version smallint;
alter table public.sri_ra_imports alter column snapshot_version set default 1;
create table if not exists public.sri_ra_extraction_snapshots (
 import_id bigint not null references public.sri_ra_imports(id) on delete restrict,
 protocol text not null,
 opened_at timestamptz not null,
 deadline_at timestamptz,
 assigned_to uuid,
 assigned_at timestamptz,
 treated_by uuid,
 treated_at timestamptz,
 treated_age_seconds bigint,
 outcome text,
 area_code text,
 origin_login text,
 source_status text,
 source_closed_at text,
 operadora text,
 primary key(import_id,protocol)
);
alter table public.sri_ra_extraction_snapshots enable row level security;
revoke all on public.sri_ra_extraction_snapshots from public,anon,authenticated;
grant select on public.sri_ra_extraction_snapshots to authenticated;
drop policy if exists sri_ra_extraction_snapshots_read on public.sri_ra_extraction_snapshots;
create policy sri_ra_extraction_snapshots_read on public.sri_ra_extraction_snapshots for select to authenticated
using (
 sri_ra_private.can_manage(null::uuid)
 and sri_ra_private.can_manage(assigned_to)
 and exists(select 1 from public.sri_ra_imports i where i.id=import_id and i.archived_at is null and i.snapshot_version=1)
);
-- O importador existente valida o perfil, serializa lotes e faz UPSERT de origem.
-- O trigger participa da mesma transação; se a captura falhar, a importação não é confirmada.
create or replace function sri_ra_private.capture_extraction_snapshot()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
 if new.last_import_id is null then return new; end if;
 if tg_op='UPDATE' then
   if old.last_import_id is not distinct from new.last_import_id then return new; end if;
 end if;
 if not exists(select 1 from public.sri_ra_imports i where i.id=new.last_import_id and i.snapshot_version=1) then return new; end if;
 insert into public.sri_ra_extraction_snapshots(
 import_id,protocol,opened_at,deadline_at,assigned_to,assigned_at,treated_by,treated_at,treated_age_seconds,outcome,area_code,origin_login,source_status,source_closed_at,operadora)
 values(new.last_import_id,new.protocol,new.opened_at,new.deadline_at,new.assigned_to,new.assigned_at,new.treated_by,new.treated_at,new.treated_age_seconds,new.outcome,new.area_code,new.origin_login,new.source->>'Status Fechamento',new.source->>'Data Conclusão',new.source->>'Operadora')
 on conflict(import_id,protocol) do nothing;
 return new;
end;
$$;
revoke all on function sri_ra_private.capture_extraction_snapshot() from public,anon,authenticated;
drop trigger if exists sri_ra_capture_extraction_snapshot on public.sri_ra_protocols;
create trigger sri_ra_capture_extraction_snapshot
after insert or update of last_import_id on public.sri_ra_protocols
for each row execute function sri_ra_private.capture_extraction_snapshot();
commit;

-- Verificação pós-deploy (consulta somente):
-- select i.id,i.eligible_count,count(s.protocol) as captured
-- from public.sri_ra_imports i left join public.sri_ra_extraction_snapshots s on s.import_id=i.id
-- where i.snapshot_version=1 group by i.id order by i.id desc;
