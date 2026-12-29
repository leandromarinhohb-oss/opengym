# Configura o openGym para ser usado no celular via Tailscale (HTTPS com certificado valido).
# Chamado por "CELULAR (Windows).bat".
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
function Sair($msg) { Write-Host ""; Write-Host " [!] $msg" -ForegroundColor Yellow; Read-Host " Pressione Enter para sair"; exit 1 }

$ts = (Get-Command tailscale -ErrorAction SilentlyContinue).Source
if (-not $ts) { $p = Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe'; if (Test-Path $p) { $ts = $p } }
if (-not $ts) { Sair "Tailscale nao encontrado. Instale em https://tailscale.com/download, entre na sua conta e rode este arquivo de novo." }

$st = & $ts status --json | Out-String | ConvertFrom-Json
if ($st.BackendState -ne 'Running') { Sair "O Tailscale nao esta conectado. Abra o Tailscale, entre na sua conta e rode este arquivo de novo." }
$dns = "$($st.Self.DNSName)".TrimEnd('.')
if (-not $dns) { Sair "O MagicDNS esta desligado. Ative em https://login.tailscale.com/admin/dns e rode de novo." }

Write-Host ""
Write-Host " Endereco do openGym no Tailscale: https://$dns"
Write-Host " Ligando o HTTPS do Tailscale para a porta 8080..."
Write-Host " (se aparecer um link para ativar HTTPS/Serve, abra, confirme e rode este arquivo de novo)"
& $ts serve --bg 8080
if ($LASTEXITCODE -ne 0) { Sair "O Tailscale nao conseguiu ativar o HTTPS. Siga o link acima e rode este arquivo de novo." }

if (-not (Test-Path .env)) { Copy-Item .env.example .env }
$c = [IO.File]::ReadAllText((Resolve-Path .env))
$c = $c -replace '(?m)^RP_ID=[^\r\n]*', "RP_ID=$dns"
$c = $c -replace '(?m)^ORIGIN=[^\r\n]*', "ORIGIN=https://$dns"
[IO.File]::WriteAllText((Join-Path (Get-Location) '.env'), $c)   # UTF-8 sem BOM

Write-Host " Reiniciando o openGym com o novo endereco..."
docker compose up -d
if ($LASTEXITCODE -ne 0) { Sair "O Docker nao conseguiu reiniciar o openGym. Confira se o Docker Desktop esta aberto." }

Write-Host ""
Write-Host " Pronto! No iPhone (com o app Tailscale conectado), abra no Safari:" -ForegroundColor Green
Write-Host "     https://$dns" -ForegroundColor Green
Write-Host " Depois: Compartilhar > Adicionar a Tela de Inicio."
Start-Process "https://$dns"
Read-Host " Pressione Enter para fechar"
