# Popula o Traccar LOCAL de desenvolvimento (docker/docker-compose.dev.yml) com dados de teste.
# NUNCA rode contra a producao.
#
#   .\scripts\seed-dev.ps1                       # Traccar em http://localhost:8082 / OsmAnd 5055
#   .\scripts\seed-dev.ps1 -Port 8083 -OsmAndPort 5056
#
# Cria: admin de teste, uma scooter simulada (uniqueId 123) com 3 posicoes e
# tres clientes com assinaturas Ativa, Vencendo e Vencida (para o painel Clientes & Assinaturas).
param(
  [int]$Port = 8082,
  [int]$OsmAndPort = 5055
)

$ErrorActionPreference = 'Stop'
$base = "http://localhost:$Port"
$adminEmail = 'admin@local.test'
$adminPassword = 'admin-local-123'
$clientPassword = 'cliente-local-123'

if ($base -notmatch '^http://(localhost|127\.0\.0\.1)') { throw 'Somente Traccar local.' }

function Invoke-Traccar($Method, $Path, $Body, [switch]$Anonymous) {
  $params = @{ Method = $Method; Uri = "$base$Path"; ContentType = 'application/json' }
  if ($Body) { $params.Body = ($Body | ConvertTo-Json -Depth 5) }
  if (-not $Anonymous) {
    $pair = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("${adminEmail}:${adminPassword}"))
    $params.Headers = @{ Authorization = "Basic $pair" }
  }
  Invoke-RestMethod @params
}

# 1. Admin (o primeiro usuario de um Traccar vazio vira administrador)
try {
  Invoke-Traccar POST '/api/users' @{ name = 'Admin Local'; email = $adminEmail; password = $adminPassword } -Anonymous | Out-Null
  Write-Host 'Admin criado.'
} catch { Write-Host 'Admin ja existe (ok).' }

# 2. Scooter simulada
try {
  Invoke-Traccar POST '/api/devices' @{ name = 'Scooter de teste'; uniqueId = '123'; category = 'scooter' } | Out-Null
  Write-Host 'Scooter criada.'
} catch { Write-Host 'Scooter ja existe (ok).' }

# 3. Posicoes via OsmAnd (velocidade em nos)
$points = @(
  @(-26.9194, -49.0661, 0),
  @(-26.9180, -49.0640, 18),
  @(-26.9165, -49.0622, 22)
)
foreach ($p in $points) {
  $ts = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  $url = "http://localhost:$OsmAndPort/?id=123&lat=$($p[0])&lon=$($p[1])&speed=$($p[2])&batteryLevel=78&ignition=true&timestamp=$ts"
  Invoke-RestMethod -Uri $url | Out-Null
  Start-Sleep -Seconds 2
}
Write-Host 'Posicoes enviadas.'

# 4. Clientes com assinaturas em estados diferentes
$clients = @(
  @{ name = 'Cliente Ativo'; email = 'ativo@local.test'; days = 20; plan = 'Pro'; price = 49.9 },
  @{ name = 'Cliente Vencendo'; email = 'vencendo@local.test'; days = 4; plan = 'Básico'; price = 29.9 },
  @{ name = 'Cliente Vencido'; email = 'vencido@local.test'; days = -3; plan = 'Básico'; price = 29.9 }
)
foreach ($c in $clients) {
  $expiration = (Get-Date).ToUniversalTime().Date.AddDays($c.days).AddHours(23).AddMinutes(59).ToString('yyyy-MM-ddTHH:mm:ss.000Z')
  try {
    Invoke-Traccar POST '/api/users' @{
      name = $c.name; email = $c.email; password = $clientPassword
      expirationTime = $expiration; deviceLimit = 2
      attributes = @{ plan = $c.plan; planPrice = $c.price; billingCycle = 'monthly' }
    } | Out-Null
    Write-Host "Cliente criado: $($c.name)"
  } catch { Write-Host "Cliente ja existe (ok): $($c.name)" }
}

Write-Host ''
Write-Host "Pronto. Login no front local: $adminEmail / $adminPassword (clientes: $clientPassword)"
