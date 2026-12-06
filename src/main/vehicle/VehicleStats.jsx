import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SpeedIcon from '@mui/icons-material/Speed';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import Battery50Icon from '@mui/icons-material/Battery50';
import BatteryAlertIcon from '@mui/icons-material/BatteryAlert';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import ScheduleIcon from '@mui/icons-material/Schedule';
import StraightenIcon from '@mui/icons-material/Straighten';
import ElectricBoltIcon from '@mui/icons-material/ElectricBolt';
import SatelliteAltIcon from '@mui/icons-material/SatelliteAlt';
import SignalCellularAltIcon from '@mui/icons-material/SignalCellularAlt';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import dayjs from 'dayjs';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { formatDistance, formatSince, formatSpeed } from '../../common/util/format';
import { isPositionLive, positionTime } from '../../common/util/vehicleStatus';
import { batteryColor, batteryLevelOf, hasValue } from './vehicleUtils';

// Normaliza o RSSI para 0–4 barras: GT06 manda 0–4, alguns modems mandam CSQ (0–31)
// e outros mandam dBm (negativo).
const signalLevel = (rssi) => {
  if (rssi < 0) return Math.max(0, Math.min(4, Math.round((rssi + 113) / 15.5)));
  if (rssi <= 5) return Math.min(4, Math.round(rssi));
  return Math.max(0, Math.min(4, Math.round((rssi / 31) * 4)));
};

const formatMoment = (time) => {
  const moment = dayjs(time);
  return moment.format(moment.isSame(dayjs(), 'day') ? 'HH:mm' : 'DD/MM HH:mm');
};

const DetailRow = ({ icon: Icon, label, value, color }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 44 }}>
    <Icon sx={{ fontSize: 20, color: color || 'text.secondary' }} />
    <Typography variant="body2" color="text.secondary" sx={{ flex: 1, minWidth: 0 }} noWrap>
      {label}
    </Typography>
    <Typography
      variant="body2"
      sx={{ fontWeight: 600, color, textAlign: 'right', minWidth: 0 }}
      noWrap
    >
      {value}
    </Typography>
  </Box>
);

const Section = ({ title, rows }) => {
  const { malveon } = useTheme();
  if (!rows.length) return null;
  return (
    <Box>
      {title && (
        <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
          {title}
        </Typography>
      )}
      <Box
        sx={{
          px: 1.5,
          borderRadius: `${malveon.radius.card}px`,
          border: `1px solid ${malveon.surface.border}`,
          '& > * + *': { borderTop: `1px solid ${malveon.surface.border}` },
        }}
      >
        {rows.map(({ key, ...row }) => (
          <DetailRow key={key} {...row} />
        ))}
      </Box>
    </Box>
  );
};

// Detalhes da altura cheia: velocidade (só se a posição é atual), última comunicação,
// odômetro, bateria, ignição. `advanced` (admin): sinal, satélites, tensão, coordenadas.
const VehicleStats = ({ device, position, speedUnit, advanced }) => {
  const t = useTranslation();
  const { malveon } = useTheme();
  const attributes = position?.attributes || {};
  const live = isPositionLive(device, position);
  const rows = [];

  if (live) {
    rows.push({
      key: 'speed',
      icon: SpeedIcon,
      label: t('vehicleSpeed'),
      value: formatSpeed(position.speed, speedUnit),
    });
  }

  const lastContact = device?.lastUpdate || position?.serverTime;
  if (lastContact) {
    rows.push({
      key: 'contact',
      icon: ScheduleIcon,
      label: t('sheetLastContact'),
      value: dayjs(lastContact).isSame(dayjs(), 'day')
        ? `${formatSince(lastContact)} · ${formatMoment(lastContact)}`
        : formatMoment(lastContact),
    });
  }

  const odometer = hasValue(attributes.odometer) ? attributes.odometer : attributes.totalDistance;
  if (hasValue(odometer)) {
    rows.push({
      key: 'odometer',
      icon: StraightenIcon,
      label: t('sheetOdometer'),
      value: formatDistance(odometer),
    });
  }

  const level = batteryLevelOf(position);
  if (level != null) {
    let icon = BatteryFullIcon;
    if (level < 20) icon = BatteryAlertIcon;
    else if (level < 70) icon = Battery50Icon;
    rows.push({
      key: 'battery',
      icon,
      label: t('vehicleBattery'),
      value: `${level}%`,
      color: batteryColor(malveon, level),
    });
  } else if (hasValue(attributes.battery)) {
    rows.push({
      key: 'battery',
      icon: Battery50Icon,
      label: t('vehicleBattery'),
      value: `${Number(attributes.battery).toFixed(1).replace('.', ',')} V`,
    });
  }

  if (live && hasValue(attributes.ignition)) {
    rows.push({
      key: 'ignition',
      icon: VpnKeyIcon,
      label: t('vehicleIgnition'),
      value: attributes.ignition ? t('vehicleIgnitionOn') : t('vehicleIgnitionOff'),
      color: attributes.ignition ? malveon.status.moving : undefined,
    });
  }

  const advancedRows = [];
  if (advanced && position) {
    if (hasValue(attributes.rssi)) {
      advancedRows.push({
        key: 'rssi',
        icon: SignalCellularAltIcon,
        label: t('vehicleSignal'),
        value: `${signalLevel(Number(attributes.rssi))}/4`,
      });
    }
    if (hasValue(attributes.sat)) {
      advancedRows.push({
        key: 'sat',
        icon: SatelliteAltIcon,
        label: t('vehicleSatellites'),
        value: String(attributes.sat),
      });
    }
    if (hasValue(attributes.power)) {
      const power = Number(attributes.power);
      advancedRows.push({
        key: 'power',
        icon: ElectricBoltIcon,
        label: t('vehiclePower'),
        value: `${power.toFixed(1).replace('.', ',')} V`,
        color: power <= 0.5 ? malveon.danger : undefined,
      });
    }
    const fix = positionTime(position);
    if (fix) {
      advancedRows.push({
        key: 'fix',
        icon: ScheduleIcon,
        label: t('sheetPositionTime'),
        value: formatMoment(fix),
      });
    }
    advancedRows.push({
      key: 'coordinates',
      icon: MyLocationIcon,
      label: t('sheetCoordinates'),
      value: `${Number(position.latitude).toFixed(5)}, ${Number(position.longitude).toFixed(5)}`,
    });
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Section title={t('sheetDetails')} rows={rows} />
      <Section title={t('sheetAdvanced')} rows={advancedRows} />
    </Box>
  );
};

export default VehicleStats;
