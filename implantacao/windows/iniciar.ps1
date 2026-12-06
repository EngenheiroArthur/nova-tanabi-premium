# Cuidador do Nova Tanabi Premium: liga e mantém no ar o servidor e o link público grátis (Cloudflare Quick Tunnel).
# Roda pela tarefa "NovaTanabiPremium - Servidor" ao ligar o Windows (sem login) e fica rodando.
# O link muda quando o túnel é reaberto; o endereço atual fica em link.txt.
#
# Conversa com o vigia e com o atualizar-codigo SÓ por arquivos na pasta estado\ (processos abertos sem login
# não aparecem para programas da sessão do usuário, então ninguém precisa procurar processo):
#   estado\cuidador.json       batida a cada 15 s, link atual e quando o servidor e o túnel ligaram
#   estado\reiniciar-servidor  pedido para religar o servidor (atualizar-codigo.ps1, vigiar.ps1)
#   estado\reiniciar-tunel     pedido para abrir um link novo (vigiar.ps1)
# Só mexe em processos da Lotofácil (C:\NovaTanabiPremium); nunca no app da Mega, da Quina nem no bolão.
param([switch]$SoTunel)   # aceito só por compatibilidade com versões antigas do vigia
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$est = "$raiz\estado"
New-Item -ItemType Directory -Force $est, "$raiz\logs" | Out-Null
try { Start-Transcript -Path "$raiz\logs\iniciar.log" -Append | Out-Null } catch { }
function Log($m) { $l = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $m"; Write-Output $l; try { Add-Content "$raiz\logs\cuidador.log" $l -Encoding UTF8 } catch { } }
function Ler-Estado { try { Get-Content "$est\cuidador.json" -Raw | ConvertFrom-Json } catch { $null } }

# só um cuidador por vez: se outro bateu há menos de 90 s, este sai
$c = Ler-Estado
if ($c -and $c.pid -ne $PID) {
  try { if (((Get-Date) - [datetime]::Parse($c.batida)).TotalSeconds -lt 90) { Log "já existe um cuidador (pid $($c.pid)); este sai"; exit 0 } } catch { }
}

$cfg = Get-Content "$raiz\config.json" -Raw | ConvertFrom-Json
$env:SEGREDO_TOKEN = $cfg.segredoToken
$env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
$env:DADOS = "$raiz\dados"
$env:PASTA_APP = "$raiz\app"
$env:PORT = "$($cfg.porta)"
$saude = "http://127.0.0.1:$($cfg.porta)/v1/saude"
$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) { $cf = "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe" }

$script:npid = $null; $script:nInicio = Get-Date
$script:tpid = $null; $script:tInicio = $null; $script:url = $null
$script:proximoTunel = Get-Date; $script:espera = 60

function Responde($u, $seg) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec $seg $u | Out-Null; $true } catch { $false } }
function Fechar($id) { if ($id) { try { Stop-Process -Id $id -Force -ErrorAction Stop } catch { } } }
function Visiveis($nome) { Get-CimInstance Win32_Process -Filter "Name='$nome'" | Where-Object { $_.CommandLine -match 'NovaTanabiPremium' -and ($nome -ne 'node.exe' -or $_.CommandLine -match 'api\\main.ts') } }

function Gravar-Estado {
  $o = [ordered]@{ pid = $PID; batida = (Get-Date).ToString('o'); link = $script:url
    servidorPid = $script:npid; servidorInicio = $script:nInicio.ToString('o')
    tunelPid = $script:tpid; tunelInicio = $(if ($script:tInicio) { $script:tInicio.ToString('o') } else { $null }) }
  $tmp = "$est\cuidador.tmp"
  [IO.File]::WriteAllText($tmp, ($o | ConvertTo-Json))
  Move-Item $tmp "$est\cuidador.json" -Force
}

function Publicar-Link($u) {
  for ($t = 0; $t -lt 5; $t++) { try { [IO.File]::WriteAllText("$raiz\link.txt", $u); break } catch { Start-Sleep -Seconds 2 } }
  # cópia no OneDrive (pasta deste projeto) para o atalho do PC Arthur se atualizar sozinho
  try {
    $od = if ($env:OneDrive) { $env:OneDrive } else { Join-Path $env:USERPROFILE 'OneDrive' }
    $pasta = Join-Path $od 'Backup Nova Tanabi Premium'
    if (Test-Path $pasta) { [IO.File]::WriteAllText((Join-Path $pasta 'link-atual.txt'), $u) }
  } catch { Log "aviso: não gravei o link no OneDrive ($($_.Exception.Message))" }
}

function Ligar-Servidor {
  Fechar $script:npid
  foreach ($p in @(Visiveis 'node.exe')) { Fechar $p.ProcessId }
  Start-Sleep -Seconds 1
  $p = Start-Process -PassThru -WindowStyle Hidden -FilePath node -ArgumentList "`"$raiz\servidor\src\api\main.ts`"" -WorkingDirectory "$raiz\servidor" -RedirectStandardOutput "$raiz\logs\servidor.log" -RedirectStandardError "$raiz\logs\servidor-erros.log"
  $script:npid = $p.Id; $script:nInicio = Get-Date
  Log "servidor ligado (pid $($p.Id))"
}

function Ligar-Tunel {
  Fechar $script:tpid
  foreach ($p in @(Visiveis 'cloudflared.exe')) { Fechar $p.ProcessId }
  $script:tpid = $null; $script:url = $null
  Remove-Item "$raiz\logs\tunel.log", "$raiz\link.txt" -ErrorAction SilentlyContinue
  $proc = Start-Process -PassThru -WindowStyle Hidden -FilePath $cf -ArgumentList "tunnel --no-autoupdate --url http://127.0.0.1:$($cfg.porta) --logfile `"$raiz\logs\tunel.log`" --metrics localhost:0 --label NovaTanabiPremium"
  for ($i = 0; $i -lt 30 -and -not $proc.HasExited; $i++) {
    Start-Sleep -Seconds 2
    $m = Select-String -Path "$raiz\logs\tunel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($m) { $script:url = $m.Matches[0].Value; break }
  }
  if ($script:url) {
    $script:tpid = $proc.Id; $script:tInicio = Get-Date; $script:espera = 60
    Publicar-Link $script:url
    Log "link novo: $($script:url)"
  } else {
    Fechar $proc.Id
    $script:proximoTunel = (Get-Date).AddSeconds($script:espera)
    Log "o link não abriu (Cloudflare recusou ou sem internet); nova tentativa em $($script:espera) s"
    $script:espera = [Math]::Min($script:espera * 2, 900)
  }
}

# --- começo: aproveita o que já está no ar (assim o link não muda à toa) ---
Log "cuidador começou (pid $PID)"
if (Responde $saude 10) {
  $script:npid = (@(Visiveis 'node.exe') | Select-Object -First 1).ProcessId
  Log "servidor já estava no ar; aproveitado (pid $($script:npid))"
} else { Ligar-Servidor }
$t = @(Visiveis 'cloudflared.exe') | Select-Object -First 1
$antigo = if (Test-Path "$raiz\link.txt") { (Get-Content "$raiz\link.txt" -Raw).Trim() } else { $null }
if (-not $antigo -and (Test-Path "$raiz\logs\tunel.log")) { $antigo = (Select-String -Path "$raiz\logs\tunel.log" -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -Last 1).Matches.Value }
Gravar-Estado
if ($t -and $antigo -and (Responde "$antigo/v1/saude" 20)) {
  $script:tpid = $t.ProcessId; $script:url = $antigo; $script:tInicio = Get-Date
  Publicar-Link $antigo
  Log "túnel já estava no ar; aproveitado: $antigo"
} else {
  Start-Sleep -Seconds 3
  Ligar-Tunel
}

# --- laço: a cada 15 s atende pedidos, confere servidor e túnel e bate o ponto ---
$falhas = 0
while ($true) {
  try {
    if (Test-Path "$est\reiniciar-servidor") {
      Remove-Item "$est\reiniciar-servidor" -Force
      Log 'pedido recebido: religar o servidor'
      Ligar-Servidor; $falhas = 0
    } elseif (((Get-Date) - $script:nInicio).TotalSeconds -gt 60) {
      if (Responde $saude 10) { $falhas = 0 } else { $falhas++ }
      if ($falhas -ge 3) { Log 'servidor não respondia há 45 s; religando'; Ligar-Servidor; $falhas = 0 }
    }
    if (Test-Path "$est\reiniciar-tunel") {
      Remove-Item "$est\reiniciar-tunel" -Force
      Log 'pedido recebido: abrir link novo'
      Ligar-Tunel
    } elseif (-not $script:tpid -or -not (Get-Process -Id $script:tpid -ErrorAction SilentlyContinue)) {
      if ((Get-Date) -ge $script:proximoTunel) { if ($script:tpid) { Log 'o túnel fechou; abrindo link novo' }; Ligar-Tunel }
    }
    Gravar-Estado
  } catch { Log "erro no laço: $($_.Exception.Message)" }
  Start-Sleep -Seconds 15
}
