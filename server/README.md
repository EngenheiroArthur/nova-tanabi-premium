# Servidor

Motor de filtros e atualização dos resultados. A lógica dos filtros roda só aqui: o app recebe codinome, cobertura e jogos prontos.

Requer Node 22.18 ou mais novo (roda TypeScript direto, sem compilar).

```
npm install
npm test            # 15 testes, incluindo comparação com o motor original do artefato
npm run typecheck
npm run update      # busca concursos novos na Caixa e confere com a segunda fonte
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
