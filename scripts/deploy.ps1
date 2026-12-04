<#
.SYNOPSIS
  Build do front-end Malveon e deploy no servidor (pasta modern/ montada no container do Traccar).

.DESCRIPTION
  1. Roda `npm run build` (a menos que -SkipBuild).
  2. Compacta build/ em build.tar.gz e envia por scp (OpenSSH do Windows).
  3. No servidor: extrai numa pasta temporaria, valida index.html, faz backup do modern atual
     em modern.bak-<data> e substitui o CONTEUDO de modern/ pelo novo build.
  4. Mantem apenas os -Keep backups mais recentes.

  Rollback: `-Rollback` restaura o backup mais recente (ou o indicado em -BackupName).
  Listar backups: `-ListBackups`.

  Por que substituir o conteudo em vez de renomear a pasta? O docker-compose monta
  ./modern como volume (bind mount). Se a pasta for renomeada, o container continua
  servindo a pasta antiga (agora "modern.bak-...") ate ser reiniciado. Trocando so o
  conteudo, o Traccar passa a servir o build novo sem reiniciar e sem derrubar os rastreadores.

  Nada de IP, usuario ou chave fica neste arquivo: tudo vem de parametros ou variaveis de ambiente.

.PARAMETER HostName
  Host SSH do servidor (IP ou nome). Padrao: $env:MALVEON_SSH_HOST. Pode ser um Host do ~/.ssh/config.
.PARAMETER User
  Usuario SSH. Padrao: $env:MALVEON_SSH_USER ou "ubuntu".
.PARAMETER KeyPath
  Chave privada SSH. Padrao: $env:MALVEON_SSH_KEY (opcional se usar ssh-agent ou ~/.ssh/config).
.PARAMETER Port
  Porta SSH. Padrao: $env:MALVEON_SSH_PORT ou 22.
.PARAMETER RemoteDir
  Pasta do docker-compose no servidor. Padrao: $env:MALVEON_REMOTE_DIR ou "~/rastreador-scooter".
.PARAMETER Keep
  Quantos backups modern.bak-* manter. Padrao: 5.
.PARAMETER HealthUrl
  URL para conferir depois do deploy (ex.: https://seu-dominio). Padrao: $env:MALVEON_HEALTH_URL.

.EXAMPLE
  $env:MALVEON_SSH_HOST = 'SEU_IP'; $env:MALVEON_SSH_KEY = "$HOME\.ssh\oracle_malveon"
  .\scripts\deploy.ps1

.EXAMPLE
  .\scripts\deploy.ps1 -HostName SEU_IP -KeyPath C:\chaves\oracle.key -SkipBuild

.EXAMPLE
  .\scripts\deploy.ps1 -ListBackups
  .\scripts\deploy.ps1 -Rollback
  .\scripts\deploy.ps1 -Rollback -BackupName modern.bak-20261203-214500
#>
[CmdletBinding(DefaultParameterSetName = 'Deploy')]
param(
  [string]$HostName = $env:MALVEON_SSH_HOST,
  [string]$User = $(if ($env:MALVEON_SSH_USER) { $env:MALVEON_SSH_USER } else { 'ubuntu' }),
  [string]$KeyPath = $env:MALVEON_SSH_KEY,
  [int]$Port = $(if ($env:MALVEON_SSH_PORT) { [int]$env:MALVEON_SSH_PORT } else { 22 }),
  [string]$RemoteDir = $(if ($env:MALVEON_REMOTE_DIR) { $env:MALVEON_REMOTE_DIR } else { '~/rastreador-scooter' }),
  [ValidateRange(1, 50)][int]$Keep = 5,
  [string]$HealthUrl = $env:MALVEON_HEALTH_URL,

  [Parameter(ParameterSetName = 'Deploy')][switch]$SkipBuild,
  [Parameter(ParameterSetName = 'Rollback', Mandatory)][switch]$Rollback,
  [Parameter(ParameterSetName = 'Rollback')][string]$BackupName,
  [Parameter(ParameterSetName = 'List', Mandatory)][switch]$ListBackups
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Write-Step([string]$Message) { Write-Host "==> $Message" -ForegroundColor Cyan }
function Assert-LastExit([string]$What) {
  if ($LASTEXITCODE -ne 0) { throw "$What falhou (codigo $LASTEXITCODE)." }
}

# --- Validacoes -------------------------------------------------------------------------------
if (-not $HostName) {
  throw 'Informe o servidor: -HostName SEU_IP ou defina $env:MALVEON_SSH_HOST.'
}
foreach ($tool in 'ssh', 'scp') {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
    throw "$tool nao encontrado. Instale o 'Cliente OpenSSH' (Configuracoes > Apps > Recursos opcionais)."
  }
}
if ($KeyPath -and -not (Test-Path -LiteralPath $KeyPath)) { throw "Chave SSH nao encontrada: $KeyPath" }
if ($RemoteDir -notmatch '^[A-Za-z0-9_./~-]+$') { throw 'RemoteDir so pode ter letras, numeros e _ . / ~ - (sem espacos ou aspas).' }
if ($BackupName -and $BackupName -notmatch '^modern\.(bak|pre-rollback)-[0-9-]+$') {
  throw 'BackupName invalido. Use um nome listado por -ListBackups (ex.: modern.bak-20261203-214500).'
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$target = "$User@$HostName"
$sshArgs = @('-p', "$Port")
$scpArgs = @('-P', "$Port")
if ($KeyPath) { $sshArgs += @('-i', $KeyPath); $scpArgs += @('-i', $KeyPath) }
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'

# --- Script executado no servidor (bash). Enviado em base64 para evitar problemas de CRLF/aspas. --
$remoteScript = @'
set -euo pipefail
ACTION="$1"; DIR="$2"; STAMP="$3"; KEEP="$4"; ARCHIVE="${5:-}"; BACKUP="${6:-}"
case "$DIR" in
  "~") DIR="$HOME" ;;
  "~/"*) DIR="$HOME/${DIR#\~/}" ;;
  /*) ;;
  *) DIR="$HOME/$DIR" ;;
esac
MODERN="$DIR/modern"
[ -d "$DIR" ] || { echo "ERRO: pasta $DIR nao existe no servidor"; exit 1; }

list_backups() { { ls -1d "$DIR"/modern.bak-* 2>/dev/null || true; } | sort -r; }

replace_content() {
  # Troca o conteudo de modern/ mantendo a mesma pasta (o bind mount do Docker continua valido).
  mkdir -p "$MODERN"
  find "$MODERN" -mindepth 1 -delete
  cp -a "$1/." "$MODERN/"
}

prune() {
  { ls -1d "$DIR"/modern.bak-* 2>/dev/null || true; } | sort -r | tail -n +"$((KEEP + 1))" | xargs -r rm -rf
  { ls -1d "$DIR"/modern.pre-rollback-* 2>/dev/null || true; } | sort -r | tail -n +"$((KEEP + 1))" | xargs -r rm -rf
}

case "$ACTION" in
  list)
    echo "Backups em $DIR (mais recente primeiro):"
    list_backups
    { ls -1d "$DIR"/modern.pre-rollback-* 2>/dev/null || true; } | sort -r
    ;;
  deploy)
    STAGE="$DIR/.modern.new-$STAMP"
    rm -rf "$STAGE"; mkdir -p "$STAGE"
    tar -xzf "$ARCHIVE" -C "$STAGE"
    if [ ! -f "$STAGE/index.html" ]; then
      echo "ERRO: index.html ausente no pacote; nada foi alterado."; rm -rf "$STAGE"; exit 1
    fi
    if [ -d "$MODERN" ] && [ -n "$(ls -A "$MODERN" 2>/dev/null)" ]; then
      cp -a "$MODERN" "$DIR/modern.bak-$STAMP"
      echo "Backup do build anterior: $DIR/modern.bak-$STAMP"
    fi
    replace_content "$STAGE"
    rm -rf "$STAGE" "$ARCHIVE"
    prune
    echo "Deploy concluido em $MODERN ($(find "$MODERN" -type f | wc -l) arquivos)."
    ;;
  rollback)
    if [ -n "$BACKUP" ]; then SRC="$DIR/$BACKUP"; else SRC="$(list_backups | head -n 1)"; fi
    if [ -z "$SRC" ] || [ ! -f "$SRC/index.html" ]; then
      echo "ERRO: backup nao encontrado ou invalido: ${SRC:-<nenhum>}"; exit 1
    fi
    if [ -d "$MODERN" ] && [ -n "$(ls -A "$MODERN" 2>/dev/null)" ]; then
      cp -a "$MODERN" "$DIR/modern.pre-rollback-$STAMP"
      echo "Estado atual salvo em $DIR/modern.pre-rollback-$STAMP"
    fi
    replace_content "$SRC"
    prune
    echo "Rollback concluido: $MODERN agora tem o conteudo de $SRC"
    ;;
  *) echo "acao desconhecida: $ACTION"; exit 2 ;;
esac
# fim
'@

function Invoke-Remote([string]$Action, [string]$Archive = '', [string]$Backup = '') {
  $normalized = $remoteScript -replace "`r`n", "`n"
  $b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($normalized))
  $cmd = "echo $b64 | base64 -d | bash -s -- '$Action' '$RemoteDir' '$stamp' '$Keep' '$Archive' '$Backup'"
  & ssh @sshArgs $target $cmd
  Assert-LastExit "Comando remoto '$Action'"
}

function Test-Health {
  if (-not $HealthUrl) { return }
  Write-Step "Conferindo $HealthUrl"
  try {
    $resp = Invoke-WebRequest -Uri $HealthUrl -UseBasicParsing -TimeoutSec 20
    Write-Host "HTTP $($resp.StatusCode)" -ForegroundColor Green
  } catch {
    Write-Warning "Health check falhou: $($_.Exception.Message). Se o site quebrou, rode: .\scripts\deploy.ps1 -Rollback"
  }
}

# --- Acoes -------------------------------------------------------------------------------------
switch ($PSCmdlet.ParameterSetName) {
  'List' {
    Invoke-Remote -Action 'list'
  }

  'Rollback' {
    Write-Step "Rollback em ${target}:$RemoteDir/modern"
    Invoke-Remote -Action 'rollback' -Backup $BackupName
    Test-Health
    Write-Host 'Dica: peca aos usuarios para recarregar o app (o service worker do PWA pode manter a versao antiga em cache ate a proxima visita).'
  }

  'Deploy' {
    Push-Location $repoRoot
    try {
      if (-not $SkipBuild) {
        if (-not (Test-Path 'node_modules')) {
          Write-Step 'npm ci'
          & npm ci
          Assert-LastExit 'npm ci'
        }
        Write-Step 'npm run build'
        & npm run build
        Assert-LastExit 'npm run build'
      }
      if (-not (Test-Path 'build/index.html')) { throw 'build/index.html nao existe. Rode o build primeiro.' }

      $archive = Join-Path $repoRoot 'build.tar.gz'
      if (Test-Path $archive) { Remove-Item $archive -Force }
      Write-Step 'Compactando build/'
      & tar.exe -czf $archive -C build .
      Assert-LastExit 'tar'

      $remoteArchive = "/tmp/malveon-build-$stamp.tar.gz"
      Write-Step "Enviando para ${target}:$remoteArchive"
      & scp @scpArgs $archive "${target}:$remoteArchive"
      Assert-LastExit 'scp'

      Write-Step "Publicando em $RemoteDir/modern (backup automatico)"
      Invoke-Remote -Action 'deploy' -Archive $remoteArchive
      Remove-Item $archive -Force
    } finally {
      Pop-Location
    }
    Test-Health
    Write-Host 'Pronto. Para desfazer: .\scripts\deploy.ps1 -Rollback' -ForegroundColor Green
  }
}
