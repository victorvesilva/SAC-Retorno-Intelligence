-- Operação (R1/R2) e turno (Manhã/Tarde/Noite) independentes no cadastro da equipe.
BEGIN;

ALTER TABLE public.teams ADD COLUMN IF NOT EXISTS shift_label text;
ALTER TABLE public.teams DROP CONSTRAINT IF EXISTS sri_teams_shift_label_check;
ALTER TABLE public.teams ADD CONSTRAINT sri_teams_shift_label_check
  CHECK (shift_label IS NULL OR shift_label IN ('Manhã','Tarde','Noite'));

-- O cadastro legado apresentava R1 como Manhã e R2 como Tarde.
UPDATE public.teams t SET shift_label=CASE upper(btrim(o.name))
  WHEN 'R1' THEN 'Manhã' WHEN 'R2' THEN 'Tarde' ELSE NULL END
FROM public.operations o WHERE o.id=t.operation_id AND t.shift_label IS NULL;

CREATE OR REPLACE FUNCTION private.sri_manage_team_shift_impl(
  p_action text,p_id uuid,p_name text,p_operation uuid,p_shift text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_id uuid; v_before text;
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_manager() THEN
    RAISE EXCEPTION 'Ação exclusiva da gestão';
  END IF;
  IF p_action NOT IN ('create','edit') OR p_action IS NULL THEN
    RAISE EXCEPTION 'Ação inválida';
  END IF;
  IF p_shift IS NULL OR p_shift NOT IN ('Manhã','Tarde','Noite') THEN
    RAISE EXCEPTION 'Selecione um turno válido';
  END IF;
  IF p_action='edit' THEN
    SELECT shift_label INTO v_before FROM public.teams WHERE id=p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Equipe não encontrada'; END IF;
    IF v_before IS DISTINCT FROM p_shift AND EXISTS (
      SELECT 1 FROM public.daily_operator_tasks WHERE team_id=p_id AND active
    ) THEN
      RAISE EXCEPTION 'Redistribua os protocolos ativos antes de mudar o turno da equipe';
    END IF;
  END IF;
  v_id:=private.sri_manage_catalog_impl('teams',p_action,p_id,p_name,p_operation);
  UPDATE public.teams SET shift_label=p_shift WHERE id=v_id;
  IF v_before IS DISTINCT FROM p_shift THEN
    INSERT INTO public.audit_events(user_id,action,object_type,object_id,details)
    VALUES(auth.uid(),'TEAM_SHIFT_CONFIGURED','teams',v_id::text,
      jsonb_build_object('before',v_before,'after',p_shift));
  END IF;
  RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION private.sri_manage_team_shift_impl(text,uuid,text,uuid,text) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.sri_manage_team_shift(
  p_action text,p_id uuid,p_name text,p_operation uuid,p_shift text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
  SELECT private.sri_manage_team_shift_impl(p_action,p_id,p_name,p_operation,p_shift)
$$;
REVOKE ALL ON FUNCTION public.sri_manage_team_shift(text,uuid,text,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sri_manage_team_shift(text,uuid,text,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.sri_manage_team_shift_impl(text,uuid,text,uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION private.sri_admin_history_impl(p_kind text,p_id uuid)
RETURNS TABLE(occurred_at timestamptz,actor_name text,action text,details jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $history$
BEGIN
 IF auth.uid() IS NULL OR NOT private.is_manager() THEN RAISE EXCEPTION 'Ação exclusiva da gestão'; END IF;
 IF p_kind NOT IN ('teams','operations','profile') OR p_id IS NULL THEN RAISE EXCEPTION 'Cadastro inválido'; END IF;
 RETURN QUERY SELECT a.occurred_at,p.full_name,a.action,a.details FROM public.audit_events a
 LEFT JOIN public.profiles p ON p.id=a.user_id
 WHERE a.object_id=p_id::text AND (a.object_type=p_kind OR (p_kind='teams' AND a.object_type='team'))
 AND a.action IN ('CATALOG_CREATE','CATALOG_EDIT','CATALOG_DISABLE','CATALOG_ENABLE','CATALOG_DELETE','TEAM_READY','TEAM_SHIFT_CONFIGURED','USER_NAME_CHANGED','USER_TEAM_CONFIGURED','USER_ROLE_CHANGED')
 ORDER BY a.occurred_at DESC LIMIT 100;
END; $history$;

COMMIT;
