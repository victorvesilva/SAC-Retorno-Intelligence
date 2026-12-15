-- Tempo Excedido: migração candidata, NÃO aplicada ao PRD.
-- Definições obtidas do catálogo de produção em 15/12/2026.
-- Pré-condição: versões exatas das funções; revisar diff se divergirem.
BEGIN;
ALTER TABLE public.daily_operator_tasks ADD COLUMN IF NOT EXISTS return_sla jsonb;
DO $guard$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.daily_operator_tasks'::regclass AND conname='sri_return_sla_shape') THEN
  ALTER TABLE public.daily_operator_tasks ADD CONSTRAINT sri_return_sla_shape CHECK (
   return_sla IS NULL OR (
    channel IS NOT DISTINCT FROM 'SAC RETORNO' AND jsonb_typeof(return_sla)='object'
    AND return_sla ?& ARRAY['status','reference','days']
    AND (return_sla - ARRAY['status','reference','days'])='{}'::jsonb
    AND (return_sla->'status'='null'::jsonb OR return_sla->>'status' IN ('TEMPO EXCEDIDO','NO PRAZO'))
    AND jsonb_typeof(return_sla->'reference')='string' AND return_sla->>'reference' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    AND (return_sla->'days'='null'::jsonb OR (jsonb_typeof(return_sla->'days')='number' AND return_sla->>'days' ~ '^-?[0-9]{1,9}$'))
    AND ((return_sla->'status'='null'::jsonb)=(return_sla->'days'='null'::jsonb))
   )
  ) NOT VALID;
 END IF;
END $guard$;
ALTER TABLE public.daily_operator_tasks VALIDATE CONSTRAINT sri_return_sla_shape;
COMMENT ON COLUMN public.daily_operator_tasks.return_sla IS 'Classificação do SLA interno do SAC Retorno na data de referência da apuração, independente do motivo de prioridade; NULL = não registrado ou não aplicável. Sem alteração de RLS.';
-- private.sri_my_daily_processed: preserva assinatura, owner, ACL e controles existentes.
DO $preflight0$ DECLARE actual text; BEGIN
 SELECT pg_get_functiondef(p.oid) INTO actual FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='sri_my_daily_processed' AND pg_get_function_identity_arguments(p.oid)=$args0$p_before text, p_limit integer$args0$;
 IF actual IS DISTINCT FROM $old0$CREATE OR REPLACE FUNCTION private.sri_my_daily_processed(p_before text DEFAULT NULL::text, p_limit integer DEFAULT 200)
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 WITH own_rows AS (
 SELECT DISTINCT ON(t.protocol_number) t.id,t.protocol_number,t.base_name,t.area_name,t.criticality,t.priority_reason,t.due_date,t.due_situation,t.sla_band,t.channel,t.shift_label,t.work_status,t.treatment_status,t.updated_at,t.active,t.operational_day
 FROM public.daily_operator_tasks t
 WHERE t.operator_user_id=auth.uid()
 AND t.operational_day=(now() AT TIME ZONE 'America/Fortaleza')::date
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='operator' AND p.operational_status IN ('Ativo','Promovido'))
 AND EXISTS(SELECT 1 FROM public.daily_operator_treatments h WHERE h.task_id=t.id AND h.actor_id=auth.uid())
 AND NOT EXISTS(SELECT 1 FROM public.daily_operator_tasks a WHERE a.protocol_number=t.protocol_number AND a.operational_day=t.operational_day AND a.active AND a.operator_user_id=auth.uid())
 ORDER BY t.protocol_number,t.updated_at DESC,t.id DESC
 ) SELECT to_jsonb(x) FROM own_rows x WHERE x.active=false AND private.sri_p03_is_completed(x.work_status,x.treatment_status) AND (p_before IS NULL OR x.protocol_number>p_before)
 ORDER BY x.protocol_number LIMIT greatest(1,least(coalesce(p_limit,200),200))
$function$
$old0$ AND actual IS DISTINCT FROM $new0$CREATE OR REPLACE FUNCTION private.sri_my_daily_processed(p_before text DEFAULT NULL::text, p_limit integer DEFAULT 200)
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 WITH own_rows AS (
 SELECT DISTINCT ON(t.protocol_number) t.id,t.protocol_number,t.base_name,t.area_name,t.criticality,t.priority_reason,t.due_date,t.due_situation,t.sla_band,t.channel,t.shift_label,t.work_status,t.treatment_status,t.updated_at,t.active,t.operational_day,t.return_sla
 FROM public.daily_operator_tasks t
 WHERE t.operator_user_id=auth.uid()
 AND t.operational_day=(now() AT TIME ZONE 'America/Fortaleza')::date
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='operator' AND p.operational_status IN ('Ativo','Promovido'))
 AND EXISTS(SELECT 1 FROM public.daily_operator_treatments h WHERE h.task_id=t.id AND h.actor_id=auth.uid())
 AND NOT EXISTS(SELECT 1 FROM public.daily_operator_tasks a WHERE a.protocol_number=t.protocol_number AND a.operational_day=t.operational_day AND a.active AND a.operator_user_id=auth.uid())
 ORDER BY t.protocol_number,t.updated_at DESC,t.id DESC
 ) SELECT to_jsonb(x) FROM own_rows x WHERE x.active=false AND private.sri_p03_is_completed(x.work_status,x.treatment_status) AND (p_before IS NULL OR x.protocol_number>p_before)
 ORDER BY x.protocol_number LIMIT greatest(1,least(coalesce(p_limit,200),200))
$function$
$new0$ THEN RAISE EXCEPTION 'Versão divergente: private.sri_my_daily_processed. Revise a migração antes de aplicar.'; END IF;
END $preflight0$;
CREATE OR REPLACE FUNCTION private.sri_my_daily_processed(p_before text DEFAULT NULL::text, p_limit integer DEFAULT 200)
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 WITH own_rows AS (
 SELECT DISTINCT ON(t.protocol_number) t.id,t.protocol_number,t.base_name,t.area_name,t.criticality,t.priority_reason,t.due_date,t.due_situation,t.sla_band,t.channel,t.shift_label,t.work_status,t.treatment_status,t.updated_at,t.active,t.operational_day,t.return_sla
 FROM public.daily_operator_tasks t
 WHERE t.operator_user_id=auth.uid()
 AND t.operational_day=(now() AT TIME ZONE 'America/Fortaleza')::date
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role='operator' AND p.operational_status IN ('Ativo','Promovido'))
 AND EXISTS(SELECT 1 FROM public.daily_operator_treatments h WHERE h.task_id=t.id AND h.actor_id=auth.uid())
 AND NOT EXISTS(SELECT 1 FROM public.daily_operator_tasks a WHERE a.protocol_number=t.protocol_number AND a.operational_day=t.operational_day AND a.active AND a.operator_user_id=auth.uid())
 ORDER BY t.protocol_number,t.updated_at DESC,t.id DESC
 ) SELECT to_jsonb(x) FROM own_rows x WHERE x.active=false AND private.sri_p03_is_completed(x.work_status,x.treatment_status) AND (p_before IS NULL OR x.protocol_number>p_before)
 ORDER BY x.protocol_number LIMIT greatest(1,least(coalesce(p_limit,200),200))
$function$;

-- private.sri_p03_preserve_open_tasks: preserva assinatura, owner, ACL e controles existentes.
DO $preflight1$ DECLARE actual text; BEGIN
 SELECT pg_get_functiondef(p.oid) INTO actual FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='sri_p03_preserve_open_tasks' AND pg_get_function_identity_arguments(p.oid)=$args1$p_snapshot uuid, p_day date, p_shift text, p_scope_team uuid, p_revision bigint$args1$;
 IF actual IS DISTINCT FROM $old1$CREATE OR REPLACE FUNCTION private.sri_p03_preserve_open_tasks(p_snapshot uuid, p_day date, p_shift text, p_scope_team uuid, p_revision bigint)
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
END; $function$
$old1$ AND actual IS DISTINCT FROM $new1$CREATE OR REPLACE FUNCTION private.sri_p03_preserve_open_tasks(p_snapshot uuid, p_day date, p_shift text, p_scope_team uuid, p_revision bigint)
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
   treatment_status,active,distribution_revision,priority_reason,due_date,base_name,area_name,carried_from_task_id,is_special,return_sla)
 SELECT p_snapshot,old.team_id,p_day,p_shift,old.protocol_number,old.operator_user_id,
  old.criticality,old.due_situation,old.sla_band,old.channel,old.source_status,
  old.work_status,old.treatment_status,true,p_revision,old.priority_reason,old.due_date,
  old.base_name,old.area_name,old.id,old.is_special,old.return_sla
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
END; $function$
$new1$ THEN RAISE EXCEPTION 'Versão divergente: private.sri_p03_preserve_open_tasks. Revise a migração antes de aplicar.'; END IF;
END $preflight1$;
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
   treatment_status,active,distribution_revision,priority_reason,due_date,base_name,area_name,carried_from_task_id,is_special,return_sla)
 SELECT p_snapshot,old.team_id,p_day,p_shift,old.protocol_number,old.operator_user_id,
  old.criticality,old.due_situation,old.sla_band,old.channel,old.source_status,
  old.work_status,old.treatment_status,true,p_revision,old.priority_reason,old.due_date,
  old.base_name,old.area_name,old.id,old.is_special,old.return_sla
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

-- private.sri_p03_reopen_task: preserva assinatura, owner, ACL e controles existentes.
DO $preflight2$ DECLARE actual text; BEGIN
 SELECT pg_get_functiondef(p.oid) INTO actual FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='sri_p03_reopen_task' AND pg_get_function_identity_arguments(p.oid)=$args2$p_task uuid, p_expected timestamp with time zone, p_reason text$args2$;
 IF actual IS DISTINCT FROM $old2$CREATE OR REPLACE FUNCTION private.sri_p03_reopen_task(p_task uuid, p_expected timestamp with time zone, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE original public.daily_operator_tasks%rowtype; target public.daily_result_snapshots%rowtype;
 scope_team uuid; latest uuid; current_day date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
 target_task uuid; reason text:=btrim(p_reason,E' \t\n\r'); revision bigint; changed public.daily_operator_tasks%rowtype;
BEGIN
 IF NOT private.is_manager() THEN RAISE EXCEPTION 'Reabertura exclusiva de Administrador ou Gestor'; END IF;
 IF reason IS NULL OR length(reason) NOT BETWEEN 1 AND 1500 THEN RAISE EXCEPTION 'Justificativa obrigatória, com até 1.500 caracteres'; END IF;
 SELECT * INTO original FROM public.daily_operator_tasks WHERE id=p_task;
 IF NOT FOUND THEN RAISE EXCEPTION 'Protocolo indisponível'; END IF;
 SELECT team_id INTO scope_team FROM public.daily_result_snapshots WHERE id=original.snapshot_id;
 PERFORM pg_advisory_xact_lock(hashtextextended('sri-result-day:'||current_day::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended('sri-protocol-scope:'||coalesce(scope_team::text,'general')||':'||original.protocol_number,0));
 SELECT * INTO original FROM public.daily_operator_tasks WHERE id=p_task FOR UPDATE;
 IF p_expected IS NULL OR original.updated_at IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Protocolo alterado. Consulte novamente antes de reabrir'; END IF;
 SELECT task.id INTO latest FROM public.daily_operator_tasks task JOIN public.daily_result_snapshots snapshot ON snapshot.id=task.snapshot_id
 WHERE task.protocol_number=original.protocol_number AND snapshot.team_id IS NOT DISTINCT FROM scope_team
 AND task.operational_day<=current_day
 ORDER BY task.operational_day DESC,snapshot.created_at DESC,snapshot.id DESC,task.id DESC LIMIT 1;
 IF latest IS DISTINCT FROM p_task THEN RAISE EXCEPTION 'Há atribuição mais recente. Consulte novamente o protocolo'; END IF;
 IF original.work_status<>'completed_in_tool' AND private.sri_p03_status_sigo(original.treatment_status) IS DISTINCT FROM 3
 THEN RAISE EXCEPTION 'O protocolo não está concluído na ferramenta'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=original.operator_user_id AND role='operator' AND operational_status IN ('Ativo','Promovido'))
 THEN RAISE EXCEPTION 'O responsável está indisponível. Revise seu cadastro antes da reabertura'; END IF;
 SELECT snapshot.* INTO target FROM public.daily_result_snapshots snapshot
 JOIN public.daily_result_distributions distribution ON distribution.snapshot_id=snapshot.id
 WHERE snapshot.operational_day=current_day AND snapshot.team_id IS NOT DISTINCT FROM scope_team
 ORDER BY snapshot.created_at DESC,snapshot.id DESC LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION 'Publique a apuração do dia para receber o protocolo reaberto'; END IF;
 IF EXISTS(SELECT 1 FROM public.sri_general_day_closures WHERE operational_day=current_day)
 OR EXISTS(SELECT 1 FROM public.sri_result_day_closures WHERE operational_day=current_day AND status IN ('closed','closed_with_pending'))
 OR EXISTS(SELECT 1 FROM public.sri_result_shift_closures WHERE operational_day=current_day AND team_id=original.team_id AND shift_label=target.shift_label AND status='closed')
 THEN RAISE EXCEPTION 'Dia ou turno encerrado. Faça a reabertura autorizada do período antes de reabrir o protocolo'; END IF;
 SELECT id INTO target_task FROM public.daily_operator_tasks WHERE snapshot_id=target.id AND protocol_number=original.protocol_number;
 IF target_task IS NULL THEN
  SELECT distribution.revision INTO revision FROM public.daily_result_distributions distribution WHERE snapshot_id=target.id;
  INSERT INTO public.daily_operator_tasks(snapshot_id,team_id,operational_day,shift_label,protocol_number,operator_user_id,
   criticality,due_situation,sla_band,channel,source_status,work_status,treatment_status,active,distribution_revision,priority_reason,due_date,base_name,area_name)
  VALUES(target.id,original.team_id,current_day,target.shift_label,original.protocol_number,original.operator_user_id,
   original.criticality,original.due_situation,original.sla_band,original.channel,original.source_status,
   original.work_status,original.treatment_status,false,revision,original.priority_reason,original.due_date,original.base_name,original.area_name)
  RETURNING id INTO target_task;
 END IF;
 INSERT INTO private.sri_p03_reopen_permits(task_id,actor_id,transaction_id) VALUES(target_task,auth.uid(),txid_current())
 ON CONFLICT(task_id) DO UPDATE SET actor_id=EXCLUDED.actor_id,transaction_id=EXCLUDED.transaction_id;
 UPDATE public.daily_operator_tasks SET active=true,work_status='pending',treatment_status=NULL,completed_operational_day=NULL,updated_at=clock_timestamp()
 WHERE id=target_task RETURNING * INTO changed;
 INSERT INTO public.audit_events(user_id,action,object_type,object_id,details)
 VALUES(auth.uid(),'TASK_REOPENED','daily_operator_task',changed.id::text,
  jsonb_build_object('reason',reason,'previous_task_id',original.id,'previous_treatment_status',original.treatment_status,
   'previous_value',original.work_status,'new_value','pending','source_status_preserved',original.source_status));
 RETURN jsonb_build_object('id',changed.id,'protocol_number',changed.protocol_number,'work_status',changed.work_status,'updated_at',changed.updated_at);
END $function$
$old2$ AND actual IS DISTINCT FROM $new2$CREATE OR REPLACE FUNCTION private.sri_p03_reopen_task(p_task uuid, p_expected timestamp with time zone, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE original public.daily_operator_tasks%rowtype; target public.daily_result_snapshots%rowtype;
 scope_team uuid; latest uuid; current_day date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
 target_task uuid; reason text:=btrim(p_reason,E' \t\n\r'); revision bigint; changed public.daily_operator_tasks%rowtype;
BEGIN
 IF NOT private.is_manager() THEN RAISE EXCEPTION 'Reabertura exclusiva de Administrador ou Gestor'; END IF;
 IF reason IS NULL OR length(reason) NOT BETWEEN 1 AND 1500 THEN RAISE EXCEPTION 'Justificativa obrigatória, com até 1.500 caracteres'; END IF;
 SELECT * INTO original FROM public.daily_operator_tasks WHERE id=p_task;
 IF NOT FOUND THEN RAISE EXCEPTION 'Protocolo indisponível'; END IF;
 SELECT team_id INTO scope_team FROM public.daily_result_snapshots WHERE id=original.snapshot_id;
 PERFORM pg_advisory_xact_lock(hashtextextended('sri-result-day:'||current_day::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended('sri-protocol-scope:'||coalesce(scope_team::text,'general')||':'||original.protocol_number,0));
 SELECT * INTO original FROM public.daily_operator_tasks WHERE id=p_task FOR UPDATE;
 IF p_expected IS NULL OR original.updated_at IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Protocolo alterado. Consulte novamente antes de reabrir'; END IF;
 SELECT task.id INTO latest FROM public.daily_operator_tasks task JOIN public.daily_result_snapshots snapshot ON snapshot.id=task.snapshot_id
 WHERE task.protocol_number=original.protocol_number AND snapshot.team_id IS NOT DISTINCT FROM scope_team
 AND task.operational_day<=current_day
 ORDER BY task.operational_day DESC,snapshot.created_at DESC,snapshot.id DESC,task.id DESC LIMIT 1;
 IF latest IS DISTINCT FROM p_task THEN RAISE EXCEPTION 'Há atribuição mais recente. Consulte novamente o protocolo'; END IF;
 IF original.work_status<>'completed_in_tool' AND private.sri_p03_status_sigo(original.treatment_status) IS DISTINCT FROM 3
 THEN RAISE EXCEPTION 'O protocolo não está concluído na ferramenta'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=original.operator_user_id AND role='operator' AND operational_status IN ('Ativo','Promovido'))
 THEN RAISE EXCEPTION 'O responsável está indisponível. Revise seu cadastro antes da reabertura'; END IF;
 SELECT snapshot.* INTO target FROM public.daily_result_snapshots snapshot
 JOIN public.daily_result_distributions distribution ON distribution.snapshot_id=snapshot.id
 WHERE snapshot.operational_day=current_day AND snapshot.team_id IS NOT DISTINCT FROM scope_team
 ORDER BY snapshot.created_at DESC,snapshot.id DESC LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION 'Publique a apuração do dia para receber o protocolo reaberto'; END IF;
 IF EXISTS(SELECT 1 FROM public.sri_general_day_closures WHERE operational_day=current_day)
 OR EXISTS(SELECT 1 FROM public.sri_result_day_closures WHERE operational_day=current_day AND status IN ('closed','closed_with_pending'))
 OR EXISTS(SELECT 1 FROM public.sri_result_shift_closures WHERE operational_day=current_day AND team_id=original.team_id AND shift_label=target.shift_label AND status='closed')
 THEN RAISE EXCEPTION 'Dia ou turno encerrado. Faça a reabertura autorizada do período antes de reabrir o protocolo'; END IF;
 SELECT id INTO target_task FROM public.daily_operator_tasks WHERE snapshot_id=target.id AND protocol_number=original.protocol_number;
 IF target_task IS NULL THEN
  SELECT distribution.revision INTO revision FROM public.daily_result_distributions distribution WHERE snapshot_id=target.id;
  INSERT INTO public.daily_operator_tasks(snapshot_id,team_id,operational_day,shift_label,protocol_number,operator_user_id,
   criticality,due_situation,sla_band,channel,source_status,work_status,treatment_status,active,distribution_revision,priority_reason,due_date,base_name,area_name,return_sla)
  VALUES(target.id,original.team_id,current_day,target.shift_label,original.protocol_number,original.operator_user_id,
   original.criticality,original.due_situation,original.sla_band,original.channel,original.source_status,
   original.work_status,original.treatment_status,false,revision,original.priority_reason,original.due_date,original.base_name,original.area_name,original.return_sla)
  RETURNING id INTO target_task;
 END IF;
 INSERT INTO private.sri_p03_reopen_permits(task_id,actor_id,transaction_id) VALUES(target_task,auth.uid(),txid_current())
 ON CONFLICT(task_id) DO UPDATE SET actor_id=EXCLUDED.actor_id,transaction_id=EXCLUDED.transaction_id;
 UPDATE public.daily_operator_tasks SET active=true,work_status='pending',treatment_status=NULL,completed_operational_day=NULL,updated_at=clock_timestamp()
 WHERE id=target_task RETURNING * INTO changed;
 INSERT INTO public.audit_events(user_id,action,object_type,object_id,details)
 VALUES(auth.uid(),'TASK_REOPENED','daily_operator_task',changed.id::text,
  jsonb_build_object('reason',reason,'previous_task_id',original.id,'previous_treatment_status',original.treatment_status,
   'previous_value',original.work_status,'new_value','pending','source_status_preserved',original.source_status));
 RETURN jsonb_build_object('id',changed.id,'protocol_number',changed.protocol_number,'work_status',changed.work_status,'updated_at',changed.updated_at);
END $function$
$new2$ THEN RAISE EXCEPTION 'Versão divergente: private.sri_p03_reopen_task. Revise a migração antes de aplicar.'; END IF;
END $preflight2$;
CREATE OR REPLACE FUNCTION private.sri_p03_reopen_task(p_task uuid, p_expected timestamp with time zone, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE original public.daily_operator_tasks%rowtype; target public.daily_result_snapshots%rowtype;
 scope_team uuid; latest uuid; current_day date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
 target_task uuid; reason text:=btrim(p_reason,E' \t\n\r'); revision bigint; changed public.daily_operator_tasks%rowtype;
BEGIN
 IF NOT private.is_manager() THEN RAISE EXCEPTION 'Reabertura exclusiva de Administrador ou Gestor'; END IF;
 IF reason IS NULL OR length(reason) NOT BETWEEN 1 AND 1500 THEN RAISE EXCEPTION 'Justificativa obrigatória, com até 1.500 caracteres'; END IF;
 SELECT * INTO original FROM public.daily_operator_tasks WHERE id=p_task;
 IF NOT FOUND THEN RAISE EXCEPTION 'Protocolo indisponível'; END IF;
 SELECT team_id INTO scope_team FROM public.daily_result_snapshots WHERE id=original.snapshot_id;
 PERFORM pg_advisory_xact_lock(hashtextextended('sri-result-day:'||current_day::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended('sri-protocol-scope:'||coalesce(scope_team::text,'general')||':'||original.protocol_number,0));
 SELECT * INTO original FROM public.daily_operator_tasks WHERE id=p_task FOR UPDATE;
 IF p_expected IS NULL OR original.updated_at IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Protocolo alterado. Consulte novamente antes de reabrir'; END IF;
 SELECT task.id INTO latest FROM public.daily_operator_tasks task JOIN public.daily_result_snapshots snapshot ON snapshot.id=task.snapshot_id
 WHERE task.protocol_number=original.protocol_number AND snapshot.team_id IS NOT DISTINCT FROM scope_team
 AND task.operational_day<=current_day
 ORDER BY task.operational_day DESC,snapshot.created_at DESC,snapshot.id DESC,task.id DESC LIMIT 1;
 IF latest IS DISTINCT FROM p_task THEN RAISE EXCEPTION 'Há atribuição mais recente. Consulte novamente o protocolo'; END IF;
 IF original.work_status<>'completed_in_tool' AND private.sri_p03_status_sigo(original.treatment_status) IS DISTINCT FROM 3
 THEN RAISE EXCEPTION 'O protocolo não está concluído na ferramenta'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=original.operator_user_id AND role='operator' AND operational_status IN ('Ativo','Promovido'))
 THEN RAISE EXCEPTION 'O responsável está indisponível. Revise seu cadastro antes da reabertura'; END IF;
 SELECT snapshot.* INTO target FROM public.daily_result_snapshots snapshot
 JOIN public.daily_result_distributions distribution ON distribution.snapshot_id=snapshot.id
 WHERE snapshot.operational_day=current_day AND snapshot.team_id IS NOT DISTINCT FROM scope_team
 ORDER BY snapshot.created_at DESC,snapshot.id DESC LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION 'Publique a apuração do dia para receber o protocolo reaberto'; END IF;
 IF EXISTS(SELECT 1 FROM public.sri_general_day_closures WHERE operational_day=current_day)
 OR EXISTS(SELECT 1 FROM public.sri_result_day_closures WHERE operational_day=current_day AND status IN ('closed','closed_with_pending'))
 OR EXISTS(SELECT 1 FROM public.sri_result_shift_closures WHERE operational_day=current_day AND team_id=original.team_id AND shift_label=target.shift_label AND status='closed')
 THEN RAISE EXCEPTION 'Dia ou turno encerrado. Faça a reabertura autorizada do período antes de reabrir o protocolo'; END IF;
 SELECT id INTO target_task FROM public.daily_operator_tasks WHERE snapshot_id=target.id AND protocol_number=original.protocol_number;
 IF target_task IS NULL THEN
  SELECT distribution.revision INTO revision FROM public.daily_result_distributions distribution WHERE snapshot_id=target.id;
  INSERT INTO public.daily_operator_tasks(snapshot_id,team_id,operational_day,shift_label,protocol_number,operator_user_id,
   criticality,due_situation,sla_band,channel,source_status,work_status,treatment_status,active,distribution_revision,priority_reason,due_date,base_name,area_name,return_sla)
  VALUES(target.id,original.team_id,current_day,target.shift_label,original.protocol_number,original.operator_user_id,
   original.criticality,original.due_situation,original.sla_band,original.channel,original.source_status,
   original.work_status,original.treatment_status,false,revision,original.priority_reason,original.due_date,original.base_name,original.area_name,original.return_sla)
  RETURNING id INTO target_task;
 END IF;
 INSERT INTO private.sri_p03_reopen_permits(task_id,actor_id,transaction_id) VALUES(target_task,auth.uid(),txid_current())
 ON CONFLICT(task_id) DO UPDATE SET actor_id=EXCLUDED.actor_id,transaction_id=EXCLUDED.transaction_id;
 UPDATE public.daily_operator_tasks SET active=true,work_status='pending',treatment_status=NULL,completed_operational_day=NULL,updated_at=clock_timestamp()
 WHERE id=target_task RETURNING * INTO changed;
 INSERT INTO public.audit_events(user_id,action,object_type,object_id,details)
 VALUES(auth.uid(),'TASK_REOPENED','daily_operator_task',changed.id::text,
  jsonb_build_object('reason',reason,'previous_task_id',original.id,'previous_treatment_status',original.treatment_status,
   'previous_value',original.work_status,'new_value','pending','source_status_preserved',original.source_status));
 RETURN jsonb_build_object('id',changed.id,'protocol_number',changed.protocol_number,'work_status',changed.work_status,'updated_at',changed.updated_at);
END $function$;

-- private.sri_p03_reporting_page: preserva assinatura, owner, ACL e controles existentes.
DO $preflight3$ DECLARE actual text; BEGIN
 SELECT pg_get_functiondef(p.oid) INTO actual FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='private' AND p.proname='sri_p03_reporting_page' AND pg_get_function_identity_arguments(p.oid)=$args3$p_from date, p_to date, p_after text$args3$;
 IF actual IS DISTINCT FROM $old3$CREATE OR REPLACE FUNCTION private.sri_p03_reporting_page(p_from date, p_to date, p_after text DEFAULT NULL::text)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE viewer_role text; start_at timestamptz; end_at timestamptz;
BEGIN
 SELECT role INTO viewer_role FROM public.profiles WHERE id=auth.uid();
 IF viewer_role IS NULL OR viewer_role NOT IN ('admin','manager','supervisor','assistant') THEN RAISE EXCEPTION 'Relatórios restritos à gestão'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<p_from OR p_to-p_from>92 THEN RAISE EXCEPTION 'Selecione até 93 dias'; END IF;
 start_at:=p_from::timestamp AT TIME ZONE 'America/Sao_Paulo';end_at:=(p_to+1)::timestamp AT TIME ZONE 'America/Sao_Paulo';
 RETURN QUERY
 WITH scoped_tasks AS MATERIALIZED (
  SELECT t.*,tm.name AS team_name,p.full_name AS operator_name FROM public.daily_operator_tasks t
  LEFT JOIN public.teams tm ON tm.id=t.team_id LEFT JOIN public.profiles p ON p.id=t.operator_user_id
  WHERE (viewer_role IN ('admin','manager') OR (t.team_id IS NOT NULL AND private.is_supervisor_of(t.team_id)))
 ), events AS (
  SELECT 'A:'||t.id::text AS cursor_key,jsonb_build_object('kind','assignment','id',t.id,'day',t.operational_day,
   'at',t.created_at,'protocol',t.protocol_number,'team_id',t.team_id,'team',t.team_name,'operator_id',t.operator_user_id,
   'operator',t.operator_name,'base',t.base_name,'area',t.area_name,'sla',t.sla_band,'criticality',t.criticality,
   'due_situation',t.due_situation,'due_date',t.due_date,'channel',t.channel,'source_status',t.source_status,
   'work_status',t.work_status,'status',t.treatment_status,'active',t.active,
   'state_reference','Estado armazenado da atribuição; conclusões do período são calculadas pelos eventos') AS payload
  FROM scoped_tasks t WHERE t.operational_day BETWEEN p_from AND p_to AND (t.completed_operational_day IS NULL OR t.completed_operational_day>=t.operational_day)
  UNION ALL
  SELECT 'H:'||lpad(h.id::text,20,'0'),jsonb_build_object('kind','treatment','id',h.id::text,
   'day',(h.created_at AT TIME ZONE 'America/Sao_Paulo')::date,'at',h.created_at,'protocol',coalesce(h.event_context->>'protocol_number',t.protocol_number),
   'team_id',coalesce((h.event_context->>'team_id')::uuid,t.team_id),'team',coalesce(h.event_context->>'team_name',t.team_name),
   'operator_id',h.actor_id,'operator',coalesce(h.event_context->>'actor_name',p.full_name),
   'base',h.event_context->>'base_name','area',h.event_context->>'area_name','status',h.action,
   'sla',h.event_context->>'sla_band','criticality',h.event_context->>'criticality','context_available',h.event_context IS NOT NULL)
  FROM public.daily_operator_treatments h JOIN scoped_tasks t ON t.id=h.task_id LEFT JOIN public.profiles p ON p.id=h.actor_id
  WHERE h.created_at>=start_at AND h.created_at<end_at
   AND (viewer_role IN ('admin','manager') OR private.is_supervisor_of(coalesce((h.event_context->>'team_id')::uuid,t.team_id)))
  UNION ALL
  SELECT 'I:'||s.id::text,jsonb_build_object('kind','import','id',s.id,'day',s.operational_day,'at',s.created_at,
   'team_id',s.team_id,'team',tm.name,'operator_id',s.imported_by,'operator',p.full_name,'shift',s.shift_label,
   'protocol_count',s.protocol_count,'indicators',s.indicators)
  FROM public.daily_result_snapshots s LEFT JOIN public.teams tm ON tm.id=s.team_id LEFT JOIN public.profiles p ON p.id=s.imported_by
  WHERE s.operational_day BETWEEN p_from AND p_to AND (viewer_role IN ('admin','manager') OR
   (s.team_id IS NOT NULL AND private.is_supervisor_of(s.team_id)) OR (s.team_id IS NULL AND s.imported_by=auth.uid()))
  UNION ALL
  SELECT 'R:'||lpad(r.id::text,20,'0'),jsonb_build_object('kind','reconciliation','id',r.id::text,
   'day',(r.observed_at AT TIME ZONE 'America/Sao_Paulo')::date,'at',r.observed_at,'protocol',r.protocol_number,
   'team_id',r.team_id,'team',tm.name,'operator_id',r.operator_id,'operator',p.full_name,'base',r.base_name,'area',r.area_name,
   'previous',r.previous_source,'source_status',r.current_source,'status',r.manual_status,'decision',r.decision,
   'decision_at',r.decided_at,'justification',r.justification,'event_kind',r.event_kind)
  FROM private.sri_status_reconciliation r LEFT JOIN public.teams tm ON tm.id=r.team_id LEFT JOIN public.profiles p ON p.id=r.operator_id
  WHERE r.observed_at>=start_at AND r.observed_at<end_at AND (viewer_role IN ('admin','manager') OR
   (r.team_id IS NOT NULL AND private.is_supervisor_of(r.team_id)))
  UNION ALL
  SELECT 'C:team:'||c.id::text,jsonb_build_object('kind','closure','id','team:'||c.id::text,
   'day',c.operational_day,'at',c.closed_at,'team_id',c.team_id,'team',tm.name,'shift',c.shift_label,
   'status',c.status,'reopened_at',c.reopened_at,'justification',c.reopen_reason)
  FROM public.sri_result_shift_closures c LEFT JOIN public.teams tm ON tm.id=c.team_id
  WHERE c.operational_day BETWEEN p_from AND p_to AND (viewer_role IN ('admin','manager') OR private.is_supervisor_of(c.team_id))
  UNION ALL
  SELECT 'C:general:'||c.operational_day::text,jsonb_build_object('kind','closure','id','general:'||c.operational_day::text,
   'day',c.operational_day,'at',c.closed_at,'status',c.status,'protocol_count',c.protocol_count,'scope','general')
  FROM public.sri_general_day_closures c WHERE c.operational_day BETWEEN p_from AND p_to AND viewer_role IN ('admin','manager')
  UNION ALL
  SELECT 'V:'||lpad(e.id::text,20,'0'),jsonb_build_object('kind','movement','id',e.id::text,
   'day',(e.occurred_at AT TIME ZONE 'America/Sao_Paulo')::date,'at',e.occurred_at,
   'protocol',coalesce(e.details->>'event_protocol',t.protocol_number),'team_id',coalesce((e.details->>'event_team_id')::uuid,t.team_id),
   'team',coalesce(e.details->>'event_team_name',tm.name),'assigned_operator_id',coalesce(e.details->>'event_operator_id',t.operator_user_id::text),
   'assigned_operator',coalesce(e.details->>'event_operator_name',t.operator_name),'operator_id',e.user_id,'operator',coalesce(e.details->>'actor_name_at_event',p.full_name),
   'base',e.details->>'event_base','area',e.details->>'event_area','action',e.action,
   'previous',coalesce(e.details->>'previous_treatment_status',e.details->>'previous_value'),
   'status',coalesce(e.details->>'treatment_status',e.details->>'new_value'),
   'justification',coalesce(e.details->>'reason',e.details->>'justification'),'origin',e.details->>'event_origin')
  FROM public.audit_events e LEFT JOIN scoped_tasks t ON e.object_type='daily_operator_task' AND e.object_id=t.id::text
  LEFT JOIN public.teams tm ON tm.id=coalesce((e.details->>'event_team_id')::uuid,t.team_id) LEFT JOIN public.profiles p ON p.id=e.user_id
  WHERE e.occurred_at>=start_at AND e.occurred_at<end_at AND (viewer_role IN ('admin','manager') OR
   private.is_supervisor_of(coalesce((e.details->>'event_team_id')::uuid,t.team_id)))
 )
 SELECT payload||jsonb_build_object('cursor',cursor_key) FROM events
 WHERE p_after IS NULL OR cursor_key>p_after ORDER BY cursor_key LIMIT 400;
END $function$
$old3$ AND actual IS DISTINCT FROM $new3$CREATE OR REPLACE FUNCTION private.sri_p03_reporting_page(p_from date, p_to date, p_after text DEFAULT NULL::text)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE viewer_role text; start_at timestamptz; end_at timestamptz;
BEGIN
 SELECT role INTO viewer_role FROM public.profiles WHERE id=auth.uid();
 IF viewer_role IS NULL OR viewer_role NOT IN ('admin','manager','supervisor','assistant') THEN RAISE EXCEPTION 'Relatórios restritos à gestão'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<p_from OR p_to-p_from>92 THEN RAISE EXCEPTION 'Selecione até 93 dias'; END IF;
 start_at:=p_from::timestamp AT TIME ZONE 'America/Sao_Paulo';end_at:=(p_to+1)::timestamp AT TIME ZONE 'America/Sao_Paulo';
 RETURN QUERY
 WITH scoped_tasks AS MATERIALIZED (
  SELECT t.*,tm.name AS team_name,p.full_name AS operator_name FROM public.daily_operator_tasks t
  LEFT JOIN public.teams tm ON tm.id=t.team_id LEFT JOIN public.profiles p ON p.id=t.operator_user_id
  WHERE (viewer_role IN ('admin','manager') OR (t.team_id IS NOT NULL AND private.is_supervisor_of(t.team_id)))
 ), events AS (
  SELECT 'A:'||t.id::text AS cursor_key,jsonb_build_object('kind','assignment','id',t.id,'day',t.operational_day,
   'at',t.created_at,'protocol',t.protocol_number,'team_id',t.team_id,'team',t.team_name,'operator_id',t.operator_user_id,
   'operator',t.operator_name,'base',t.base_name,'area',t.area_name,'sla',t.sla_band,'criticality',t.criticality,'channel',t.channel,'return_sla',t.return_sla,
   'due_situation',t.due_situation,'due_date',t.due_date,'channel',t.channel,'source_status',t.source_status,
   'work_status',t.work_status,'status',t.treatment_status,'active',t.active,
   'state_reference','Estado armazenado da atribuição; conclusões do período são calculadas pelos eventos') AS payload
  FROM scoped_tasks t WHERE t.operational_day BETWEEN p_from AND p_to AND (t.completed_operational_day IS NULL OR t.completed_operational_day>=t.operational_day)
  UNION ALL
  SELECT 'H:'||lpad(h.id::text,20,'0'),jsonb_build_object('kind','treatment','id',h.id::text,
   'day',(h.created_at AT TIME ZONE 'America/Sao_Paulo')::date,'at',h.created_at,'protocol',coalesce(h.event_context->>'protocol_number',t.protocol_number),
   'team_id',coalesce((h.event_context->>'team_id')::uuid,t.team_id),'team',coalesce(h.event_context->>'team_name',t.team_name),
   'operator_id',h.actor_id,'operator',coalesce(h.event_context->>'actor_name',p.full_name),
   'base',h.event_context->>'base_name','area',h.event_context->>'area_name','status',h.action,
   'sla',h.event_context->>'sla_band','criticality',h.event_context->>'criticality','context_available',h.event_context IS NOT NULL)
  FROM public.daily_operator_treatments h JOIN scoped_tasks t ON t.id=h.task_id LEFT JOIN public.profiles p ON p.id=h.actor_id
  WHERE h.created_at>=start_at AND h.created_at<end_at
   AND (viewer_role IN ('admin','manager') OR private.is_supervisor_of(coalesce((h.event_context->>'team_id')::uuid,t.team_id)))
  UNION ALL
  SELECT 'I:'||s.id::text,jsonb_build_object('kind','import','id',s.id,'day',s.operational_day,'at',s.created_at,
   'team_id',s.team_id,'team',tm.name,'operator_id',s.imported_by,'operator',p.full_name,'shift',s.shift_label,
   'protocol_count',s.protocol_count,'indicators',s.indicators)
  FROM public.daily_result_snapshots s LEFT JOIN public.teams tm ON tm.id=s.team_id LEFT JOIN public.profiles p ON p.id=s.imported_by
  WHERE s.operational_day BETWEEN p_from AND p_to AND (viewer_role IN ('admin','manager') OR
   (s.team_id IS NOT NULL AND private.is_supervisor_of(s.team_id)) OR (s.team_id IS NULL AND s.imported_by=auth.uid()))
  UNION ALL
  SELECT 'R:'||lpad(r.id::text,20,'0'),jsonb_build_object('kind','reconciliation','id',r.id::text,
   'day',(r.observed_at AT TIME ZONE 'America/Sao_Paulo')::date,'at',r.observed_at,'protocol',r.protocol_number,
   'team_id',r.team_id,'team',tm.name,'operator_id',r.operator_id,'operator',p.full_name,'base',r.base_name,'area',r.area_name,
   'previous',r.previous_source,'source_status',r.current_source,'status',r.manual_status,'decision',r.decision,
   'decision_at',r.decided_at,'justification',r.justification,'event_kind',r.event_kind)
  FROM private.sri_status_reconciliation r LEFT JOIN public.teams tm ON tm.id=r.team_id LEFT JOIN public.profiles p ON p.id=r.operator_id
  WHERE r.observed_at>=start_at AND r.observed_at<end_at AND (viewer_role IN ('admin','manager') OR
   (r.team_id IS NOT NULL AND private.is_supervisor_of(r.team_id)))
  UNION ALL
  SELECT 'C:team:'||c.id::text,jsonb_build_object('kind','closure','id','team:'||c.id::text,
   'day',c.operational_day,'at',c.closed_at,'team_id',c.team_id,'team',tm.name,'shift',c.shift_label,
   'status',c.status,'reopened_at',c.reopened_at,'justification',c.reopen_reason)
  FROM public.sri_result_shift_closures c LEFT JOIN public.teams tm ON tm.id=c.team_id
  WHERE c.operational_day BETWEEN p_from AND p_to AND (viewer_role IN ('admin','manager') OR private.is_supervisor_of(c.team_id))
  UNION ALL
  SELECT 'C:general:'||c.operational_day::text,jsonb_build_object('kind','closure','id','general:'||c.operational_day::text,
   'day',c.operational_day,'at',c.closed_at,'status',c.status,'protocol_count',c.protocol_count,'scope','general')
  FROM public.sri_general_day_closures c WHERE c.operational_day BETWEEN p_from AND p_to AND viewer_role IN ('admin','manager')
  UNION ALL
  SELECT 'V:'||lpad(e.id::text,20,'0'),jsonb_build_object('kind','movement','id',e.id::text,
   'day',(e.occurred_at AT TIME ZONE 'America/Sao_Paulo')::date,'at',e.occurred_at,
   'protocol',coalesce(e.details->>'event_protocol',t.protocol_number),'team_id',coalesce((e.details->>'event_team_id')::uuid,t.team_id),
   'team',coalesce(e.details->>'event_team_name',tm.name),'assigned_operator_id',coalesce(e.details->>'event_operator_id',t.operator_user_id::text),
   'assigned_operator',coalesce(e.details->>'event_operator_name',t.operator_name),'operator_id',e.user_id,'operator',coalesce(e.details->>'actor_name_at_event',p.full_name),
   'base',e.details->>'event_base','area',e.details->>'event_area','action',e.action,
   'previous',coalesce(e.details->>'previous_treatment_status',e.details->>'previous_value'),
   'status',coalesce(e.details->>'treatment_status',e.details->>'new_value'),
   'justification',coalesce(e.details->>'reason',e.details->>'justification'),'origin',e.details->>'event_origin')
  FROM public.audit_events e LEFT JOIN scoped_tasks t ON e.object_type='daily_operator_task' AND e.object_id=t.id::text
  LEFT JOIN public.teams tm ON tm.id=coalesce((e.details->>'event_team_id')::uuid,t.team_id) LEFT JOIN public.profiles p ON p.id=e.user_id
  WHERE e.occurred_at>=start_at AND e.occurred_at<end_at AND (viewer_role IN ('admin','manager') OR
   private.is_supervisor_of(coalesce((e.details->>'event_team_id')::uuid,t.team_id)))
 )
 SELECT payload||jsonb_build_object('cursor',cursor_key) FROM events
 WHERE p_after IS NULL OR cursor_key>p_after ORDER BY cursor_key LIMIT 400;
END $function$
$new3$ THEN RAISE EXCEPTION 'Versão divergente: private.sri_p03_reporting_page. Revise a migração antes de aplicar.'; END IF;
END $preflight3$;
CREATE OR REPLACE FUNCTION private.sri_p03_reporting_page(p_from date, p_to date, p_after text DEFAULT NULL::text)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE viewer_role text; start_at timestamptz; end_at timestamptz;
BEGIN
 SELECT role INTO viewer_role FROM public.profiles WHERE id=auth.uid();
 IF viewer_role IS NULL OR viewer_role NOT IN ('admin','manager','supervisor','assistant') THEN RAISE EXCEPTION 'Relatórios restritos à gestão'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<p_from OR p_to-p_from>92 THEN RAISE EXCEPTION 'Selecione até 93 dias'; END IF;
 start_at:=p_from::timestamp AT TIME ZONE 'America/Sao_Paulo';end_at:=(p_to+1)::timestamp AT TIME ZONE 'America/Sao_Paulo';
 RETURN QUERY
 WITH scoped_tasks AS MATERIALIZED (
  SELECT t.*,tm.name AS team_name,p.full_name AS operator_name FROM public.daily_operator_tasks t
  LEFT JOIN public.teams tm ON tm.id=t.team_id LEFT JOIN public.profiles p ON p.id=t.operator_user_id
  WHERE (viewer_role IN ('admin','manager') OR (t.team_id IS NOT NULL AND private.is_supervisor_of(t.team_id)))
 ), events AS (
  SELECT 'A:'||t.id::text AS cursor_key,jsonb_build_object('kind','assignment','id',t.id,'day',t.operational_day,
   'at',t.created_at,'protocol',t.protocol_number,'team_id',t.team_id,'team',t.team_name,'operator_id',t.operator_user_id,
   'operator',t.operator_name,'base',t.base_name,'area',t.area_name,'sla',t.sla_band,'criticality',t.criticality,'channel',t.channel,'return_sla',t.return_sla,
   'due_situation',t.due_situation,'due_date',t.due_date,'channel',t.channel,'source_status',t.source_status,
   'work_status',t.work_status,'status',t.treatment_status,'active',t.active,
   'state_reference','Estado armazenado da atribuição; conclusões do período são calculadas pelos eventos') AS payload
  FROM scoped_tasks t WHERE t.operational_day BETWEEN p_from AND p_to AND (t.completed_operational_day IS NULL OR t.completed_operational_day>=t.operational_day)
  UNION ALL
  SELECT 'H:'||lpad(h.id::text,20,'0'),jsonb_build_object('kind','treatment','id',h.id::text,
   'day',(h.created_at AT TIME ZONE 'America/Sao_Paulo')::date,'at',h.created_at,'protocol',coalesce(h.event_context->>'protocol_number',t.protocol_number),
   'team_id',coalesce((h.event_context->>'team_id')::uuid,t.team_id),'team',coalesce(h.event_context->>'team_name',t.team_name),
   'operator_id',h.actor_id,'operator',coalesce(h.event_context->>'actor_name',p.full_name),
   'base',h.event_context->>'base_name','area',h.event_context->>'area_name','status',h.action,
   'sla',h.event_context->>'sla_band','criticality',h.event_context->>'criticality','context_available',h.event_context IS NOT NULL)
  FROM public.daily_operator_treatments h JOIN scoped_tasks t ON t.id=h.task_id LEFT JOIN public.profiles p ON p.id=h.actor_id
  WHERE h.created_at>=start_at AND h.created_at<end_at
   AND (viewer_role IN ('admin','manager') OR private.is_supervisor_of(coalesce((h.event_context->>'team_id')::uuid,t.team_id)))
  UNION ALL
  SELECT 'I:'||s.id::text,jsonb_build_object('kind','import','id',s.id,'day',s.operational_day,'at',s.created_at,
   'team_id',s.team_id,'team',tm.name,'operator_id',s.imported_by,'operator',p.full_name,'shift',s.shift_label,
   'protocol_count',s.protocol_count,'indicators',s.indicators)
  FROM public.daily_result_snapshots s LEFT JOIN public.teams tm ON tm.id=s.team_id LEFT JOIN public.profiles p ON p.id=s.imported_by
  WHERE s.operational_day BETWEEN p_from AND p_to AND (viewer_role IN ('admin','manager') OR
   (s.team_id IS NOT NULL AND private.is_supervisor_of(s.team_id)) OR (s.team_id IS NULL AND s.imported_by=auth.uid()))
  UNION ALL
  SELECT 'R:'||lpad(r.id::text,20,'0'),jsonb_build_object('kind','reconciliation','id',r.id::text,
   'day',(r.observed_at AT TIME ZONE 'America/Sao_Paulo')::date,'at',r.observed_at,'protocol',r.protocol_number,
   'team_id',r.team_id,'team',tm.name,'operator_id',r.operator_id,'operator',p.full_name,'base',r.base_name,'area',r.area_name,
   'previous',r.previous_source,'source_status',r.current_source,'status',r.manual_status,'decision',r.decision,
   'decision_at',r.decided_at,'justification',r.justification,'event_kind',r.event_kind)
  FROM private.sri_status_reconciliation r LEFT JOIN public.teams tm ON tm.id=r.team_id LEFT JOIN public.profiles p ON p.id=r.operator_id
  WHERE r.observed_at>=start_at AND r.observed_at<end_at AND (viewer_role IN ('admin','manager') OR
   (r.team_id IS NOT NULL AND private.is_supervisor_of(r.team_id)))
  UNION ALL
  SELECT 'C:team:'||c.id::text,jsonb_build_object('kind','closure','id','team:'||c.id::text,
   'day',c.operational_day,'at',c.closed_at,'team_id',c.team_id,'team',tm.name,'shift',c.shift_label,
   'status',c.status,'reopened_at',c.reopened_at,'justification',c.reopen_reason)
  FROM public.sri_result_shift_closures c LEFT JOIN public.teams tm ON tm.id=c.team_id
  WHERE c.operational_day BETWEEN p_from AND p_to AND (viewer_role IN ('admin','manager') OR private.is_supervisor_of(c.team_id))
  UNION ALL
  SELECT 'C:general:'||c.operational_day::text,jsonb_build_object('kind','closure','id','general:'||c.operational_day::text,
   'day',c.operational_day,'at',c.closed_at,'status',c.status,'protocol_count',c.protocol_count,'scope','general')
  FROM public.sri_general_day_closures c WHERE c.operational_day BETWEEN p_from AND p_to AND viewer_role IN ('admin','manager')
  UNION ALL
  SELECT 'V:'||lpad(e.id::text,20,'0'),jsonb_build_object('kind','movement','id',e.id::text,
   'day',(e.occurred_at AT TIME ZONE 'America/Sao_Paulo')::date,'at',e.occurred_at,
   'protocol',coalesce(e.details->>'event_protocol',t.protocol_number),'team_id',coalesce((e.details->>'event_team_id')::uuid,t.team_id),
   'team',coalesce(e.details->>'event_team_name',tm.name),'assigned_operator_id',coalesce(e.details->>'event_operator_id',t.operator_user_id::text),
   'assigned_operator',coalesce(e.details->>'event_operator_name',t.operator_name),'operator_id',e.user_id,'operator',coalesce(e.details->>'actor_name_at_event',p.full_name),
   'base',e.details->>'event_base','area',e.details->>'event_area','action',e.action,
   'previous',coalesce(e.details->>'previous_treatment_status',e.details->>'previous_value'),
   'status',coalesce(e.details->>'treatment_status',e.details->>'new_value'),
   'justification',coalesce(e.details->>'reason',e.details->>'justification'),'origin',e.details->>'event_origin')
  FROM public.audit_events e LEFT JOIN scoped_tasks t ON e.object_type='daily_operator_task' AND e.object_id=t.id::text
  LEFT JOIN public.teams tm ON tm.id=coalesce((e.details->>'event_team_id')::uuid,t.team_id) LEFT JOIN public.profiles p ON p.id=e.user_id
  WHERE e.occurred_at>=start_at AND e.occurred_at<end_at AND (viewer_role IN ('admin','manager') OR
   private.is_supervisor_of(coalesce((e.details->>'event_team_id')::uuid,t.team_id)))
 )
 SELECT payload||jsonb_build_object('cursor',cursor_key) FROM events
 WHERE p_after IS NULL OR cursor_key>p_after ORDER BY cursor_key LIMIT 400;
END $function$;

-- public.publish_daily_operator_tasks: preserva assinatura, owner, ACL e controles existentes.
DO $preflight4$ DECLARE actual text; BEGIN
 SELECT pg_get_functiondef(p.oid) INTO actual FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='publish_daily_operator_tasks' AND pg_get_function_identity_arguments(p.oid)=$args4$p_snapshot uuid, p_revision bigint, p_details jsonb$args4$;
 IF actual IS DISTINCT FROM $old4$CREATE OR REPLACE FUNCTION public.publish_daily_operator_tasks(p_snapshot uuid, p_revision bigint, p_details jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_team uuid; v_day date; v_shift text; v_state jsonb; v_revision bigint;
  v_assignments jsonb; v_roster jsonb; v_archive jsonb;
  v_id text; v_opid text; v_name text; v_user uuid;
  v_entry record; v_detail jsonb; v_criticality text; v_latest uuid; v_lock_day date;
  v_published integer:=0; v_unlinked integer:=0; v_changed integer:=0;
  v_unlinked_names jsonb:='[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória'; END IF;
  SELECT operational_day INTO v_lock_day FROM public.daily_result_snapshots WHERE id=p_snapshot;
  IF NOT FOUND THEN RAISE EXCEPTION 'Apuração ou distribuição inexistente'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('sri-result-day:'||v_lock_day::text,0));
  IF p_details IS NULL OR jsonb_typeof(p_details)<>'object' THEN
    RAISE EXCEPTION 'Detalhes inválidos';
  END IF;
  SELECT s.team_id,s.operational_day,s.shift_label,d.state,d.revision
  INTO v_team,v_day,v_shift,v_state,v_revision
  FROM public.daily_result_snapshots s
  JOIN public.daily_result_distributions d ON d.snapshot_id=s.id
  WHERE s.id=p_snapshot FOR SHARE OF d;
  IF NOT FOUND THEN RAISE EXCEPTION 'Apuração ou distribuição inexistente'; END IF;
  IF NOT (private.is_manager() OR private.is_supervisor_of(v_team)) THEN
    RAISE EXCEPTION 'Somente gestão/supervisão da equipe pode publicar'; END IF;
  IF v_revision<>p_revision THEN
    RAISE EXCEPTION 'A distribuição mudou em outro navegador. Recarregue antes de publicar'; END IF;
  -- Não permita que apurações históricas desativem tarefas da apuração mais recente.
  SELECT s.id INTO v_latest FROM public.daily_result_snapshots s
  WHERE s.team_id=v_team AND s.operational_day=v_day AND s.shift_label=v_shift
  ORDER BY s.created_at DESC,s.id DESC LIMIT 1;
  IF v_latest IS DISTINCT FROM p_snapshot THEN
    RAISE EXCEPTION 'Apuração anterior: recupere a rodada mais recente antes de publicar carteiras';
  END IF;
  IF EXISTS(SELECT 1 FROM public.sri_result_shift_closures c WHERE c.team_id=v_team AND c.operational_day=v_day AND c.shift_label=v_shift AND c.status='closed')
     OR EXISTS(SELECT 1 FROM public.sri_result_day_closures d WHERE d.operational_day=v_day AND d.status IN ('closed','closed_with_pending')) THEN
    RAISE EXCEPTION 'Turno ou dia encerrado: solicite reabertura autorizada antes de publicar';
  END IF;
  v_assignments:=COALESCE(v_state->'assignments','{}'::jsonb);
  v_roster:=COALESCE(v_state->'roster','[]'::jsonb);
  v_archive:=COALESCE(v_state->'archivedRoster','[]'::jsonb);
  IF jsonb_typeof(v_assignments)<>'object' OR jsonb_typeof(v_roster)<>'array'
     OR jsonb_typeof(v_archive)<>'array' THEN
    RAISE EXCEPTION 'Estrutura da distribuição incompatível';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(v_assignments))>15000 THEN
    RAISE EXCEPTION 'Distribuição excede 15 mil atribuições por rodada';
  END IF;
  FOR v_entry IN SELECT key,value FROM jsonb_each(v_assignments) LOOP
    v_id:=btrim(v_entry.key);
    v_opid:=v_entry.value->>'opId';
    IF v_id IS NULL OR length(v_id)<1 OR length(v_id)>100 OR v_opid IS NULL THEN CONTINUE; END IF;
    SELECT item->>'name' INTO v_name FROM (
      SELECT item FROM jsonb_array_elements(v_roster) AS z(item)
      UNION ALL
      SELECT item FROM jsonb_array_elements(v_archive) AS z(item)
    ) list WHERE list.item->>'id'=v_opid LIMIT 1;
    v_user:=NULL;
    -- Para novos cadastros o ID da conta é o identificador da distribuição.
    -- A equipe e a situação são confirmadas NO BANCO, sem confiar no navegador.
    IF v_opid ~ '^acct:[0-9a-fA-F-]{36}$' THEN
      SELECT p.id INTO v_user FROM public.profiles p
      JOIN public.team_memberships tm ON tm.user_id=p.id AND tm.team_id=v_team
      JOIN public.operator_links link ON link.user_id=p.id AND link.team_id=v_team
      WHERE p.id=substring(v_opid from 6)::uuid AND p.role='operator'
        AND p.operational_status IN ('Ativo','Promovido')
      LIMIT 1;
    ELSIF v_name IS NOT NULL THEN
      -- Compatibilidade de históricos: somente vínculos já conferidos manualmente.
      SELECT link.user_id INTO v_user FROM public.operator_links link
      JOIN public.profiles p ON p.id=link.user_id AND p.role='operator'
      JOIN public.team_memberships tm ON tm.user_id=link.user_id AND tm.team_id=link.team_id
      WHERE link.team_id=v_team AND p.operational_status IN ('Ativo','Promovido')
        AND lower(btrim(link.operator_name))=lower(btrim(v_name))
      LIMIT 1;
    END IF;
    IF v_user IS NULL THEN
      v_unlinked:=v_unlinked+1;
      IF jsonb_array_length(v_unlinked_names)<15 THEN
         v_unlinked_names:=v_unlinked_names || jsonb_build_array(COALESCE(v_name,'Operador não identificado'));
      END IF;
      CONTINUE;
    END IF;
    v_detail:=COALESCE(p_details->v_id,'{}'::jsonb);
    IF jsonb_typeof(v_detail)<>'object' THEN v_detail:='{}'::jsonb; END IF;
    v_criticality:=COALESCE(NULLIF(v_state->'criticities'->v_id->>'value',''),NULLIF(v_detail->>'criticality',''));
    INSERT INTO public.daily_operator_tasks
    (snapshot_id,team_id,operational_day,shift_label,protocol_number,operator_user_id,
     criticality,due_situation,sla_band,channel,source_status,distribution_revision,active,priority_reason,due_date,base_name,area_name)
    VALUES
    (p_snapshot,v_team,v_day,v_shift,v_id,v_user,
     left(v_criticality,80),left(v_detail->>'situation',80),left(v_detail->>'sla',50),
     left(v_detail->>'channel',80),left(v_detail->>'status',80),
     v_revision,true,private.sri_priority_reason(v_detail->>'priority_reason'),private.sri_priority_date(v_detail->>'due_date'),left(v_detail->>'base',120),left(v_detail->>'area',120))
    ON CONFLICT(snapshot_id,protocol_number) DO UPDATE SET
      operator_user_id=EXCLUDED.operator_user_id,
      criticality=EXCLUDED.criticality,priority_reason=EXCLUDED.priority_reason,due_date=EXCLUDED.due_date,
      due_situation=EXCLUDED.due_situation,
      sla_band=EXCLUDED.sla_band,
      channel=EXCLUDED.channel,
      source_status=COALESCE(EXCLUDED.source_status,daily_operator_tasks.source_status),base_name=COALESCE(EXCLUDED.base_name,daily_operator_tasks.base_name),area_name=COALESCE(EXCLUDED.area_name,daily_operator_tasks.area_name),
      active=EXCLUDED.active,distribution_revision=EXCLUDED.distribution_revision,updated_at=now(),
      work_status=public.daily_operator_tasks.work_status;
    v_published:=v_published+1;
  END LOOP;
  PERFORM private.sri_p03_preserve_open_tasks(p_snapshot,v_day,v_shift,v_team,v_revision);
  -- Desativa atribuições removidas, sem excluir histórico. Também invalida rodadas anteriores do mesmo turno.
  UPDATE public.daily_operator_tasks t SET active=false,updated_at=now()
  WHERE t.snapshot_id=p_snapshot AND t.active AND t.distribution_revision<>v_revision;
  GET DIAGNOSTICS v_changed=ROW_COUNT;
  UPDATE public.daily_operator_tasks t SET active=false,updated_at=now()
  WHERE t.snapshot_id<>p_snapshot AND t.team_id=v_team AND t.operational_day=v_day
    AND t.shift_label=v_shift AND t.active;
  INSERT INTO public.audit_events(user_id,action,object_type,object_id,details)
  VALUES(auth.uid(),'DAY_OPERATOR_TASKS_PUBLISHED','daily_result',p_snapshot::text,
         jsonb_build_object('revision',v_revision,'published',v_published,'unlinked',v_unlinked,'deactivated',v_changed));
  RETURN jsonb_build_object('published',v_published,'unlinked',v_unlinked,
                            'unlinked_names',v_unlinked_names,'revision',v_revision);
END;
$function$
$old4$ AND actual IS DISTINCT FROM $new4$CREATE OR REPLACE FUNCTION public.publish_daily_operator_tasks(p_snapshot uuid, p_revision bigint, p_details jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_team uuid; v_day date; v_shift text; v_state jsonb; v_revision bigint;
  v_assignments jsonb; v_roster jsonb; v_archive jsonb;
  v_id text; v_opid text; v_name text; v_user uuid;
  v_entry record; v_detail jsonb; v_criticality text; v_latest uuid; v_lock_day date;
  v_published integer:=0; v_unlinked integer:=0; v_changed integer:=0;
  v_unlinked_names jsonb:='[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória'; END IF;
  SELECT operational_day INTO v_lock_day FROM public.daily_result_snapshots WHERE id=p_snapshot;
  IF NOT FOUND THEN RAISE EXCEPTION 'Apuração ou distribuição inexistente'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('sri-result-day:'||v_lock_day::text,0));
  IF p_details IS NULL OR jsonb_typeof(p_details)<>'object' THEN
    RAISE EXCEPTION 'Detalhes inválidos';
  END IF;
  SELECT s.team_id,s.operational_day,s.shift_label,d.state,d.revision
  INTO v_team,v_day,v_shift,v_state,v_revision
  FROM public.daily_result_snapshots s
  JOIN public.daily_result_distributions d ON d.snapshot_id=s.id
  WHERE s.id=p_snapshot FOR SHARE OF d;
  IF NOT FOUND THEN RAISE EXCEPTION 'Apuração ou distribuição inexistente'; END IF;
  IF NOT (private.is_manager() OR private.is_supervisor_of(v_team)) THEN
    RAISE EXCEPTION 'Somente gestão/supervisão da equipe pode publicar'; END IF;
  IF v_revision<>p_revision THEN
    RAISE EXCEPTION 'A distribuição mudou em outro navegador. Recarregue antes de publicar'; END IF;
  -- Não permita que apurações históricas desativem tarefas da apuração mais recente.
  SELECT s.id INTO v_latest FROM public.daily_result_snapshots s
  WHERE s.team_id=v_team AND s.operational_day=v_day AND s.shift_label=v_shift
  ORDER BY s.created_at DESC,s.id DESC LIMIT 1;
  IF v_latest IS DISTINCT FROM p_snapshot THEN
    RAISE EXCEPTION 'Apuração anterior: recupere a rodada mais recente antes de publicar carteiras';
  END IF;
  IF EXISTS(SELECT 1 FROM public.sri_result_shift_closures c WHERE c.team_id=v_team AND c.operational_day=v_day AND c.shift_label=v_shift AND c.status='closed')
     OR EXISTS(SELECT 1 FROM public.sri_result_day_closures d WHERE d.operational_day=v_day AND d.status IN ('closed','closed_with_pending')) THEN
    RAISE EXCEPTION 'Turno ou dia encerrado: solicite reabertura autorizada antes de publicar';
  END IF;
  v_assignments:=COALESCE(v_state->'assignments','{}'::jsonb);
  v_roster:=COALESCE(v_state->'roster','[]'::jsonb);
  v_archive:=COALESCE(v_state->'archivedRoster','[]'::jsonb);
  IF jsonb_typeof(v_assignments)<>'object' OR jsonb_typeof(v_roster)<>'array'
     OR jsonb_typeof(v_archive)<>'array' THEN
    RAISE EXCEPTION 'Estrutura da distribuição incompatível';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(v_assignments))>15000 THEN
    RAISE EXCEPTION 'Distribuição excede 15 mil atribuições por rodada';
  END IF;
  FOR v_entry IN SELECT key,value FROM jsonb_each(v_assignments) LOOP
    v_id:=btrim(v_entry.key);
    v_opid:=v_entry.value->>'opId';
    IF v_id IS NULL OR length(v_id)<1 OR length(v_id)>100 OR v_opid IS NULL THEN CONTINUE; END IF;
    SELECT item->>'name' INTO v_name FROM (
      SELECT item FROM jsonb_array_elements(v_roster) AS z(item)
      UNION ALL
      SELECT item FROM jsonb_array_elements(v_archive) AS z(item)
    ) list WHERE list.item->>'id'=v_opid LIMIT 1;
    v_user:=NULL;
    -- Para novos cadastros o ID da conta é o identificador da distribuição.
    -- A equipe e a situação são confirmadas NO BANCO, sem confiar no navegador.
    IF v_opid ~ '^acct:[0-9a-fA-F-]{36}$' THEN
      SELECT p.id INTO v_user FROM public.profiles p
      JOIN public.team_memberships tm ON tm.user_id=p.id AND tm.team_id=v_team
      JOIN public.operator_links link ON link.user_id=p.id AND link.team_id=v_team
      WHERE p.id=substring(v_opid from 6)::uuid AND p.role='operator'
        AND p.operational_status IN ('Ativo','Promovido')
      LIMIT 1;
    ELSIF v_name IS NOT NULL THEN
      -- Compatibilidade de históricos: somente vínculos já conferidos manualmente.
      SELECT link.user_id INTO v_user FROM public.operator_links link
      JOIN public.profiles p ON p.id=link.user_id AND p.role='operator'
      JOIN public.team_memberships tm ON tm.user_id=link.user_id AND tm.team_id=link.team_id
      WHERE link.team_id=v_team AND p.operational_status IN ('Ativo','Promovido')
        AND lower(btrim(link.operator_name))=lower(btrim(v_name))
      LIMIT 1;
    END IF;
    IF v_user IS NULL THEN
      v_unlinked:=v_unlinked+1;
      IF jsonb_array_length(v_unlinked_names)<15 THEN
         v_unlinked_names:=v_unlinked_names || jsonb_build_array(COALESCE(v_name,'Operador não identificado'));
      END IF;
      CONTINUE;
    END IF;
    v_detail:=COALESCE(p_details->v_id,'{}'::jsonb);
    IF jsonb_typeof(v_detail)<>'object' THEN v_detail:='{}'::jsonb; END IF;
    v_criticality:=COALESCE(NULLIF(v_state->'criticities'->v_id->>'value',''),NULLIF(v_detail->>'criticality',''));
    INSERT INTO public.daily_operator_tasks
    (snapshot_id,team_id,operational_day,shift_label,protocol_number,operator_user_id,
     criticality,due_situation,sla_band,channel,source_status,distribution_revision,active,priority_reason,due_date,base_name,area_name,return_sla)
    VALUES
    (p_snapshot,v_team,v_day,v_shift,v_id,v_user,
     left(v_criticality,80),left(v_detail->>'situation',80),left(v_detail->>'sla',50),
     left(v_detail->>'channel',80),left(v_detail->>'status',80),
     v_revision,true,private.sri_priority_reason(v_detail->>'priority_reason'),private.sri_priority_date(v_detail->>'due_date'),left(v_detail->>'base',120),left(v_detail->>'area',120),CASE WHEN v_detail->>'channel'='SAC RETORNO' THEN NULLIF(v_detail->'return_sla','null'::jsonb) ELSE NULL END)
    ON CONFLICT(snapshot_id,protocol_number) DO UPDATE SET
      operator_user_id=EXCLUDED.operator_user_id,
      criticality=EXCLUDED.criticality,priority_reason=EXCLUDED.priority_reason,due_date=EXCLUDED.due_date,return_sla=CASE WHEN EXCLUDED.channel IS DISTINCT FROM 'SAC RETORNO' THEN NULL WHEN v_detail ? 'return_sla' THEN EXCLUDED.return_sla ELSE daily_operator_tasks.return_sla END,
      due_situation=EXCLUDED.due_situation,
      sla_band=EXCLUDED.sla_band,
      channel=EXCLUDED.channel,
      source_status=COALESCE(EXCLUDED.source_status,daily_operator_tasks.source_status),base_name=COALESCE(EXCLUDED.base_name,daily_operator_tasks.base_name),area_name=COALESCE(EXCLUDED.area_name,daily_operator_tasks.area_name),
      active=EXCLUDED.active,distribution_revision=EXCLUDED.distribution_revision,updated_at=now(),
      work_status=public.daily_operator_tasks.work_status;
    v_published:=v_published+1;
  END LOOP;
  PERFORM private.sri_p03_preserve_open_tasks(p_snapshot,v_day,v_shift,v_team,v_revision);
  -- Desativa atribuições removidas, sem excluir histórico. Também invalida rodadas anteriores do mesmo turno.
  UPDATE public.daily_operator_tasks t SET active=false,updated_at=now()
  WHERE t.snapshot_id=p_snapshot AND t.active AND t.distribution_revision<>v_revision;
  GET DIAGNOSTICS v_changed=ROW_COUNT;
  UPDATE public.daily_operator_tasks t SET active=false,updated_at=now()
  WHERE t.snapshot_id<>p_snapshot AND t.team_id=v_team AND t.operational_day=v_day
    AND t.shift_label=v_shift AND t.active;
  INSERT INTO public.audit_events(user_id,action,object_type,object_id,details)
  VALUES(auth.uid(),'DAY_OPERATOR_TASKS_PUBLISHED','daily_result',p_snapshot::text,
         jsonb_build_object('revision',v_revision,'published',v_published,'unlinked',v_unlinked,'deactivated',v_changed));
  RETURN jsonb_build_object('published',v_published,'unlinked',v_unlinked,
                            'unlinked_names',v_unlinked_names,'revision',v_revision);
END;
$function$
$new4$ THEN RAISE EXCEPTION 'Versão divergente: public.publish_daily_operator_tasks. Revise a migração antes de aplicar.'; END IF;
END $preflight4$;
CREATE OR REPLACE FUNCTION public.publish_daily_operator_tasks(p_snapshot uuid, p_revision bigint, p_details jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_team uuid; v_day date; v_shift text; v_state jsonb; v_revision bigint;
  v_assignments jsonb; v_roster jsonb; v_archive jsonb;
  v_id text; v_opid text; v_name text; v_user uuid;
  v_entry record; v_detail jsonb; v_criticality text; v_latest uuid; v_lock_day date;
  v_published integer:=0; v_unlinked integer:=0; v_changed integer:=0;
  v_unlinked_names jsonb:='[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sessão obrigatória'; END IF;
  SELECT operational_day INTO v_lock_day FROM public.daily_result_snapshots WHERE id=p_snapshot;
  IF NOT FOUND THEN RAISE EXCEPTION 'Apuração ou distribuição inexistente'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('sri-result-day:'||v_lock_day::text,0));
  IF p_details IS NULL OR jsonb_typeof(p_details)<>'object' THEN
    RAISE EXCEPTION 'Detalhes inválidos';
  END IF;
  SELECT s.team_id,s.operational_day,s.shift_label,d.state,d.revision
  INTO v_team,v_day,v_shift,v_state,v_revision
  FROM public.daily_result_snapshots s
  JOIN public.daily_result_distributions d ON d.snapshot_id=s.id
  WHERE s.id=p_snapshot FOR SHARE OF d;
  IF NOT FOUND THEN RAISE EXCEPTION 'Apuração ou distribuição inexistente'; END IF;
  IF NOT (private.is_manager() OR private.is_supervisor_of(v_team)) THEN
    RAISE EXCEPTION 'Somente gestão/supervisão da equipe pode publicar'; END IF;
  IF v_revision<>p_revision THEN
    RAISE EXCEPTION 'A distribuição mudou em outro navegador. Recarregue antes de publicar'; END IF;
  -- Não permita que apurações históricas desativem tarefas da apuração mais recente.
  SELECT s.id INTO v_latest FROM public.daily_result_snapshots s
  WHERE s.team_id=v_team AND s.operational_day=v_day AND s.shift_label=v_shift
  ORDER BY s.created_at DESC,s.id DESC LIMIT 1;
  IF v_latest IS DISTINCT FROM p_snapshot THEN
    RAISE EXCEPTION 'Apuração anterior: recupere a rodada mais recente antes de publicar carteiras';
  END IF;
  IF EXISTS(SELECT 1 FROM public.sri_result_shift_closures c WHERE c.team_id=v_team AND c.operational_day=v_day AND c.shift_label=v_shift AND c.status='closed')
     OR EXISTS(SELECT 1 FROM public.sri_result_day_closures d WHERE d.operational_day=v_day AND d.status IN ('closed','closed_with_pending')) THEN
    RAISE EXCEPTION 'Turno ou dia encerrado: solicite reabertura autorizada antes de publicar';
  END IF;
  v_assignments:=COALESCE(v_state->'assignments','{}'::jsonb);
  v_roster:=COALESCE(v_state->'roster','[]'::jsonb);
  v_archive:=COALESCE(v_state->'archivedRoster','[]'::jsonb);
  IF jsonb_typeof(v_assignments)<>'object' OR jsonb_typeof(v_roster)<>'array'
     OR jsonb_typeof(v_archive)<>'array' THEN
    RAISE EXCEPTION 'Estrutura da distribuição incompatível';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(v_assignments))>15000 THEN
    RAISE EXCEPTION 'Distribuição excede 15 mil atribuições por rodada';
  END IF;
  FOR v_entry IN SELECT key,value FROM jsonb_each(v_assignments) LOOP
    v_id:=btrim(v_entry.key);
    v_opid:=v_entry.value->>'opId';
    IF v_id IS NULL OR length(v_id)<1 OR length(v_id)>100 OR v_opid IS NULL THEN CONTINUE; END IF;
    SELECT item->>'name' INTO v_name FROM (
      SELECT item FROM jsonb_array_elements(v_roster) AS z(item)
      UNION ALL
      SELECT item FROM jsonb_array_elements(v_archive) AS z(item)
    ) list WHERE list.item->>'id'=v_opid LIMIT 1;
    v_user:=NULL;
    -- Para novos cadastros o ID da conta é o identificador da distribuição.
    -- A equipe e a situação são confirmadas NO BANCO, sem confiar no navegador.
    IF v_opid ~ '^acct:[0-9a-fA-F-]{36}$' THEN
      SELECT p.id INTO v_user FROM public.profiles p
      JOIN public.team_memberships tm ON tm.user_id=p.id AND tm.team_id=v_team
      JOIN public.operator_links link ON link.user_id=p.id AND link.team_id=v_team
      WHERE p.id=substring(v_opid from 6)::uuid AND p.role='operator'
        AND p.operational_status IN ('Ativo','Promovido')
      LIMIT 1;
    ELSIF v_name IS NOT NULL THEN
      -- Compatibilidade de históricos: somente vínculos já conferidos manualmente.
      SELECT link.user_id INTO v_user FROM public.operator_links link
      JOIN public.profiles p ON p.id=link.user_id AND p.role='operator'
      JOIN public.team_memberships tm ON tm.user_id=link.user_id AND tm.team_id=link.team_id
      WHERE link.team_id=v_team AND p.operational_status IN ('Ativo','Promovido')
        AND lower(btrim(link.operator_name))=lower(btrim(v_name))
      LIMIT 1;
    END IF;
    IF v_user IS NULL THEN
      v_unlinked:=v_unlinked+1;
      IF jsonb_array_length(v_unlinked_names)<15 THEN
         v_unlinked_names:=v_unlinked_names || jsonb_build_array(COALESCE(v_name,'Operador não identificado'));
      END IF;
      CONTINUE;
    END IF;
    v_detail:=COALESCE(p_details->v_id,'{}'::jsonb);
    IF jsonb_typeof(v_detail)<>'object' THEN v_detail:='{}'::jsonb; END IF;
    v_criticality:=COALESCE(NULLIF(v_state->'criticities'->v_id->>'value',''),NULLIF(v_detail->>'criticality',''));
    INSERT INTO public.daily_operator_tasks
    (snapshot_id,team_id,operational_day,shift_label,protocol_number,operator_user_id,
     criticality,due_situation,sla_band,channel,source_status,distribution_revision,active,priority_reason,due_date,base_name,area_name,return_sla)
    VALUES
    (p_snapshot,v_team,v_day,v_shift,v_id,v_user,
     left(v_criticality,80),left(v_detail->>'situation',80),left(v_detail->>'sla',50),
     left(v_detail->>'channel',80),left(v_detail->>'status',80),
     v_revision,true,private.sri_priority_reason(v_detail->>'priority_reason'),private.sri_priority_date(v_detail->>'due_date'),left(v_detail->>'base',120),left(v_detail->>'area',120),CASE WHEN v_detail->>'channel'='SAC RETORNO' THEN NULLIF(v_detail->'return_sla','null'::jsonb) ELSE NULL END)
    ON CONFLICT(snapshot_id,protocol_number) DO UPDATE SET
      operator_user_id=EXCLUDED.operator_user_id,
      criticality=EXCLUDED.criticality,priority_reason=EXCLUDED.priority_reason,due_date=EXCLUDED.due_date,return_sla=CASE WHEN EXCLUDED.channel IS DISTINCT FROM 'SAC RETORNO' THEN NULL WHEN v_detail ? 'return_sla' THEN EXCLUDED.return_sla ELSE daily_operator_tasks.return_sla END,
      due_situation=EXCLUDED.due_situation,
      sla_band=EXCLUDED.sla_band,
      channel=EXCLUDED.channel,
      source_status=COALESCE(EXCLUDED.source_status,daily_operator_tasks.source_status),base_name=COALESCE(EXCLUDED.base_name,daily_operator_tasks.base_name),area_name=COALESCE(EXCLUDED.area_name,daily_operator_tasks.area_name),
      active=EXCLUDED.active,distribution_revision=EXCLUDED.distribution_revision,updated_at=now(),
      work_status=public.daily_operator_tasks.work_status;
    v_published:=v_published+1;
  END LOOP;
  PERFORM private.sri_p03_preserve_open_tasks(p_snapshot,v_day,v_shift,v_team,v_revision);
  -- Desativa atribuições removidas, sem excluir histórico. Também invalida rodadas anteriores do mesmo turno.
  UPDATE public.daily_operator_tasks t SET active=false,updated_at=now()
  WHERE t.snapshot_id=p_snapshot AND t.active AND t.distribution_revision<>v_revision;
  GET DIAGNOSTICS v_changed=ROW_COUNT;
  UPDATE public.daily_operator_tasks t SET active=false,updated_at=now()
  WHERE t.snapshot_id<>p_snapshot AND t.team_id=v_team AND t.operational_day=v_day
    AND t.shift_label=v_shift AND t.active;
  INSERT INTO public.audit_events(user_id,action,object_type,object_id,details)
  VALUES(auth.uid(),'DAY_OPERATOR_TASKS_PUBLISHED','daily_result',p_snapshot::text,
         jsonb_build_object('revision',v_revision,'published',v_published,'unlinked',v_unlinked,'deactivated',v_changed));
  RETURN jsonb_build_object('published',v_published,'unlinked',v_unlinked,
                            'unlinked_names',v_unlinked_names,'revision',v_revision);
END;
$function$;

-- public.publish_general_operator_tasks: preserva assinatura, owner, ACL e controles existentes.
DO $preflight5$ DECLARE actual text; BEGIN
 SELECT pg_get_functiondef(p.oid) INTO actual FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='publish_general_operator_tasks' AND pg_get_function_identity_arguments(p.oid)=$args5$p_snapshot uuid, p_revision bigint, p_details jsonb$args5$;
 IF actual IS DISTINCT FROM $old5$CREATE OR REPLACE FUNCTION public.publish_general_operator_tasks(p_snapshot uuid, p_revision bigint, p_details jsonb DEFAULT '{}'::jsonb)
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
$function$
$old5$ AND actual IS DISTINCT FROM $new5$CREATE OR REPLACE FUNCTION public.publish_general_operator_tasks(p_snapshot uuid, p_revision bigint, p_details jsonb DEFAULT '{}'::jsonb)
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
   criticality,due_situation,sla_band,channel,source_status,distribution_revision,active,priority_reason,due_date,base_name,area_name,return_sla)
  VALUES(p_snapshot,v_team,v_day,v_shift,v_protocol,v_user,
   left(v_criticality,80),left(v_detail->>'situation',80),left(v_detail->>'sla',50),
   left(v_detail->>'channel',80),
   left(v_detail->>'status',80),v_revision,true,private.sri_priority_reason(v_detail->>'priority_reason'),private.sri_priority_date(v_detail->>'due_date'),left(v_detail->>'base',120),left(v_detail->>'area',120),CASE WHEN v_detail->>'channel'='SAC RETORNO' THEN NULLIF(v_detail->'return_sla','null'::jsonb) ELSE NULL END)
  ON CONFLICT(snapshot_id,protocol_number) DO UPDATE SET
   operator_user_id=EXCLUDED.operator_user_id,team_id=EXCLUDED.team_id,
   criticality=EXCLUDED.criticality,priority_reason=EXCLUDED.priority_reason,due_date=EXCLUDED.due_date,return_sla=CASE WHEN EXCLUDED.channel IS DISTINCT FROM 'SAC RETORNO' THEN NULL WHEN v_detail ? 'return_sla' THEN EXCLUDED.return_sla ELSE daily_operator_tasks.return_sla END,due_situation=EXCLUDED.due_situation,
   sla_band=EXCLUDED.sla_band,channel=EXCLUDED.channel,
   source_status=COALESCE(EXCLUDED.source_status,daily_operator_tasks.source_status),base_name=COALESCE(EXCLUDED.base_name,daily_operator_tasks.base_name),area_name=COALESCE(EXCLUDED.area_name,daily_operator_tasks.area_name),
   active=CASE WHEN daily_operator_tasks.work_status='completed_in_tool' AND daily_operator_tasks.completed_operational_day<daily_operator_tasks.operational_day THEN false ELSE EXCLUDED.active END,
   distribution_revision=EXCLUDED.distribution_revision,
   updated_at=CASE WHEN ROW(daily_operator_tasks.operator_user_id,daily_operator_tasks.team_id,daily_operator_tasks.criticality,daily_operator_tasks.priority_reason,daily_operator_tasks.due_date,daily_operator_tasks.due_situation,daily_operator_tasks.sla_band,daily_operator_tasks.channel,daily_operator_tasks.source_status,daily_operator_tasks.base_name,daily_operator_tasks.area_name,daily_operator_tasks.active,daily_operator_tasks.return_sla) IS DISTINCT FROM ROW(EXCLUDED.operator_user_id,EXCLUDED.team_id,EXCLUDED.criticality,EXCLUDED.priority_reason,EXCLUDED.due_date,EXCLUDED.due_situation,EXCLUDED.sla_band,EXCLUDED.channel,COALESCE(EXCLUDED.source_status,daily_operator_tasks.source_status),COALESCE(EXCLUDED.base_name,daily_operator_tasks.base_name),COALESCE(EXCLUDED.area_name,daily_operator_tasks.area_name),CASE WHEN daily_operator_tasks.work_status='completed_in_tool' AND daily_operator_tasks.completed_operational_day<daily_operator_tasks.operational_day THEN false ELSE EXCLUDED.active END,CASE WHEN EXCLUDED.channel IS DISTINCT FROM 'SAC RETORNO' THEN NULL WHEN v_detail ? 'return_sla' THEN EXCLUDED.return_sla ELSE daily_operator_tasks.return_sla END) THEN clock_timestamp() ELSE daily_operator_tasks.updated_at END,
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
$function$
$new5$ THEN RAISE EXCEPTION 'Versão divergente: public.publish_general_operator_tasks. Revise a migração antes de aplicar.'; END IF;
END $preflight5$;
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
   criticality,due_situation,sla_band,channel,source_status,distribution_revision,active,priority_reason,due_date,base_name,area_name,return_sla)
  VALUES(p_snapshot,v_team,v_day,v_shift,v_protocol,v_user,
   left(v_criticality,80),left(v_detail->>'situation',80),left(v_detail->>'sla',50),
   left(v_detail->>'channel',80),
   left(v_detail->>'status',80),v_revision,true,private.sri_priority_reason(v_detail->>'priority_reason'),private.sri_priority_date(v_detail->>'due_date'),left(v_detail->>'base',120),left(v_detail->>'area',120),CASE WHEN v_detail->>'channel'='SAC RETORNO' THEN NULLIF(v_detail->'return_sla','null'::jsonb) ELSE NULL END)
  ON CONFLICT(snapshot_id,protocol_number) DO UPDATE SET
   operator_user_id=EXCLUDED.operator_user_id,team_id=EXCLUDED.team_id,
   criticality=EXCLUDED.criticality,priority_reason=EXCLUDED.priority_reason,due_date=EXCLUDED.due_date,return_sla=CASE WHEN EXCLUDED.channel IS DISTINCT FROM 'SAC RETORNO' THEN NULL WHEN v_detail ? 'return_sla' THEN EXCLUDED.return_sla ELSE daily_operator_tasks.return_sla END,due_situation=EXCLUDED.due_situation,
   sla_band=EXCLUDED.sla_band,channel=EXCLUDED.channel,
   source_status=COALESCE(EXCLUDED.source_status,daily_operator_tasks.source_status),base_name=COALESCE(EXCLUDED.base_name,daily_operator_tasks.base_name),area_name=COALESCE(EXCLUDED.area_name,daily_operator_tasks.area_name),
   active=CASE WHEN daily_operator_tasks.work_status='completed_in_tool' AND daily_operator_tasks.completed_operational_day<daily_operator_tasks.operational_day THEN false ELSE EXCLUDED.active END,
   distribution_revision=EXCLUDED.distribution_revision,
   updated_at=CASE WHEN ROW(daily_operator_tasks.operator_user_id,daily_operator_tasks.team_id,daily_operator_tasks.criticality,daily_operator_tasks.priority_reason,daily_operator_tasks.due_date,daily_operator_tasks.due_situation,daily_operator_tasks.sla_band,daily_operator_tasks.channel,daily_operator_tasks.source_status,daily_operator_tasks.base_name,daily_operator_tasks.area_name,daily_operator_tasks.active,daily_operator_tasks.return_sla) IS DISTINCT FROM ROW(EXCLUDED.operator_user_id,EXCLUDED.team_id,EXCLUDED.criticality,EXCLUDED.priority_reason,EXCLUDED.due_date,EXCLUDED.due_situation,EXCLUDED.sla_band,EXCLUDED.channel,COALESCE(EXCLUDED.source_status,daily_operator_tasks.source_status),COALESCE(EXCLUDED.base_name,daily_operator_tasks.base_name),COALESCE(EXCLUDED.area_name,daily_operator_tasks.area_name),CASE WHEN daily_operator_tasks.work_status='completed_in_tool' AND daily_operator_tasks.completed_operational_day<daily_operator_tasks.operational_day THEN false ELSE EXCLUDED.active END,CASE WHEN EXCLUDED.channel IS DISTINCT FROM 'SAC RETORNO' THEN NULL WHEN v_detail ? 'return_sla' THEN EXCLUDED.return_sla ELSE daily_operator_tasks.return_sla END) THEN clock_timestamp() ELSE daily_operator_tasks.updated_at END,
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

-- public.sri_return_commit_distribution: preserva assinatura, owner, ACL e controles existentes.
DO $preflight6$ DECLARE actual text; BEGIN
 SELECT pg_get_functiondef(p.oid) INTO actual FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='sri_return_commit_distribution' AND pg_get_function_identity_arguments(p.oid)=$args6$p_snapshot uuid, p_expected bigint, p_state jsonb, p_details jsonb, p_hourly_token uuid$args6$;
 IF actual IS DISTINCT FROM $old6$CREATE OR REPLACE FUNCTION public.sri_return_commit_distribution(p_snapshot uuid, p_expected bigint, p_state jsonb, p_details jsonb, p_hourly_token uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
END $function$
$old6$ AND actual IS DISTINCT FROM $new6$CREATE OR REPLACE FUNCTION public.sri_return_commit_distribution(p_snapshot uuid, p_expected bigint, p_state jsonb, p_details jsonb, p_hourly_token uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
 IF rev IN (p_expected,p_expected+1) AND current_state=p_state AND (prior->>'confirmed')::boolean
 AND NOT EXISTS(SELECT 1 FROM public.daily_operator_tasks t WHERE t.snapshot_id=p_snapshot AND t.active AND (p_state->'assignments') ? t.protocol_number AND (p_details->t.protocol_number) ? 'return_sla' AND t.return_sla IS DISTINCT FROM CASE WHEN p_details->t.protocol_number->>'channel'='SAC RETORNO' THEN NULLIF(p_details->t.protocol_number->'return_sla','null'::jsonb) ELSE NULL END)
 THEN RETURN prior||jsonb_build_object('published',(prior->>'assigned')::integer,'unlinked',0,'idempotent',true); END IF;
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
END $function$
$new6$ THEN RAISE EXCEPTION 'Versão divergente: public.sri_return_commit_distribution. Revise a migração antes de aplicar.'; END IF;
END $preflight6$;
CREATE OR REPLACE FUNCTION public.sri_return_commit_distribution(p_snapshot uuid, p_expected bigint, p_state jsonb, p_details jsonb, p_hourly_token uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
 IF rev IN (p_expected,p_expected+1) AND current_state=p_state AND (prior->>'confirmed')::boolean
 AND NOT EXISTS(SELECT 1 FROM public.daily_operator_tasks t WHERE t.snapshot_id=p_snapshot AND t.active AND (p_state->'assignments') ? t.protocol_number AND (p_details->t.protocol_number) ? 'return_sla' AND t.return_sla IS DISTINCT FROM CASE WHEN p_details->t.protocol_number->>'channel'='SAC RETORNO' THEN NULLIF(p_details->t.protocol_number->'return_sla','null'::jsonb) ELSE NULL END)
 THEN RETURN prior||jsonb_build_object('published',(prior->>'assigned')::integer,'unlinked',0,'idempotent',true); END IF;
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
COMMIT;
