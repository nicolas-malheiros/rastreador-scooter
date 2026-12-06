import { useSelector } from 'react-redux';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatNotificationTitle } from '../common/util/formatter';
import { describeEvent } from './alertTypes';

const fill = (text, values) =>
  Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, value),
    text,
  );

// Frase amigável de um evento ("Scooter de teste foi ligada"), igual no feed e no detalhe.
const useEventTitle = () => {
  const t = useTranslation();
  const devices = useSelector((state) => state.devices.items);
  const geofences = useSelector((state) => state.geofences.items);

  return (event) => {
    const { phrase } = describeEvent(event);
    const device = devices[event.deviceId]?.name || t('alertsYourScooter');
    if (phrase) {
      const place = geofences[event.geofenceId]?.name || t('alertsAPlace');
      return fill(t(phrase), { device, place });
    }
    const type = formatNotificationTitle(t, {
      type: event.type,
      attributes: { alarms: event.attributes?.alarm },
    });
    return `${device} · ${type}`;
  };
};

export default useEventTitle;
