alter table public.sri_ra_imports add column archived_at timestamptz, add column archived_by uuid references public.profiles(id);
create function sri_ra_private.archive_history(p_id bigint) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(sri_ra_private.role_now(),'') not in ('admin','manager') then raise exception 'Exclusão de histórico exclusiva de Gestor ou Administrador' using errcode='42501'; end if;
 if not pg_try_advisory_xact_lock(729110) then raise exception 'Importação de Reanálise em andamento. Tente novamente.'; end if;
 if not exists(select 1 from public.sri_ra_imports where id=p_id and archived_at is null) then raise exception 'Extração histórica indisponível'; end if;
 if p_id=(select id from public.sri_ra_imports where archived_at is null order by imported_at desc,id desc limit 1) then raise exception 'A extração mais recente deve ser preservada'; end if;
 update public.sri_ra_imports set archived_at=clock_timestamp(),archived_by=auth.uid() where id=p_id and archived_at is null;
 return true;
end $$;
revoke all on function sri_ra_private.archive_history(bigint) from public,anon;
grant execute on function sri_ra_private.archive_history(bigint) to authenticated;
create function public.sri_ra_archive_history(p_id bigint) returns boolean language sql security invoker set search_path='' as $$ select sri_ra_private.archive_history(p_id) $$;
revoke all on function public.sri_ra_archive_history(bigint) from public,anon;
grant execute on function public.sri_ra_archive_history(bigint) to authenticated;
alter policy sri_ra_imports_read on public.sri_ra_imports using (sri_ra_private.can_manage(NULL::uuid) and archived_at is null);
notify pgrst,'reload schema';