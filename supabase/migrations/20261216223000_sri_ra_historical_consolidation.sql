-- Consolidate historical protocols into the operational SAC Reanálise table.
-- Existing daily rows and genuine assignment/treatment records have precedence.
begin;
alter table public.sri_ra_protocols add column historical jsonb
 check (historical is null or (jsonb_typeof(historical)='object' and historical ? 'version_id'));
comment on column public.sri_ra_protocols.historical is 'Provenance and historical classification, separate from verified operational treatment fields. No fabricated operator or time.';

create function sri_ra_history_private.normalized(p text)
returns text language sql immutable set search_path='' as $$
 select regexp_replace(translate(upper(btrim(coalesce(p,''))),'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ–—','AAAAAEEEEIIIIOOOOOUUUUC--'),'[[:space:]]+',' ','g')
$$;

-- Historical XLSX is serialized as strings (Excel serial, ISO or localized dates).
-- Use strict calendar validation rather than locale-dependent casts.
create function sri_ra_history_private.date_value(p text)
returns timestamp without time zone language plpgsql immutable set search_path='' as $$
declare s text:=btrim(coalesce(p,'')); m text[]; v numeric; y int; mo int; d int; h int; mi int; se int; ap text;
begin
 if s='' then return null; end if;
 if s ~ '^\d+(\.\d+)?$' then
   v:=s::numeric;
   if v<61 or v>=2958466 then return null; end if;
   return timestamp '1899-12-30 00:00:00'+floor(v)*interval '1 day'+round((v-floor(v))*86400)*interval '1 second';
 end if;
 m:=regexp_match(s,'^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$');
 if m is not null then
   y:=m[1]::int;mo:=m[2]::int;d:=m[3]::int;
 else
   m:=regexp_match(s,'^(\d{1,2})/(\d{1,2})/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?[[:space:]]*(AM|PM)?)?$','i');
   if m is null then return null; end if;
   y:=m[3]::int; mo:=m[2]::int;d:=m[1]::int;ap:=upper(m[7]);
   if ap is not null or mo>12 then mo:=m[1]::int;d:=m[2]::int;end if;
 end if;
 h:=coalesce(m[4]::int,0);mi:=coalesce(m[5]::int,0);se:=coalesce(m[6]::int,0);
 if ap is not null then if h not between 1 and 12 then return null;end if; h:=(h%12)+case when ap='PM' then 12 else 0 end;end if;
 if y not between 1900 and 9999 or h not between 0 and 23 or mi not between 0 and 59 or se not between 0 and 59 then return null;end if;
 return make_date(y,mo,d)+make_time(h,mi,se);
exception when others then return null;
end $$;

create function sri_ra_history_private.has_time(p text)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(case when btrim(p)~'^\d+(\.\d+)?$' then btrim(p)::numeric<>floor(btrim(p)::numeric) else p~'\d{1,2}:\d{2}' end,false)
$$;

create function sri_ra_history_private.consolidate()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_new int; v_enriched int; v_valid int; v_conflicts int; v_invalid int; v_review int; v_no_date int;
begin
 -- Same transaction lock as the operational daily importer; historical caller
 -- already holds the historical lock. Never overwrite a current operational record.
 perform pg_catalog.pg_advisory_xact_lock(746212345678901::bigint);
 perform pg_catalog.pg_advisory_xact_lock(729110);
 with groups as (
  select protocol,count(*) n from sri_ra_history_private.versions where archived_at is null group by protocol
 )
 select count(*) filter(where n>1) into v_conflicts from groups;

 -- The approved catalogue is shared with the UI. Only exact normalized labels map.
 with groups as (
  select protocol,min(id) id,count(*) n from sri_ra_history_private.versions where archived_at is null group by protocol
 ), raw as (
  select x.id,x.protocol,x.source_values v,
   sri_ra_history_private.normalized(coalesce(nullif(btrim(x.source_values->>3),''),x.source_values->>4)) motive,
   sri_ra_history_private.normalized(x.source_values->>1) st,
   sri_ra_history_private.normalized(x.source_values->>16) result,
   sri_ra_history_private.date_value(x.source_values->>6) g,
   sri_ra_history_private.date_value(x.source_values->>7) h,
   sri_ra_history_private.date_value(x.source_values->>8) lim,
   sri_ra_history_private.date_value(x.source_values->>9) closed,
   sri_ra_history_private.date_value(x.source_values->>20) treatment
  from groups q join sri_ra_history_private.versions x on x.id=q.id where q.n=1
 ), valid as (
  select *,case motive when 'REANALISE DE SAC' then 'REANÁLISE DE SAC' when 'REANALISE DE SAC NDI' then 'REANÁLISE DE SAC NDI' when 'REANALISE DE SAC PPO' then 'REANÁLISE DE SAC PPO' end canonical,
  case result when 'PROCEDENTE' then 'Procedente' when 'IMPROCEDENTE' then 'Improcedente' end result_label,
  case when h::date=g::date then h else g end opened,
  (h::date=g::date and sri_ra_history_private.has_time(v->>7)) or sri_ra_history_private.has_time(v->>6) as opening_precise
  from raw where protocol ~ '^[0-9]{1,40}$' and g is not null and motive in ('REANALISE DE SAC','REANALISE DE SAC NDI','REANALISE DE SAC PPO')
 ), catalog(code,label) as (values
 ('01','ABERTURA INDEVIDA DE SAC REANÁLISE – NÃO SEGUIU O PROCEDIMENTO OPERACIONAL'),
 ('02','AGENDAMENTO COM OFERTA DE TRASLADO'),
 ('03','AGENDAMENTO COM OUTRO PROFISSIONAL'),
 ('04','AGENDAMENTO DENTRO DO PRAZO ANS'),
 ('05','AGENDAMENTO EM REGIÃO LIMÍTROFE'),
 ('06','AUSÊNCIA DE SAC ORIGINAL'),
 ('07','AUSÊNCIA DE SOLICITAÇÃO DE AUTORIZAÇÃO'),
 ('08','BENEFICIÁRIO JÁ POSSUI AGENDAMENTO'),
 ('09','BENEFICIÁRIO RECUSOU AGENDAMENTO'),
 ('10','CARTA DE REDE DISPONÍVEL'),
 ('11','COBRANÇA OU REAJUSTE CORRETO'),
 ('12','DOCUMENTAÇÃO PENDENTE'),
 ('13','DUPLICIDADE DE PROTOCOLO'),
 ('14','FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE ARGUMENTAÇÃO JUNTO AO BENEFICIÁRIO'),
 ('15','FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE CONSULTA ÀS INFORMAÇÕES DISPONÍVEIS EM SISTEMA'),
 ('16','FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE ORIENTAÇÃO SOBRE OS PROCEDIMENTOS DA OPERADORA'),
 ('17','FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE RESOLUTIVIDADE NO PRIMEIRO ATENDIMENTO'),
 ('18','FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE SONDAGEM PARA ENTENDER A REAL NECESSIDADE DO BENEFICIÁRIO'),
 ('19','MEDICAMENTO JÁ LIBERADO'),
 ('20','NECESSIDADE DE AVALIAÇÃO MÉDICA PRÉVIA'),
 ('21','ORIENTAÇÃO DE CONTATO COM PRESTADOR'),
 ('22','OUTROS'),
 ('23','PENDÊNCIA ADMINISTRATIVA OU FINANCEIRA'),
 ('24','PRAZO DE ANÁLISE VIGENTE'),
 ('25','PREFERÊNCIA POR MÉDICO, CLÍNICA, HORÁRIO OU DATA ESPECÍFICA'),
 ('26','PROCEDIMENTO JÁ AUTORIZADO'),
 ('27','PROCEDIMENTO REALIZADO EXCLUSIVAMENTE EM REDE PRÓPRIA'),
 ('28','RESTRIÇÃO CONTRATUAL OU DE COBERTURA'),
 ('29','RETORNO ANTERIOR CORRETO'),
 ('30','SAC ABERTO COM INFORMAÇÕES INCOMPLETAS'),
 ('31','SAC ABERTO SEM INFORMAÇÕES'),
 ('32','SAC ORIGINAL EM ANDAMENTO – NÃO FINALIZADO'),
 ('33','SOLICITAÇÃO JÁ ATENDIDA')
 ), records as (
  select r.*,case when treatment::date>=g::date and treatment::date<= (now() at time zone 'America/Sao_Paulo')::date and result_label is not null then treatment end treatment_valid,
   result_label is null and closed is null and st not in ('PENDENTE NO PRAZO','PENDENTE','PENDENTE VENCIDO','PENDENTE FORA DO PRAZO','BACKLOG','ABERTO','ABERTA','NOVA','NOVO','EM ANDAMENTO','EM ATENDIMENTO','EM TRATATIVA','EM ANALISE','PENDENTE SEM PRAZO') and st not like 'CONCLUIDO%' as needs_review,
   (select code from public.sri_ra_areas a where sri_ra_history_private.normalized(a.code)=sri_ra_history_private.normalized(r.v->>18) or sri_ra_history_private.normalized(a.name)=sri_ra_history_private.normalized(r.v->>18) order by a.code limit 1) mapped_area,
   (select code from catalog c where c.code<>'22' and sri_ra_history_private.normalized(c.label)=sri_ra_history_private.normalized(r.v->>19) limit 1) mapped_reason
  from valid r
 ), ready as (
  select protocol, opened at time zone 'America/Sao_Paulo' opened_at,
   lim at time zone 'America/Sao_Paulo' deadline_at,result_label,
   jsonb_build_object(
    'Nº do Registro',protocol,'Status Fechamento',coalesce(v->>1,''),'Setor',coalesce(v->>2,''),
    'Motivo',canonical,'Assunto',coalesce(v->>4,''),'SubAssunto',coalesce(v->>5,''),
    'Data Abertura',to_char(g,'YYYY-MM-DD'),
    'Data Hora Abertura',case when coalesce(opening_precise,false) then to_char(opened,'YYYY-MM-DD HH24:MI:SS') else '' end,
    'Data Limite Conclusão',coalesce(to_char(lim,'YYYY-MM-DD HH24:MI:SS'),''),
    'Data Conclusão',coalesce(to_char(closed,'YYYY-MM-DD HH24:MI:SS'),''),
    'Código Usuário',coalesce(v->>10,''),'Operadora',coalesce(v->>11,''),'UF',coalesce(v->>12,''),'Cidade Endereço',coalesce(v->>13,'')
   ) source,
   jsonb_strip_nulls(jsonb_build_object(
    'version_id',id,'outcome',result_label,'treated_at',treatment_valid at time zone 'America/Sao_Paulo',
    'opening_precise',coalesce(opening_precise,false),'treatment_precise',treatment_valid is not null and sri_ra_history_private.has_time(v->>20),
    'needs_review',needs_review,'auditor',nullif(v->>14,''),'origin_login',nullif(v->>15,''),
    'final_area',nullif(v->>17,''),'sent_area',nullif(v->>18,''),
    'area_code',case when result_label='Procedente' then mapped_area end,
    'reason_code',case when result_label='Improcedente' then mapped_reason end,
    'reason_text',nullif(v->>19,'')
   )) historical,needs_review,treatment_valid
  from records
 ), inserted as (
  insert into public.sri_ra_protocols(protocol,source,opened_at,deadline_at,historical)
  select protocol,source,opened_at,deadline_at,historical from ready
  on conflict(protocol) do nothing returning protocol
 ), enriched as (
  update public.sri_ra_protocols p set historical=r.historical
  from ready r where p.protocol=r.protocol and p.historical is null and p.assigned_to is null
   and p.treated_at is null and p.outcome is null and r.result_label is not null
   and not exists(select 1 from inserted i where i.protocol=p.protocol)
  returning p.protocol
 )
 select (select count(*) from inserted),(select count(*) from enriched),count(*),
  count(*) filter(where needs_review),count(*) filter(where result_label is not null and treatment_valid is null)
 into v_new,v_enriched,v_valid,v_review,v_no_date from ready;

 select count(*)-v_conflicts-v_valid into v_invalid from (select protocol from sri_ra_history_private.versions where archived_at is null group by protocol) q;
 return jsonb_build_object('new',v_new,'enriched',v_enriched,'preserved',greatest(v_valid-v_new-v_enriched,0),
 'eligible',v_valid,'conflicts',v_conflicts,'invalid',v_invalid,'review',v_review,'without_treatment_date',v_no_date);
end $$;
revoke execute on function sri_ra_history_private.normalized(text),sri_ra_history_private.date_value(text),sri_ra_history_private.has_time(text),sri_ra_history_private.consolidate() from public,anon,authenticated;

-- Existing historical imports, including already persisted ones, are reconciled in the same transaction.
-- Function definitions below preserve all existing role checks and original daily semantics.
CREATE OR REPLACE FUNCTION sri_ra_history_private.ingest(p_filename text, p_rows jsonb, p_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 if found then return jsonb_build_object('already_imported',true,'inserted',0,'submitted',v_submitted,'revision',sri_ra_history_private.revision(),'integration',sri_ra_history_private.consolidate()); end if;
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
 return jsonb_build_object('already_imported',false,'inserted',v_inserted,'submitted',v_submitted,'revision',sri_ra_history_private.revision(),'integration',sri_ra_history_private.consolidate());
end $function$
;
CREATE OR REPLACE FUNCTION sri_ra_private.assign_rows(p_protocols text[], p_users uuid[], p_redistribute boolean)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record; v_idx integer:=0; v_target uuid;
begin
 if not sri_ra_private.can_manage(null) or coalesce(cardinality(p_protocols),0)=0 or cardinality(p_protocols)>10000 or coalesce(cardinality(p_users),0)=0 then raise exception 'Distribuição inválida'; end if;
 if exists(select 1 from unnest(p_users) u where not exists(select 1 from sri_ra_private.candidates() c where c.id=u)) then raise exception 'Operador inelegível ou fora da equipe'; end if;
 if cardinality(p_protocols)<>(select count(distinct x) from unnest(p_protocols) x) or cardinality(p_users)<>(select count(distinct x) from unnest(p_users) x) then raise exception 'Seleção duplicada'; end if;
 for r in select p.* from public.sri_ra_protocols p where p.protocol=any(p_protocols) order by p.opened_at,p.protocol for update loop
  if not sri_ra_private.can_manage(r.assigned_to) or r.treated_at is not null or r.historical->>'outcome' in ('Procedente','Improcedente') or (r.last_import_id is null and coalesce((r.historical->>'needs_review')::boolean,false)) or (r.assigned_to is not null and not coalesce(p_redistribute,false)) then raise exception 'Registro indisponível: %',r.protocol; end if;
  if translate(upper(r.source->>'Status Fechamento'),'Í','I') like 'CONCLUIDO%' or nullif(r.source->>'Data Conclusão','') is not null then raise exception 'Registro concluído na origem: %',r.protocol; end if;
  v_target:=p_users[1+(v_idx%cardinality(p_users))];
  update public.sri_ra_protocols set assigned_to=v_target,assigned_at=now() where protocol=r.protocol;
  insert into public.sri_ra_events(protocol,actor,action,detail) values(r.protocol,auth.uid(),case when r.assigned_to is null then 'assigned' else 'reassigned' end,jsonb_build_object('from',r.assigned_to,'to',v_target));
  v_idx:=v_idx+1;
 end loop;
 if v_idx<>cardinality(p_protocols) then raise exception 'A seleção contém registros inexistentes'; end if;
 return v_idx;
end $function$
;
CREATE OR REPLACE FUNCTION sri_ra_private."treat"(p_protocol text, p_login text, p_outcome text, p_area text, p_observation text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if sri_ra_private.role_now() is distinct from 'operator_reanalise' then raise exception 'Perfil não autorizado'; end if;
 if p_login is null or length(btrim(p_login)) not between 1 and 100 or p_outcome is null or p_outcome not in ('Procedente','Improcedente') then raise exception 'Informe login e resultado'; end if;
 if p_outcome='Procedente' and (p_area is null or not exists(select 1 from public.sri_ra_areas where code=p_area)) then raise exception 'Selecione uma área válida'; end if;
 if p_outcome='Improcedente' and (p_observation is null or length(btrim(p_observation)) not between 1 and 4000 or length(p_observation)>4000) then raise exception 'Observação obrigatória (até 4000 caracteres)'; end if;
 update public.sri_ra_protocols set treated_by=auth.uid(),treated_at=now(),treated_age_seconds=greatest(0,floor(extract(epoch from now()-opened_at)))::bigint,origin_login=upper(btrim(p_login)),outcome=p_outcome,area_code=case when p_outcome='Procedente' then p_area end,observation=case when p_outcome='Improcedente' then btrim(p_observation) end
 where protocol=p_protocol and assigned_to=auth.uid() and treated_at is null and coalesce(historical->>'outcome','') not in ('Procedente','Improcedente') and not (last_import_id is null and coalesce((historical->>'needs_review')::boolean,false)) and coalesce(translate(upper(source->>'Status Fechamento'),'Í','I'),'') not like 'CONCLUIDO%' and nullif(source->>'Data Conclusão','') is null;
 if not found then raise exception 'Registro indisponível ou já tratado'; end if;
 insert into public.sri_ra_events(protocol,actor,action,detail) values(p_protocol,auth.uid(),'treated',jsonb_build_object('outcome',p_outcome,'area',p_area));
end $function$
;
CREATE OR REPLACE FUNCTION sri_ra_private.treat_v2(p_protocol text, p_login text, p_outcome text, p_area text, p_reason text, p_observation text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_label text;
begin
 if sri_ra_private.role_now() is distinct from 'operator_reanalise' then raise exception 'Perfil não autorizado'; end if;
 if p_login is null or length(btrim(p_login)) not between 1 and 100 then raise exception 'Informe login'; end if;
 if p_outcome='Improcedente' then
  v_label:=case p_reason
  when '01' then 'ABERTURA INDEVIDA DE SAC REANÁLISE – NÃO SEGUIU O PROCEDIMENTO OPERACIONAL'
  when '02' then 'AGENDAMENTO COM OFERTA DE TRASLADO'
  when '03' then 'AGENDAMENTO COM OUTRO PROFISSIONAL'
  when '04' then 'AGENDAMENTO DENTRO DO PRAZO ANS'
  when '05' then 'AGENDAMENTO EM REGIÃO LIMÍTROFE'
  when '06' then 'AUSÊNCIA DE SAC ORIGINAL'
  when '07' then 'AUSÊNCIA DE SOLICITAÇÃO DE AUTORIZAÇÃO'
  when '08' then 'BENEFICIÁRIO JÁ POSSUI AGENDAMENTO'
  when '09' then 'BENEFICIÁRIO RECUSOU AGENDAMENTO'
  when '10' then 'CARTA DE REDE DISPONÍVEL'
  when '11' then 'COBRANÇA OU REAJUSTE CORRETO'
  when '12' then 'DOCUMENTAÇÃO PENDENTE'
  when '13' then 'DUPLICIDADE DE PROTOCOLO'
  when '14' then 'FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE ARGUMENTAÇÃO JUNTO AO BENEFICIÁRIO'
  when '15' then 'FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE CONSULTA ÀS INFORMAÇÕES DISPONÍVEIS EM SISTEMA'
  when '16' then 'FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE ORIENTAÇÃO SOBRE OS PROCEDIMENTOS DA OPERADORA'
  when '17' then 'FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE RESOLUTIVIDADE NO PRIMEIRO ATENDIMENTO'
  when '18' then 'FALTA DE RESOLUTIVIDADE NO PRIMEIRO CONTATO – FALTA DE SONDAGEM PARA ENTENDER A REAL NECESSIDADE DO BENEFICIÁRIO'
  when '19' then 'MEDICAMENTO JÁ LIBERADO'
  when '20' then 'NECESSIDADE DE AVALIAÇÃO MÉDICA PRÉVIA'
  when '21' then 'ORIENTAÇÃO DE CONTATO COM PRESTADOR'
  when '22' then 'OUTROS'
  when '23' then 'PENDÊNCIA ADMINISTRATIVA OU FINANCEIRA'
  when '24' then 'PRAZO DE ANÁLISE VIGENTE'
  when '25' then 'PREFERÊNCIA POR MÉDICO, CLÍNICA, HORÁRIO OU DATA ESPECÍFICA'
  when '26' then 'PROCEDIMENTO JÁ AUTORIZADO'
  when '27' then 'PROCEDIMENTO REALIZADO EXCLUSIVAMENTE EM REDE PRÓPRIA'
  when '28' then 'RESTRIÇÃO CONTRATUAL OU DE COBERTURA'
  when '29' then 'RETORNO ANTERIOR CORRETO'
  when '30' then 'SAC ABERTO COM INFORMAÇÕES INCOMPLETAS'
  when '31' then 'SAC ABERTO SEM INFORMAÇÕES'
  when '32' then 'SAC ORIGINAL EM ANDAMENTO – NÃO FINALIZADO'
  when '33' then 'SOLICITAÇÃO JÁ ATENDIDA'
  else null end;
  if v_label is null then raise exception 'Selecione um motivo válido'; end if;
  if p_reason='22' then
   if p_observation is null or length(btrim(p_observation)) not between 1 and 4000 or length(p_observation)>4000 then raise exception 'Justificativa obrigatória (até 4000 caracteres)'; end if;
  elsif nullif(btrim(p_observation),'') is not null then raise exception 'Observação exclusiva de OUTROS';
  end if;
  if p_area is not null then raise exception 'Área exclusiva de procedência'; end if;
  update public.sri_ra_protocols set treated_by=auth.uid(),treated_at=now(),treated_age_seconds=greatest(0,floor(extract(epoch from now()-opened_at)))::bigint,origin_login=upper(btrim(p_login)),outcome=p_outcome,area_code=null,reason_code=p_reason,observation=case when p_reason='22' then btrim(p_observation) end
  where protocol=p_protocol and assigned_to=auth.uid() and treated_at is null and coalesce(historical->>'outcome','') not in ('Procedente','Improcedente') and not (last_import_id is null and coalesce((historical->>'needs_review')::boolean,false)) and coalesce(translate(upper(source->>'Status Fechamento'),'Í','I'),'') not like 'CONCLUIDO%' and nullif(source->>'Data Conclusão','') is null;
  if not found then raise exception 'Registro indisponível ou já tratado'; end if;
  insert into public.sri_ra_events(protocol,actor,action,detail) values(p_protocol,auth.uid(),'treated',jsonb_build_object('outcome',p_outcome,'area',null,'reason_code',p_reason));
 elsif p_outcome='Procedente' then
  if p_reason is not null or p_observation is not null then raise exception 'Motivo exclusivo de improcedência'; end if;
  perform sri_ra_private.treat(p_protocol,p_login,p_outcome,p_area,null);
 else raise exception 'Resultado inválido';
 end if;
end $function$
;
CREATE OR REPLACE FUNCTION sri_ra_private.capture_extraction_snapshot()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.last_import_id is null then return new; end if;
 if tg_op='UPDATE' then
   if old.last_import_id is not distinct from new.last_import_id then return new; end if;
 end if;
 if not exists(select 1 from public.sri_ra_imports i where i.id=new.last_import_id and i.snapshot_version=1) then return new; end if;
 insert into public.sri_ra_extraction_snapshots(
 import_id,protocol,opened_at,deadline_at,assigned_to,assigned_at,treated_by,treated_at,treated_age_seconds,outcome,area_code,origin_login,source_status,source_closed_at,operadora)
 values(new.last_import_id,new.protocol,new.opened_at,new.deadline_at,new.assigned_to,new.assigned_at,new.treated_by,coalesce(new.treated_at,(new.historical->>'treated_at')::timestamptz),new.treated_age_seconds,coalesce(new.outcome,new.historical->>'outcome'),coalesce(new.area_code,new.historical->>'area_code'),coalesce(new.origin_login,new.historical->>'origin_login'),new.source->>'Status Fechamento',new.source->>'Data Conclusão',new.source->>'Operadora')
 on conflict(import_id,protocol) do nothing;
 return new;
end;
$function$
;
-- Reconciliation of active historical imports already stored, with no user attribution invented.
select sri_ra_history_private.consolidate();
notify pgrst,'reload schema';
commit;
