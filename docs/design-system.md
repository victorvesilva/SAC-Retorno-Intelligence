# Design System — SAC Retorno Intelligence (Pacote 7)
 
## Fonte de verdade
`assets/sri-design-system.css` é a camada final de estilo. Novos componentes devem usar tokens `--ds-*` e classes semânticas; não introduzir novas cores e famílias fixas salvo justificativa (marca, gráfico ou layout especial). Não alterar regras de negócio, permissões, dados ou handlers durante refatoração visual.
 
## Padrões
- Tipografia: Segoe UI Variable/Segoe UI, Inter, Arial, sans-serif. Escala 12/13/14/16/20/28/32 px, títulos 650 e KPIs 700; adaptação mobile.
- Azul #0B45B7, azul profundo #08368E, laranja #FF7700 com texto escuro. Sucesso #137A38, atenção #A94D09 (tons de texto ajustados para contraste sobre fundos suaves), médio #856100, crítico #B42318, informação #1D4ED8. Use tokens de tema em vez de valores fixos.
- Espaçamentos: 4/8/12/16/24/32 px. Raios: 8/12/16 px e pill. Controles: 40 px desktop, 44 px mobile. Foco visível e contraste.
- Transições: 150 ms ações, 180 ms entrada, 200 ms layout; spinner 850 ms. Preservar temporização funcional, ticker, fechamento e preferência de movimento reduzido.
- Cards, KPIs, tabelas, filtros, botões, abas, modais, notificações e inicialização compartilham estilos. Exceções de layout (largura, scroll, sticky, conteúdo de gráficos, tabelas densas) permanecem locais.
- Tema claro/escuro: usar `--ds-surface`, `--ds-bg`, `--ds-text`, `--ds-muted`, `--ds-border` e equivalentes semânticos. Impressão permanece clara.
 
## Homologação
Conferir login, Gestão Operacional, Distribuição Retorno e Reanálise, Central de Prioridades, Visão do Operador, Inteligência e Tendências, Central de Relatórios, Importar Bases, Base e Qualidade, Configurações, Minha Carteira, Meu Histórico, Minha Conta. Validar ambos os temas, 1440/1280/768/390 px, estados vazio/carregamento/erro, modais/teclado, ações e exportações, rótulos de criticidade, gráficos/legendas, tabelas com scroll. Testar perfis permitidos sem ampliar permissões. A camada não elimina fisicamente CSS legado; migração incremental e revisão visual autenticada ainda necessárias.
