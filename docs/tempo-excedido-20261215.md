# Tempo Excedido — sinalização independente
Base PRD: 04ab964cd4def93793591561d6637f875a270248. Branch isolada da Fase 10. Nenhuma alteração em produção.
## Implementação inicial (gestão)
- Tag roxa independente de SLA e criticidade, na distribuição, consulta detalhada e Central de Prioridades.
- Filtro SLA de retorno; cards e taxa na gestão operacional e distribuição; recortes por operadora, área, supervisor, operador, NIP e dias no agente na visão gerencial.
- Exportação da base consolidada: coluna SLA DE RETORNO.
- Regra original inalterada: histórico NIP S >=2 dias corridos; demais >=3; data de referência menos envio na ATIVO. Ameaça isolada não reduz o limite. WhatsSAC fora do escopo. Sem classificação não é no prazo. Indicadores novos contam protocolos únicos (primeira ocorrência no recorte, como distribuição); taxa = excedidos / (excedidos + no prazo). Indicadores legados podem contar linhas.
## Pendências para release integral
- Persistir campo independente nullable (ex.: return_sla_status, com valores restritos) em daily_operator_tasks, sem alterar due_situation, sla_band ou priority_reason. Validar funções atuais publish_daily_operator_tasks, publish_general_operator_tasks, sri_return_commit_distribution e fluxo de preservação/reabertura, histórico processado e eventuais views. Não inferir flag negativa de priority_reason.
- Publicar a classificação a cada revisão e conferir atualização após extração/redistribuição sem depender de troca de operador. Não reescrever snapshots históricos; sem informação quando não for recuperável com fonte de época.
- Minha Carteira: tag ao lado do protocolo, filtro independente, cards de volume/taxa e pendentes/encerrados, painel de tratamento/visão 360. Respeitar autorização por operador e equipe, sem ampliar RLS.
- Visão do operador pela gestão, relatório de criticidade, fechamento diário, XLSX por operador, PDF e tendências: incluir indicador sem duplicar contagens nem misturar histórico da carteira com situação atual. Reanálise permanece separada.
- Homologar combinação D6/D7/backlog + excedido, NIP com e sem histórico, WhatsSAC, falta de data, duplicidade, mudança de data de referência, reimportação, transferência, reabertura, acessibilidade, filtros, exportações, segurança e regressão da fase 10 antes do merge.

## Etapa 2 — integração candidata
- Minha Carteira, tratativa, 360°, visão do operador, exportações XLSX por operador e consolidada, relatório de SLA, evolução por extração e consulta de fechamento: integrados em código. Os relatórios existentes reutilizam exportação Excel/PDF/CSV.
- Campo JSONB `return_sla` (status, reference, days), somente SAC Retorno. Migração SQL baseada nas sete funções atuais; sem novos grants, sem alteração de políticas, sem backfill. Leitura compatível com banco anterior: ausência de dado é sem informação. Origem da classificação é o payload da apuração publicada, não motivo da prioridade. Carry/reabertura preservam referência. Idempotência verifica divergências do SLA antes de pular republicação. Referência anterior é sinalizada; não há recálculo fictício.
- Novas extrações registram métricas distintas no JSON existente. Registros anteriores não recebem números fictícios. A taxa da carteira usa última classificação publicada; sem dado e WhatsSAC não entram no denominador. Estoque da carteira não equivale a produção histórica ou resolução no SIGO.
- Migração ainda NÃO executada em nenhum banco operacional. CI e PostgreSQL sintético devem validar antes de HML/PRD. Manter fase 10 separada. Fechamento: indicadores da última extração, não somar rodadas; exportação PDF/Excel usa mecanismo existente de relatórios integrados.
