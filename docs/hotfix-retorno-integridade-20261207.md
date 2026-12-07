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
