-- Uma liberação explícita encerra a responsabilidade ativa; o histórico da tratativa permanece.
BEGIN;

CREATE OR REPLACE FUNCTION private.sri_p03_apply_explicit_releases(p_snapshot uuid,p_reconcile_all boolean)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE released integer;
BEGIN
 WITH last_movement AS (
  SELECT DISTINCT ON (event.item->>'protocol')
    event.item->>'protocol' AS protocol_number,
    event.item->>'type' AS movement,
    event.item->>'fromId' AS previous_owner
  FROM public.daily_result_distributions d
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(d.state->'events')='array' THEN d.state->'events' ELSE '[]'::jsonb END
  ) WITH ORDINALITY AS event(item,position)
  WHERE d.snapshot_id=p_snapshot AND event.item->>'type' IN ('atribuicao','redistribuicao','liberacao')
  ORDER BY event.item->>'protocol',event.position DESC
 ), to_release AS (
  SELECT task.id FROM public.daily_operator_tasks task
  JOIN public.daily_result_distributions d ON d.snapshot_id=task.snapshot_id
  JOIN last_movement movement ON movement.protocol_number=task.protocol_number
  WHERE task.snapshot_id=p_snapshot AND task.active
    AND d.state->'assignments'->task.protocol_number IS NULL
    AND movement.movement='liberacao'
    AND lower(movement.previous_owner)=('acct:'||task.operator_user_id::text)
    AND (p_reconcile_all OR private.sri_p03_can_manage_task(task.operator_user_id,task.team_id))
 )
 UPDATE public.daily_operator_tasks task SET active=false,updated_at=clock_timestamp()
 FROM to_release WHERE task.id=to_release.id;
 GET DIAGNOSTICS released=ROW_COUNT;
 RETURN released;
END; $$;
REVOKE ALL ON FUNCTION private.sri_p03_apply_explicit_releases(uuid,boolean) FROM PUBLIC,anon,authenticated;

DO $patch$
DECLARE definition text;
 marker text:='PERFORM private.sri_p03_preserve_open_tasks(p_snapshot,v_day,v_shift,NULL::uuid,v_revision);';
BEGIN
 definition:=pg_get_functiondef('public.publish_general_operator_tasks(uuid,bigint,jsonb)'::regprocedure);
 IF position('private.sri_p03_apply_explicit_releases(p_snapshot,false)' IN definition)=0 THEN
  IF position(marker IN definition)=0 THEN RAISE EXCEPTION 'Publicação de carteiras incompatível'; END IF;
  definition:=replace(definition,marker,marker||E'\n PERFORM private.sri_p03_apply_explicit_releases(p_snapshot,false);');
  EXECUTE definition;
 END IF;
END $patch$;

-- Reconcilia somente liberações expressas do dia corrente; pendências transportadas ficam intactas.
DO $current_day$
DECLARE snapshot record;
BEGIN
 FOR snapshot IN SELECT DISTINCT task.snapshot_id
   FROM public.daily_operator_tasks task
   WHERE task.active AND task.operational_day=(now() AT TIME ZONE 'America/Fortaleza')::date
 LOOP
  PERFORM private.sri_p03_apply_explicit_releases(snapshot.snapshot_id,true);
 END LOOP;
END $current_day$;

COMMIT;
