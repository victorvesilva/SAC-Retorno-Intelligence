# Fase 6.4 — avaliação de índices (15/12/2026)
Status: candidata de índice, não aplicada em tabelas permanentes.
## Auditoria
Advisors: 42 FKs sem cobertura (43 antes do índice de Reanálise), 8 índices não utilizados, 6 auth_rls_initplan, 8 multiple_permissive_policies, 1 auth_db_connections_absolute. Não remover índices com base em idx_scan=0; preservar unicidade, integridade e funções de histórico ainda pouco utilizadas. Não adicionar todos os índices de FK indiscriminadamente.
## Candidata priorizada
public.daily_operator_tasks(protocol_number, operational_day DESC). A análise das funções vigentes encontrou filtros por protocolo/data em sri_carry_task_status, sri_detect_reconciliation, sri_p03_reopen_candidate, sri_p03_reopen_task e sri_p03_my_unresolved. O índice não altera regras de seleção ou autorização.
Benchmark em tabela temporária com seis índices de referência, cópia das colunas relevantes e snapshots: cinco execuções de lookup da última demanda por protocolo, considerando ordenação por dia, criação do snapshot, criação da demanda e id. Baseline 83,876 ms e 12932 blocos locais; índice estreito 9,129 ms e 3481,4 blocos; índice amplo (protocol_number, operational_day DESC, updated_at DESC,id DESC) 9,393 ms e 3483 blocos. Ganho da candidata estreita 89,1% no tempo e 73,1% em blocos. Equivalência da última demanda: 927 protocolos, 1848 registros, zero diferenças; tamanho índice teste 72 kB. Teste não representa tempo de importação completo, RLS, rede ou concorrência. Escritas e WAL em PRD ainda não mensurados.
## SQL proposto
Após aprovação específica, revalidar duplicidade, integridade, atividade e executar com timeout curto ou CONCURRENTLY em sessão compatível. Conferir índice válido e plano real.
```sql
CREATE INDEX sri_daily_tasks_protocol_day_idx ON public.daily_operator_tasks (protocol_number, operational_day DESC);
```
Rollback somente se criado por esta entrega:
```sql
DROP INDEX public.sri_daily_tasks_protocol_day_idx;
```
## Demais decisões
Adiar índice carteira Reanálise (assigned_to,protocol), que no teste da 6.3 reduziu tempo absoluto em 0,095 ms mas elevou blocos locais em 32%. Índices de tabelas vazias ou pequenas sem evidência de gargalo devem ser reavaliados em uso real. Manter RLS para fase 7. Sem mudanças de dados, triggers, permissões ou frontend.