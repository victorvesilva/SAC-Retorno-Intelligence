-- Include all identified historical protocols. Missing dates remain NULL; conflicts remain reviewable.
ALTER TABLE public.sri_ra_protocols ALTER COLUMN opened_at DROP NOT NULL;
CREATE OR REPLACE FUNCTION sri_ra_history_private.consolidate()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_new int; v_enriched int; v_valid int; v_conflicts int; v_invalid int; v_review int; v_no_date int; v_recovered int;
begin
 -- Same transaction lock as the operational daily importer; historical caller
 -- already holds the historical lock. Never overwrite a current operational record.
 perform pg_catalog.pg_advisory_xact_lock(746212345678901::bigint);
 perform pg_catalog.pg_advisory_xact_lock(729110);
 with groups as (
  select protocol,count(*) n,count(distinct sri_ra_history_private.normalized(source_values->>16)) results,
   bool_and(sri_ra_history_private.normalized(source_values->>16) in ('PROCEDENTE','IMPROCEDENTE')) classified
  from sri_ra_history_private.versions where archived_at is null group by protocol
 )
 select count(*) filter(where n>1 and not (results=1 and classified)) into v_conflicts from groups;

 with groups as (
  select protocol,count(*) n,count(distinct sri_ra_history_private.normalized(source_values->>16)) results,
   bool_and(sri_ra_history_private.normalized(source_values->>16) in ('PROCEDENTE','IMPROCEDENTE')) classified,
   count(distinct nullif(sri_ra_history_private.normalized(source_values->>14),'')) auditors,
   max(nullif(btrim(source_values->>14),'')) auditor,
   count(distinct sri_ra_history_private.date_value(source_values->>20)) treatment_dates,
   max(sri_ra_history_private.date_value(source_values->>20)) treatment_date,
   bool_and(sri_ra_history_private.has_time(source_values->>20)) treatment_time,
   count(distinct sri_ra_history_private.date_value(source_values->>6)::date) opening_dates,
   count(distinct nullif(sri_ra_history_private.normalized(source_values->>18),'')) areas,
   count(distinct nullif(sri_ra_history_private.normalized(source_values->>19),'')) reasons,
   count(distinct nullif(sri_ra_history_private.normalized(source_values->>15),'')) logins
  from sri_ra_history_private.versions where archived_at is null group by protocol
 ), raw as (
  select x.id,x.protocol,x.source_values v,q.n,q.results,q.classified,q.auditors,q.auditor,q.treatment_dates,q.treatment_time,q.opening_dates,q.areas,q.reasons,q.logins,
   sri_ra_history_private.normalized(coalesce(nullif(btrim(x.source_values->>3),''),x.source_values->>4)) motive,
   sri_ra_history_private.normalized(x.source_values->>1) st,
   sri_ra_history_private.normalized(x.source_values->>16) result,
   sri_ra_history_private.date_value(x.source_values->>6) g,
   sri_ra_history_private.date_value(x.source_values->>7) h,
   sri_ra_history_private.date_value(x.source_values->>8) lim,
   sri_ra_history_private.date_value(x.source_values->>9) closed,
   case when q.treatment_dates=1 then q.treatment_date end treatment
  from groups q cross join lateral (
   select z.* from sri_ra_history_private.versions z where z.protocol=q.protocol and z.archived_at is null
   order by (sri_ra_history_private.date_value(z.source_values->>6) is not null or sri_ra_history_private.date_value(z.source_values->>7) is not null) desc, (sri_ra_history_private.normalized(coalesce(nullif(btrim(z.source_values->>3),''),z.source_values->>4)) in ('REANALISE DE SAC','REANALISE DE SAC NDI','REANALISE DE SAC PPO')) desc, z.id limit 1
  ) x
 ), valid as (
  select *,case motive when 'REANALISE DE SAC' then 'REANÁLISE DE SAC' when 'REANALISE DE SAC NDI' then 'REANÁLISE DE SAC NDI' when 'REANALISE DE SAC PPO' then 'REANÁLISE DE SAC PPO' end canonical,
  case when n=1 or (results=1 and classified) then case result when 'PROCEDENTE' then 'Procedente' when 'IMPROCEDENTE' then 'Improcedente' end end result_label,
  case when g is null or h::date=g::date then coalesce(h,g) else g end opened,
  opening_dates<=1 and ((h is not null and (g is null or h::date=g::date) and sri_ra_history_private.has_time(v->>7)) or (g is not null and sri_ra_history_private.has_time(v->>6))) as opening_precise
  from raw where protocol ~ '^[0-9]{1,40}$'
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
  select r.*,case when (opened is null or treatment::date>=opened::date) and treatment::date<= (now() at time zone 'America/Sao_Paulo')::date and result_label is not null then treatment end treatment_valid,
   (opened is null or canonical is null or (n>1 and not (results=1 and classified))) or (result_label is null and closed is null and st not in ('PENDENTE NO PRAZO','PENDENTE','PENDENTE VENCIDO','PENDENTE FORA DO PRAZO','BACKLOG','ABERTO','ABERTA','NOVA','NOVO','EM ANDAMENTO','EM ATENDIMENTO','EM TRATATIVA','EM ANALISE','PENDENTE SEM PRAZO') and st not like 'CONCLUIDO%') as needs_review,
   (select code from public.sri_ra_areas a where sri_ra_history_private.normalized(a.code)=sri_ra_history_private.normalized(r.v->>18) or sri_ra_history_private.normalized(a.name)=sri_ra_history_private.normalized(r.v->>18) order by a.code limit 1) mapped_area,
   (select code from catalog c where c.code<>'22' and sri_ra_history_private.normalized(c.label)=sri_ra_history_private.normalized(r.v->>19) limit 1) mapped_reason
  from valid r
 ), ready as (
  select protocol,n, opened at time zone 'America/Sao_Paulo' opened_at,
   lim at time zone 'America/Sao_Paulo' deadline_at,result_label,
   jsonb_build_object(
    'Nº do Registro',protocol,'Status Fechamento',coalesce(v->>1,''),'Setor',coalesce(v->>2,''),
    'Motivo',coalesce(canonical,nullif(v->>3,''),v->>4,''),'Assunto',coalesce(v->>4,''),'SubAssunto',coalesce(v->>5,''),
    'Data Abertura',coalesce(to_char(opened,'YYYY-MM-DD'),''),
    'Data Hora Abertura',case when coalesce(opening_precise,false) then to_char(opened,'YYYY-MM-DD HH24:MI:SS') else '' end,
    'Data Limite Conclusão',coalesce(to_char(lim,'YYYY-MM-DD HH24:MI:SS'),''),
    'Data Conclusão',coalesce(to_char(closed,'YYYY-MM-DD HH24:MI:SS'),''),
    'Código Usuário',coalesce(v->>10,''),'Operadora',coalesce(v->>11,''),'UF',coalesce(v->>12,''),'Cidade Endereço',coalesce(v->>13,'')
   ) source,
   jsonb_strip_nulls(jsonb_build_object(
    'version_id',id,'outcome',result_label,'treated_at',treatment_valid at time zone 'America/Sao_Paulo',
    'opening_precise',coalesce(opening_precise,false),'treatment_precise',treatment_valid is not null and treatment_time,
    'needs_review',needs_review,'source_conflict',n>1 and not (results=1 and classified),'source_motive_warning',canonical is null,'opening_missing',opened is null,'reconciled',n>1 and results=1 and classified,'auditor_conflict',auditors>1,'opening_conflict',opening_dates>1,'treatment_date_conflict',treatment_dates>1,'auditor',case when auditors=1 then auditor end,'origin_login',case when logins<=1 then nullif(v->>15,'') end,
    'final_area',nullif(v->>17,''),'sent_area',nullif(v->>18,''),
    'area_code',case when result_label='Procedente' and areas<=1 then mapped_area end,
    'reason_code',case when result_label='Improcedente' and reasons<=1 then mapped_reason end,
    'reason_text',case when reasons<=1 then nullif(v->>19,'') end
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
 ), refreshed as (
  update public.sri_ra_protocols p set historical=r.historical
  from ready r where p.protocol=r.protocol and p.historical is not null
   and p.treated_at is null and p.outcome is null
   and p.historical->>'outcome'=r.result_label and r.n>1
   and (p.historical - 'auditor_id' - 'auditor_name' - 'auditor_match') is distinct from r.historical
  returning p.protocol
 )
 select (select count(*) from inserted),(select count(*) from enriched),count(*),
  count(*) filter(where needs_review),count(*) filter(where result_label is not null and treatment_valid is null),count(*) filter(where n>1 and result_label is not null)
 into v_new,v_enriched,v_valid,v_review,v_no_date,v_recovered from ready;

 select count(*)-v_valid into v_invalid from (select protocol from sri_ra_history_private.versions where archived_at is null group by protocol) q;
 return jsonb_build_object('new',v_new,'enriched',v_enriched,'preserved',greatest(v_valid-v_new-v_enriched,0),
 'eligible',v_valid,'recovered',v_recovered,'conflicts',v_conflicts,'invalid',v_invalid,'review',v_review,'without_treatment_date',v_no_date);
end $function$;
SELECT sri_ra_history_private.consolidate();
