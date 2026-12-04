// Formatação de números para a interface do cliente, com Intl (padrão pt-BR, vírgula decimal).
import { speedFromKnots } from './converter';

export const DEFAULT_LOCALE = 'pt-BR';

const numberFormat = (locale, digits) =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: digits });

// formatKm(0.5) → "0,5 km"; acima de 100 km sem casa decimal.
export const formatKm = (km, locale = DEFAULT_LOCALE) => {
  const value = Number(km) || 0;
  return `${numberFormat(locale, Math.abs(value) >= 100 ? 0 : 1).format(value)} km`;
};

// formatDistance(850) → "850 m"; formatDistance(1500) → "1,5 km". Entrada em metros (Traccar).
export const formatDistance = (meters, locale = DEFAULT_LOCALE) => {
  const value = Number(meters) || 0;
  if (Math.abs(value) < 1000) return `${numberFormat(locale, 0).format(Math.round(value))} m`;
  return formatKm(value / 1000, locale);
};

// formatDuration(12 * 60000) → "12 min"; 65 min → "1 h 05 min"; menos de 1 min → "< 1 min".
export const formatDuration = (ms, locale = DEFAULT_LOCALE) => {
  const totalMinutes = Math.floor((Number(ms) || 0) / 60000);
  if (totalMinutes < 1) return '< 1 min';
  const fmt = numberFormat(locale, 0);
  if (totalMinutes < 60) return `${fmt.format(totalMinutes)} min`;
  const totalHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (totalHours < 24) {
    return minutes
      ? `${fmt.format(totalHours)} h ${String(minutes).padStart(2, '0')} min`
      : `${fmt.format(totalHours)} h`;
  }
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return hours ? `${fmt.format(days)} d ${hours} h` : `${fmt.format(days)} d`;
};

// formatSince(date) → "agora", "há 5 min", "há 2 h", "ontem", "há 3 dias".
export const formatSince = (date, now = Date.now(), locale = DEFAULT_LOCALE) => {
  if (!date) return '';
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) return '';
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  const seconds = Math.max(0, Math.round((now - time) / 1000));
  let text;
  if (seconds < 60) text = rtf.format(0, 'second');
  else if (seconds < 3600) text = rtf.format(-Math.floor(seconds / 60), 'minute');
  else if (seconds < 86400) text = rtf.format(-Math.floor(seconds / 3600), 'hour');
  else text = rtf.format(-Math.floor(seconds / 86400), 'day');
  // o estilo curto gera "há 5 min." → "há 5 min"
  return text.replace(/\.(?=\s|$)/g, '');
};

const speedUnits = { kmh: 'km/h', mph: 'mph', kn: 'kn' };

// formatSpeed(12.4) → "23 km/h". Entrada em nós (padrão do Traccar).
export const formatSpeed = (knots, unit = 'kmh', locale = DEFAULT_LOCALE) => {
  const value = speedFromKnots(Number(knots) || 0, unit);
  return `${numberFormat(locale, 0).format(Math.round(value))} ${speedUnits[unit] || speedUnits.kmh}`;
};
