# Confere se a versão publicada está mesmo no ar: o atalho do PC (localhost) e o link da internet
# precisam entregar o mesmo app que acabou de ser montado em C:\NovaTanabiPremium\app.
# Só lê: não liga, não desliga e não altera nada (nem o app da Mega em C:\MegaSenaPremium).
# Uso: powershell -ExecutionPolicy Bypass -File C:\NovaTanabiPremium\verificar-versao.ps1
$R = 'C:\NovaTanabiPremium'
$falhas = 0
function Ok($t) { Write-Output "OK     $t" }
function Falha($t) { Write-Output "FALHA  $t"; $script:falhas++ }
function Bundle($html) { [regex]::Match($html, 'assets/index-[^"'']+\.js').Value }

$git = 'C:\Program Files\Git\cmd\git.exe'
Write-Output "Versao montada: $(& $git -C "$R\codigo" log --oneline -1)"
$esperado = Bundle (Get-Content "$R\app\index.html" -Raw)
if (-not $esperado) { Falha "nao achei o app montado em $R\app"; exit 1 }
Write-Output "Arquivo do app: $esperado"

$porta = (Get-Content "$R\config.json" -Raw | ConvertFrom-Json).porta
$enderecos = @("http://localhost:$porta/")
if (Test-Path "$R\link.txt") { $enderecos += ((Get-Content "$R\link.txt" -Raw).Trim().TrimEnd('/') + '/') } else { Falha 'link.txt nao existe (tunel da internet desligado?)' }

foreach ($u in $enderecos) {
  $servido = $null; $saude = $null
  for ($i = 0; $i -lt 10 -and -not ($servido -eq $esperado -and $saude); $i++) {   # o servidor pode levar alguns segundos para subir
    try {
      $servido = Bundle (Invoke-WebRequest $u -UseBasicParsing -TimeoutSec 10 -Headers @{ 'Cache-Control' = 'no-cache' }).Content
      $saude = (Invoke-WebRequest ($u + 'v1/saude') -UseBasicParsing -TimeoutSec 10).Content | ConvertFrom-Json
    } catch { $servido = $null; $saude = $null }
    if (-not ($servido -eq $esperado -and $saude)) { Start-Sleep -Seconds 3 }
  }
  if (-not $saude) { Falha "$u nao responde"; continue }
  if ($servido -ne $esperado) { Falha "$u entrega $servido (esperado $esperado)"; continue }
  try { $js = (Invoke-WebRequest ($u + $esperado) -UseBasicParsing -TimeoutSec 20).Content } catch { $js = '' }
  if ($js.Length -lt 10000) { Falha "$u nao entrega o arquivo do app"; continue }
  Ok "$u versao nova no ar, ultimo concurso $($saude.ultimoConcurso)"
}

# só confere (sem mexer) que o app da Mega continua respondendo depois da atualização
try { $null = Invoke-WebRequest 'http://localhost:8788/v1/saude' -UseBasicParsing -TimeoutSec 5; Write-Output 'OK     app da Mega continua respondendo' }
catch { Write-Output 'AVISO  app da Mega nao respondeu em localhost:8788 (nao foi mexido por este script)' }

if ($falhas) { Write-Output "RESULTADO: $falhas falha(s)"; exit 1 } else { Write-Output 'RESULTADO: tudo certo, pronto para teste' }
