# Busca concursos novos (Caixa + segunda fonte). Agendado de segunda a sábado à noite.
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$data = Get-Date -Format 'yyyy-MM-dd HH:mm'
$saida = & node "$raiz\servidor\src\jobs\update.ts" "$raiz\dados\resultados.json" 2>&1
Add-Content "$raiz\logs\atualizacao.log" "$data $saida"
