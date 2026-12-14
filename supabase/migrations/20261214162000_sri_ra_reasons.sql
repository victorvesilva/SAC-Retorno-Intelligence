-- Preparada para futura publicação. Não aplicada a PRD.
alter table public.sri_ra_protocols add column reason_code text;
alter table public.sri_ra_protocols add constraint sri_ra_reason_code_valid check (reason_code is null or (outcome is not distinct from 'Improcedente' and reason_code in ('01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18','19','20','21','22','23','24','25','26','27','28','29','30','31','32','33')));
-- O mesmo campo observation é reservado à justificativa livre, sem duplicação do motivo.
alter table public.sri_ra_protocols drop constraint sri_ra_protocols_check;
alter table public.sri_ra_protocols add constraint sri_ra_protocols_check check (
 (treated_at is null and outcome is null and treated_by is null and origin_login is null and area_code is null and observation is null and reason_code is null)
 or (treated_at is not null and treated_by is not null and origin_login is not null and length(btrim(origin_login)) between 1 and 100 and outcome is not null and (
 (outcome='Procedente' and area_code is not null and observation is null and reason_code is null)
 or (outcome='Improcedente' and area_code is null and (
 ((reason_code is null or reason_code='22') and observation is not null and length(btrim(observation)) between 1 and 4000 and length(observation)<=4000)
 or (reason_code is not null and reason_code<>'22' and observation is null)
 )))));
create function sri_ra_private.treat_v2(p_protocol text,p_login text,p_outcome text,p_area text,p_reason text,p_observation text) returns void
language plpgsql security definer set search_path='' as $$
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
  where protocol=p_protocol and assigned_to=auth.uid() and treated_at is null and coalesce(translate(upper(source->>'Status Fechamento'),'Í','I'),'') not like 'CONCLUIDO%' and nullif(source->>'Data Conclusão','') is null;
  if not found then raise exception 'Registro indisponível ou já tratado'; end if;
  insert into public.sri_ra_events(protocol,actor,action,detail) values(p_protocol,auth.uid(),'treated',jsonb_build_object('outcome',p_outcome,'area',null,'reason_code',p_reason));
 elsif p_outcome='Procedente' then
  if p_reason is not null or p_observation is not null then raise exception 'Motivo exclusivo de improcedência'; end if;
  perform sri_ra_private.treat(p_protocol,p_login,p_outcome,p_area,null);
 else raise exception 'Resultado inválido';
 end if;
end $$;
create function public.sri_ra_treat_v2(p_protocol text,p_login text,p_outcome text,p_area text,p_reason text,p_observation text) returns void language sql security invoker set search_path='' as $$ select sri_ra_private.treat_v2(p_protocol,p_login,p_outcome,p_area,p_reason,p_observation) $$;
revoke all on function sri_ra_private.treat_v2(text,text,text,text,text,text), public.sri_ra_treat_v2(text,text,text,text,text,text) from public,anon;
grant execute on function sri_ra_private.treat_v2(text,text,text,text,text,text), public.sri_ra_treat_v2(text,text,text,text,text,text) to authenticated;
