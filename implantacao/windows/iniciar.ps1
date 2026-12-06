# Inicia o servidor do Nova Tanabi Premium e o link público grátis (Cloudflare Quick Tunnel).
# O link muda a cada reinício; o endereço atual fica em link.txt.
# -SoTunel: liga só o link (usado pelo vigiar.ps1 quando o túnel caiu e o servidor está bem).
param([switch]$SoTunel)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
# registro de cada execução (para saber o motivo se parar com erro)
try { Start-Transcript -Path "$raiz\logs\iniciar.log" -Append | Out-Null } catch { }
$cfg = Get-Content "$raiz\config.json" -Raw | ConvertFrom-Json
$env:SEGREDO_TOKEN = $cfg.segredoToken
$env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
$env:DADOS = "$raiz\dados"
$env:PASTA_APP = "$raiz\app"
$env:PORT = "$($cfg.porta)"

if ($SoTunel) {
  Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'NovaTanabiPremium' -and $_.Name -eq 'cloudflared.exe' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
} else {
  Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'NovaTanabiPremium' -and ($_.Name -eq 'node.exe' -or $_.Name -eq 'cloudflared.exe') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  Start-Process -WindowStyle Hidden -FilePath node -ArgumentList "`"$raiz\servidor\src\api\main.ts`"" -WorkingDirectory "$raiz\servidor" -RedirectStandardOutput "$raiz\logs\servidor.log" -RedirectStandardError "$raiz\logs\servidor-erros.log"
  Start-Sleep -Seconds 3
}

$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) { $cf = "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe" }
# Mantém o link no ar: se o cloudflared cair (ou o Cloudflare recusar com 429), tenta de novo.
$espera = 60
while ($true) {
  Remove-Item "$raiz\logs\tunel.log", "$raiz\link.txt" -ErrorAction SilentlyContinue
  $proc = Start-Process -PassThru -WindowStyle Hidden -FilePath $cf -ArgumentList "tunnel --no-autoupdate --url http://127.0.0.1:$($cfg.porta) --logfile `"$raiz\logs\tunel.log`" --metrics localhost:0 --label NovaTanabiPremium"
  $ok = $false
  for ($i = 0; $i -lt 30 -and -not $proc.HasExited; $i++) {
    Start-Sleep -Seconds 2
    $m = Select-String -Path "$raiz\logs\tunel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($m) {
      $url = $m.Matches[0].Value
      # um erro ao gravar o link.txt não pode derrubar o laço (o túnel ficaria sem ninguém cuidando)
      for ($t = 0; $t -lt 5; $t++) { try { [IO.File]::WriteAllText("$raiz\link.txt", $url); break } catch { Write-Output "Aviso: não gravei link.txt ($($_.Exception.Message))"; Start-Sleep -Seconds 2 } }
      Write-Output "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') Link: $url"; $ok = $true; break
    }
  }
  if ($ok) { $espera = 60; try { $proc.WaitForExit() } catch { while (Get-Process -Id $proc.Id -ErrorAction SilentlyContinue) { Start-Sleep -Seconds 30 } } } elseif (-not $proc.HasExited) { $proc.Kill() }
  Add-Content "$raiz\logs\tunel-reinicios.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') link caiu ou não abriu; nova tentativa em $espera s"
  Start-Sleep -Seconds $espera
  $espera = [Math]::Min($espera * 2, 900)
}
