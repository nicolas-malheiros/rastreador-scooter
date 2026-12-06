import { useSelector } from 'react-redux';
import { Box, ButtonBase, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { getVehicleStatus } from '../../common/util/vehicleStatus';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { mapIconKey } from '../../map/core/preloadImages';
import VehicleAvatar from './VehicleAvatar';

const AvatarItem = ({ device, selected, now, onSelect }) => {
  const { malveon } = useTheme();
  const position = useSelector((state) => state.session.positions[device.id]);
  const status = getVehicleStatus(device, position, now);

  return (
    <ButtonBase
      onClick={() => onSelect(device.id)}
      aria-pressed={selected}
      aria-label={device.name}
      sx={{
        flexShrink: 0,
        scrollSnapAlign: 'start',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 0.5,
        width: 84,
        py: 0.5,
        borderRadius: `${malveon.radius.control}px`,
        pointerEvents: 'auto',
      }}
    >
      <VehicleAvatar
        iconKey={mapIconKey(device.category)}
        status={status}
        size={selected ? 56 : 52}
        selected={selected}
      />
      <Typography
        noWrap
        sx={{
          maxWidth: '100%',
          px: 1,
          borderRadius: `${malveon.radius.pill}px`,
          backgroundColor: 'background.paper',
          boxShadow: malveon.shadow.sm,
          fontSize: malveon.typography.size.xs,
          fontWeight: selected ? malveon.typography.weight.bold : malveon.typography.weight.medium,
          lineHeight: '20px',
        }}
      >
        {device.name}
      </Typography>
    </ButtonBase>
  );
};

// Fileira de avatares no topo do mapa (2+ scooters), estilo "círculo" do Life360.
const AvatarRow = ({ devices, selectedId, now, onSelect }) => {
  const t = useTranslation();

  return (
    <Box
      role="toolbar"
      aria-label={t('homeScooterList')}
      sx={{
        display: 'flex',
        gap: 0.5,
        overflowX: 'auto',
        scrollSnapType: 'x mandatory',
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
        pointerEvents: 'none',
      }}
    >
      {devices.map((device) => (
        <AvatarItem
          key={device.id}
          device={device}
          selected={device.id === selectedId}
          now={now}
          onSelect={onSelect}
        />
      ))}
    </Box>
  );
};

export default AvatarRow;
