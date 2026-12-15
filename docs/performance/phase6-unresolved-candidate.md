# Fase 6 — candidata de otimização de pendências (15/12/2026)

**Status: revisão. Não é uma migração ativa; não executar em PRD sem aprovação e validação por perfil.**

A seleção de protocolos começa pelos registros historicamente atribuídos ao ator, mas a seleção da última ocorrência permanece global para esses protocolos. Isso preserva a exclusão de demandas redistribuídas. A autorização existente, filtros, status, limite e ordenação permanecem intactos.

## Evidências iniciais
- Uma execução comparativa: 39,395 ms vs 7,102 ms; 38 resultados em ambas. Blocos de cache: 260 vs 355; sem leituras físicas. Não é garantia de melhoria em todas as condições.
- Comparação dos conjuntos elegíveis antes do limite por operador: 32 atores no histórico, 704 linhas em cada versão, zero diferenças.
- Ainda faltam execução autenticada da função, benchmark repetido e verificação do limite e empates de ordenação.
- Nenhum índice novo é proposto sem evidência de benefício.

## Candidata
```sql
CREATE OR REPLACE FUNCTION private.sri_p03_my_unresolved()
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 WITH candidate_keys AS (
  SELECT DISTINCT t.protocol_number
  FROM public.daily_operator_tasks t
  WHERE t.operator_user_id=auth.uid()
   AND t.operational_day<=(now() AT TIME ZONE 'America/Sao_Paulo')::date
 ), latest AS (
  SELECT DISTINCT ON(t.protocol_number)
   t.id,t.protocol_number,t.operator_user_id,t.work_status,t.treatment_status,t.operational_day,
   t.shift_label,t.updated_at,t.active,t.criticality,t.due_date,t.base_name,t.area_name
  FROM public.daily_operator_tasks t JOIN candidate_keys k ON k.protocol_number=t.protocol_number
  JOIN public.daily_result_snapshots s ON s.id=t.snapshot_id
  WHERE t.operational_day<=(now() AT TIME ZONE 'America/Sao_Paulo')::date
  ORDER BY t.protocol_number,t.operational_day DESC,s.created_at DESC,t.active DESC,
   t.updated_at DESC,t.id DESC
 )
 SELECT jsonb_build_object('protocol_number',t.protocol_number,'last_day',t.operational_day,
  'shift_label',t.shift_label,'work_status',t.work_status,
  'treatment_status',t.treatment_status,'updated_at',t.updated_at,
  'sigo_reference',private.sri_p03_status_sigo(t.treatment_status),
  'criticality',t.criticality,'due_date',t.due_date,
  'base_name',t.base_name,'area_name',t.area_name,
  'requires_reconciliation',true)
 FROM latest t
 WHERE t.operator_user_id=auth.uid() AND NOT EXISTS(SELECT 1 FROM private.sri_distribution_removals r WHERE r.task_id=t.id AND r.operator_id=t.operator_user_id)
 AND NOT private.sri_p03_is_completed(t.work_status,t.treatment_status)
 AND (NOT t.active OR t.operational_day<(now() AT TIME ZONE 'America/Sao_Paulo')::date)
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid()
  AND p.role='operator' AND p.operational_status IN ('Ativo','Promovido'))
 ORDER BY t.operational_day DESC,t.updated_at DESC LIMIT 200
$function$;
```

## Rollback (definição original consultada em PRD)
```sql
CREATE OR REPLACE FUNCTION private.sri_p03_my_unresolved()
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 WITH latest AS (
  SELECT DISTINCT ON(t.protocol_number)
   t.id,t.protocol_number,t.operator_user_id,t.work_status,t.treatment_status,t.operational_day,
   t.shift_label,t.updated_at,t.active,t.criticality,t.due_date,t.base_name,t.area_name
  FROM public.daily_operator_tasks t JOIN public.daily_result_snapshots s ON s.id=t.snapshot_id
  WHERE t.operational_day<=(now() AT TIME ZONE 'America/Sao_Paulo')::date
  ORDER BY t.protocol_number,t.operational_day DESC,s.created_at DESC,t.active DESC,
   t.updated_at DESC,t.id DESC
 )
 SELECT jsonb_build_object('protocol_number',t.protocol_number,'last_day',t.operational_day,
  'shift_label',t.shift_label,'work_status',t.work_status,
  'treatment_status',t.treatment_status,'updated_at',t.updated_at,
  'sigo_reference',private.sri_p03_status_sigo(t.treatment_status),
  'criticality',t.criticality,'due_date',t.due_date,
  'base_name',t.base_name,'area_name',t.area_name,
  'requires_reconciliation',true)
 FROM latest t
 WHERE t.operator_user_id=auth.uid() AND NOT EXISTS(SELECT 1 FROM private.sri_distribution_removals r WHERE r.task_id=t.id AND r.operator_id=t.operator_user_id)
 AND NOT private.sri_p03_is_completed(t.work_status,t.treatment_status)
 AND (NOT t.active OR t.operational_day<(now() AT TIME ZONE 'America/Sao_Paulo')::date)
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid()
  AND p.role='operator' AND p.operational_status IN ('Ativo','Promovido'))
 ORDER BY t.operational_day DESC,t.updated_at DESC LIMIT 200
$function$;
```

## Gate
Revalidar definição vigente antes da aplicação; executar testes por perfil em ambiente isolado; comparar plano, latência, resultados e autorização; aprovar antes de publicar. Não alterar RLS, registros, travas ou concessões de execução.
