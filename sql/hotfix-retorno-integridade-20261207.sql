-- CANDIDATA: não aplicada. Validar em PostgreSQL isolado antes de promover.
BEGIN;
CREATE OR REPLACE FUNCTION private.sri_carry_task_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE prior public.daily_operator_tasks%rowtype; completed boolean;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(
  'sri-protocol-scope:'||(SELECT coalesce(s.team_id::text,'general') FROM public.daily_result_snapshots s WHERE s.id=NEW.snapshot_id)||':'||NEW.protocol_number,0));
 IF EXISTS(
  SELECT 1 FROM public.daily_operator_tasks newer
  JOIN public.daily_result_snapshots newer_snapshot ON newer_snapshot.id=newer.snapshot_id
  JOIN public.daily_result_snapshots target_snapshot ON target_snapshot.id=NEW.snapshot_id
  WHERE newer.protocol_number=NEW.protocol_number AND newer.operational_day>NEW.operational_day
  AND newer_snapshot.team_id IS NOT DISTINCT FROM target_snapshot.team_id
 ) THEN RAISE EXCEPTION 'Existe carteira de data posterior para este protocolo. Atualize a apuração antes de publicar'; END IF;
 SELECT task.* INTO prior FROM public.daily_operator_tasks task
 JOIN public.daily_result_snapshots old_snapshot ON old_snapshot.id=task.snapshot_id
 JOIN public.daily_result_snapshots new_snapshot ON new_snapshot.id=NEW.snapshot_id
 WHERE task.protocol_number=NEW.protocol_number AND task.snapshot_id<>NEW.snapshot_id
 AND task.operational_day<=NEW.operational_day
 AND old_snapshot.team_id IS NOT DISTINCT FROM new_snapshot.team_id
 AND (task.active OR task.work_status='completed_in_tool' OR private.sri_p03_status_sigo(task.treatment_status)=3)
 ORDER BY task.operational_day DESC,old_snapshot.created_at DESC,task.created_at DESC,task.id DESC LIMIT 1;
 IF NOT FOUND THEN RETURN NEW; END IF;
 completed:=prior.work_status='completed_in_tool' OR coalesce(private.sri_p03_status_sigo(prior.treatment_status)=3,false);
 IF prior.operator_user_id IS DISTINCT FROM NEW.operator_user_id
 AND (prior.work_status<>'pending' OR completed OR EXISTS(
  SELECT 1 FROM public.daily_operator_treatments h WHERE h.task_id=prior.id)) THEN
  RAISE EXCEPTION 'Protocolo com tratativa anterior: concilie o responsável antes de redistribuir';
 END IF;
 IF prior.operator_user_id=NEW.operator_user_id THEN
  NEW.carried_from_task_id:=prior.id;
  NEW.treatment_status:=prior.treatment_status;
  NEW.work_status:=CASE WHEN completed THEN 'completed_in_tool' ELSE prior.work_status END;
  NEW.completed_operational_day:=CASE WHEN completed THEN coalesce(prior.completed_operational_day,prior.operational_day) END;
  IF completed AND NEW.completed_operational_day<NEW.operational_day THEN NEW.active:=false; END IF;
  NEW.base_name:=coalesce(nullif(btrim(NEW.base_name),''),prior.base_name);
  NEW.area_name:=coalesce(nullif(btrim(NEW.area_name),''),prior.area_name);
 END IF;
 RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION private.sri_p03_preserve_open_tasks(p_snapshot uuid, p_day date, p_shift text, p_scope_team uuid, p_revision bigint)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_count integer:=0;
BEGIN
 IF EXISTS(
  SELECT 1 FROM public.daily_operator_tasks old
  JOIN public.daily_result_snapshots os ON os.id=old.snapshot_id
  JOIN public.daily_operator_tasks fresh ON fresh.snapshot_id=p_snapshot
       AND fresh.protocol_number=old.protocol_number
  WHERE old.snapshot_id<>p_snapshot AND old.active
   AND old.operational_day<=p_day
   AND os.team_id IS NOT DISTINCT FROM p_scope_team
   AND private.sri_p03_can_manage_task(old.operator_user_id,old.team_id)
   AND old.operator_user_id IS DISTINCT FROM fresh.operator_user_id
   AND (old.work_status<>'pending' OR EXISTS(
    SELECT 1 FROM public.daily_operator_treatments h WHERE h.task_id=old.id))
 ) THEN
  RAISE EXCEPTION 'Distribuição conflita com tratativa prévia: revisão manual obrigatória';
 END IF;
 WITH prior AS (
  SELECT DISTINCT ON(old.protocol_number) old.*
  FROM public.daily_operator_tasks old
  JOIN public.daily_result_snapshots os ON os.id=old.snapshot_id
  WHERE old.snapshot_id<>p_snapshot AND old.active
   AND old.operational_day<=p_day
   AND os.team_id IS NOT DISTINCT FROM p_scope_team
   AND private.sri_p03_can_manage_task(old.operator_user_id,old.team_id)
   AND old.work_status<>'completed_in_tool'
   AND private.sri_p03_status_sigo(old.treatment_status) IS DISTINCT FROM 3
   AND NOT EXISTS (SELECT 1 FROM public.daily_operator_tasks fresh
     WHERE fresh.snapshot_id=p_snapshot AND fresh.protocol_number=old.protocol_number)
  ORDER BY old.protocol_number,old.operational_day DESC,os.created_at DESC,old.created_at DESC,old.id DESC
 )
 INSERT INTO public.daily_operator_tasks
  (snapshot_id,team_id,operational_day,shift_label,protocol_number,operator_user_id,
   criticality,due_situation,sla_band,channel,source_status,work_status,
   treatment_status,active,distribution_revision,priority_reason,due_date,base_name,area_name,carried_from_task_id,is_special)
 SELECT p_snapshot,old.team_id,p_day,p_shift,old.protocol_number,old.operator_user_id,
  old.criticality,old.due_situation,old.sla_band,old.channel,old.source_status,
  old.work_status,old.treatment_status,true,p_revision,old.priority_reason,old.due_date,
  old.base_name,old.area_name,old.id,old.is_special
 FROM prior old JOIN public.profiles op ON op.id=old.operator_user_id
  AND op.role='operator' AND op.operational_status IN ('Ativo','Promovido')
 ON CONFLICT(snapshot_id,protocol_number) DO NOTHING;
 GET DIAGNOSTICS v_count=ROW_COUNT;
 UPDATE public.daily_operator_tasks t SET distribution_revision=p_revision,updated_at=now()
 WHERE t.snapshot_id=p_snapshot AND t.active AND t.distribution_revision<>p_revision
   AND private.sri_p03_can_manage_task(t.operator_user_id,t.team_id)
   AND t.work_status<>'completed_in_tool'
   AND private.sri_p03_status_sigo(t.treatment_status) IS DISTINCT FROM 3;
 IF v_count>0 THEN
  INSERT INTO public.audit_events(user_id,action,object_type,object_id,details)
  VALUES(auth.uid(),'P03_UNFINISHED_CARRIED','daily_result',p_snapshot::text,
    jsonb_build_object('day',p_day,'shift',p_shift,'carried',v_count,'revision',p_revision));
 END IF;
 RETURN v_count;
END; $function$;

CREATE OR REPLACE FUNCTION public.publish_general_operator_tasks(p_snapshot uuid, p_revision bigint, p_details jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 v_day date;v_shift text;v_state jsonb;v_revision bigint;v_latest uuid;
 v_assignment record;v_protocol text;v_opid text;v_user uuid;v_team uuid;
 v_role text;v_status text;v_supervisor uuid;v_num_teams integer;
 v_criticality text;v_detail jsonb;v_published integer:=0;v_changed integer:=0;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória'; END IF; IF NOT private.is_manager() AND NOT EXISTS(SELECT 1 FROM public.daily_result_snapshots snapshot WHERE snapshot.id=p_snapshot AND snapshot.imported_by=auth.uid()) THEN RAISE EXCEPTION 'Apuração geral fora do escopo autorizado'; END IF;
 IF NOT (private.is_manager() OR EXISTS(SELECT 1 FROM public.profiles p
  WHERE p.id=auth.uid() AND p.role IN ('supervisor','assistant'))) THEN
  RAISE EXCEPTION 'Publicação restrita à gestão e supervisão'; END IF;
 IF p_details IS NULL OR jsonb_typeof(p_details)<>'object' THEN
  RAISE EXCEPTION 'Detalhes inválidos';END IF;
 SELECT s.operational_day,s.shift_label,d.state,d.revision
 INTO v_day,v_shift,v_state,v_revision
 FROM public.daily_result_snapshots s JOIN public.daily_result_distributions d ON d.snapshot_id=s.id
 WHERE s.id=p_snapshot AND s.team_id IS NULL FOR SHARE OF d;
 IF NOT FOUND THEN RAISE EXCEPTION 'Resultado geral não publicado';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('sri-result-day:'||v_day::text,0));
 IF v_revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'A distribuição mudou: recarregue o resultado';END IF;
 IF EXISTS(SELECT 1 FROM public.sri_general_day_closures c WHERE c.operational_day=v_day)
  OR EXISTS(SELECT 1 FROM public.sri_result_day_closures c WHERE c.operational_day=v_day
   AND c.status IN('closed','closed_with_pending')) THEN
  RAISE EXCEPTION 'Dia operacional encerrado: distribuição bloqueada';END IF;
 SELECT s.id INTO v_latest FROM public.daily_result_snapshots s
 WHERE s.team_id IS NULL AND s.operational_day=v_day AND s.shift_label=v_shift
 ORDER BY s.created_at DESC,s.id DESC LIMIT 1;
 IF v_latest IS DISTINCT FROM p_snapshot THEN
  RAISE EXCEPTION 'Apuração geral anterior: recupere a importação mais recente';END IF;
 IF jsonb_typeof(v_state->'assignments') IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'Estrutura da distribuição inválida';END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(v_state->'assignments'))>15000 THEN
  RAISE EXCEPTION 'Limite de 15 mil atribuições por rodada excedido';END IF;
 -- Todos os vínculos são validados ANTES de efetuar qualquer INSERT.
 FOR v_assignment IN SELECT key,value FROM jsonb_each(v_state->'assignments') LOOP
  v_protocol:=btrim(v_assignment.key);v_opid:=v_assignment.value->>'opId';
  IF length(v_protocol) NOT BETWEEN 1 AND 100 OR v_opid IS NULL
    OR v_opid !~ '^acct:[0-9a-fA-F-]{36}$' THEN
    RAISE EXCEPTION 'Operador não cadastrado em protocolo: %',left(v_protocol,100);
  END IF;
  v_user:=substring(v_opid FROM 6)::uuid;
  SELECT p.role,p.operational_status,p.supervisor_id INTO v_role,v_status,v_supervisor
  FROM public.profiles p WHERE p.id=v_user;
  IF NOT FOUND OR v_role<>'operator' OR v_status NOT IN('Ativo','Promovido') THEN
    RAISE EXCEPTION 'Operador inativo ou inválido para o protocolo %',v_protocol; END IF;
  SELECT count(*),(array_agg(tm.team_id ORDER BY tm.team_id))[1] INTO v_num_teams,v_team
  FROM public.team_memberships tm JOIN public.teams t ON t.id=tm.team_id AND t.active
  WHERE tm.user_id=v_user;
  IF v_num_teams>1 THEN
    RAISE EXCEPTION 'Operador possui mais de uma equipe ativa; revise vínculo antes de distribuir'; END IF;
  IF EXISTS(SELECT 1 FROM public.daily_operator_tasks t WHERE t.operator_user_id=v_user AND t.active
    AND t.team_id IS DISTINCT FROM v_team AND private.sri_task_blocks_transfer(t.operational_day,t.team_id,t.shift_label)) THEN
    RAISE EXCEPTION 'Operador possui vínculo conflitante; a gestão deve revisar antes de distribuir'; END IF;
  IF NOT (private.is_manager() OR v_supervisor=(SELECT auth.uid())
   OR (v_team IS NOT NULL AND private.is_supervisor_of(v_team))) THEN
    RAISE EXCEPTION 'Operador fora da equipe sob responsabilidade da supervisão';END IF;
 END LOOP;
 FOR v_assignment IN SELECT key,value FROM jsonb_each(v_state->'assignments') LOOP
  v_protocol:=btrim(v_assignment.key);
  v_user:=substring(v_assignment.value->>'opId' FROM 6)::uuid;
  SELECT (array_agg(tm.team_id ORDER BY tm.team_id))[1] INTO v_team
  FROM public.team_memberships tm JOIN public.teams t ON t.id=tm.team_id AND t.active
  WHERE tm.user_id=v_user;
  IF v_team IS NOT NULL THEN
   -- Compatibilidade com FK de vínculo existente; só em equipe explicitamente cadastrada.
   INSERT INTO public.operator_links(team_id,user_id,operator_name,linked_by)
   VALUES(v_team,v_user,'USER:'||v_user::text,(SELECT auth.uid()))
   ON CONFLICT (team_id,user_id) DO NOTHING;
  END IF;
  v_detail:=COALESCE(p_details->v_protocol,'{}'::jsonb);
  IF jsonb_typeof(v_detail)<>'object' THEN v_detail:='{}'::jsonb;END IF;
  v_criticality:=COALESCE(NULLIF(v_state->'criticities'->v_protocol->>'value',''),
     NULLIF(v_detail->>'criticality',''));
  BEGIN
  INSERT INTO public.daily_operator_tasks
  (snapshot_id,team_id,operational_day,shift_label,protocol_number,operator_user_id,
   criticality,due_situation,sla_band,channel,source_status,distribution_revision,active,priority_reason,due_date,base_name,area_name)
  VALUES(p_snapshot,v_team,v_day,v_shift,v_protocol,v_user,
   left(v_criticality,80),left(v_detail->>'situation',80),left(v_detail->>'sla',50),
   left(v_detail->>'channel',80),
   left(v_detail->>'status',80),v_revision,true,private.sri_priority_reason(v_detail->>'priority_reason'),private.sri_priority_date(v_detail->>'due_date'),left(v_detail->>'base',120),left(v_detail->>'area',120))
  ON CONFLICT(snapshot_id,protocol_number) DO UPDATE SET
   operator_user_id=EXCLUDED.operator_user_id,team_id=EXCLUDED.team_id,
   criticality=EXCLUDED.criticality,priority_reason=EXCLUDED.priority_reason,due_date=EXCLUDED.due_date,due_situation=EXCLUDED.due_situation,
   sla_band=EXCLUDED.sla_band,channel=EXCLUDED.channel,
   source_status=COALESCE(EXCLUDED.source_status,daily_operator_tasks.source_status),base_name=COALESCE(EXCLUDED.base_name,daily_operator_tasks.base_name),area_name=COALESCE(EXCLUDED.area_name,daily_operator_tasks.area_name),
   active=CASE WHEN daily_operator_tasks.work_status='completed_in_tool' AND daily_operator_tasks.completed_operational_day<daily_operator_tasks.operational_day THEN false ELSE EXCLUDED.active END,
   distribution_revision=EXCLUDED.distribution_revision,
   updated_at=CASE WHEN ROW(daily_operator_tasks.operator_user_id,daily_operator_tasks.team_id,daily_operator_tasks.criticality,daily_operator_tasks.priority_reason,daily_operator_tasks.due_date,daily_operator_tasks.due_situation,daily_operator_tasks.sla_band,daily_operator_tasks.channel,daily_operator_tasks.source_status,daily_operator_tasks.base_name,daily_operator_tasks.area_name,daily_operator_tasks.active) IS DISTINCT FROM ROW(EXCLUDED.operator_user_id,EXCLUDED.team_id,EXCLUDED.criticality,EXCLUDED.priority_reason,EXCLUDED.due_date,EXCLUDED.due_situation,EXCLUDED.sla_band,EXCLUDED.channel,COALESCE(EXCLUDED.source_status,daily_operator_tasks.source_status),COALESCE(EXCLUDED.base_name,daily_operator_tasks.base_name),COALESCE(EXCLUDED.area_name,daily_operator_tasks.area_name),CASE WHEN daily_operator_tasks.work_status='completed_in_tool' AND daily_operator_tasks.completed_operational_day<daily_operator_tasks.operational_day THEN false ELSE EXCLUDED.active END) THEN clock_timestamp() ELSE daily_operator_tasks.updated_at END,
   work_status=public.daily_operator_tasks.work_status;
  EXCEPTION WHEN raise_exception THEN
   RAISE EXCEPTION 'Protocolo %: %',v_protocol,SQLERRM;
  END;
  v_published:=v_published+1;
 END LOOP;
 PERFORM private.sri_p03_preserve_open_tasks(p_snapshot,v_day,v_shift,NULL::uuid,v_revision);
 PERFORM private.sri_p03_apply_explicit_releases(p_snapshot,false);
 UPDATE public.daily_operator_tasks t SET active=false,updated_at=now()
 WHERE t.snapshot_id=p_snapshot AND t.active AND t.distribution_revision<>v_revision
 AND private.sri_p03_can_manage_task(t.operator_user_id,t.team_id);
 GET DIAGNOSTICS v_changed=ROW_COUNT;
 -- Versionamento: a nova rodada desativa a anterior SOMENTE deste turno/apuração geral.
 UPDATE public.daily_operator_tasks t SET active=false,updated_at=now()
 WHERE t.snapshot_id<>p_snapshot AND t.operational_day=v_day AND t.shift_label=v_shift
  AND t.active AND private.sri_p03_can_manage_task(t.operator_user_id,t.team_id)
  AND EXISTS(SELECT 1 FROM public.daily_result_snapshots s
    WHERE s.id=t.snapshot_id AND s.team_id IS NULL);
 INSERT INTO public.audit_events(user_id,action,object_type,object_id,details)
 VALUES((SELECT auth.uid()),'GENERAL_OPERATOR_TASKS_PUBLISHED','daily_result',p_snapshot::text,
  jsonb_build_object('revision',v_revision,'published',v_published,'prior_revision_removed',v_changed));
 RETURN jsonb_build_object('published',v_published,'unlinked',0,'revision',v_revision);
END;
$function$;

-- Somente agregados do snapshot autorizado, sem expor dados de outros operadores.
CREATE OR REPLACE FUNCTION private.sri_return_publication_state(p_snapshot uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE s public.daily_result_snapshots%rowtype; d public.daily_result_distributions%rowtype;
 actor_role text; published_revision bigint; assigned integer; delivered integer; historical_completed integer;
 missing integer; wrong_owner integer; inactive integer; outdated integer; carried integer; closed boolean; confirmed boolean;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 SELECT role INTO actor_role FROM public.profiles WHERE id=auth.uid();
 SELECT * INTO s FROM public.daily_result_snapshots WHERE id=p_snapshot AND team_id IS NULL;
 IF NOT FOUND OR NOT coalesce(private.is_manager() OR (s.imported_by=auth.uid() AND actor_role IN ('supervisor','assistant')),false) THEN
  RAISE EXCEPTION 'Apuração fora do escopo autorizado' USING ERRCODE='42501';
 END IF;
 SELECT * INTO d FROM public.daily_result_distributions WHERE snapshot_id=p_snapshot;
 closed:=EXISTS(SELECT 1 FROM public.sri_general_day_closures c WHERE c.operational_day=s.operational_day)
  OR EXISTS(SELECT 1 FROM public.sri_result_day_closures c WHERE c.operational_day=s.operational_day AND c.status IN ('closed','closed_with_pending'));
 IF d.snapshot_id IS NULL THEN RETURN jsonb_build_object('revision',0,'published_revision',0,'assigned',0,'delivered',0,'historical_completed',0,'missing',0,'wrong_owner',0,'inactive',0,'outdated',0,'carried',0,'confirmed',false,'closed',closed,'operational_day',s.operational_day); END IF;
 IF NOT coalesce(private.sri_p03_distribution_is_scoped(d.state),false) THEN RAISE EXCEPTION 'Distribuição fora do escopo autorizado' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(d.state->'assignments') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Estrutura da distribuição inválida'; END IF;
 SELECT coalesce(max((a.details->>'revision')::bigint),0) INTO published_revision FROM public.audit_events a
 WHERE a.action='GENERAL_OPERATOR_TASKS_PUBLISHED' AND a.object_id=p_snapshot::text AND a.details->>'revision' ~ '^[0-9]+$';
 SELECT count(*),
 count(*) FILTER(WHERE t.active AND j.value->>'opId'='acct:'||t.operator_user_id::text AND t.distribution_revision=d.revision),
 count(*) FILTER(WHERE NOT t.active AND t.work_status='completed_in_tool' AND t.completed_operational_day<t.operational_day AND j.value->>'opId'='acct:'||t.operator_user_id::text AND t.distribution_revision=d.revision),
 count(*) FILTER(WHERE t.id IS NULL),
 count(*) FILTER(WHERE t.id IS NOT NULL AND (j.value->>'opId') IS DISTINCT FROM ('acct:'||t.operator_user_id::text)),
 count(*) FILTER(WHERE t.id IS NOT NULL AND NOT t.active AND NOT coalesce(t.work_status='completed_in_tool' AND t.completed_operational_day<t.operational_day,false)),
 count(*) FILTER(WHERE t.id IS NOT NULL AND t.distribution_revision IS DISTINCT FROM d.revision)
 INTO assigned,delivered,historical_completed,missing,wrong_owner,inactive,outdated
 FROM jsonb_each(d.state->'assignments') j LEFT JOIN public.daily_operator_tasks t ON t.snapshot_id=p_snapshot AND t.protocol_number=j.key;
 SELECT count(*) INTO carried FROM public.daily_operator_tasks t WHERE t.snapshot_id=p_snapshot AND t.active AND NOT (d.state->'assignments' ? t.protocol_number);
 confirmed:=published_revision=d.revision AND assigned=delivered+historical_completed AND missing=0 AND wrong_owner=0 AND inactive=0 AND outdated=0;
 RETURN jsonb_build_object('revision',d.revision,'published_revision',published_revision,'assigned',assigned,'delivered',delivered,'historical_completed',historical_completed,'missing',missing,'wrong_owner',wrong_owner,'inactive',inactive,'outdated',outdated,'carried',carried,'confirmed',confirmed,'closed',closed,'operational_day',s.operational_day);
END $function$;
REVOKE ALL ON FUNCTION private.sri_return_publication_state(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.sri_return_publication_state(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.sri_return_publication_state(p_snapshot uuid)
RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path TO '' AS $function$
 SELECT private.sri_return_publication_state(p_snapshot);
$function$;
REVOKE ALL ON FUNCTION public.sri_return_publication_state(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sri_return_publication_state(uuid) TO authenticated;
-- A revisão, a publicação e a verificação participam da mesma transação.
-- SECURITY INVOKER mantém RLS e gatilhos de importação e de fechamento.
CREATE OR REPLACE FUNCTION public.sri_return_commit_distribution(p_snapshot uuid,p_expected bigint,p_state jsonb,p_details jsonb,p_hourly_token uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO '' AS $function$
DECLARE prior jsonb; current_state jsonb; rev bigint; day_key date; published jsonb; checked jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória' USING ERRCODE='42501'; END IF;
 IF p_expected IS NULL OR p_expected<0 OR jsonb_typeof(p_state) IS DISTINCT FROM 'object' OR jsonb_typeof(p_state->'assignments') IS DISTINCT FROM 'object' OR p_state->>'schema' IS DISTINCT FROM '1' OR jsonb_typeof(p_details) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Distribuição inválida'; END IF;
 SELECT operational_day INTO day_key FROM public.daily_result_snapshots WHERE id=p_snapshot AND team_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Apuração indisponível ou fora do escopo' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('sri-result-day:'||day_key::text,0));
 prior:=private.sri_return_publication_state(p_snapshot);
 rev:=(prior->>'revision')::bigint;
 SELECT state INTO current_state FROM public.daily_result_distributions WHERE snapshot_id=p_snapshot;
 IF rev IN (p_expected,p_expected+1) AND current_state=p_state AND (prior->>'confirmed')::boolean THEN RETURN prior||jsonb_build_object('published',(prior->>'assigned')::integer,'unlinked',0,'idempotent',true); END IF;
 IF rev<>p_expected THEN RAISE EXCEPTION 'A distribuição mudou em outra sessão. Recarregue antes de salvar' USING ERRCODE='40001'; END IF;
 IF (prior->>'closed')::boolean OR day_key<>(now() AT TIME ZONE 'America/Fortaleza')::date THEN RAISE EXCEPTION 'Dia encerrado ou anterior. Publicação não autorizada'; END IF;
 IF rev=0 THEN
  INSERT INTO public.daily_result_distributions(snapshot_id,state,revision,updated_by,sri_hourly_token)
  VALUES(p_snapshot,p_state,1,auth.uid(),p_hourly_token) RETURNING revision INTO rev;
 ELSE
  UPDATE public.daily_result_distributions SET state=p_state,revision=rev+1,updated_by=auth.uid()
  WHERE snapshot_id=p_snapshot AND revision=p_expected RETURNING revision INTO rev;
  IF NOT FOUND THEN RAISE EXCEPTION 'Revisão concorrente ou acesso negado. Recarregue antes de salvar' USING ERRCODE='40001'; END IF;
 END IF;
 published:=public.publish_general_operator_tasks(p_snapshot,rev,p_details);
 checked:=private.sri_return_publication_state(p_snapshot);
 IF NOT coalesce((checked->>'confirmed')::boolean,false) OR coalesce((published->>'unlinked')::integer,0)<>0 THEN RAISE EXCEPTION 'Conciliação da publicação falhou: % ausentes, % responsáveis divergentes, % inativos, % revisões divergentes. Distribuição revertida.',checked->>'missing',checked->>'wrong_owner',checked->>'inactive',checked->>'outdated'; END IF;
 RETURN published||checked;
END $function$;
REVOKE ALL ON FUNCTION public.sri_return_commit_distribution(uuid,bigint,jsonb,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sri_return_commit_distribution(uuid,bigint,jsonb,jsonb,uuid) TO authenticated;
COMMIT;
