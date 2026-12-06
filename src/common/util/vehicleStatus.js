// Uma única regra de status da scooter para mapa, lista e sheet.
// Cores: theme.malveon.status[status]. Rótulos: t(statusLabelKey(status)).

// Posição mais velha que isso não é "atual": não mostrar velocidade/ignição como do momento.
export const STALE_POSITION_MS = 10 * 60 * 1000;

// Velocidade (em nós, padrão do Traccar) acima da qual a scooter está em movimento (~1,85 km/h).
export const MOVING_SPEED_KNOTS = 1;

export const VEHICLE_STATUSES = ['moving', 'stopped', 'offline', 'nodata'];

const toTime = (value) => {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
};

export const positionTime = (position) =>
  toTime(position?.fixTime) ?? toTime(position?.deviceTime) ?? toTime(position?.serverTime);

const lastContactTime = (device, position) => toTime(device?.lastUpdate) ?? positionTime(position);

export const isPositionStale = (position, now = Date.now()) => {
  const time = positionTime(position);
  return time == null || now - time > STALE_POSITION_MS;
};

// O rastreador está falando com o servidor? 'online' e 'offline' do Traccar são confiáveis;
// 'unknown' (ou ausente) depende de um contato recente.
export const isConnected = (device, position, now = Date.now()) => {
  if (device?.status === 'offline') return false;
  if (device?.status === 'online') return true;
  const contact = lastContactTime(device, position);
  return contact != null && now - contact <= STALE_POSITION_MS;
};

// Velocidade, ignição etc. só podem ser exibidas como "atuais" quando isto é verdadeiro.
export const isPositionLive = (device, position, now = Date.now()) =>
  Boolean(position) && isConnected(device, position, now) && !isPositionStale(position, now);

export const getVehicleStatus = (device, position, now = Date.now()) => {
  if (!device) return 'nodata';
  const connected = isConnected(device, position, now);
  if (!position) {
    // Já falou com o servidor e sumiu: sem sinal. Nunca mandou posição: aguardando o primeiro sinal.
    return lastContactTime(device, position) != null && !connected ? 'offline' : 'nodata';
  }
  if (!connected) return 'offline';
  if (!isPositionStale(position, now) && (position.speed || 0) > MOVING_SPEED_KNOTS) {
    return 'moving';
  }
  // Online com velocidade 0, ou online com posição velha (não confiamos na velocidade antiga).
  return 'stopped';
};

const labelKeys = {
  moving: 'uxStatusMoving',
  stopped: 'uxStatusStopped',
  offline: 'uxStatusOffline',
  nodata: 'uxStatusNoData',
};

export const statusLabelKey = (status) => labelKeys[status] || labelKeys.nodata;

// Início aproximado do estado atual (Date ou null), para "parada há 12 min" e
// "sem sinal desde 14:02".
export const statusSince = (device, position, now = Date.now()) => {
  const status = getVehicleStatus(device, position, now);
  let time;
  switch (status) {
    case 'offline':
      time = lastContactTime(device, position);
      break;
    case 'moving':
    case 'stopped':
      time = toTime(device?.motionTime) ?? positionTime(position);
      break;
    default:
      time = null;
  }
  return time != null ? new Date(time) : null;
};
