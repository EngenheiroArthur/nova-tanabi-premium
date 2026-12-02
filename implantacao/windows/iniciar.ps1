# Inicia o servidor do Nova Tanabi Premium e o link público grátis (Cloudflare Quick Tunnel).
# O link muda a cada reinício; o endereço atual fica em link.txt.
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$cfg = Get-Content "$raiz\config.json" -Raw | ConvertFrom-Json
$env:SEGREDO_TOKEN = $cfg.segredoToken
$env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
$env:DADOS = "$raiz\dados"
$env:PASTA_APP = "$raiz\app"
$env:PORT = "$($cfg.porta)"

Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'NovaTanabiPremium' -and ($_.Name -eq 'node.exe' -or $_.Name -eq 'cloudflared.exe') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }

Start-Process -WindowStyle Hidden -FilePath node -ArgumentList "`"$raiz\servidor\src\api\main.ts`"" -WorkingDirectory "$raiz\servidor" -RedirectStandardOutput "$raiz\logs\servidor.log" -RedirectStandardError "$raiz\logs\servidor-erros.log"
Start-Sleep -Seconds 3

$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) { $cf = "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe" }
Remove-Item "$raiz\logs\tunel.log" -ErrorAction SilentlyContinue
Start-Process -WindowStyle Hidden -FilePath $cf -ArgumentList "tunnel --no-autoupdate --url http://localhost:$($cfg.porta) --logfile `"$raiz\logs\tunel.log`" --metrics localhost:0 --label NovaTanabiPremium"
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 2
  $m = Select-String -Path "$raiz\logs\tunel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($m) { $m.Matches[0].Value | Set-Content "$raiz\link.txt"; Write-Output "Link: $($m.Matches[0].Value)"; break }
}
