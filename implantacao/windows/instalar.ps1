# Instala a versão de teste em C:\NovaTanabiPremium (rodar uma vez, a partir da pasta extraída).
$ErrorActionPreference = 'Stop'
$origem = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz = 'C:\NovaTanabiPremium'
New-Item -ItemType Directory -Force -Path $raiz, "$raiz\logs", "$raiz\dados" | Out-Null
Copy-Item "$origem\servidor" $raiz -Recurse -Force
Copy-Item "$origem\app" $raiz -Recurse -Force
Copy-Item "$origem\iniciar.ps1", "$origem\atualizar.ps1" $raiz -Force
# dados: só copia se ainda não existem (não apaga o histórico já atualizado nem os convites)
Get-ChildItem "$origem\servidor\data" | ForEach-Object { if (-not (Test-Path "$raiz\dados\$($_.Name)")) { Copy-Item $_.FullName "$raiz\dados\" } }

if (-not (Test-Path "$raiz\config.json")) {
  # segredo com gerador criptográfico (Get-Random não serve para senhas)
  $seg = { $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') }) }
  @{ segredoToken = (& $seg); segredoWebhook = (& $seg); porta = 8787 } | ConvertTo-Json | Set-Content "$raiz\config.json"
}

if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue) -and -not (Test-Path "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe")) {
  winget install --id Cloudflare.cloudflared -e --silent --accept-source-agreements --accept-package-agreements | Out-Null
}

$ps = "powershell.exe"
$a1 = New-ScheduledTaskAction -Execute $ps -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$raiz\iniciar.ps1`""
Register-ScheduledTask -TaskName 'NovaTanabiPremium - Servidor' -Action $a1 -Trigger (New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME) -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit 0) -Force | Out-Null

$a2 = New-ScheduledTaskAction -Execute $ps -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$raiz\atualizar.ps1`""
# horários em cronograma.json (inclui domingo, por causa dos concursos especiais); para mudar depois: aplicar-cronograma.ps1
$crono = Get-Content "$PSScriptRoot\cronograma.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$gatilhos = @($crono.horariosDosDias | ForEach-Object { New-ScheduledTaskTrigger -Weekly -DaysOfWeek $crono.dias -At $_ })
$gatilhos += @($crono.horariosTodoDia | ForEach-Object { New-ScheduledTaskTrigger -Daily -At $_ })
$gatilhos += @($crono.horariosDomingo | ForEach-Object { New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At $_ })
Register-ScheduledTask -TaskName 'NovaTanabiPremium - Atualizar resultados' -Action $a2 -Trigger $gatilhos -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable) -Force | Out-Null
$a3 = New-ScheduledTaskAction -Execute $ps -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$raiz\vigiar.ps1`""
$t3 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Minutes 10)
Register-ScheduledTask -TaskName 'NovaTanabiPremium - Vigiar servidor' -Action $a3 -Trigger $t3 -Settings (New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew) -Force | Out-Null
# servidor, vigia e resultados ligam junto com o Windows, sem precisar entrar (queda de energia)
& "$raiz\ligar-com-windows.ps1"
Write-Output 'Instalado em C:\NovaTanabiPremium'
