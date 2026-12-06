# PC Arthur: atualiza sozinho o atalho "Nova Tanabi Premium" da Área de Trabalho quando o link do House muda.
# O House grava o link atual em OneDrive\Backup Nova Tanabi Premium\link-atual.txt (pasta deste projeto).
# Roda pela tarefa "NovaTanabiPremium - Atualizar atalho" (a cada 10 min e ao entrar no Windows).
# Fica em C:\NovaTanabiPremium\atalho-auto.ps1 no PC Arthur; usa o C:\Users\WindowS\atalho-ntp.ps1 para montar o atalho.
$log = 'C:\NovaTanabiPremium\atalho-auto.log'
function Log($m) { Add-Content $log "$(Get-Date -Format 'yyyy-MM-dd HH:mm') $m" -Encoding UTF8 }
try {
  $od = if ($env:OneDrive) { $env:OneDrive } else { Join-Path $env:USERPROFILE 'OneDrive' }
  $arq = Join-Path $od 'Backup Nova Tanabi Premium\link-atual.txt'
  if (-not (Test-Path $arq)) { exit 0 }
  $url = (Get-Content $arq -Raw).Trim()
  if ($url -notmatch '^https://[a-z0-9-]+\.trycloudflare\.com$') { exit 0 }
  $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Nova Tanabi Premium.lnk'
  $atual = if (Test-Path $lnk) { (New-Object -ComObject WScript.Shell).CreateShortcut($lnk).Arguments } else { '' }
  if ($atual -eq "--app=$url") { exit 0 }
  # só troca se o link novo já responde (o OneDrive pode trazer um link antigo)
  try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 20 "$url/v1/saude" | Out-Null } catch { exit 0 }
  $png = Join-Path $env:LOCALAPPDATA 'NovaTanabiPremium\icone.png'
  if (Test-Path $png) { & 'C:\Users\WindowS\atalho-ntp.ps1' -Url $url -Png $png | Out-Null } else { & 'C:\Users\WindowS\atalho-ntp.ps1' -Url $url | Out-Null }
  Log "atalho atualizado para $url"
} catch { Log "erro: $($_.Exception.Message)" }
