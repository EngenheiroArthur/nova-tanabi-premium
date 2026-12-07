# Aplica o cronograma.json à tarefa "NovaTanabiPremium - Atualizar resultados" (só os horários; não mexe em nenhuma outra tarefa).
# Uso: powershell -ExecutionPolicy Bypass -File C:\NovaTanabiPremium\aplicar-cronograma.ps1
$R = 'C:\NovaTanabiPremium'
$arq = "$R\cronograma.json"
if (-not (Test-Path $arq)) { Copy-Item "$R\codigo\implantacao\windows\cronograma.json" $arq }
$c = Get-Content $arq -Raw -Encoding UTF8 | ConvertFrom-Json
$g = @($c.horariosDosDias | ForEach-Object { New-ScheduledTaskTrigger -Weekly -DaysOfWeek $c.dias -At $_ })
$g += @($c.horariosTodoDia | ForEach-Object { New-ScheduledTaskTrigger -Daily -At $_ })
Set-ScheduledTask -TaskName 'NovaTanabiPremium - Atualizar resultados' -Trigger $g | Out-Null
(Get-ScheduledTask -TaskName 'NovaTanabiPremium - Atualizar resultados').Triggers | ForEach-Object { "$($_.StartBoundary.Substring(11,5)) $(if ($_.DaysOfWeek) { 'dias ' + $_.DaysOfWeek } else { 'todo dia' })" }
