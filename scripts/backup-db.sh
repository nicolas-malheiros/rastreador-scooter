#!/usr/bin/env bash
# =============================================================================
# Backup do banco H2 do Traccar (Malveon). Roda NO SERVIDOR, via cron.
#
# Modos (variavel MODE):
#   stop   (padrao, mais seguro) para o container por alguns segundos, compacta a
#          pasta data/ e sobe o container de novo. Os rastreadores reconectam sozinhos.
#   online usa o comando BACKUP do proprio H2, sem parar o Traccar. Exige que o
#          traccar.xml use  jdbc:h2:./data/database;AUTO_SERVER=TRUE  (reinicie o
#          container uma vez depois de mudar). Teste antes de confiar nele.
#
# Por que nao copiar o arquivo .mv.db com o Traccar rodando? O H2 grava no arquivo o
# tempo todo; uma copia "no meio" de uma escrita pode ficar corrompida e so se descobre
# isso na hora de restaurar.
#
# Instalacao (no servidor):
#   mkdir -p ~/rastreador-scooter/scripts
#   # copie este arquivo para ~/rastreador-scooter/scripts/backup-db.sh
#   chmod +x ~/rastreador-scooter/scripts/backup-db.sh
#   sed -i 's/\r$//' ~/rastreador-scooter/scripts/backup-db.sh   # se veio do Windows com CRLF
#   sudo ~/rastreador-scooter/scripts/backup-db.sh          # teste manual
#   sudo crontab -e                                           # root le a pasta data/ do container
#   # todo dia as 04:15 (horario do servidor, normalmente UTC):
#   15 4 * * * COMPOSE_DIR=/home/ubuntu/rastreador-scooter /home/ubuntu/rastreador-scooter/scripts/backup-db.sh >> /var/log/malveon-backup.log 2>&1
#
# Restauracao (modo stop):
#   docker stop traccar_server
#   mv ~/rastreador-scooter/data ~/rastreador-scooter/data.quebrado-$(date +%F)
#   mkdir ~/rastreador-scooter/data
#   tar -xzf traccar-db-AAAAMMDD-HHMMSS.tar.gz -C ~/rastreador-scooter data
#   docker start traccar_server
# Restauracao (modo online): extraia o tar.gz; ele tem database-backup.zip (contem o
#   database.mv.db). Pare o container, guarde o data/database.mv.db atual, descompacte o zip
#   dentro de data/ e suba o container.
#
# Configuracao por variaveis de ambiente (todas opcionais):
#   COMPOSE_DIR     pasta do docker-compose          (padrao: $HOME/rastreador-scooter)
#   DATA_DIR        pasta do banco no host           (padrao: $COMPOSE_DIR/data)
#   CONTAINER       nome do container do Traccar     (padrao: traccar_server)
#   BACKUP_DIR      onde guardar os backups          (padrao: $COMPOSE_DIR/backups)
#   RETENTION_DAYS  dias de backups mantidos         (padrao: 7)
#   MODE            stop | online                    (padrao: stop)
#   STOP_TIMEOUT    segundos para o Traccar parar    (padrao: 30)
#   DB_URL          URL JDBC usada no modo online    (padrao: jdbc:h2:/opt/traccar/data/database;AUTO_SERVER=TRUE)
#   DB_USER / DB_PASSWORD  credenciais do H2         (padrao: sa / vazio)
#   RCLONE_REMOTE   se definido, envia o backup para fora da VM com rclone
#                   (ex.: "b2:malveon-backups/traccar"). Veja docs/SEGURANCA.md.
# =============================================================================
set -Eeuo pipefail

COMPOSE_DIR="${COMPOSE_DIR:-$HOME/rastreador-scooter}"
DATA_DIR="${DATA_DIR:-$COMPOSE_DIR/data}"
CONTAINER="${CONTAINER:-traccar_server}"
BACKUP_DIR="${BACKUP_DIR:-$COMPOSE_DIR/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
MODE="${MODE:-stop}"
STOP_TIMEOUT="${STOP_TIMEOUT:-30}"
DB_URL="${DB_URL:-jdbc:h2:/opt/traccar/data/database;AUTO_SERVER=TRUE}"
DB_USER="${DB_USER:-sa}"
DB_PASSWORD="${DB_PASSWORD:-}"
RCLONE_REMOTE="${RCLONE_REMOTE:-}"

STAMP="$(date +%Y%m%d-%H%M%S)"
ARCHIVE="$BACKUP_DIR/traccar-db-$STAMP.tar.gz"
WORK=""
STOPPED_BY_US=0

log() { echo "[$(date '+%F %T')] $*"; }
die() { log "ERRO: $*"; exit 1; }

cleanup() {
  local rc=$?
  # Garante que o Traccar volte, mesmo se algo falhar no meio do backup.
  if [ "$STOPPED_BY_US" = 1 ]; then
    log "Subindo o container $CONTAINER de novo"
    docker start "$CONTAINER" >/dev/null || log "ERRO: nao consegui subir $CONTAINER. Rode: docker start $CONTAINER"
  fi
  [ -n "$WORK" ] && rm -rf "$WORK"
  if [ $rc -ne 0 ]; then
    rm -f "$ARCHIVE"
    log "Backup FALHOU (codigo $rc)"
  fi
  exit $rc
}
trap cleanup EXIT

# Evita duas execucoes ao mesmo tempo
exec 9>"/tmp/malveon-backup-db.lock"
if command -v flock >/dev/null; then
  flock -n 9 || die "outro backup ja esta rodando"
fi

command -v docker >/dev/null || die "docker nao encontrado"
[ -d "$DATA_DIR" ] || die "pasta de dados nao existe: $DATA_DIR"
case "$RETENTION_DAYS" in ''|*[!0-9]*|0) die "RETENTION_DAYS invalido (use 1 ou mais): $RETENTION_DAYS" ;; esac
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
umask 077

# Arquivos de configuracao que ajudam a restaurar o servidor (entram no backup se existirem)
CONFIG_FILES=()
for f in docker-compose.yml docker-compose.yaml compose.yml traccar.xml conf/traccar.xml; do
  [ -f "$COMPOSE_DIR/$f" ] && CONFIG_FILES+=("$f")
done

log "Iniciando backup (modo $MODE) de $DATA_DIR"

case "$MODE" in
  stop)
    if [ "$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null || echo false)" = "true" ]; then
      log "Parando $CONTAINER (timeout ${STOP_TIMEOUT}s)"
      STOPPED_BY_US=1
      docker stop -t "$STOP_TIMEOUT" "$CONTAINER" >/dev/null
    else
      log "Container $CONTAINER nao esta rodando; copiando direto"
    fi
    TAR_EXTRA=()
    if [ ${#CONFIG_FILES[@]} -gt 0 ]; then TAR_EXTRA=(-C "$COMPOSE_DIR" "${CONFIG_FILES[@]}"); fi
    tar -czf "$ARCHIVE" -C "$(dirname "$DATA_DIR")" "$(basename "$DATA_DIR")" ${TAR_EXTRA[@]+"${TAR_EXTRA[@]}"}
    if [ "$STOPPED_BY_US" = 1 ]; then
      docker start "$CONTAINER" >/dev/null
      STOPPED_BY_US=0
      log "Container $CONTAINER rodando de novo"
    fi
    ;;

  online)
    docker inspect "$CONTAINER" >/dev/null 2>&1 || die "container $CONTAINER nao encontrado"
    # Arquivo temporario dentro de data/ (pasta montada), para lermos pelo host.
    TMP_NAME=".backup-$STAMP.zip"
    JAVA="$(docker exec "$CONTAINER" sh -c 'command -v java || ls /opt/traccar/jre/bin/java 2>/dev/null' | head -n 1)"
    H2_JAR="$(docker exec "$CONTAINER" sh -c 'ls /opt/traccar/lib/h2-*.jar 2>/dev/null' | head -n 1)"
    [ -n "$JAVA" ] && [ -n "$H2_JAR" ] || die "java ou h2.jar nao encontrados dentro do container"
    log "Rodando BACKUP TO do H2 dentro do container"
    docker exec "$CONTAINER" "$JAVA" -cp "$H2_JAR" org.h2.tools.Shell \
      -url "$DB_URL" -user "$DB_USER" -password "$DB_PASSWORD" \
      -sql "BACKUP TO '/opt/traccar/data/$TMP_NAME'" \
      || die "BACKUP do H2 falhou. O database.url tem ;AUTO_SERVER=TRUE? Use MODE=stop."
    [ -s "$DATA_DIR/$TMP_NAME" ] || die "arquivo de backup do H2 nao foi gerado"
    WORK="$(mktemp -d)"
    mv "$DATA_DIR/$TMP_NAME" "$WORK/database-backup.zip"
    for f in ${CONFIG_FILES[@]+"${CONFIG_FILES[@]}"}; do
      mkdir -p "$WORK/$(dirname "$f")"; cp -a "$COMPOSE_DIR/$f" "$WORK/$f"
    done
    tar -czf "$ARCHIVE" -C "$WORK" .
    ;;

  *) die "MODE invalido: $MODE (use stop ou online)" ;;
esac

# Confere se o arquivo abre antes de considerar o backup valido
tar -tzf "$ARCHIVE" >/dev/null || die "arquivo de backup corrompido: $ARCHIVE"
log "Backup criado: $ARCHIVE ($(du -h "$ARCHIVE" | cut -f1))"

# Copia para fora da VM (opcional, mas recomendado: se a VM sumir, o backup local some junto)
if [ -n "$RCLONE_REMOTE" ]; then
  command -v rclone >/dev/null || die "RCLONE_REMOTE definido, mas rclone nao esta instalado"
  log "Enviando para $RCLONE_REMOTE"
  rclone copy "$ARCHIVE" "$RCLONE_REMOTE" --quiet
  rclone delete "$RCLONE_REMOTE" --min-age "${RETENTION_DAYS}d" --include 'traccar-db-*' --quiet || \
    log "aviso: nao consegui aplicar a rotacao no destino remoto"
fi

# Rotacao: remove backups locais com mais de RETENTION_DAYS dias
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'traccar-db-*.tar.gz' -mtime +"$((RETENTION_DAYS - 1))" -print -delete \
  | sed 's/^/Removido backup antigo: /'

log "Backup concluido"
