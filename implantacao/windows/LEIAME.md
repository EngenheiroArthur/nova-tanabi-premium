# Versão de teste no Windows (sem custo)

Roda o servidor num computador no Brasil (a API da Caixa só responde daqui) e cria um link público grátis com o Cloudflare Quick Tunnel, sem conta.

1. Extraia o pacote e rode `instalar.ps1` no PowerShell (`powershell -ExecutionPolicy Bypass -File instalar.ps1`).
2. Crie `C:\NovaTanabiPremium\dados\convites.json` com os códigos: `[{"codigo":"NT-XXXX","nome":"Fulano","premium":false}]`.
3. Rode `C:\NovaTanabiPremium\iniciar.ps1`. O link aparece na tela e em `link.txt`.

- O servidor reinicia sozinho quando o usuário entra no Windows, e o link muda a cada reinício. Se o link cair, o script tenta abrir outro sozinho (o endereço novo fica em `link.txt`).
- Os resultados são atualizados de segunda a sábado às 21h30, 22h30 e 23h30, e todo dia às 9h.
- O computador precisa ficar ligado e conectado para o link funcionar.
- Registros em `C:\NovaTanabiPremium\logs`.

## Convivência com o app da Mega-Sena

No mesmo computador roda o servidor da Mega (C:\MegaSenaPremium, porta 8788, tarefas "MegaSenaPremium - *").
Os dois são independentes:

- Todo script daqui só para, liga ou procura processos com `NovaTanabiPremium` na linha de comando. Nunca usar `Stop-Process`/`taskkill` genérico em node.exe ou cloudflared.exe.
- A tarefa "NovaTanabiPremium - Vigiar servidor" (vigiar.ps1, a cada 10 min) liga de novo o servidor da Lotofácil se ele parar de responder. O registro fica em logs\vigia.log.
- O cálculo das matrizes roda em prioridade baixa para não deixar nenhum dos servidores lento.

## Conferir a atualização

O `atualizar-codigo.ps1` termina rodando o `verificar-versao.ps1`, que só lê: confere que o atalho (localhost) e o link da internet entregam o app que acabou de ser montado e que o servidor responde. Uma mudança só está pronta para teste quando ele mostra `RESULTADO: tudo certo`.

## Cronograma da atualização de resultados

Os horários ficam em `C:\NovaTanabiPremium\cronograma.json` (todos os dias, 21h30/22h30/23h30, e 0h30/1h30/9h). Concursos especiais, como a Lotofácil da Independência, seguem a numeração normal e entram nas estatísticas. Se a CAIXA mudar dias ou horários, edite o arquivo e rode `aplicar-cronograma.ps1`, que só mexe na tarefa "NovaTanabiPremium - Atualizar resultados".
