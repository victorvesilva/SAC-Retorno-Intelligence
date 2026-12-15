# Fase 9.6 — benchmark local de memória (15/12/2026)

Status: validação parcial. Não há alteração de PRD.
## Método
Chromium 144.0.7559.96 em Linux, headless, com --enable-precise-memory-info e GC explícito antes/depois dos cenários. Código dos leitores ATIVO e funções v3StorePrevious/v3ComputeDiff obtido das branches demo/performance-fase3-4-20261215 e demo/performance-fase9-memory-20261215. Executado localmente, sem rede, com trechos isolados, dados sintéticos idênticos, três execuções por versão (ordem alternada). Amostragem de performance.memory.usedJSHeapSize a cada mil registros/grupos e nos limites de fase; comparação v3 amostrada nos limites das operações, v3Metrics substituído por contagem simples. Medianas. O pico é o máximo amostrado menos heap inicial, não o máximo contínuo. Retenção é heap após GC menos heap inicial. Não equivale a Memory Commitment do Edge/Chrome, memória de processo, DOM ou teste de aplicação completa. O navegador local não resolveu os hosts Vercel por DNS; testes autenticados e navegação real não executados.
## Resultados (bytes e ms)
| Cenário | Versão | Pico adicional observado (bytes) | Retenção adicional (bytes) | Tempo mediano (ms) | Checksum |
| --- | --- | ---: | ---: | ---: | --- |
| ATIVO 100 mil linhas, 90 mil únicas | anterior | 76449970 | 16602722 | 356.8 | 73b88d5 |
| ATIVO 100 mil linhas, 90 mil únicas | otimizada | 58863336 | 16926186 | 315.6 | 73b88d5 |
| ATIVO 100 mil linhas, 33334 únicas | anterior | 61290852 | 8495638 | 369.9 | 54218954 |
| ATIVO 100 mil linhas, 33334 únicas | otimizada | 57018866 | 7769462 | 312.6 | 54218954 |
| Comparação 100 mil registros | anterior | 13014244 | 5436500 | 35.5 (diferença); 54.6 (criação) | 985e0f9f |
| Comparação 100 mil registros | otimizada | 21292636 | 4636192 | 14.9 (diferença); 53.5 (criação) | 985e0f9f |

Pico adicional ATIVO reduziu 23,0% e 7,0%, tempo 11,5% e 15,5%. Retenção aumentou aproximadamente 1,95% no cenário de 90 mil únicos, reduziu 8,55% no segundo. Comparação reteve 14,7% menos e foi 58,0% mais rápida na etapa de cálculo da diferença; pico amostrado aumentou 63,6%, com variabilidade relevante (anterior 12,99–26,56 MB, otimizada 20,90–22,23 MB). Não concluir ausência de vazamento nem meta de 30% no sistema completo. Checksums simples não criptográficos iguais em cada cenário, complemento aos testes anteriores; não substituem teste de regressão integral.
## Pendências
Medir aplicação completa em mesmo equipamento e navegador, mesmos arquivos, usuário de demonstração equivalente e mesma sequência de ações. Registrar Memory Commitment no gerenciador de tarefas, memória JS, início, pico e residual após importações, navegação e logout. Verificar aumento de pico da comparação e retenção no ATIVO; medir XLSX completo, caches, gráficos, perfis, exportações, filtros, importação cancelada e concorrência. Produção exige aprovação específica.