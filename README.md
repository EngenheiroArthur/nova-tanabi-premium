# Lotofácil Premium · Lotérica Nova Tanabi (nome em avaliação)

App de estudos e geração de jogos da Lotofácil da Lotérica Nova Tanabi, para Android, iOS e computador, vendido por assinatura mensal.

Proposta completa: https://claude.ai/artifact/G9bQUTLusJ18eiNQgDg9wr

## Estrutura

| Pasta | O que tem |
| --- | --- |
| `engine/` | Motor de filtros, fechamento 14 pontos e backtest (hoje em JS, extraído do artefato v1.5). Vai rodar só no servidor. |
| `planilha/` | Planilha Nova Tanabi (feita do zero) e o script que a gera. Serve de especificação das análises. |
| `server/` | Backend: atualização diária dos resultados, contas, assinaturas, geração de jogos. |
| `app/` | App Capacitor + React (Android, iOS) e PWA para computador. |
| `docs/` | Decisões e regras. |

## Testes

```
node engine/test/engine.test.js
```

## Regras do produto

- Nunca prometer ganho. Filtros reduzem jogos, não mudam a chance de cada jogo (1 em 3.268.760).
- A lógica dos filtros fica no servidor; o assinante vê só o nome codificado e a margem de cobertura.
- Sem marca "Lotofácil"/"CAIXA" no nome ou ícone; o app não é oficial.
- Nada copiado de planilhas ou programas de terceiros (Tribo da Sorte, COLOGA).
