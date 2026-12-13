# Aplica o cronograma.json à tarefa "NovaTanabiPremium - Atualizar resultados" (só os horários; não mexe em nenhuma outra tarefa).
# Uso: powershell -ExecutionPolicy Bypass -File C:\NovaTanabiPremium\aplicar-cronograma.ps1
$R = 'C:\NovaTanabiPremium'
# trocar os horários de uma tarefa agendada exige administrador: pede a permissão do Windows sozinho (responda "Sim")
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""; exit }
Start-Transcript -Path "$R\logs\aplicar-cronograma.log" -Force | Out-Null
$arq = "$R\cronograma.json"
if (-not (Test-Path $arq)) { Copy-Item "$R\codigo\implantacao\windows\cronograma.json" $arq }
$c = Get-Content $arq -Raw -Encoding UTF8 | ConvertFrom-Json
$g = @($c.horariosDosDias | ForEach-Object { New-ScheduledTaskTrigger -Weekly -DaysOfWeek $c.dias -At $_ })
$g += @($c.horariosTodoDia | ForEach-Object { New-ScheduledTaskTrigger -Daily -At $_ })
$g += @($c.horariosDomingo | ForEach-Object { New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At $_ })
try { Set-ScheduledTask -TaskName 'NovaTanabiPremium - Atualizar resultados' -Trigger $g -ErrorAction Stop | Out-Null; 'Cronograma aplicado:' }
catch { "NAO APLICOU: $($_.Exception.Message)"; 'Cronograma atual:' }
(Get-ScheduledTask -TaskName 'NovaTanabiPremium - Atualizar resultados').Triggers | ForEach-Object { "$($_.StartBoundary.Substring(11,5)) $(if ($_.DaysOfWeek) { 'dias ' + $_.DaysOfWeek } else { 'todo dia' })" }
Stop-Transcript | Out-Null
Read-Host 'Pronto. Aperte Enter para fechar'
