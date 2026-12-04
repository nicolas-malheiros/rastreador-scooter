import { Box, Typography } from '@mui/material';
import SpeedIcon from '@mui/icons-material/Speed';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import Battery50Icon from '@mui/icons-material/Battery50';
import BatteryAlertIcon from '@mui/icons-material/BatteryAlert';
import ElectricBoltIcon from '@mui/icons-material/ElectricBolt';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import SatelliteAltIcon from '@mui/icons-material/SatelliteAlt';
import SignalCellular0BarIcon from '@mui/icons-material/SignalCellular0Bar';
import SignalCellular1BarIcon from '@mui/icons-material/SignalCellular1Bar';
import SignalCellular2BarIcon from '@mui/icons-material/SignalCellular2Bar';
import SignalCellular3BarIcon from '@mui/icons-material/SignalCellular3Bar';
import SignalCellular4BarIcon from '@mui/icons-material/SignalCellular4Bar';
import PlaceIcon from '@mui/icons-material/Place';
import { useTranslation } from '../../common/components/LocalizationProvider';
import AddressValue from '../../common/components/AddressValue';
import { hasValue } from './vehicleUtils';

const signalIcons = [
  SignalCellular0BarIcon,
  SignalCellular1BarIcon,
  SignalCellular2BarIcon,
  SignalCellular3BarIcon,
  SignalCellular4BarIcon,
];

// Normaliza o RSSI para 0–4 barras: GT06 manda 0–4, alguns modems mandam CSQ (0–31)
// e outros mandam dBm (negativo).
const signalLevel = (rssi) => {
  if (rssi < 0) return Math.max(0, Math.min(4, Math.round((rssi + 113) / 15.5)));
  if (rssi <= 5) return Math.min(4, Math.round(rssi));
  return Math.max(0, Math.min(4, Math.round((rssi / 31) * 4)));
};

const batteryColor = (level) => {
  if (level < 20) return '#ef4444';
  if (level < 50) return '#f59e0b';
  return '#10b981';
};

const StatTile = ({ icon: Icon, label, value, color }) => (
  <Box
    sx={(theme) => ({
      borderRadius: '16px',
      p: 1.25,
      minHeight: 72,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      gap: 0.5,
      backgroundColor:
        theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(17,24,39,0.04)',
    })}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
      <Icon sx={{ fontSize: 16, color: color || 'inherit' }} />
      <Typography variant="caption" noWrap sx={{ fontWeight: 600 }}>
        {label}
      </Typography>
    </Box>
    <Typography variant="subtitle1" noWrap sx={{ fontWeight: 800, lineHeight: 1.2, color }}>
      {value}
    </Typography>
  </Box>
);

const VehicleStats = ({ position, speedText }) => {
  const t = useTranslation();

  if (!position) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
        {t('vehicleNoPosition')}
      </Typography>
    );
  }

  const attributes = position.attributes || {};
  const tiles = [];

  tiles.push({ key: 'speed', icon: SpeedIcon, label: t('vehicleSpeed'), value: speedText });

  if (hasValue(attributes.batteryLevel)) {
    const level = Math.round(Number(attributes.batteryLevel));
    let batteryIcon = BatteryFullIcon;
    if (level < 20) batteryIcon = BatteryAlertIcon;
    else if (level < 70) batteryIcon = Battery50Icon;
    tiles.push({
      key: 'batteryLevel',
      icon: batteryIcon,
      label: t('vehicleBattery'),
      value: `${level}%`,
      color: batteryColor(level),
    });
  } else if (hasValue(attributes.battery)) {
    tiles.push({
      key: 'battery',
      icon: Battery50Icon,
      label: t('vehicleBattery'),
      value: `${Number(attributes.battery).toFixed(1)} V`,
    });
  }

  if (hasValue(attributes.power)) {
    const power = Number(attributes.power);
    tiles.push({
      key: 'power',
      icon: ElectricBoltIcon,
      label: t('vehiclePower'),
      value: `${power.toFixed(1)} V`,
      color: power <= 0.5 ? '#ef4444' : undefined,
    });
  }

  if (hasValue(attributes.ignition)) {
    tiles.push({
      key: 'ignition',
      icon: VpnKeyIcon,
      label: t('vehicleIgnition'),
      value: attributes.ignition ? t('vehicleIgnitionOn') : t('vehicleIgnitionOff'),
      color: attributes.ignition ? '#10b981' : undefined,
    });
  }

  if (hasValue(attributes.rssi)) {
    const level = signalLevel(Number(attributes.rssi));
    tiles.push({
      key: 'rssi',
      icon: signalIcons[level],
      label: t('vehicleSignal'),
      value: `${level}/4`,
    });
  }

  if (hasValue(attributes.sat)) {
    tiles.push({
      key: 'sat',
      icon: SatelliteAltIcon,
      label: t('vehicleSatellites'),
      value: attributes.sat,
    });
  }

  return (
    <>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1 }}>
        {tiles.map(({ key, ...tile }) => (
          <StatTile key={key} {...tile} />
        ))}
      </Box>
      {hasValue(position.latitude) && hasValue(position.longitude) && (
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mt: 1.5 }}>
          <PlaceIcon sx={{ fontSize: 20, color: 'primary.main', mt: '2px' }} />
          <Typography variant="body2" color="text.secondary" sx={{ wordBreak: 'break-word' }}>
            <AddressValue
              latitude={position.latitude}
              longitude={position.longitude}
              originalAddress={position.address}
            />
          </Typography>
        </Box>
      )}
    </>
  );
};

export default VehicleStats;
