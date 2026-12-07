# Hotfix SAC Retorno — candidato 07/12/2026

Preparado sobre a produção 29a7fc6. Migração SQL não aplicada; frontend dependente das novas RPCs e não apto a operar antes da validação em banco isolado.

- SQL proposto em `sql/hotfix-retorno-integridade-20261207.sql` e reversão de definições em `sql/hotfix-retorno-integridade-20261207-rollback.sql`.
- Status já era transportado pelo gatilho; preservamos a regra, corrigindo ordem de precedência, vínculo histórico e timestamp de republicações sem alteração operacional.
- Distribuição e publicação na mesma transação; rejeições revertem a revisão. Retentativa apenas de transporte, idempotência por revisão e conteúdo. Conflitos de negócio bloqueiam e exibem o motivo; sem transferência automática de tratados.
- A apuração consolidada ainda é gravada antes da distribuição; se a entrega falhar, não é considerada confirmada. Nenhum dia histórico reaberto.
- Pendentes: teste PostgreSQL real, RLS, concorrência, reserva horária, fechamento, reabertura, observações, navegador e E2E.

Verificações executadas no modelo JS e inspeção estática (não são testes de banco):
- PASS — dois protocolos entregues
- PASS — publicação parcial não confirmada
- PASS — revisão antiga não confirmada
- PASS — responsável divergente
- PASS — revisão divergente
- PASS — tarefa inativa pendente não confirma
- PASS — encerramento anterior não reabre
- PASS — pendência transportada não é falha
- PASS — carteira vazia confirmada
- PASS — retentativa transitória
- PASS — conflito preserva motivo
- PASS — sem repetição de conflito
- PASS — limite de tentativas
- PASS — sem sucesso falso
- PASS — sessão alterada não grava
- PASS — RPC atômica sem fallback de escrita
- PASS — sem simulador na candidata
- PASS — sintaxe scripts
- PASS — protocolo encerrado visível para gestor
- PASS — recarregamento completo periódico
- PASS — confirmação explícita de publicação
- PASS — publicações manuais usam o mesmo fluxo

Modelo de regressão isolado: `hotfix-retorno-test.html`. 14/14 cenários executados com dados fictícios, usando o cliente real de retentativa e um servidor simulado. Não comprova execução de SQL, RLS ou integridade transacional real.
- PASS — 1. Distribuição inicial: 10 entregues
- PASS — 2. Cinco tratativas registradas
- PASS — 3. Nova extração preserva cinco encerramentos
- PASS — 4. Observações, responsável e protocolo especial preservados
- PASS — 5. Histórico não duplicado na extração
- PASS — 6. Falha mostra motivo da rejeição
- PASS — 7. Falha não altera distribuição nem carteira
- PASS — 8. Segunda distribuição: 20 protocolos, sem duplicidade
- PASS — 9. Cinco tratados e quinze pendentes
- PASS — 10. Resposta perdida: retentativa idempotente
- PASS — 11. Transferência de tratado exige revisão
- PASS — 12. Conflito não modifica nenhuma tarefa
- PASS — 13. Dia encerrado bloqueia novas atribuições
- PASS — 14. Histórico preservado depois do fechamento
