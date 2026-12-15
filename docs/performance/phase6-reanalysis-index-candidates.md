# Fase 6.3 — SAC Reanálise: índices candidatos (15/12/2026)

Status: diagnóstico e testes de leitura concluídos; candidatos não aplicados a tabelas permanentes.
## Evidências
- Histórico PostgreSQL: leitura geral 911 chamadas, 152,59 ms médios; carteira parametrizada 4751 chamadas, 27,10 ms; histórico por protocolo 538 chamadas, 18,97 ms.
- PRD: 456 protocolos, 1232 eventos de 421 protocolos. Zero empates de timestamp por protocolo. Planos simulando role authenticated: admin 65,751 ms; carteira parametrizada 19,160 ms com índice existente sri_ra_assigned_idx; histórico de um protocolo 2,682 ms, scan de 1232 eventos, 5 retornados.
- Cópia temporária, 5 execuções por versão, sem RLS: histórico atual 0,164 ms, 32 blocos locais; candidato 0,029 ms, 6,6 blocos (82,3% e 79,4%). Comparação de digest por protocolo: 421 protocolos, 1232 eventos, zero diferenças. Índice não exclusivo preserva resultados; ordenação por at tem empates indefinidos se surgirem no futuro.
- Carteira: 0,151 ms vs 0,056 ms, 40,6 vs 53,6 blocos locais. Adiar índice adicional: índice existente já atende filtro e resultado absoluto pequeno. Testes em cópia não incluem RLS, latência de rede, concorrência ou custo de escrita.
- O JSON source é necessário para filtros, busca e exportação; não excluir. RLS é objeto da fase 7. 11 importações ativas têm snapshot_version nulo; tabela de snapshots vazia. Não é evidência de erro por si só; validar próxima extração regular e disponibilidade da visão diária. Não criar snapshots históricos artificiais.
## Candidata prioritária
Após autorização específica para PRD, revalidar pg_indexes, tamanho e atividade; criar índice não único sobre public.sri_ra_events(protocol,at) em janela de baixa atividade, lock_timeout curto, ou CONCURRENTLY em sessão compatível fora de transação. Conferir plano autenticado e validade do índice. Não alterar RLS, código da aplicação ou dados.
```sql
CREATE INDEX sri_ra_events_protocol_at_idx ON public.sri_ra_events (protocol, at);
```
Rollback, somente se índice criado por esta entrega:
```sql
DROP INDEX public.sri_ra_events_protocol_at_idx;
```
## Candidata adiada (não executar nesta entrega)
```sql
CREATE INDEX sri_ra_protocols_assigned_protocol_idx ON public.sri_ra_protocols (assigned_to, protocol);
```
Avaliar custo de escrita, plano e benefício em volume representativo na Fase 6.4.
