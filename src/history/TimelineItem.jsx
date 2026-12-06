import { Box, ButtonBase, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import RouteIcon from '@mui/icons-material/Route';
import LocalParkingIcon from '@mui/icons-material/LocalParking';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import dayjs from 'dayjs';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatDistance, formatDuration, formatSpeed } from '../common/util/format';

const timeRange = (start, end) =>
  `${dayjs(start).format('HH:mm')} – ${end ? dayjs(end).format('HH:mm') : '…'}`;

const Marker = ({ color, icon: Icon, connectorTop, connectorBottom }) => {
  const { malveon } = useTheme();
  return (
    <Box
      sx={{
        position: 'relative',
        width: 40,
        flexShrink: 0,
        display: 'flex',
        justifyContent: 'center',
        alignSelf: 'stretch',
      }}
    >
      {(connectorTop || connectorBottom) && (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            left: '50%',
            width: 2,
            ml: '-1px',
            top: connectorTop ? 0 : 20,
            bottom: connectorBottom ? 0 : 'calc(100% - 20px)',
            backgroundColor: malveon.surface.border,
          }}
        />
      )}
      <Box
        sx={{
          position: 'relative',
          mt: 0.25,
          width: 36,
          height: 36,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          color,
          backgroundColor: (theme) => alpha(color, theme.palette.mode === 'dark' ? 0.24 : 0.14),
          boxShadow: (theme) => `0 0 0 4px ${theme.palette.background.paper}`,
        }}
      >
        <Icon sx={{ fontSize: 20 }} />
      </Box>
    </Box>
  );
};

const Addresses = ({ from, to }) => {
  if (!from && !to) return null;
  return (
    <Typography
      variant="body2"
      color="text.secondary"
      sx={{
        mt: 0.25,
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
        wordBreak: 'break-word',
      }}
    >
      {[from, to].filter(Boolean).join(' → ')}
    </Typography>
  );
};

export const TripItem = ({ trip, onClick, connectorTop, connectorBottom, speedUnit = 'kmh' }) => {
  const t = useTranslation();
  const { malveon } = useTheme();
  const details = [formatDuration(trip.duration)];
  if (trip.maxSpeed)
    details.push(`${t('historyMaxSpeed')} ${formatSpeed(trip.maxSpeed, speedUnit)}`);

  return (
    <ButtonBase
      onClick={onClick}
      focusRipple
      aria-label={`${t('historyTrip')} ${timeRange(trip.startTime, trip.endTime)}, ${formatDistance(trip.distance)}`}
      sx={{
        width: '100%',
        display: 'flex',
        alignItems: 'flex-start',
        textAlign: 'left',
        gap: 1,
        py: 1,
        pr: 1,
        borderRadius: `${malveon.radius.control}px`,
        '&:hover': { backgroundColor: 'action.hover' },
      }}
    >
      <Marker
        color={malveon.status.moving}
        icon={RouteIcon}
        connectorTop={connectorTop}
        connectorBottom={connectorBottom}
      />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, flex: 1 }} noWrap>
            {timeRange(trip.startTime, trip.endTime)}
          </Typography>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>
            {formatDistance(trip.distance)}
          </Typography>
        </Box>
        <Typography variant="caption" color="text.secondary" component="div">
          {details.join(' · ')}
        </Typography>
        <Addresses from={trip.startAddress} to={trip.endAddress} />
      </Box>
      <ChevronRightIcon sx={{ color: 'text.secondary', alignSelf: 'center' }} />
    </ButtonBase>
  );
};

export const StopItem = ({ stop, connectorTop, connectorBottom }) => {
  const t = useTranslation();
  const { malveon } = useTheme();
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, py: 1, pr: 1 }}>
      <Marker
        color={malveon.status.stopped}
        icon={LocalParkingIcon}
        connectorTop={connectorTop}
        connectorBottom={connectorBottom}
      />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, flex: 1 }} noWrap>
            {`${t('historyStop')} · ${formatDuration(stop.duration)}`}
          </Typography>
        </Box>
        <Typography variant="caption" color="text.secondary" component="div">
          {timeRange(stop.startTime, stop.endTime)}
        </Typography>
        <Addresses from={stop.address} />
      </Box>
    </Box>
  );
};
