# Baixa a versão nova do GitHub, monta o app e reinicia só o servidor (o link público continua o mesmo).
# Uso: powershell -ExecutionPolicy Bypass -File C:\NovaTanabiPremium\atualizar-codigo.ps1
$ErrorActionPreference = 'Stop'
$R = 'C:\NovaTanabiPremium'
$git = 'C:\Program Files\Git\cmd\git.exe'
$env:GIT_SSH_COMMAND = "ssh -i $($R -replace '\\','/')/deploy_key -o IdentitiesOnly=yes"
Set-Location "$R\codigo"
& $git fetch -q origin versao-teste
& $git reset -q --hard origin/versao-teste   # a pasta codigo é só cópia de implantação
Write-Output "Codigo: $(& $git log --oneline -1)"

Set-Location "$R\codigo\app"
# via cmd /c: o PowerShell 5 trata avisos do npm (stderr) como erro
cmd /c "npm install --no-audit --no-fund > `"$R\logs\npm-app.log`" 2>&1 && npm run build >> `"$R\logs\npm-app.log`" 2>&1"
if ($LASTEXITCODE -ne 0) { throw "falha ao montar o app; veja $R\logs\npm-app.log" }

Remove-Item "$R\app\*" -Recurse -Force
Copy-Item "$R\codigo\app\dist\*" "$R\app" -Recurse
Copy-Item "$R\codigo\server\src\*" "$R\servidor\src" -Recurse -Force
Copy-Item "$R\codigo\implantacao\windows\*.ps1" $R -Exclude 'instalar.ps1' -Force
if (-not (Test-Path "$R\cronograma.json")) { Copy-Item "$R\codigo\implantacao\windows\cronograma.json" $R }
# extensão "Enviar ao carrinho": o Chrome carrega de C:\NovaTanabiPremium\extensao (fora da Área de Trabalho, que alguém pode limpar)
New-Item -ItemType Directory -Force "$R\extensao" | Out-Null
Copy-Item "$R\codigo\extensao\*" "$R\extensao" -Exclude 'empacotar.sh','README.md','teste' -Force

# religa só o servidor da Lotofácil; o túnel segue com o mesmo link.
# Com o cuidador (iniciar.ps1) rodando, o pedido vai por arquivo: o servidor pode ter sido aberto sem login
# e aí não aparece para esta sessão. Sem cuidador, faz como antes (filtro pela pasta: a Mega não pode cair junto).
$cfg = Get-Content "$R\config.json" -Raw | ConvertFrom-Json
$c = $null; try { $c = Get-Content "$R\estado\cuidador.json" -Raw | ConvertFrom-Json } catch { }
$vivo = $false; if ($c) { try { $vivo = ((Get-Date) - [datetime]::Parse($c.batida)).TotalSeconds -lt 90 } catch { } }
if ($vivo) {
  $antes = $c.servidorInicio
  New-Item -ItemType File -Force "$R\estado\reiniciar-servidor" | Out-Null
  $ok = $false
  for ($i = 0; $i -lt 45 -and -not $ok; $i++) {
    Start-Sleep -Seconds 2
    try { $c = Get-Content "$R\estado\cuidador.json" -Raw | ConvertFrom-Json } catch { continue }
    if ($c.servidorInicio -ne $antes) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 "http://127.0.0.1:$($cfg.porta)/v1/saude" | Out-Null; $ok = $true } catch { } }
  }
  if (-not $ok) { throw 'o cuidador não religou o servidor em 90 s; veja logs\cuidador.log' }
  Write-Output 'Servidor religado pelo cuidador'
} else {
  Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'NovaTanabiPremium' -and $_.CommandLine -match 'api\\main.ts' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  $env:SEGREDO_TOKEN = $cfg.segredoToken; $env:SEGREDO_WEBHOOK = $cfg.segredoWebhook
  $env:DADOS = "$R\dados"; $env:PASTA_APP = "$R\app"; $env:PORT = "$($cfg.porta)"
  Start-Process -WindowStyle Hidden -FilePath node -ArgumentList "`"$R\servidor\src\api\main.ts`"" -WorkingDirectory "$R\servidor" -RedirectStandardOutput "$R\logs\servidor.log" -RedirectStandardError "$R\logs\servidor-erros.log"
  Start-Sleep -Seconds 3
}
# matrizes de 14 pontos grandes: calcula em segundo plano (só as que faltam; guarda em dados\matrizes)
if (-not (Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'NovaTanabiPremium' -and $_.CommandLine -match 'jobs\\matrizes.ts' })) {
  $m = Start-Process -PassThru -WindowStyle Hidden -FilePath node -ArgumentList "`"$R\servidor\src\jobs\matrizes.ts`" `"$R\dados\matrizes`"" -WorkingDirectory "$R\servidor" -RedirectStandardOutput "$R\logs\matrizes.log" -RedirectStandardError "$R\logs\matrizes-erros.log"
  $m.PriorityClass = 'BelowNormal'   # não deixa o servidor (nem o da Mega) lento
}
Write-Output (Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:$($cfg.porta)/v1/saude").Content
# confere que o atalho e o link da internet já entregam a versão nova (só leitura)
& "$R\verificar-versao.ps1"
