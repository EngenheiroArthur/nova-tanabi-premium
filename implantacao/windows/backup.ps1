# Cópia de segurança diária dos dados do Nova Tanabi Premium (convites, histórico, assinaturas).
# O config.json (segredos) NÃO vai para a nuvem; se ele se perder, basta gerar outro (todos entram de novo com o código).
# Guarda no OneDrive (fica salvo também na nuvem) e mantém as últimas 14 cópias.
# As matrizes não entram: são recalculadas sozinhas se faltarem.
$ErrorActionPreference = 'Stop'
$R = 'C:\NovaTanabiPremium'
$od = if ($env:OneDrive) { $env:OneDrive } else { Join-Path $env:USERPROFILE 'OneDrive' }
$destRaiz = Join-Path $od 'Backup Nova Tanabi Premium'
$dest = Join-Path $destRaiz (Get-Date -Format 'yyyy-MM-dd')
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Get-ChildItem "$R\dados" -File | Copy-Item -Destination $dest -Force
Get-ChildItem $destRaiz -Directory | Sort-Object Name -Descending | Select-Object -Skip 14 | Remove-Item -Recurse -Force
Add-Content "$R\logs\backup.log" "$(Get-Date -Format 'yyyy-MM-dd HH:mm') copia salva em $dest"
