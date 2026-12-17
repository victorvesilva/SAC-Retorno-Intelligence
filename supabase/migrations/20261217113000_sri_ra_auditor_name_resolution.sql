begin;
create or replace function sri_ra_history_private.name_matches(a text,b text)
returns boolean language sql immutable set search_path='' as $$
 select case when a='' or b='' then false
 when a=b then true
 when a in ('TAINARA GALENO','TAINARA GALENO FERREIRA') and b in ('TAINARA GALENO','TAINARA GALENO FERREIRA') then true
 when cardinality(string_to_array(a,' '))=2 and b like a||' %' then true
 when cardinality(string_to_array(b,' '))=2 and a like b||' %' then true
 else false end
$$;
create or replace function sri_ra_history_private.resolve_auditor(h jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare names text[]; k text; n int; u uuid; nm text; chosen uuid:=null; missing boolean:=false; ambiguous boolean:=false; total int:=0;
begin
 if h is null then return null; end if;
 h:=h-'auditor_id'-'auditor_name'-'auditor_match';
 if h->>'auditor_conflict'='true' then
  select array_agg(distinct sri_ra_history_private.normalized(v.source_values->>14)) filter(where sri_ra_history_private.normalized(v.source_values->>14)<>'') into names
  from sri_ra_history_private.versions v where v.archived_at is null and v.protocol=(select protocol from sri_ra_history_private.versions where id=(h->>'version_id')::bigint);
 else names:=array[sri_ra_history_private.normalized(h->>'auditor')]; end if;
 foreach k in array coalesce(names,array[]::text[]) loop
  if k='' then continue; end if;
  total:=total+1;
  select count(*),min(id::text)::uuid,min(full_name) into n,u,nm from public.profiles
  where role in ('operator','operator_reanalise') and sri_ra_history_private.name_matches(k,sri_ra_history_private.normalized(full_name));
  if n>1 then ambiguous:=true; elsif n=0 then missing:=true; elsif chosen is not null and chosen<>u then ambiguous:=true; else chosen:=u; end if;
 end loop;
 if ambiguous or (h->>'auditor_conflict'='true' and (missing or total=0)) then return h||jsonb_build_object('auditor_match',case when h->>'auditor_conflict'='true' then 'divergent' else 'ambiguous' end,'auditor_name','Operador a conferir'); end if;
 if not missing and chosen is not null then
  select full_name into nm from public.profiles where id=chosen;
  return h||jsonb_build_object('auditor_id',chosen,'auditor_name',nm,'auditor_match','linked');
 end if;
 return h||jsonb_build_object('auditor_match','not_found','auditor_name','Operador não encontrado');
end $$;
create or replace function sri_ra_history_private.audit_link_profile()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and old.full_name is not distinct from new.full_name and old.role is not distinct from new.role then return null; end if;
 update public.sri_ra_protocols set historical=historical where historical is not null;
 return null;
end $$;
revoke execute on function sri_ra_history_private.name_matches(text,text) from public,anon,authenticated;
update public.sri_ra_protocols set historical=historical where historical is not null;
commit;
