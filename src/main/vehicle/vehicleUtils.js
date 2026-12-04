import dayjs from 'dayjs';

// Velocidade em nós (padrão do Traccar) acima da qual consideramos a scooter em movimento.
export const MOVING_THRESHOLD_KNOTS = 1;

export const hasValue = (value) => value !== undefined && value !== null && value !== '';

export const isMoving = (device, position) =>
  device?.status === 'online' && (position?.speed || 0) > MOVING_THRESHOLD_KNOTS;

export const getVehicleStatus = (device, position) => {
  if (isMoving(device, position)) return 'moving';
  if (device?.status === 'online') return 'online';
  if (device?.status === 'offline') return 'offline';
  return 'unknown';
};

export const statusColors = {
  moving: '#3b82f6',
  online: '#10b981',
  offline: '#ef4444',
  unknown: '#9ca3af',
};

export const startOfToday = () => dayjs().startOf('day').toISOString();

export const googleMapsLink = (latitude, longitude) =>
  `https://www.google.com/maps/search/?api=1&query=${latitude}%2C${longitude}`;

export const googleDirectionsLink = (latitude, longitude) =>
  `https://www.google.com/maps/dir/?api=1&destination=${latitude}%2C${longitude}`;

export const wazeLink = (latitude, longitude) =>
  `https://waze.com/ul?ll=${latitude}%2C${longitude}&navigate=yes`;

const legacyCopy = (text) => {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
};

export const copyToClipboard = async (text) => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // cai no método legado abaixo
  }
  return legacyCopy(text);
};

// Compartilha pelo menu nativo (celular) ou copia o link. Retorna 'shared', 'copied',
// 'cancelled' ou 'failed'.
export const shareOrCopy = async ({ title, text, url }) => {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled';
    }
  }
  return (await copyToClipboard(`${text} ${url}`)) ? 'copied' : 'failed';
};

// Cria um link temporário de acompanhamento ao vivo no servidor Traccar.
// Versões novas usam /api/share/device; versões antigas /api/devices/share.
export const createServerShareLink = async (deviceId, hours = 24) => {
  const expiration = dayjs().add(hours, 'hour').toISOString();
  const endpoints = ['/api/share/device', '/api/devices/share'];
  for (const endpoint of endpoints) {
    const response = await fetch(endpoint, {
      method: 'POST',
      body: new URLSearchParams({ deviceId, expiration }),
    });
    if (response.ok) {
      const token = (await response.text()).trim();
      if (token) return `${window.location.origin}/?token=${encodeURIComponent(token)}`;
    } else if (response.status !== 404 && response.status !== 405) {
      throw new Error(await response.text());
    }
  }
  return null;
};
