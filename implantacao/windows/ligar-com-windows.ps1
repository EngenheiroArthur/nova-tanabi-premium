# Faz o app da Lotofácil ligar junto com o Windows, sem ninguém precisar entrar no Windows
# (por exemplo depois de uma queda de energia). Mexe só nas tarefas deste projeto:
# "NovaTanabiPremium - Servidor", "NovaTanabiPremium - Vigiar servidor" e "NovaTanabiPremium - Atualizar resultados".
# Não guarda senha (modo S4U do Agendador). Precisa de administrador: o Windows pede confirmação.
param([string]$Usuario)
$ErrorActionPreference = 'Stop'
$eu = [Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $Usuario) { $Usuario = $eu.Name }
if (-not ([Security.Principal.WindowsPrincipal]$eu).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Usuario `"$Usuario`""
  exit
}
Start-Transcript -Path 'C:\NovaTanabiPremium\logs\ligar-com-windows.log' -Append | Out-Null
try {
  $p = New-ScheduledTaskPrincipal -UserId $Usuario -LogonType S4U -RunLevel Limited
  # Servidor: ao ligar o Windows (1 minuto depois, para a internet subir), em vez de ao entrar no Windows
  $t = New-ScheduledTaskTrigger -AtStartup
  $t.Delay = 'PT1M'
  Set-ScheduledTask -TaskName 'NovaTanabiPremium - Servidor' -Principal $p -Trigger $t | Out-Null
  Set-ScheduledTask -TaskName 'NovaTanabiPremium - Vigiar servidor' -Principal $p | Out-Null
  Set-ScheduledTask -TaskName 'NovaTanabiPremium - Atualizar resultados' -Principal $p | Out-Null
  Get-ScheduledTask -TaskName 'NovaTanabiPremium*' | ForEach-Object { "$($_.TaskName): $($_.Principal.LogonType)" }
  Write-Output 'PRONTO: o app da Lotofácil agora liga junto com o Windows.'
} catch {
  Write-Output "FALHOU: $($_.Exception.Message)"
}
Stop-Transcript | Out-Null
Start-Sleep -Seconds 15
