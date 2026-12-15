# Fase 10 — latência e consumo (homologação)

Baseline PRD 15/12/2026 12h10–13h10 BRT: 1.595 requisições; 769 GET profiles e 764 GET auth/user (96,1%); média de origem 269,08 ms e P95 591,3 ms. Não é tempo total percebido pelo usuário. Sem erros HTTP na janela.

- 10.01–10.04: identidade compartilhada em memória por cliente e sessão, com coalescência e TTL de 45 s exclusivamente para leituras selecionadas. Login, logout, escritas e verificações críticas permanecem com validação remota; RLS e RPCs não mudam. Falhas não retornam cache; mudanças de identidade, token e conexão invalidam resultados.
- 10.05: evitar atualização forçada a cada foco; respeitar janela de retorno de até 30 s. Cadência das carteiras e renovação de lease de importação preservadas.
- 10.06: amostragem de sucesso de 1/10 para 1/20; todas as falhas continuam registradas. Comparar volumes com a nova taxa de amostragem, não confundir com redução de falhas.
- 10.07: eliminar autenticações redundantes na recuperação da apuração; avaliar consultas de resultados diários por plano e volume antes de propor índices.
- 10.08: avaliar Vercel iad1 e Supabase us-west-2 versus usuários Brasil. Sem migração ou alteração de região; requer evidências e aprovação.
- 10.09: evitar autenticações repetidas no bootstrap e em atualizações de carteira; preservar a paralelização existente das consultas independentes. Lazy loading e demais módulos dependem de perfilamento.
- 10.10: teste sintético de identidade, regressão de telemetria e workflow de homologação. Em ambiente isolado: comparar mesmas operações, usuários e janelas; medir latência de origem por rota, P95, requisições por sessão, tempo de abertura de tela e erros. Não aprovar produção antes da validação de troca de conta, revogação de acesso, login, logout, perfis, carteira, distribuição, importação, relatórios, Reanálise e reconciliação.

Metas propostas (não comprovadas): <150 ms média, <350 ms P95, redução de 80% das chamadas de identidade, sem regressão funcional. Nenhuma alteração no banco ou ambiente PRD neste pacote.
