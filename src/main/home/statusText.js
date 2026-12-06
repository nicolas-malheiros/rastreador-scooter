import { getVehicleStatus, statusLabelKey, statusSince } from '../../common/util/vehicleStatus';
import { DEFAULT_LOCALE, formatDuration, formatSpeed } from '../../common/util/format';

const timeFormat = new Intl.DateTimeFormat(DEFAULT_LOCALE, { hour: '2-digit', minute: '2-digit' });
const dateFormat = new Intl.DateTimeFormat(DEFAULT_LOCALE, { day: '2-digit', month: '2-digit' });

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

// Frase de status para pessoas: "Em movimento · 23 km/h", "Parada há 12 min",
// "Sem sinal desde 14:02", "Aguardando primeiro sinal". Mesma regra do marcador e do sheet.
export const vehicleStatusText = (t, device, position, now, speedUnit = 'kmh') => {
  const status = getVehicleStatus(device, position, now);
  const since = statusSince(device, position, now);
  let text = t(statusLabelKey(status));

  if (status === 'moving') {
    text = t('homeStatusMovingSpeed').replace('{speed}', formatSpeed(position.speed, speedUnit));
  } else if (status === 'stopped' && since && now - since.getTime() >= 60000) {
    text = t('homeStatusStoppedFor').replace('{duration}', formatDuration(now - since.getTime()));
  } else if (status === 'offline' && since) {
    const when = sameDay(since, now) ? timeFormat.format(since) : dateFormat.format(since);
    text = t('homeStatusOfflineSince').replace('{when}', when);
  }

  return { status, text };
};
