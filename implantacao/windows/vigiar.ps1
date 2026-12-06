# Vigia do Nova Tanabi Premium (tarefa "NovaTanabiPremium - Vigiar servidor", a cada 10 min, roda sem login).
# Não procura processos (os abertos sem login podem não aparecer): confere só o arquivo de estado do cuidador
# (estado\cuidador.json, gravado pelo iniciar.ps1) e responde por HTTP. Quando algo falha, deixa um pedido em estado\.
#  - cuidador parado (sem batida há 3 min): liga o iniciar.ps1 de novo
#  - servidor sem responder: pede para religar (estado\reiniciar-servidor)
#  - link da internet sem responder (com a internet funcionando): pede link novo (estado\reiniciar-tunel)
#  - link.txt sumiu ou ficou velho: refaz com o link do cuidador
# Só mexe em C:\NovaTanabiPremium; nunca no app da Mega, da Quina nem no bolão.
$R = 'C:\NovaTanabiPremium'
$est = "$R\estado"
New-Item -ItemType Directory -Force $est | Out-Null
function Log($m) { Add-Content "$R\logs\vigia.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') $m" -Encoding UTF8 }
function Responde($u, $seg) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec $seg $u | Out-Null; $true } catch { $false } }
# tenta 3 vezes com 20 s entre elas antes de dizer que não responde
function Responde3($u) { for ($i = 0; $i -lt 3; $i++) { if (Responde $u 15) { return $true }; Start-Sleep -Seconds 20 }; $false }
try {
  $cfg = Get-Content "$R\config.json" -Raw | ConvertFrom-Json
  $c = $null; try { $c = Get-Content "$est\cuidador.json" -Raw | ConvertFrom-Json } catch { }
  $vivo = $false; if ($c) { try { $vivo = ((Get-Date) - [datetime]::Parse($c.batida)).TotalMinutes -lt 3 } catch { } }
  if (-not $vivo) {
    Start-Process -WindowStyle Hidden -FilePath powershell.exe -ArgumentList "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$R\iniciar.ps1`""
    Log 'o cuidador do servidor e do link não estava rodando; liguei de novo'
    exit 0
  }
  # servidor (o cuidador também confere a cada 15 s; aqui é a segunda garantia)
  $novo = $false; try { $novo = ((Get-Date) - [datetime]::Parse($c.servidorInicio)).TotalSeconds -lt 90 } catch { }
  if (-not $novo -and -not (Test-Path "$est\reiniciar-servidor") -and -not (Responde3 "http://127.0.0.1:$($cfg.porta)/v1/saude")) {
    New-Item -ItemType File -Force "$est\reiniciar-servidor" | Out-Null
    Log 'servidor não respondia; pedi ao cuidador para religar'
  }
  # link
  if ($c.link) {
    $txt = if (Test-Path "$R\link.txt") { (Get-Content "$R\link.txt" -Raw).Trim() } else { '' }
    if ($txt -ne $c.link) { [IO.File]::WriteAllText("$R\link.txt", $c.link); Log "link.txt tinha sumido ou estava velho; refeito com $($c.link)" }
    try {
      $od = if ($env:OneDrive) { $env:OneDrive } else { Join-Path $env:USERPROFILE 'OneDrive' }
      $arq = Join-Path $od 'Backup Nova Tanabi Premium\link-atual.txt'
      if ((Test-Path (Split-Path $arq)) -and (-not (Test-Path $arq) -or (Get-Content $arq -Raw).Trim() -ne $c.link)) { [IO.File]::WriteAllText($arq, $c.link); Log 'link-atual.txt do OneDrive refeito' }
    } catch { }
    if (-not (Test-Path "$est\reiniciar-tunel") -and -not (Responde3 "$($c.link)/v1/saude")) {
      if (Responde 'https://www.cloudflare.com/cdn-cgi/trace' 15) {
        New-Item -ItemType File -Force "$est\reiniciar-tunel" | Out-Null
        Log "link da internet não respondia ($($c.link)); pedi ao cuidador um link novo"
      } else { Log 'sem internet no House; link mantido' }
    }
  }
} catch { Log "erro no vigia: $($_.Exception.Message)" }
