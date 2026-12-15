# Fase 6.2 — candidata de otimização da auditoria de tratativas (15/12/2026)

Status: proposta validada por consultas de leitura em PRD; **não é migração ativa**. Aprovação e teste de escrita em ambiente isolado são necessários antes de aplicar.

## Evidências
- RPC de tratativas: 226 execuções, média 592,90 ms, mínimo 2,95 ms, máximo 6978,70 ms; não foi possível atribuir o tempo às funções internas, pois track_functions=none e pg_stat_statements.track=top.
- 258 solicitações registradas, 2 eventos de mudança de sinalização especial vinculados. A atualização inicial aparentemente redundante aciona gatilhos; 22 tarefas atuais apresentam divergência na normalização de completed_operational_day. Não remover a escrita sem testes de transição, normalização e histórico.
- Auditoria: benchmark de max(id) por ator em 115 atores, versão atual 129,832 / 129,446 ms e 217536 blocos de cache; candidata 36,103 / 10,428 ms e 2276 / 2299 blocos. Medições da consulta agregada, não da RPC completa. Usa índice existente sri_p03_occurrence_actor_time. Equivalência por ator verificada.
- Mantém travas, insert de auditoria, vínculo da ocorrência e autorização. A materialização pode ter custo maior para atores com histórico muito grande; considerar índice (actor_id,id) em teste isolado se necessário.

## Candidata
```sql
CREATE OR REPLACE FUNCTION private.sri_p03_monitor_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE previous_id bigint; occurrence_key bigint; event_key bigint;
BEGIN
 IF auth.uid() IS NULL OR NEW.user_id IS DISTINCT FROM auth.uid() OR NEW.action NOT IN
 ('DAY_TASK_TREATMENT','TASK_REOPENED','COMPLETION_GOAL_VERSION','STATUS_RECONCILIATION','RECONCILIATION_DECISION') THEN RETURN NEW; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=NEW.user_id) THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('sri-monitor:'||NEW.user_id::text,0));
 WITH actor_rows AS MATERIALIZED (
  SELECT o.id FROM private.sri_p03_monitor_occurrences o WHERE o.actor_id=NEW.user_id
 )
 SELECT max(id) INTO previous_id FROM actor_rows;
 PERFORM private.sri_monitor_write('INFO','OPERATION_AUDIT','Carteira','pacote03-20261124');
 SELECT id,event_id INTO occurrence_key,event_key FROM private.sri_p03_monitor_occurrences
 WHERE actor_id=NEW.user_id AND id>coalesce(previous_id,0) ORDER BY id DESC LIMIT 1;
 IF occurrence_key IS NOT NULL THEN
  INSERT INTO private.sri_p03_monitor_audit_links(occurrence_id,event_id,audit_id) VALUES(occurrence_key,event_key,NEW.id);
 END IF;
 RETURN NEW;
END $function$;
```

## Rollback
```sql
CREATE OR REPLACE FUNCTION private.sri_p03_monitor_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE previous_id bigint; occurrence_key bigint; event_key bigint;
BEGIN
 IF auth.uid() IS NULL OR NEW.user_id IS DISTINCT FROM auth.uid() OR NEW.action NOT IN
 ('DAY_TASK_TREATMENT','TASK_REOPENED','COMPLETION_GOAL_VERSION','STATUS_RECONCILIATION','RECONCILIATION_DECISION') THEN RETURN NEW; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=NEW.user_id) THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('sri-monitor:'||NEW.user_id::text,0));
 SELECT max(id) INTO previous_id FROM private.sri_p03_monitor_occurrences WHERE actor_id=NEW.user_id;
 PERFORM private.sri_monitor_write('INFO','OPERATION_AUDIT','Carteira','pacote03-20261124');
 SELECT id,event_id INTO occurrence_key,event_key FROM private.sri_p03_monitor_occurrences
 WHERE actor_id=NEW.user_id AND id>coalesce(previous_id,0) ORDER BY id DESC LIMIT 1;
 IF occurrence_key IS NOT NULL THEN
  INSERT INTO private.sri_p03_monitor_audit_links(occurrence_id,event_id,audit_id) VALUES(occurrence_key,event_key,NEW.id);
 END IF;
 RETURN NEW;
END $function$;
```

## Gate
Revalidar definição, owner e ACL; testar tratativas com e sem caso especial, usuário não autorizado, duplicidade, fechamento, concorrência, reabertura e vínculo audit/ocorrência. Não remover gatilhos ou travas, não alterar RLS ou dados operacionais. Medir RPC em uso real.