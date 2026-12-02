# Servidor

Motor de filtros e atualização dos resultados. A lógica dos filtros roda só aqui: o app recebe codinome, cobertura e jogos prontos.

Requer Node 22.18 ou mais novo (roda TypeScript direto, sem compilar).

```
npm install
npm test            # 15 testes, incluindo comparação com o motor original do artefato
npm run typecheck
npm run update      # busca concursos novos na Caixa e confere com a segunda fonte
SEGREDO_TOKEN=... SEGREDO_WEBHOOK=... npm start   # API na porta 8080
```

## Pastas

| Caminho | O que faz |
| --- | --- |
| `src/engine/` | Máscaras de bits, CSN, gerador com filtros e tolerância, fechamento 14 pontos |
| `src/filters/clg.ts` | Lê e grava filtros .clg, ajusta ÚLTIMO CONCURSO e ACERTOS para o alvo, compila para o gerador |
| `src/filters/public.ts` | Codinomes (pedras preciosas) e a visão do assinante: só codinome e cobertura |
| `src/results/` | Fontes (API oficial da Caixa + segunda fonte), validação e atualização sem buracos |
| `src/jobs/update.ts` | Rotina diária |
| `data/` | Histórico (1 a 3843), filtros e base de acertos. Confidencial: não copiar para o app |

## Atualização diária

- A API da Caixa só responde a acessos do Brasil. Hospedar o servidor no Brasil (por exemplo região São Paulo).
- Cada concurso só entra se a Caixa e a segunda fonte trouxerem as mesmas 15 dezenas. Se não baterem ou uma fonte cair, o concurso fica pendente e a rotina sai com código 2 para tentar de novo.
- Agendar segunda a sábado a partir das 21h30 (Brasília), repetindo de hora em hora até confirmar.
- A segunda fonte é configurável por `LOTOFACIL_FONTE2_URL`.

## API (v1)

| Rota | Login | O que faz |
| --- | --- | --- |
| `GET /v1/saude` | não | Situação e último concurso |
| `GET /v1/resultados/ultimo`, `GET /v1/resultados?desde=N` | não | Resultados oficiais (até 500 por vez) |
| `GET /v1/estudos?janela=15` | não | Painel das dezenas: total, recentes, atraso, seguidas, ciclos |
| `GET /v1/filtros` | opcional | Codinome, cobertura e se está liberado no plano do usuário |
| `GET /v1/conta` | sim | Se o usuário é Premium |
| `POST /v1/jogos` | sim | `{fixas, fora, tolerancia, matriz: "15" \| "14" \| "colo", desligados: [ids]}` |
| `POST /v1/conferir` | opcional | `{jogos, concurso}` devolve os acertos de cada jogo |
| `POST /v1/webhooks/revenuecat` | segredo | Ativa e desativa o Premium |

Plano grátis: 16 filtros (`data/plano-gratis.json`), matriz 15, até 15 jogos sorteados entre os aprovados, conferência de até 10 jogos. Premium: todos os filtros, fechamentos 14 e COLOGA, até 20 mil jogos por resposta.

- Login: token JWT HS256 (Supabase Auth); `SEGREDO_TOKEN` é o JWT secret do projeto Supabase.
- Assinatura: o RevenueCat chama o webhook com `Authorization` igual a `SEGREDO_WEBHOOK`; o `app_user_id` no RevenueCat deve ser o id da conta.
- `data/codinomes.json` fixa o codinome de cada filtro; filtros novos ganham a próxima pedra livre.
