# Vigia o servidor da Lotofácil: se ele não responder, liga de novo (só o node da Lotofácil; não mexe no app da Mega).
# Também cuida do link: refaz o link.txt se sumir e, se o túnel da Lotofácil estiver desligado sem ninguém cuidando, liga só o túnel.
# Agendado a cada 10 minutos pelo instalar.ps1.
$R = 'C:\NovaTanabiPremium'
$cfg = Get-Content "$R\config.json" -Raw | ConvertFrom-Json
function Cuidar-Link {
  $procs = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'NovaTanabiPremium' }
  $tunel = $procs | Where-Object { $_.Name -eq 'cloudflared.exe' }
  $cuidador = $procs | Where-Object { $_.Name -eq 'powershell.exe' -and $_.CommandLine -match 'iniciar\.ps1' }
  if ($tunel) {
    $atual = if (Test-Path "$R\link.txt") { (Get-Content "$R\link.txt" -Raw).Trim() } else { '' }
    if (-not $atual -and (Test-Path "$R\logs\tunel.log")) {
      $m = Select-String -Path "$R\logs\tunel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -Last 1
      if ($m) { [IO.File]::WriteAllText("$R\link.txt", $m.Matches[0].Value); Add-Content "$R\logs\vigia.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') link.txt tinha sumido; refeito com $($m.Matches[0].Value)" }
    }
  } elseif (-not $cuidador) {
    Start-Process -WindowStyle Hidden -FilePath powershell.exe -ArgumentList "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$R\iniciar.ps1`" -SoTunel"
    Add-Content "$R\logs\vigia.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') túnel da internet estava desligado; liguei de novo (o link muda: atualizar o atalho do PC Arthur)"
  }
}
try { Cuidar-Link } catch { Add-Content "$R\logs\vigia.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') erro ao cuidar do link: $($_.Exception.Message)" }
try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 15 "http://127.0.0.1:$($cfg.porta)/v1/saude" | Out-Null; exit 0 } catch { }
# o servidor leva alguns segundos para subir: não liga outro se já existe um node da Lotofácil começando
if (Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'NovaTanabiPremium' -and $_.CommandLine -match 'api\\main.ts' -and $_.CreationDate -gt (Get-Date).AddMinutes(-2) }) { exit 0 }
Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'NovaTanabiPremium' -and $_.CommandLine -match 'api\\main.ts' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
$env:SEGREDO_TOKEN = $cfg.segredoToken; $env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
$env:DADOS = "$R\dados"; $env:PASTA_APP = "$R\app"; $env:PORT = "$($cfg.porta)"
Start-Process -WindowStyle Hidden -FilePath node -ArgumentList "`"$R\servidor\src\api\main.ts`"" -WorkingDirectory "$R\servidor" -RedirectStandardOutput "$R\logs\servidor.log" -RedirectStandardError "$R\logs\servidor-erros.log"
Add-Content "$R\logs\vigia.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') servidor não respondia; liguei de novo"
