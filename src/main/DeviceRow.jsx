import { useDispatch, useSelector } from 'react-redux';
import { Box, ButtonBase, Chip, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import BatteryAlertIcon from '@mui/icons-material/BatteryAlert';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import { devicesActions } from '../store';
import { useTranslation } from '../common/components/LocalizationProvider';
import { mapIconKey } from '../map/core/preloadImages';
import { useAdministrator } from '../common/util/permissions';
import { useAttributePreference } from '../common/util/preferences';
import VehicleAvatar from './home/VehicleAvatar';
import { vehicleStatusText } from './home/statusText';

const LOW_BATTERY = 20;

const hasValue = (value) => value !== undefined && value !== null && value !== '';

// Energia externa cortada: GT06 envia 'charge' (false = sem alimentação externa);
// outros protocolos enviam 'power' em volts.
const isPowerCut = (position) => {
  const { charge, power } = position.attributes;
  if (charge === false) {
    return true;
  }
  return power !== undefined && power !== null && Number(power) < 1;
};

// Linha da lista de scooters: avatar com anel de status, nome, frase de status e bateria.
// Tocar seleciona; as ações (bloqueio, histórico, lugares) vivem só no sheet.
const DeviceRow = ({ device, now }) => {
  const dispatch = useDispatch();
  const t = useTranslation();
  const { malveon } = useTheme();
  const admin = useAdministrator();

  const selected = useSelector((state) => state.devices.selectedId === device.id);
  const position = useSelector((state) => state.session.positions[device.id]);
  const speedUnit = useAttributePreference('speedUnit', 'kmh');

  const { status, text } = vehicleStatusText(t, device, position, now, speedUnit);
  const batteryLevel = position?.attributes?.batteryLevel;
  const showBattery = hasValue(batteryLevel);
  const lowBattery = showBattery && batteryLevel < LOW_BATTERY;

  return (
    <ButtonBase
      onClick={() => dispatch(devicesActions.selectId(device.id))}
      disabled={!admin && device.disabled}
      aria-current={selected || undefined}
      sx={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        px: 1.5,
        py: 1.25,
        textAlign: 'start',
        borderRadius: `${malveon.radius.control}px`,
        backgroundColor: selected ? 'action.selected' : 'transparent',
        '&:hover': { backgroundColor: selected ? 'action.selected' : 'action.hover' },
      }}
    >
      <VehicleAvatar iconKey={mapIconKey(device.category)} status={status} size={48} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: malveon.typography.weight.semibold }}>
          {device.name}
        </Typography>
        <Typography noWrap variant="body2" sx={{ color: 'text.secondary' }}>
          {text}
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.5 }}>
        {showBattery && (
          <Chip
            size="small"
            variant="outlined"
            color={lowBattery ? 'warning' : 'default'}
            icon={lowBattery ? <BatteryAlertIcon /> : <BatteryFullIcon />}
            label={`${Math.round(batteryLevel)}%`}
            aria-label={`${t('homeBattery')} ${Math.round(batteryLevel)}%`}
          />
        )}
        {position && isPowerCut(position) && (
          <Chip
            size="small"
            color="error"
            icon={<ReportProblemOutlinedIcon />}
            label={t('devicePowerCut')}
          />
        )}
      </Box>
    </ButtonBase>
  );
};

export default DeviceRow;
