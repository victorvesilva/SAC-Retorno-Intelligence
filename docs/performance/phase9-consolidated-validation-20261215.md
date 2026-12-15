# Fase 9 — validação técnica consolidada, 15/12/2026

- Base PRD: e68aff087a407075f07d4f175d9cf2c200861c6f (inalterada).
- HML final: ba1c4e0b6cb2ea165035a7cdc2463dfd70d0dbb0.
- Candidata PRD: phase9-production-candidate-20261215.patch (23 hunks, 39 blocos, dois arquivos). O replay textual reconstruiu a candidata integralmente, preservando autenticação produtiva e excluindo adaptador demo e painel diagnóstico. Não foi aplicado a main.
- Deployment HML: sac-intelligence-fpopy2ujk-sac-retorno-intelligence.vercel.app, estado READY.

## Benchmark do ATIVO
Chromium 144.0.7559.96, Linux headless, GC explícito antes/depois, heap JS preciso habilitado, 100 mil linhas sintéticas por cenário, cinco execuções por versão, ordem alternada; mediana. Amostragem a cada mil linhas/grupos e limites de fase, não máximo contínuo. Funções copiadas do código e conferidas com hash FNV-1a (anterior 2105c3a7; final 679c6318). Não equivale a Memory Commitment.

| Únicos | Pico adicional anterior (bytes) | Pico adicional final (bytes) | Tempo anterior (ms) | Tempo final (ms) |
| --- | ---: | ---: | ---: | ---: |
| 100000 | 36238872 | 29537660 | 214.3 | 202.5 |
| 90000 | 39801740 | 30239572 | 215.7 | 230.4 |
| 33334 | 49704372 | 46350204 | 202.7 | 223.5 |

Pico amostrado reduzido nos três cenários; tempo aumentou em dois. Não comprova redução global de 30%.

## Testes isolados
ATIVO final vs PRD 300/300; SAC 180/180; indicadores 180/180; comparação de extrações vs PRD 300/300; armazenamento 8/8; invalidação assíncrona 5/5; DOM simulado 3/3; carteiras 5/5; classificação de histórico 6/6; leitura de XML simulado de Reanálise 6/6. Total: 993 verificações, incluindo componentes inalterados após o ajuste final. Sintaxe: 11 scripts inline e scripts externos alterados. Os testes de XML não validam ZIP/XLSX integral, o DOM/armazenamento foram simulados. 
## Pendências
O navegador local não resolve DNS dos hosts Vercel/GitHub. Não houve sessão autenticada ponta a ponta, importação real de XLSX completo, validação visual de módulos/relatórios/exportações ou medição de Memory Commitment global. Painel local opt-in em HML com ?perf=1, sem telemetria; grava heap amostrado e recebe Memory Commitment manualmente. Aprovação de PRD pendente. Nenhuma alteração de banco ou main.
