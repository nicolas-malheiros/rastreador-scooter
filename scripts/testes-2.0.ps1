# Apoio aos testes manuais da Malveon 2.0 (docs/TESTES-2.0.md). SOMENTE Traccar LOCAL.
#
#   .\scripts\testes-2.0.ps1 -Acao Restaurar            # limpa os dispositivos extras e roda o seed
#   .\scripts\testes-2.0.ps1 -Acao Mover                # scooter 123 em movimento (6 pontos, ~20 km/h)
#   .\scripts\testes-2.0.ps1 -Acao Parar                # scooter 123 parada na ultima posicao conhecida
#   .\scripts\testes-2.0.ps1 -Acao Antiga               # cria/atualiza "Scooter sem sinal" com posicao de 3 h atras
#   .\scripts\testes-2.0.ps1 -Acao SemDados             # cria "Scooter nova" (sem nenhuma posicao)
#   .\scripts\testes-2.0.ps1 -Acao IgnicaoLigar         # gera evento ignitionOn na scooter 123
#   .\scripts\testes-2.0.ps1 -Acao IgnicaoDesligar      # gera evento ignitionOff na scooter 123
#   .\scripts\testes-2.0.ps1 -Acao SegundaScooter       # T14: cria "Scooter 2" (admin) com posicao
#   .\scripts\testes-2.0.ps1 -Acao ScooterDoCliente     # cria "Scooter do Cliente Ativo" ligada a ativo@local.test
#   .\scripts\testes-2.0.ps1 -Acao Estado               # lista dispositivos e ultima posicao (somente leitura)
#
# Portas padrao do testador: Traccar 8083, OsmAnd 5056. Credenciais: topo de scripts/seed-dev.ps1.
param(
  [Parameter(Mandatory)]
  [ValidateSet('Restaurar', 'Mover', 'Parar', 'Antiga', 'SemDados', 'IgnicaoLigar', 'IgnicaoDesligar',
    'SegundaScooter', 'ScooterDoCliente', 'Estado')]
  [string]$Acao,
  [int]$Port = 8083,
  [int]$OsmAndPort = 5056
)

$ErrorActionPreference = 'Stop'
$base = "http://localhost:$Port"
if ($Port -in 8082, 3000 -or $OsmAndPort -eq 5055) { throw 'Portas 8082/5055 sao de outro Traccar. Use 8083/5056.' }

# Credenciais lidas do seed (nao repetidas aqui)
$seed = Get-Content (Join-Path $PSScriptRoot 'seed-dev.ps1') -Raw
$adminEmail = [regex]::Match($seed, "\`$adminEmail = '([^']+)'").Groups[1].Value
$adminPassword = [regex]::Match($seed, "\`$adminPassword = '([^']+)'").Groups[1].Value
$pair = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("${adminEmail}:${adminPassword}"))
$headers = @{ Authorization = "Basic $pair" }

function Invoke-Api($Method, $Path, $Body) {
  $p = @{ Method = $Method; Uri = "$base$Path"; Headers = $headers; ContentType = 'application/json' }
  if ($Body) { $p.Body = ($Body | ConvertTo-Json -Depth 5) }
  $r = Invoke-WebRequest @p -UseBasicParsing
  # ConvertFrom-Json (PS 7) desenrola arrays; Invoke-RestMethod devolvia o array como um objeto so
  if ($r.Content) { $r.Content | ConvertFrom-Json }
}

function Send-Osmand($Id, $Lat, $Lon, $SpeedKnots, [long]$Ts, $Ignition = 'true', $Bearing = 45) {
  $url = "http://localhost:$OsmAndPort/?id=$Id&lat=$Lat&lon=$Lon&speed=$SpeedKnots&bearing=$Bearing&batteryLevel=78&ignition=$Ignition&timestamp=$Ts"
  Invoke-RestMethod -Uri $url | Out-Null
}

function Get-Now { [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() }

function Find-Device($UniqueId) { Invoke-Api GET '/api/devices' | Where-Object { $_.uniqueId -eq $UniqueId } }

function Ensure-Device($Name, $UniqueId, $Category = 'scooter') {
  $d = Find-Device $UniqueId
  if (-not $d) { $d = Invoke-Api POST '/api/devices' @{ name = $Name; uniqueId = $UniqueId; category = $Category } }
  $d
}

function Get-LastPoint($UniqueId) {
  $d = Find-Device $UniqueId
  $pos = if ($d -and $d.positionId) { Invoke-Api GET "/api/positions?id=$($d.positionId)" | Select-Object -First 1 }
  if ($pos) { return @{ Lat = $pos.latitude; Lon = $pos.longitude } }
  @{ Lat = -26.9165; Lon = -49.0622 }
}

# Dispositivos extras criados so para os testes (a 123 e os clientes vem do seed e nunca sao apagados)
$extras = @('456', '555', '789', '790')

switch ($Acao) {
  'Restaurar' {
    foreach ($uid in $extras) {
      $d = Find-Device $uid
      if ($d) { Invoke-Api DELETE "/api/devices/$($d.id)" | Out-Null; Write-Host "Removido: $($d.name)" }
    }
    & (Join-Path $PSScriptRoot 'seed-dev.ps1') -Port $Port -OsmAndPort $OsmAndPort
    Write-Host 'Obs.: posicoes antigas da 123 continuam no banco. Para zerar tudo, apague docker/data (veja docs/DESENVOLVIMENTO.md).'
  }
  'Mover' {
    $p = Get-LastPoint '123'
    for ($i = 1; $i -le 6; $i++) {
      Send-Osmand 123 ($p.Lat + 0.0009 * $i) ($p.Lon + 0.0011 * $i) 11 (Get-Now) 'true' 45
      Write-Host "Ponto $i/6 enviado (11 nos = ~20 km/h)"
      Start-Sleep -Seconds 3
    }
  }
  'Parar' {
    $p = Get-LastPoint '123'
    Send-Osmand 123 $p.Lat $p.Lon 0 (Get-Now) 'true' 0
    Write-Host 'Scooter 123 parada.'
  }
  'Antiga' {
    Ensure-Device 'Scooter sem sinal' '789' | Out-Null
    Send-Osmand 789 -26.9210 -49.0700 12 ((Get-Now) - 3 * 3600) 'true'
    Write-Host 'Posicao de 3 h atras enviada (velocidade 12 nos NAO deve aparecer como "atual"). Aguarde o status do dispositivo ficar offline.'
  }
  'SemDados' {
    Ensure-Device 'Scooter nova' '790' | Out-Null
    Write-Host 'Dispositivo sem posicao criado.'
  }
  'IgnicaoLigar' {
    $p = Get-LastPoint '123'
    Send-Osmand 123 $p.Lat $p.Lon 0 (Get-Now) 'false'
    Start-Sleep -Seconds 2
    Send-Osmand 123 $p.Lat $p.Lon 0 (Get-Now) 'true'
    Write-Host 'Evento ignitionOn gerado.'
  }
  'IgnicaoDesligar' {
    $p = Get-LastPoint '123'
    Send-Osmand 123 $p.Lat $p.Lon 0 (Get-Now) 'true'
    Start-Sleep -Seconds 2
    Send-Osmand 123 $p.Lat $p.Lon 0 (Get-Now) 'false'
    Write-Host 'Evento ignitionOff gerado.'
  }
  'SegundaScooter' {
    Ensure-Device 'Scooter 2' '456' | Out-Null
    Send-Osmand 456 -26.9250 -49.0600 0 (Get-Now) 'true'
    Write-Host 'Scooter 2 criada (ligada ao admin) com uma posicao.'
  }
  'ScooterDoCliente' {
    $d = Ensure-Device 'Scooter do Cliente Ativo' '555'
    $u = Invoke-Api GET '/api/users' | Where-Object { $_.email -eq 'ativo@local.test' }
    if (-not $u) { throw 'Cliente ativo@local.test nao existe. Rode -Acao Restaurar.' }
    try { Invoke-Api POST '/api/permissions' @{ userId = $u.id; deviceId = $d.id } | Out-Null } catch { Write-Host 'Permissao ja existia (ok).' }
    Send-Osmand 555 -26.9300 -49.0650 0 (Get-Now) 'true'
    Write-Host 'Scooter 555 ligada ao Cliente Ativo, com uma posicao.'
  }
  'Estado' {
    Invoke-Api GET '/api/devices' | ForEach-Object {
      $pos = if ($_.positionId) { Invoke-Api GET "/api/positions?id=$($_.positionId)" | Select-Object -First 1 }
      '{0,-28} uid={1,-5} status={2,-8} ultimaPos={3} vel={4}kn' -f $_.name, $_.uniqueId, $_.status, $pos.fixTime, $pos.speed
    }
  }
}
