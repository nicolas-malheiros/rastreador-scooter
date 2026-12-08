import dayjs from 'dayjs';
import { getVehicleStatus, statusLabelKey, statusSince } from '../../common/util/vehicleStatus';
import { formatSince, formatSpeed } from '../../common/util/format';

export const hasValue = (value) => value !== undefined && value !== null && value !== '';

export const startOfToday = () => dayjs().startOf('day').toISOString();

// Frase de status em linguagem de pessoa:
// "Em movimento · 23 km/h", "Parada há 12 min", "Sem sinal desde 14:02",
// "Aguardando primeiro sinal".
export const statusPhrase = (t, device, position, speedUnit = 'kmh', now = Date.now()) => {
  const status = getVehicleStatus(device, position, now);
  const label = t(statusLabelKey(status));
  const since = statusSince(device, position, now);
  switch (status) {
    case 'moving':
      return `${label} · ${formatSpeed(position?.speed, speedUnit)}`;
    case 'stopped':
      return since ? `${label} ${formatSince(since, now)}` : label;
    case 'offline': {
      if (!since) return label;
      const sinceDay = dayjs(since);
      const format = sinceDay.isSame(dayjs(now), 'day') ? 'HH:mm' : 'DD/MM';
      return `${t('sheetOfflineSince')} ${sinceDay.format(format)}`;
    }
    default:
      return label;
  }
};

export const batteryLevelOf = (position) => {
  const level = position?.attributes?.batteryLevel;
  return hasValue(level) ? Math.round(Number(level)) : null;
};

// Cor da bateria a partir dos tokens (theme.malveon).
export const batteryColor = (malveon, level) => {
  if (level == null) return undefined;
  if (level < 20) return malveon.danger;
  if (level < 40) return malveon.warning;
  return undefined;
};

export const replayLink = (deviceId, from, to) =>
  `/replay?${new URLSearchParams({ deviceId, from, to }).toString()}`;

export const historyLink = (deviceId) => `/history?${new URLSearchParams({ deviceId }).toString()}`;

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

// Traccar 6 responde JSON {"token","expiration"}; versões antigas, o token em texto puro.
export const parseShareResponse = (body) => {
  const text = (body || '').trim();
  if (text.startsWith('{')) {
    try {
      const { token, expiration } = JSON.parse(text) || {};
      return {
        token: typeof token === 'string' ? token.trim() : '',
        expiration: expiration || null,
      };
    } catch {
      return { token: '', expiration: null };
    }
  }
  return { token: text.replace(/^"|"$/g, ''), expiration: null };
};

const shareUrl = (token) => `${window.location.origin}/?token=${encodeURIComponent(token)}`;

// Link ao vivo que já existe para esta scooter (Traccar 6: GET /api/share/device?deviceId=).
// Retorna { url, expiration } ou null quando não há link ativo (ou o servidor não suporta).
export const fetchServerShareLink = async (deviceId) => {
  const response = await fetch(`/api/share/device?${new URLSearchParams({ deviceId })}`);
  if (!response.ok) return null;
  const { token, expiration } = parseShareResponse(await response.text());
  return token ? { url: shareUrl(token), expiration } : null;
};

// Cria um link temporário de acompanhamento ao vivo no servidor Traccar.
// Versões novas usam /api/share/device; versões antigas /api/devices/share.
// Retorna { url, expiration }.
export const createServerShareLink = async (deviceId, hours = 24) => {
  const expiration = dayjs().add(hours, 'hour').toISOString();
  const endpoints = ['/api/share/device', '/api/devices/share'];
  for (const endpoint of endpoints) {
    const response = await fetch(endpoint, {
      method: 'POST',
      body: new URLSearchParams({ deviceId, expiration }),
    });
    if (response.ok) {
      const parsed = parseShareResponse(await response.text());
      if (parsed.token) {
        return { url: shareUrl(parsed.token), expiration: parsed.expiration || expiration };
      }
    } else if (response.status === 409) {
      // Já existe um link ativo (um por usuário + scooter): devolve o existente.
      const existing = await fetchServerShareLink(deviceId);
      if (existing) return existing;
      const error = new Error('share-conflict');
      error.code = 'conflict';
      throw error;
    } else if (response.status !== 404 && response.status !== 405) {
      throw new Error(await response.text());
    }
  }
  return null;
};

// Encerra o link ao vivo: quem tinha o link perde o acesso na hora.
export const revokeServerShareLink = async (deviceId) => {
  const response = await fetch(`/api/share/device/${deviceId}`, { method: 'DELETE' });
  if (!response.ok && response.status !== 404) throw new Error(await response.text());
};

export const whatsappLink = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;
